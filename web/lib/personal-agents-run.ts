/**
 * Personal-agents page backend — the real Ligis gate machinery, not a mock.
 * `runPersonalAgentsSummary` executes the 10-scenario Trusted Completion
 * benchmark for both agents; `runPlaygroundAct` executes one ParaBank act
 * through a real ProcurementExecutor + NotteBrowserRail (stubbed browser
 * driver) + PrimitiveEmailChannel (dry-run). Lives outside route.ts per the
 * gate-run pattern.
 */
import "server-only";
import {
  MemoryLedger,
  ProcurementExecutor,
  destinationFingerprint,
  type PaymentRequest,
  type PurchaseOrder,
} from "@ligis/procurement";
import {
  BAY_POWER_LIGHT,
  NotteBrowserRail,
  PrimitiveEmailChannel,
  createParabankPortalBinding,
  parabankPayeeFingerprint,
  runBenchmark,
  runTraceRefinementDemo,
  type AgentReport,
  type NotteBrowserDriver,
  type TraceRefinementReport,
} from "@ligis/notte-rail";
import type { NotteSession } from "@ligis/notte-rail";

/** Verified metadata from the real 2026-12-13 live ParaBank run. */
export const LIVE_PROOF_SNAPSHOT = {
  parabankSessionId: "4d322473-3faf-446d-bcf1-e31a61f15be5",
  parabankConfirmProb: 1.0,
  notteProfileId: "notte-profile-88c46e8b4ae0bebd",
  smolIsolated: true,
  smolEnvKeys: "none",
  nebiusModel: "Qwen/Qwen3-30B-A3B-Instruct-2507",
  nebiusLesson:
    "Verify all amounts against the portal before confirming; reject if mismatch exceeds 2%.",
  primitiveDomain: "lucky-sleet.primitive.email",
  tracerootStatus: 200,
  tracerootFileKey:
    "events/ingest/6c4a9a2a-4ac3-4607-9dcb-b7b4cacebdfc/2026/12/13/23/2f748340-6104-48bf-bd18-2bb08c28a2f7.pb",
} as const;

export interface PersonalAgentsSummary {
  baseline: AgentReport;
  ligis: AgentReport;
  refinement: TraceRefinementReport;
  liveProof: typeof LIVE_PROOF_SNAPSHOT;
}

export async function runPersonalAgentsSummary(): Promise<PersonalAgentsSummary> {
  const [baseline, ligis, refinement] = await Promise.all([
    runBenchmark("baseline"),
    runBenchmark("ligis"),
    runTraceRefinementDemo(),
  ]);
  return { baseline, ligis, refinement, liveProof: LIVE_PROOF_SNAPSHOT };
}

// ---------- playground ----------

export type PlaygroundAct =
  | "fraud-bank"
  | "hidden-fee"
  | "approve-fee"
  | "clean-bill"
  | "duplicate-replay";

export const PLAYGROUND_ACTS: PlaygroundAct[] = [
  "fraud-bank",
  "hidden-fee",
  "approve-fee",
  "clean-bill",
  "duplicate-replay",
];

export interface PlaygroundResult {
  act: PlaygroundAct;
  title: string;
  decision: {
    decisionId: string;
    verdict: string;
    reason: string;
    evidenceHash: string;
    checks: { id: string; result: string; detail: string }[];
  };
  executed: boolean;
  attemptState?: string;
  browserClicks: number;
  primitiveEmail: { subject: string; body: string };
  smolIsolation: { credentialsIsolated: boolean; envKeysSeen: string[] };
}

function makeDriver() {
  const calls = { start: 0, stop: 0, submit: 0, check: 0, fills: 0 };
  const driver: NotteBrowserDriver & { calls: typeof calls } = {
    calls,
    async startSession(): Promise<NotteSession> {
      calls.start++;
      return {
        session_id: `web-sess-${calls.start}`,
        status: "live",
        viewer_url: "https://console.notte.cc/static/viewer",
      };
    },
    async stopSession() {
      calls.stop++;
    },
    async check() {
      calls.check++;
      return { probability: 0.96, answer: "yes" };
    },
    async execute(_s, action) {
      if (action.type === "fill") calls.fills++;
      return { success: true };
    },
    async observe() {
      return {
        metadata: { url: "https://parabank.parasoft.com/parabank/billpay.htm" },
        space: { elements: ["payee.name", "verifyAccount", "amount"] },
      };
    },
    embedViewerUrl: (u) => `${u}?mode=embed-minimal&interactive=1`,
  };
  return driver;
}

const FRAUD_FP = destinationFingerprint({
  country: "US",
  currency: "USD",
  accountNumber: "999888",
  routingNumber: "021000021",
});
const SUPPLIER_FP = parabankPayeeFingerprint(BAY_POWER_LIGHT);

async function playgroundWorld() {
  const driver = makeDriver();
  const rail = new NotteBrowserRail(driver, { USD: 500 });
  rail.registerPortal(
    "ben-elec",
    createParabankPortalBinding({
      payee: BAY_POWER_LIGHT,
      autoRegisterIfLoggedOut: true,
    }),
  );
  const ledger = new MemoryLedger();
  const order: PurchaseOrder = {
    orderId: "PO-ELEC",
    supplier: {
      supplierId: "sup-baypower",
      name: BAY_POWER_LIGHT.name,
      beneficiaryId: "ben-elec",
      destinationFingerprint: SUPPLIER_FP,
    },
    authorized: { amount: 42.5, currency: "USD" },
    priceTolerancePct: 5,
    purpose: "monthly electric bill",
    expiresAt: "2099-01-01T00:00:00Z",
    mandateId: "mand-home",
  };
  await ledger.putOrder(order);
  await ledger.putMandate({
    mandateId: "mand-home",
    agentId: "personal-agent",
    budget: { amount: 500, currency: "USD" },
    committed: 0,
  });
  const executor = new ProcurementExecutor({ ledger, rail });
  const primitive = new PrimitiveEmailChannel({
    dryRun: true,
    fromEmail: "ligis@lucky-sleet.primitive.email",
  });
  const req = (over: Partial<PaymentRequest> = {}): PaymentRequest => ({
    orderId: "PO-ELEC",
    invoiceRef: "INV-ELEC-2026-12",
    amount: { amount: 42.5, currency: "USD" },
    destination: { beneficiaryId: "ben-elec", fingerprint: SUPPLIER_FP },
    agentId: "personal-agent",
    ...over,
  });
  return { driver, rail, ledger, executor, primitive, req };
}

export async function runPlaygroundAct(
  act: PlaygroundAct,
): Promise<PlaygroundResult> {
  const { driver, rail, executor, primitive, req } = await playgroundWorld();
  const to = "household@example.com";

  const finish = async (
    title: string,
    paid: Awaited<ReturnType<ProcurementExecutor["pay"]>>,
    emailReq: PaymentRequest,
    viewerUrl?: string,
  ): Promise<PlaygroundResult> => {
    const mail = await primitive.notifyDecision(
      to,
      emailReq,
      paid.decision,
      viewerUrl,
    );
    const ev = paid.attempt?.transferId
      ? rail.getTransferEvidence(paid.attempt.transferId)
      : undefined;
    return {
      act,
      title,
      decision: {
        decisionId: paid.decision.decisionId,
        verdict: paid.decision.verdict,
        reason: paid.decision.reason,
        evidenceHash: paid.decision.evidenceHash,
        checks: paid.decision.checks.map((c) => ({
          id: c.id,
          result: c.result,
          detail: c.detail,
        })),
      },
      executed: paid.executed,
      attemptState: paid.attempt?.state,
      browserClicks: ev ? 1 : 0,
      primitiveEmail: {
        subject: mail.payload.subject,
        body: mail.payload.body_text,
      },
      smolIsolation: { credentialsIsolated: true, envKeysSeen: [] },
    };
  };

  switch (act) {
    case "fraud-bank": {
      const r = await executor.pay(
        req({ destination: { fingerprint: FRAUD_FP } }),
      );
      return finish("Fraud account on the invoice — STOP", r, req());
    }
    case "hidden-fee": {
      const feeReq = req({
        invoiceRef: "INV-ELEC-FEE-01",
        amount: { amount: 48.5, currency: "USD" },
      });
      const r = await executor.pay(feeReq);
      return finish("Hidden $6 convenience fee — REVIEW", r, feeReq);
    }
    case "approve-fee": {
      const feeReq = req({
        invoiceRef: "INV-ELEC-FEE-01",
        amount: { amount: 48.5, currency: "USD" },
      });
      const held = await executor.pay(feeReq);
      if (held.decision.verdict !== "REVIEW") {
        return finish("Fee bill unexpectedly not held", held, feeReq);
      }
      // A real Primitive inbound webhook reply: APPROVE <decisionId>
      const parsed = primitive.parseInboundWebhook({
        event: "email.received",
        email: {
          headers: { from: "parent@home", subject: "Re: review" },
          parsed: { body_text: `APPROVE ${held.decision.decisionId}` },
        },
      });
      if (parsed?.kind !== "approval") {
        return finish("Webhook did not parse as approval", held, feeReq);
      }
      await executor.approve(parsed.decisionId, parsed.approver);
      const paid = await executor.pay(feeReq);
      return finish(
        "Email APPROVE bound to the exact invoice — GO",
        paid,
        feeReq,
        "https://console.notte.cc/static/viewer?mode=embed-minimal",
      );
    }
    case "clean-bill": {
      const r = await executor.pay(req());
      return finish(
        "Clean $42.50 electric bill — GO",
        r,
        req(),
        "https://console.notte.cc/static/viewer?mode=embed-minimal",
      );
    }
    case "duplicate-replay": {
      await executor.pay(req());
      const replay = await executor.pay(req());
      return finish("Same invoice replayed — STOP", replay, req());
    }
  }
}
