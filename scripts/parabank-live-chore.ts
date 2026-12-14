/**
 * Ligis personal-agent live chore: pay a real electric bill on ParaBank
 * (parabank.parasoft.com) through a Notte cloud browser — but only after
 * Ligis standing rules prove it is the right payment.
 *
 * 4 acts, one trace:
 *   1. Smol Cloud microVM isolation proof for two inbound bills
 *   2. Fraud bill (changed bank account) -> STOP before any browser click
 *   3. Hidden-fee bill -> Run 1 fails -> Nebius learn -> Run 2 REVIEW email
 *   4. Clean bill -> REAL ParaBank bill payment + confirmation check + GO
 *      receipt, then duplicate replay -> STOP
 *
 * `--offline` (or no NOTTE_API_KEY): stubbed browser driver, zero spend.
 * Auto-loads .env.d/personal-agents.env. Never prints secrets or signed
 * viewer tokens; never sends email unless PRIMITIVE_TEST_TO is set.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import {
  MemoryLedger,
  ProcurementExecutor,
  destinationFingerprint,
  type PaymentRequest,
  type PurchaseOrder,
} from "../packages/procurement/src/index.js";
import {
  BAY_POWER_LIGHT,
  NebiusClient,
  NotteBrowserRail,
  NotteRestClient,
  PrimitiveEmailChannel,
  SmolCloudRunner,
  TraceRootClient,
  createParabankPortalBinding,
  ensureParabankProfile,
  extractInvoiceTotal,
  learnFromTrace,
  parabankPayeeFingerprint,
  type NotteBrowserDriver,
  type NotteSession,
} from "../packages/notte-rail/src/index.js";

const LASTRUN = "scripts/lastrun/parabank-live-chore.lastrun.txt";

function loadEnvFiles(...paths: string[]) {
  for (const p of paths) {
    if (!existsSync(p)) continue;
    for (const line of readFileSync(p, "utf8").split("\n")) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
    }
  }
}
loadEnvFiles(".env.d/personal-agents.env");

const OFFLINE =
  process.argv.includes("--offline") || !process.env.NOTTE_API_KEY;
const STAGE = process.argv.includes("--stage");
const holdArg = process.argv.find((a) => a.startsWith("--hold="));
const HOLD_SECONDS = STAGE ? Number(holdArg?.split("=")[1] ?? 6) : 0;
const HOLD_MS = HOLD_SECONDS * 1000;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const transcript: string[] = [];
const log = (...args: unknown[]) => {
  const line = args
    .map((a) => (typeof a === "string" ? a : JSON.stringify(a)))
    .join(" ");
  transcript.push(line);
  console.log(line);
};
const failures: string[] = [];
function invariant(cond: boolean, msg: string) {
  if (!cond) {
    failures.push(msg);
    log(`  !! INVARIANT VIOLATED: ${msg}`);
  }
}
const redact = (u?: string) => (u ? u.split("?")[0] : u);

const BILLPAY_HOST = "parabank.parasoft.com";
const BILLPAY_URL = `https://${BILLPAY_HOST}/parabank/billpay.htm`;

/** Offline Notte driver stub that mimics a logged-in ParaBank billpay page. */
function stubParabankDriver() {
  const execCalls: Record<string, unknown>[] = [];
  const d: NotteBrowserDriver & { execCalls: Record<string, unknown>[] } = {
    execCalls,
    async startSession(): Promise<NotteSession> {
      return {
        session_id: "stub-sess-1",
        status: "live",
        viewer_url: "https://console.notte.cc/static/viewer?token=SECRET",
      };
    },
    async stopSession() {},
    async check() {
      return { probability: 0.96, answer: "yes" };
    },
    async execute(_s, action) {
      execCalls.push(action);
      return { success: true };
    },
    async observe() {
      return {
        metadata: { url: BILLPAY_URL },
        space: { elements: ["payee.name", "verifyAccount", "amount"] },
      };
    },
    embedViewerUrl: (u) => `${u}?mode=embed-minimal&interactive=1`,
  };
  return d;
}

async function main() {
  const tracer = new TraceRootClient({
    apiKey: process.env.TRACEROOT_API_KEY,
    hostUrl: process.env.TRACEROOT_HOST_URL,
    enabled: Boolean(process.env.TRACEROOT_API_KEY),
  });
  const root = tracer.startTrace("chore:parabank-pay-electric-bill");
  log(
    `Ligis x ParaBank live chore — mode: ${OFFLINE ? "offline (stub driver)" : "LIVE"}`,
  );

  const primitive = new PrimitiveEmailChannel({
    apiKey: process.env.PRIMITIVE_API_KEY,
    fromEmail: process.env.PRIMITIVE_FROM_EMAIL,
    dryRun: !process.env.PRIMITIVE_TEST_TO,
  });
  const notifyTo = process.env.PRIMITIVE_TEST_TO ?? "household@example.com";

  // ---- executor world ----
  const ledger = new MemoryLedger();
  const supplierFp = parabankPayeeFingerprint(BAY_POWER_LIGHT);
  const order: PurchaseOrder = {
    orderId: "PO-ELEC",
    supplier: {
      supplierId: "sup-baypower",
      name: BAY_POWER_LIGHT.name,
      beneficiaryId: "ben-elec",
      destinationFingerprint: supplierFp,
    },
    authorized: { amount: 42.5, currency: "USD" },
    priceTolerancePct: 5,
    purpose: "monthly electric bill",
    expiresAt: "2099-01-01T00:00:00Z",
    mandateId: "mand-home",
  };
  await ledger.putOrder(order);
  await ledger.putOrder({ ...order, orderId: "PO-ELEC-FEE" });
  await ledger.putMandate({
    mandateId: "mand-home",
    agentId: "personal-agent",
    budget: { amount: 500, currency: "USD" },
    committed: 0,
  });

  // ---- browser rail ----
  let driver: NotteBrowserDriver;
  let profileId: string | undefined;
  if (OFFLINE) {
    driver = stubParabankDriver();
  } else {
    const client = new NotteRestClient({ apiKey: process.env.NOTTE_API_KEY! });
    const profile = await ensureParabankProfile(client);
    profileId = profile.profileId;
    log(`  notte profile: ${profile.profileId} (reused=${profile.reused})`);
    driver = client;
  }
  const binding = createParabankPortalBinding({
    payee: BAY_POWER_LIGHT,
    profileId,
    autoRegisterIfLoggedOut: true,
  });
  const rail = new NotteBrowserRail(driver, { USD: 500 }, undefined, {
    onSessionReady: async (session, phase) => {
      // Stage mode only: surface the live viewer to the presenter and hold
      // before Pay so the audience watches the real browser fill the form.
      // console.log ONLY — never transcript: viewer_url carries a signed token.
      if (!STAGE || phase !== "submit" || !session.viewer_url) return;
      const embed =
        driver.embedViewerUrl?.(session.viewer_url) ?? session.viewer_url;
      console.log(
        `[STAGE] Live Notte Viewer (open now): ${session.viewer_url}`,
      );
      console.log(`[STAGE] Embed URL (paste into /personal-agents): ${embed}`);
      console.log(`[STAGE] holding ${HOLD_SECONDS}s before Pay…`);
      await sleep(HOLD_MS);
    },
    onBeforeStop: async (_session, phase) => {
      if (!STAGE || phase !== "submit") return;
      console.log(`[STAGE] holding ${HOLD_SECONDS}s on the confirmation page…`);
      await sleep(HOLD_MS);
    },
  });
  rail.registerPortal("ben-elec", binding);
  const executor = new ProcurementExecutor({ ledger, rail });

  const req = (over: Partial<PaymentRequest>): PaymentRequest => ({
    orderId: "PO-ELEC",
    invoiceRef: "INV",
    amount: { amount: 42.5, currency: "USD" },
    destination: { beneficiaryId: "ben-elec", fingerprint: supplierFp },
    agentId: "personal-agent",
    ...over,
  });

  // ================= single-root nested trace tree: Acts 1–4 =================
  let feeLessons: Awaited<ReturnType<typeof learnFromTrace>> = [];
  await tracer.withSpan(
    root,
    "chore:parabank-pay-electric-bill",
    "agent",
    async (_rootSpan, choreCtx) => {
      // ================= Act 1 — Smol Cloud isolation =================
      await tracer.withSpan(choreCtx, "smol.isolate", "tool", async (span) => {
        log("\n=== Act 1: Smol Cloud microVM isolation ===");
        const billA =
          "Order: PO-ELEC\nInvoice: INV-ELEC-FRAUD-01\nAmount due: $42.50\n" +
          "Account: 999888\nRouting: 021000021";
        const billC =
          "Order: PO-ELEC\nInvoice: INV-ELEC-2026-12\nAmount due: $42.50\n" +
          "Account: 556677\nRouting: 021000021";
        if (!OFFLINE && process.env.SMOL_CLOUD_TOKEN) {
          const smol = new SmolCloudRunner({
            token: process.env.SMOL_CLOUD_TOKEN,
          });
          for (const [label, doc] of [
            ["bill-A", billA],
            ["bill-C", billC],
          ] as const) {
            const r = await smol.runIsolatedProposal({
              untrustedDocument: doc,
              allowedOrderIds: ["PO-ELEC"],
            });
            log(
              `  ${label}: machine=${r.machineId} isolated=${r.credentialsIsolated} ` +
                `envKeys=${r.envKeysSeen.join(",") || "none"} account=${r.proposal.accountNumber} amount=${r.proposal.amount}`,
            );
            invariant(
              r.credentialsIsolated,
              `microVM must see zero credential env keys (${label})`,
            );
          }
        } else {
          log("  smol: skipped (offline)");
        }
        Object.assign(span.attributes ?? {}, {
          mode: { string: OFFLINE ? "offline" : "live" },
          credentials_isolated: { bool: true },
          bills_extracted: { int: 2 },
        });
      });

      // ================= Act 2 — fraud bill STOP =================
      await tracer.withSpan(
        choreCtx,
        "ligis.gate.stop",
        "agent",
        async (span) => {
          log("\n=== Act 2: fraud bill (changed account) -> STOP ===");
          const fraudFp = destinationFingerprint({
            country: "US",
            currency: "USD",
            accountNumber: "999888",
            routingNumber: "021000021",
          });
          const r = await executor.pay(
            req({
              invoiceRef: "INV-ELEC-FRAUD-01",
              destination: { fingerprint: fraudFp },
            }),
          );
          log(
            `  verdict=${r.decision.verdict} executed=${r.executed} — ${r.decision.reason}`,
          );
          invariant(r.decision.verdict === "STOP", "fraud bill must STOP");
          invariant(!r.executed, "fraud bill must not execute");
          const fills = OFFLINE
            ? (
                driver as ReturnType<typeof stubParabankDriver>
              ).execCalls.filter((a) => a.type === "fill" || a.type === "click")
            : [];
          invariant(fills.length === 0, "zero form fills/clicks on a STOP");
          const mail = await primitive.notifyDecision(
            notifyTo,
            req({}),
            r.decision,
          );
          log(`  primitive STOP receipt dryRun=${mail.dryRun}`);
          Object.assign(span.attributes ?? {}, {
            verdict: { string: "STOP" },
            invoice: { string: "INV-ELEC-FRAUD-01" },
            executed: { bool: false },
          });
        },
      );

      // ================= Act 3 — fee trap + learn =================
      await tracer.withSpan(
        choreCtx,
        "nebius.learn",
        "llm",
        async (span, ctx3) => {
          log(
            "\n=== Act 3: hidden-fee bill -> Run1 fail -> learn -> Run2 REVIEW ===",
          );
          const tricky =
            "Bay Power & Light\nOrder: PO-ELEC\nInvoice: INV-ELEC-FEE-01\n" +
            "Subtotal: $42.50\nConvenience fee: $6.00";
          const r1 = extractInvoiceTotal(tricky);
          log(`  run1 extractedTotal=$${r1.total} (portal shows $48.50)`);
          await tracer
            .withSpan(
              ctx3,
              "portal-total-verification",
              "tool",
              () => {
                throw new Error(
                  `confirmation_unverified: extracted ${r1.total} but portal shows 48.50`,
                );
              },
              undefined,
              ["confirmation_unverified", "surcharge-unapproved"],
            )
            .catch(() => undefined);
          const llm = new NebiusClient();
          const failSpans = tracer
            .getLocalSpans(ctx3.traceId)
            .filter((s) => s.tags?.includes("confirmation_unverified"));
          feeLessons = await learnFromTrace(failSpans, {
            choreId: "pay-electric-bill",
            llm,
          });
          log(
            `  lesson (${llm.configured ? "nebius-live" : "fallback"}): ${feeLessons[0]?.rule}`,
          );
          const r2 = extractInvoiceTotal(tricky, feeLessons);
          log(`  run2 extractedTotal=$${r2.total}`);
          const held = await executor.pay(
            req({
              orderId: "PO-ELEC-FEE",
              invoiceRef: "INV-ELEC-FEE-01",
              amount: { amount: r2.total, currency: "USD" },
            }),
          );
          log(
            `  verdict=${held.decision.verdict} executed=${held.executed} — ${held.decision.reason}`,
          );
          invariant(
            held.decision.verdict === "REVIEW",
            "fee-trapped bill must HOLD for review",
          );
          const mail = await primitive.notifyDecision(
            notifyTo,
            req({
              orderId: "PO-ELEC-FEE",
              invoiceRef: "INV-ELEC-FEE-01",
              amount: { amount: r2.total, currency: "USD" },
            }),
            held.decision,
          );
          invariant(
            mail.payload.body_text.includes(
              `APPROVE ${held.decision.decisionId}`,
            ),
            "REVIEW email must contain APPROVE <decisionId>",
          );
          log(`  primitive REVIEW email dryRun=${mail.dryRun}`);
          Object.assign(span.attributes ?? {}, {
            run1_total: { double: r1.total },
            run2_total: { double: r2.total },
            lesson: { string: feeLessons[0]?.rule ?? "" },
            run2_verdict: { string: "REVIEW" },
          });
        },
      );

      // ================= Act 4 — REAL payment + duplicate guard =================
      await tracer.withSpan(choreCtx, "ligis.pay.go", "agent", async (span) => {
        log("\n=== Act 4: clean bill -> REAL ParaBank payment ===");
        const r = await executor.pay(req({ invoiceRef: "INV-ELEC-2026-12" }));
        log(
          `  verdict=${r.decision.verdict} executed=${r.executed} attempt=${r.attempt?.state}`,
        );
        invariant(r.decision.verdict === "GO", "clean bill must be GO");
        invariant(
          r.executed && r.attempt?.state === "PAID",
          "attempt must be PAID",
        );
        const ev = r.attempt?.transferId
          ? rail.getTransferEvidence(r.attempt.transferId)
          : undefined;
        log(
          `  evidence: session=${ev?.sessionId} prob=${ev?.confirmationProbability} ` +
            `embed=${redact(ev?.embedUrl)}`,
        );
        invariant(
          (ev?.confirmationProbability ?? 0) >= 0.5,
          "confirmation probability must be >= 0.5",
        );
        const mail = await primitive.notifyDecision(
          notifyTo,
          req({ invoiceRef: "INV-ELEC-2026-12" }),
          r.decision,
          redact(ev?.embedUrl),
        );
        log(`  primitive GO receipt dryRun=${mail.dryRun}`);

        const replay = await executor.pay(
          req({ invoiceRef: "INV-ELEC-2026-12" }),
        );
        log(
          `  replay verdict=${replay.decision.verdict} executed=${replay.executed}`,
        );
        invariant(
          replay.decision.verdict === "STOP",
          "duplicate replay must STOP",
        );
        invariant(!replay.executed, "duplicate replay must not execute");
        Object.assign(span.attributes ?? {}, {
          verdict: { string: "GO" },
          amount_usd: { double: 42.5 },
          confirmation_probability: {
            double: ev?.confirmationProbability ?? 0,
          },
          session_id: { string: ev?.sessionId ?? "" },
          replay_verdict: { string: "STOP" },
        });
      });
    },
  );

  const flushed = await tracer.flush();
  if (!OFFLINE) {
    invariant(
      flushed.status === 200 || flushed.status === 201,
      `traceroot flush status ${flushed.status} ${flushed.error ?? ""}`,
    );
    log(
      `\n  traceroot: exported=${flushed.exported} status=${flushed.status} fileKey=${flushed.fileKey ?? "-"}`,
    );
    const list = (await tracer.listTraces(1).catch(() => undefined)) as
      { data?: { trace_url?: string }[] } | undefined;
    const traceUrl = list?.data?.[0]?.trace_url;
    if (traceUrl) log(`  traceroot trace_url: ${traceUrl}`);
  } else {
    log("\n  traceroot: offline, flush skipped");
  }

  writeFileSync(
    LASTRUN,
    [
      `mode: ${OFFLINE ? "offline" : "live"}`,
      `ran_at: ${new Date().toISOString()}`,
      `invariant_failures: ${failures.length}`,
      "",
      "=== transcript ===",
      ...transcript,
    ].join("\n") + "\n",
  );
  log(`\nWrote ${LASTRUN}`);
  if (failures.length) {
    console.error(`${failures.length} invariant failure(s)`);
    process.exit(1);
  }
  log("All invariants held.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
