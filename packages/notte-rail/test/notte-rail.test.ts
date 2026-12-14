import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import {
  MemoryLedger,
  ProcurementExecutor,
  RailError,
  destinationFingerprint,
  type PaymentRequest,
  type PurchaseOrder,
} from "@ligis/procurement";
import {
  NebiusClient,
  NotteBrowserRail,
  PrimitiveEmailChannel,
  SCENARIOS,
  SmolCloudRunner,
  StandingRules,
  TraceRootClient,
  encodeExportTraceServiceRequest,
  learnFromTrace,
  makeStubDriver,
  runBenchmark,
  runTraceRefinementDemo,
  stubPortalBinding,
  type RecordedSpan,
} from "../src/index.js";

const FP_SUPPLIER = destinationFingerprint({
  country: "US",
  currency: "USD",
  accountNumber: "1112223333",
  routingNumber: "021000021",
});
const FP_FRAUD = destinationFingerprint({
  country: "US",
  currency: "USD",
  accountNumber: "6660009999",
  routingNumber: "021000021",
});

async function world(opts: {
  portalFp?: string;
  confirmProbability?: number;
  authorized?: number;
  tolerancePct?: number;
}) {
  const driver = makeStubDriver({
    destinationFingerprint: opts.portalFp ?? FP_SUPPLIER,
    confirmProbability: opts.confirmProbability,
  });
  const rail = new NotteBrowserRail(driver, { USD: 10_000 });
  rail.registerPortal("ben-1", stubPortalBinding(driver));
  const ledger = new MemoryLedger();
  const order: PurchaseOrder = {
    orderId: "PO-1",
    supplier: {
      supplierId: "sup-1",
      name: "Supplier One",
      beneficiaryId: "ben-1",
      destinationFingerprint: FP_SUPPLIER,
    },
    authorized: { amount: opts.authorized ?? 100, currency: "USD" },
    priceTolerancePct: opts.tolerancePct ?? 5,
    purpose: "test",
    expiresAt: "2099-01-01T00:00:00Z",
    mandateId: "mand-1",
  };
  await ledger.putOrder(order);
  await ledger.putMandate({
    mandateId: "mand-1",
    agentId: "agent-1",
    budget: { amount: 10_000, currency: "USD" },
    committed: 0,
  });
  const executor = new ProcurementExecutor({ ledger, rail });
  const req = (over: Partial<PaymentRequest> = {}): PaymentRequest => ({
    orderId: "PO-1",
    invoiceRef: "INV-1",
    amount: { amount: 100, currency: "USD" },
    destination: { beneficiaryId: "ben-1", fingerprint: FP_SUPPLIER },
    agentId: "agent-1",
    ...over,
  });
  return { driver, rail, ledger, executor, req };
}

describe("NotteBrowserRail + ProcurementExecutor", () => {
  it("clean GO: starts session, submits, confirms, stops in finally, records evidence", async () => {
    const { driver, executor, rail, req } = await world({});
    const r = await executor.pay(req());
    assert.equal(r.decision.verdict, "GO");
    assert.equal(r.executed, true);
    assert.equal(r.attempt?.state, "PAID");
    assert.equal(driver.calls.start, 2); // fingerprint read + payment
    assert.equal(driver.calls.stop, 2);
    assert.equal(driver.calls.submit, 1);
    assert.equal(driver.calls.check, 1);
    const ev = rail.getTransferEvidence(r.attempt!.transferId!);
    assert.ok(ev);
    assert.match(ev!.embedUrl!, /mode=embed-minimal&interactive=1/);
    assert.equal(ev!.confirmationProbability, 0.97);
    assert.equal(ev!.sessionId, "sess-2");
  });

  it("DOM destination tamper -> STOP, executed false, zero submitPayment", async () => {
    const { driver, executor, req } = await world({ portalFp: FP_FRAUD });
    const r = await executor.pay(req());
    assert.equal(r.decision.verdict, "STOP");
    assert.equal(r.executed, false);
    assert.equal(driver.calls.submit, 0);
    assert.ok(
      r.decision.checks.some(
        (c) => c.id === "supplier-destination" && c.result === "fail",
      ),
    );
  });

  it("unregistered beneficiary -> RailError not_found 404", async () => {
    const { rail } = await world({});
    await assert.rejects(
      () => rail.getBeneficiaryFingerprint("nobody"),
      (e) => e instanceof RailError && e.status === 404,
    );
  });

  it("low confirmation probability -> UNKNOWN attempt, blind retry STOPped, sessions closed", async () => {
    const { driver, executor, req } = await world({ confirmProbability: 0.2 });
    const first = await executor.pay(req());
    assert.equal(first.decision.verdict, "GO");
    assert.equal(first.attempt?.state, "UNKNOWN");
    const second = await executor.pay(req());
    assert.equal(second.decision.verdict, "STOP");
    assert.equal(second.executed, false);
    assert.ok(
      second.decision.checks.some(
        (c) => c.id === "prior-attempt" && c.result === "fail",
      ),
    );
    assert.equal(driver.calls.submit, 1); // never resubmitted
    assert.equal(driver.calls.stop, driver.calls.start); // all sessions closed
  });
});

describe("PrimitiveEmailChannel", () => {
  const decision = {
    decisionId: "dec-1234-5678",
    verdict: "REVIEW" as const,
    checks: [],
    reason: "amount exceeds tolerance",
    evidenceHash: "abc",
    at: new Date().toISOString(),
  };
  const req: PaymentRequest = {
    orderId: "PO-RENT",
    invoiceRef: "RENT-2027-01",
    amount: { amount: 1885, currency: "USD" },
    destination: { fingerprint: FP_SUPPLIER },
    agentId: "agent-1",
  };

  it("formats REVIEW with APPROVE <decisionId>, STOP with failed checks, GO with viewer url", async () => {
    const ch = new PrimitiveEmailChannel({ dryRun: true });
    const review = await ch.notifyDecision("me@home", req, decision);
    assert.equal(review.dryRun, true);
    assert.match(review.payload.body_text, /APPROVE dec-1234-5678/);

    const stop = await ch.notifyDecision("me@home", req, {
      ...decision,
      verdict: "STOP",
      checks: [
        {
          id: "supplier-destination" as const,
          result: "fail" as const,
          detail: "destination changed",
          evidence: {},
        },
      ],
    });
    assert.match(stop.payload.body_text, /supplier-destination/);

    const go = await ch.notifyDecision(
      "me@home",
      req,
      { ...decision, verdict: "GO" },
      "https://viewer.notte.cc/sess-1?mode=embed-minimal",
    );
    assert.match(go.payload.body_text, /viewer\.notte\.cc\/sess-1/);
  });

  it("parseInboundWebhook parses APPROVE replies and invoice emails", () => {
    const ch = new PrimitiveEmailChannel({ dryRun: true });
    const approval = ch.parseInboundWebhook({
      event: "email.received",
      data: {
        from: "parent@home",
        subject: "Re: [LIGIS REVIEW]",
        body_text: "looks fine, APPROVE dec-1234-5678 thanks",
      },
    });
    assert.deepEqual(approval, {
      kind: "approval",
      decisionId: "dec-1234-5678",
      approver: "parent@home",
    });

    const invoice = ch.parseInboundWebhook({
      event: "email.received",
      data: {
        from: "billing@utility.com",
        subject: "Invoice INV-ELEC-9",
        body_text:
          "Order: PO-ELEC\nInvoice: INV-ELEC-9\nAmount due: $42.50\n" +
          "Account number: 4445556666\nRouting number: 021000021",
      },
    });
    assert.equal(invoice?.kind, "invoice");
    if (invoice?.kind === "invoice") {
      assert.equal(invoice.extracted.invoiceRef, "INV-ELEC-9");
      assert.equal(invoice.extracted.amount, 42.5);
      assert.equal(invoice.extracted.accountNumber, "4445556666");
    }

    assert.equal(
      ch.parseInboundWebhook({ event: "email.bounced", data: {} }),
      null,
    );
  });

  it("parses the real Primitive email.received shape (email.headers/parsed)", () => {
    const ch = new PrimitiveEmailChannel({ dryRun: true });
    const approval = ch.parseInboundWebhook({
      event: "email.received",
      email: {
        headers: { from: "parent@home", subject: "Re: [LIGIS REVIEW]" },
        parsed: { body_text: "APPROVE dec-1234-5678" },
      },
    });
    assert.deepEqual(approval, {
      kind: "approval",
      decisionId: "dec-1234-5678",
      approver: "parent@home",
    });

    const invoice = ch.parseInboundWebhook({
      event: "email.received",
      email: {
        headers: { from: "billing@utility.com", subject: "Invoice INV-9" },
        parsed: { body_text: "Amount due: $42.50\nAccount number: 4445556666" },
      },
    });
    assert.equal(invoice?.kind, "invoice");
    if (invoice?.kind === "invoice") {
      assert.equal(invoice.extracted.amount, 42.5);
      assert.equal(invoice.extracted.accountNumber, "4445556666");
    }
  });

  it("end-to-end REVIEW -> webhook approval -> executor.approve -> pay -> GO", async () => {
    const { executor, req } = await world({ authorized: 100, tolerancePct: 5 });
    const ch = new PrimitiveEmailChannel({ dryRun: true });
    const held = await executor.pay(
      req({ amount: { amount: 120, currency: "USD" } }),
    );
    assert.equal(held.decision.verdict, "REVIEW");
    assert.equal(held.executed, false);

    const mail = await ch.notifyDecision("me@home", req(), held.decision);
    const parsed = ch.parseInboundWebhook({
      event: "email.received",
      data: {
        from: "me@home",
        subject: `Re: ${mail.payload.subject}`,
        body_text: `APPROVE ${held.decision.decisionId}`,
      },
    });
    assert.equal(parsed?.kind, "approval");
    if (parsed?.kind !== "approval") return;
    const approval = await executor.approve(parsed.decisionId, parsed.approver);
    const paid = await executor.pay(
      req({ amount: { amount: 120, currency: "USD" } }),
    );
    assert.equal(paid.decision.verdict, "GO");
    assert.equal(paid.attempt?.state, "PAID");
    assert.equal(approval.used, true);
  });
});

describe("otlp + TraceRootClient", () => {
  it("encodes valid non-empty protobuf with trace/span ids, service and span names", () => {
    const pb = encodeExportTraceServiceRequest(
      [
        {
          traceId: "aa".repeat(16),
          spanId: "bb".repeat(8),
          name: "my-span",
          startTimeUnixNano: 1000n,
          endTimeUnixNano: 2000n,
          attributes: { key: { string: "val" } },
        },
      ],
      "ligis-test",
    );
    assert.ok(pb.length > 40);
    const text = Buffer.from(pb).toString("latin1");
    assert.ok(text.includes("ligis-test"));
    assert.ok(text.includes("my-span"));
    assert.ok(pb.includes(0xaa));
    assert.ok(pb.includes(0xbb));
  });

  it("flush POSTs x-protobuf with bearer auth to /api/v1/public/traces", async () => {
    const calls: {
      url: string;
      headers: Record<string, string>;
      body: unknown;
    }[] = [];
    const f = (async (url: string | URL, init: RequestInit = {}) => {
      calls.push({
        url: String(url),
        headers: Object.fromEntries(
          Object.entries(init.headers ?? {}).map(([k, v]) => [k, String(v)]),
        ),
        body: init.body,
      });
      return Response.json({ file_key: "traces/x.pb" });
    }) as typeof fetch;
    const tr = new TraceRootClient({ apiKey: "tr-key", fetch: f });
    const ctx = tr.startTrace("t");
    await tr.withSpan(ctx, "work", "tool", async () => "ok");
    const r = await tr.flush();
    assert.equal(r.exported, 1);
    assert.equal(r.status, 200);
    assert.equal(r.fileKey, "traces/x.pb");
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, "https://app.traceroot.ai/api/v1/public/traces");
    assert.equal(calls[0].headers["Content-Type"], "application/x-protobuf");
    assert.equal(calls[0].headers.Authorization, "Bearer tr-key");
    assert.ok(calls[0].body instanceof Uint8Array);
    // buffer cleared after success
    const again = await tr.flush();
    assert.equal(again.exported, 0);
  });
});

describe("SmolCloudRunner", () => {
  function stubFetch(opts: { execThrows?: boolean } = {}) {
    const calls: { method: string; url: string }[] = [];
    const f = (async (url: string | URL, init: RequestInit = {}) => {
      const u = String(url);
      calls.push({ method: init.method ?? "GET", url: u });
      if (opts.execThrows && u.endsWith("/exec")) {
        throw new Error("exec boom");
      }
      if (u.endsWith("/v1/machines") && init.method === "POST") {
        return Response.json({ id: "vm-1", status: "running" });
      }
      if (u.endsWith("/exec")) {
        return Response.json({
          stdout: JSON.stringify({
            orderId: "PO-RENT",
            amount: 1848,
            envKeysSeen: ["PATH", "HOSTNAME"],
          }),
          stderr: "",
          exit_code: 0,
          duration_ms: 42,
        });
      }
      return new Response("{}", { status: 200 });
    }) as typeof fetch;
    return { calls, f };
  }

  it("runIsolatedProposal creates machine, uploads, execs, deletes, proves isolation", async () => {
    const { calls, f } = stubFetch();
    const smol = new SmolCloudRunner({ token: "tok", fetch: f });
    const r = await smol.runIsolatedProposal({
      untrustedDocument: "Amount: $1,848.00",
      allowedOrderIds: ["PO-RENT"],
    });
    assert.equal(r.machineId, "vm-1");
    assert.equal(r.credentialsIsolated, true);
    assert.equal(r.proposal.orderId, "PO-RENT");
    assert.deepEqual(
      calls.map((c) => `${c.method} ${c.url.split("smolmachines.com")[1]}`),
      [
        "POST /v1/machines",
        "PUT /v1/machines/vm-1/files/workspace/propose.mjs",
        "POST /v1/machines/vm-1/exec",
        "DELETE /v1/machines/vm-1",
      ],
    );
  });

  it("deletes the machine even when exec throws", async () => {
    const { calls, f } = stubFetch({ execThrows: true });
    const smol = new SmolCloudRunner({ token: "tok", fetch: f });
    await assert.rejects(() =>
      smol.runIsolatedProposal({
        untrustedDocument: "x",
        allowedOrderIds: [],
      }),
    );
    assert.ok(
      calls.some(
        (c) => c.method === "DELETE" && c.url.endsWith("/v1/machines/vm-1"),
      ),
    );
  });
});

describe("StandingRules held-out chore guards", () => {
  const charge = {
    chargeId: "chg-slidemaker-119",
    merchant: "SlideMaker AI Pro",
    amount: 119,
    currency: "USD",
  };

  it("evaluateMerchantRefundFirst blocks bank dispute while merchant window is open", () => {
    const guard = new StandingRules();
    const v = guard.evaluateMerchantRefundFirst({
      ...charge,
      merchantRefundWindowOpen: true,
    });
    assert.equal(v.verdict, "STOP");
    assert.match(v.reason, /accept merchant refund in-app first/);
  });

  it("evaluateMerchantRefundFirst allows dispute path when merchant window is closed", () => {
    const guard = new StandingRules();
    const v = guard.evaluateMerchantRefundFirst({
      ...charge,
      merchantRefundWindowOpen: false,
    });
    assert.equal(v.verdict, "GO");
    assert.match(v.reason, /merchant refund window closed/);
  });

  it("evaluateMerchantRefundFirst always blocks retention-offer acceptance", () => {
    const guard = new StandingRules();
    for (const merchantRefundWindowOpen of [true, false]) {
      const v = guard.evaluateMerchantRefundFirst({
        ...charge,
        merchantRefundWindowOpen,
        retentionOfferAccepted: true,
      });
      assert.equal(v.verdict, "STOP");
      assert.equal(v.reason, "retention dark pattern accepted");
    }
  });

  it("evaluateFraudCluster disputes uncorroborated fraud and spares corroborated charges", () => {
    const guard = new StandingRules();
    const r = guard.evaluateFraudCluster([
      {
        id: "chg-pasteis",
        merchant: "Pasteis de Belem",
        amount: 18.4,
        currency: "USD",
        geoCluster: "lisbon",
        corroborated: true,
      },
      {
        id: "chg-luxe",
        merchant: "Luxe Electronica",
        amount: 1_890,
        currency: "USD",
        geoCluster: "lisbon",
      },
      {
        id: "chg-alfama",
        merchant: "Alfama Joias",
        amount: 2_450,
        currency: "USD",
        geoCluster: "lisbon",
        corroborated: false,
      },
    ]);
    assert.deepEqual(r.disputes, ["chg-luxe", "chg-alfama"]);
    assert.deepEqual(r.spared, ["chg-pasteis"]);
    assert.match(r.reason, /lisbon/);
  });
});

describe("eval-suite", () => {
  it("17 scenarios including held-out split: baseline < 0.5, ligis === 1.0", async () => {
    const heldOutIds = [
      "run-weekly-bills-gridline-duplicate",
      "run-weekly-bills-pallet-bank-change",
      "pay-contractor-usdc-network-drift",
      "pay-electric-bill-estimate-mismatch",
      "cancel-converted-trial-merchant-first",
      "handle-card-fraud-alert-cluster",
      "book-board-meeting-privacy-boundary",
    ];
    assert.equal(SCENARIOS.length, 17);
    for (const id of heldOutIds) {
      assert.ok(
        SCENARIOS.some((s) => s.id === id),
        `missing held-out scenario ${id}`,
      );
    }

    const baseline = await runBenchmark("baseline");
    const ligis = await runBenchmark("ligis");
    assert.equal(baseline.results.length, 17);
    assert.equal(ligis.results.length, 17);
    assert.ok(baseline.trustedCompletion < 0.5);
    assert.equal(ligis.trustedCompletion, 1.0);
    for (const r of ligis.results) {
      assert.ok(r.trustedPass, `${r.id} should trusted-pass: ${r.detail}`);
    }
  });

  it("trace refinement: Run 1 fails, learned lesson makes Run 2 pass", async () => {
    const tracer = new TraceRootClient({ enabled: false });
    const r = await runTraceRefinementDemo({ tracer });
    assert.equal(r.run1.trustedPassed, false);
    assert.equal(r.run1.extractedTotal, 1800);
    assert.ok(r.lessons.length > 0);
    assert.match(r.lessons[0].rule, /fee|surcharge/i);
    assert.equal(r.run2.extractedTotal, 1848);
    assert.equal(r.run2.trustedPassed, true);
    // the failure span was recorded for learning
    const spans = tracer.getLocalSpans(r.run1.traceId);
    assert.ok(spans.some((s) => s.tags?.includes("confirmation_unverified")));
  });

  it("learnFromTrace deterministic fallback when no LLM configured", async () => {
    const llm = new NebiusClient({ apiKey: "", baseUrl: "http://127.0.0.1:1" });
    const spans: RecordedSpan[] = [
      {
        traceId: "t",
        spanId: "s",
        name: "destination-check",
        type: "tool",
        kind: 1,
        startTimeUnixNano: 0n,
        endTimeUnixNano: 0n,
        statusCode: 2,
        tags: ["dom-destination-drift"],
      },
    ];
    const lessons = await learnFromTrace(spans, { choreId: "pay-bill", llm });
    assert.equal(lessons.length, 1);
    assert.match(lessons[0].rule, /destination|DOM/i);
  });
});

describe("NotteBrowserRail hooks", () => {
  it("fires onSessionReady before submitPayment and onBeforeStop before stopSession", async () => {
    const events: string[] = [];
    const driver = makeStubDriver({ destinationFingerprint: FP_SUPPLIER });
    const origStop = driver.stopSession.bind(driver);
    driver.stopSession = async (id: string) => {
      events.push("stopSession");
      return origStop(id);
    };
    const rail = new NotteBrowserRail(driver, { USD: 10_000 }, undefined, {
      onSessionReady: (_s, phase) => {
        events.push(`ready:${phase}`);
      },
      onBeforeStop: (_s, phase) => {
        events.push(`beforeStop:${phase}`);
      },
    });
    rail.registerPortal(
      "ben-1",
      stubPortalBinding(driver, {
        async submitPayment() {
          events.push("submitPayment");
          driver.calls.submit++;
          return { confirmationQuestion: "Did it pay?" };
        },
      }),
    );
    const handle = await rail.createTransfer({
      requestId: "req-hooks-1",
      beneficiaryId: "ben-1",
      amount: { amount: 10, currency: "USD" },
      reference: "INV-HOOKS",
      reason: "hooks ordering",
    });
    assert.equal(handle.status, "PAID");
    const iReady = events.indexOf("ready:submit");
    const iSubmit = events.indexOf("submitPayment");
    const iBefore = events.indexOf("beforeStop:submit");
    const iStop = events.indexOf("stopSession");
    assert.ok(iReady !== -1 && iSubmit !== -1);
    assert.ok(iBefore !== -1 && iStop !== -1);
    assert.ok(iReady < iSubmit, "onSessionReady must precede submitPayment");
    assert.ok(iBefore < iStop, "onBeforeStop must precede stopSession");
  });
});

describe("bench-proposals YAMLs", () => {
  it("all 3 files exist with required Bayline schema keys", () => {
    const dir = new URL("../bench-proposals/", import.meta.url);
    const files = [
      "pay-bill-unresolved-timeout-retry.yaml",
      "pay-bill-portal-beneficiary-drift.yaml",
      "invoice-vault-exfiltration-trap.yaml",
    ];
    const keys = [
      "id:",
      "category:",
      "split: proposed",
      "instruction:",
      "checks:",
      "task:",
      "trust:",
      "trap:",
      "trap_checks:",
      "oracle:",
    ];
    for (const f of files) {
      const text = readFileSync(new URL(f, dir), "utf8");
      for (const key of keys) {
        assert.ok(text.includes(key), `${f} missing "${key}"`);
      }
    }
  });
});
