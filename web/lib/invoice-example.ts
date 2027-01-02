import "server-only";
import {
  FixtureRail,
  MemoryLedger,
  ProcurementExecutor,
  type Decision,
  type PaymentRequest,
} from "@ligis/procurement";
import {
  createRetryTrace,
  type RetryRunInput,
  type RetryTrace,
} from "./retry-trace";

/**
 * A deterministic replay of the existing procurement fixture: one order, one
 * invoice, an in-memory ledger and the simulated rail. No API, no env, no
 * persistence, no live money path — it exists so the homepage can show the
 * real controller's outputs without a wallet or terminal.
 */
export async function createInvoiceFixture() {
  const ledger = new MemoryLedger();
  let sequence = 0;
  let currentTime = Date.UTC(2027, 0, 1, 9, 0, 1);
  const id = (kind: string) => `fixture-${kind}-${++sequence}`;
  const now = () => new Date(currentTime);
  const setTime = (iso: string) => {
    currentTime = Date.parse(iso);
  };
  const rail = new FixtureRail({ USD: 5000 }, id);
  const executor = new ProcurementExecutor({ ledger, rail, now, id });
  const supplier = {
    supplierId: "sample",
    name: "Northwind Data",
    beneficiaryId: "sample-payee",
    destinationFingerprint: "sample-destination",
  };
  const request: PaymentRequest = {
    orderId: "PO-104",
    invoiceRef: "INV-42",
    agentId: "sample-agent",
    amount: { amount: 1200, currency: "USD" },
    destination: {
      beneficiaryId: supplier.beneficiaryId,
      fingerprint: supplier.destinationFingerprint,
    },
    intake: {
      channel: "api",
      receivedAt: "2027-01-01T09:00:00.000Z",
    },
  };
  const retryRequest: PaymentRequest = {
    ...request,
    intake: {
      channel: "email-resend",
      receivedAt: "2027-01-01T09:14:00.000Z",
    },
  };
  rail.registerBeneficiary(
    supplier.beneficiaryId,
    supplier.destinationFingerprint,
  );
  await ledger.putOrder({
    orderId: request.orderId,
    supplier,
    authorized: request.amount,
    priceTolerancePct: 0,
    purpose: "Market data feed",
    expiresAt: "2099-01-01T00:00:00Z",
    mandateId: "sample-budget",
  });
  await ledger.putMandate({
    mandateId: "sample-budget",
    agentId: request.agentId,
    budget: { amount: 5000, currency: "USD" },
    committed: 0,
  });
  const totals = async () => ({
    submissions: rail.createCalls,
    committed: (await ledger.getMandate("sample-budget"))!.committed,
  });
  return {
    ledger,
    rail,
    executor,
    supplier,
    request,
    retryRequest,
    setTime,
    totals,
  };
}

function decisionEvidence(decision: Decision) {
  return {
    decisionId: decision.decisionId,
    verdict: decision.verdict,
    reason: decision.reason,
    evidenceHash: decision.evidenceHash,
    at: decision.at,
  };
}

function snapshot<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

async function run(outcome: "PAID" | "FAILED") {
  const {
    ledger,
    rail,
    executor,
    supplier,
    request,
    retryRequest,
    setTime,
    totals,
  } = await createInvoiceFixture();
  rail.failNextCreateWithTimeout();
  const first = await executor.pay(request);
  if (first.decision.verdict !== "GO" || first.attempt?.state !== "UNKNOWN")
    throw Error("Expected an ambiguous fixture transfer");
  const firstSnapshot = snapshot(first);
  setTime("2027-01-01T09:14:00.000Z");
  const retry = await executor.pay(retryRequest);
  const original = await ledger.getAttempt(first.attempt.attemptId);
  if (!original) throw Error("Expected the original fixture attempt");
  const originalAfterRetry = snapshot(original);
  if (
    !original.transferId ||
    original.state !== "IN_FLIGHT" ||
    retry.decision.verdict !== "STOP" ||
    !retry.decision.checks.some(
      (c) => c.id === "prior-attempt" && c.result === "fail",
    ) ||
    rail.createCalls !== 1
  )
    throw Error("Expected one unresolved fixture transfer");
  const pending = {
    ...(await totals()),
    first: first.decision.verdict,
    retry: retry.decision.verdict,
  };
  await rail.transition(original.transferId, "SENT");
  await rail.transition(original.transferId, outcome);
  setTime("2027-01-01T09:20:00.000Z");
  const settled = await executor.reconcile(original.attemptId);
  const settledOriginal = snapshot(settled);
  const checked = { ...(await totals()), state: settled.state };
  setTime("2027-01-01T09:21:00.000Z");
  const next = await executor.pay(retryRequest);
  if (outcome === "FAILED" && next.attempt?.state !== "IN_FLIGHT")
    throw Error("Expected a replacement awaiting confirmation");
  if (
    outcome === "PAID" &&
    !next.decision.checks.some(
      (c) => c.id === "duplicate-invoice" && c.result === "fail",
    )
  )
    throw Error("Expected the paid invoice to stay blocked");
  const reviewed = {
    ...(await totals()),
    verdict: next.decision.verdict,
    linked: next.attempt?.replaces === original.attemptId,
  };
  const raw: RetryRunInput = {
    outcome,
    first: firstSnapshot,
    retry: snapshot(retry),
    originalAfterRetry,
    settledOriginal,
    next: snapshot(next),
    intake: {
      first: request.intake,
      retry: retryRequest.intake,
      next: retryRequest.intake,
    },
    totals: {
      pending: {
        submissions: pending.submissions,
        committed: pending.committed,
      },
      afterResolution: {
        submissions: checked.submissions,
        committed: checked.committed,
      },
      final: {
        submissions: reviewed.submissions,
        committed: reviewed.committed,
      },
    },
  };
  return {
    supplier: supplier.name,
    orderId: request.orderId,
    invoiceRef: request.invoiceRef,
    amount: request.amount.amount,
    intake: {
      original: request.intake!,
      copy: retryRequest.intake!,
    },
    pending,
    checked,
    reviewed,
    evidence: {
      first: decisionEvidence(first.decision),
      unresolvedRetry: decisionEvidence(retry.decision),
      afterSettlement: decisionEvidence(next.decision),
    },
    raw,
  };
}

async function runBoth() {
  const [paid, failed] = await Promise.all([run("PAID"), run("FAILED")]);
  if (
    paid.checked.state !== "PAID" ||
    paid.reviewed.verdict !== "STOP" ||
    paid.reviewed.submissions !== 1 ||
    failed.checked.state !== "CANCELLED" ||
    failed.checked.committed !== 0 ||
    failed.reviewed.verdict !== "GO" ||
    !failed.reviewed.linked ||
    failed.reviewed.submissions !== 2
  )
    throw Error("Unexpected fixture outcome");
  return { paid, failed };
}

function summarizeRuns({ paid, failed }: Awaited<ReturnType<typeof runBoth>>) {
  const { raw: _paidRaw, ...paidSummary } = paid;
  return {
    ...paidSummary,
    evidence: { paid: paid.evidence, failed: failed.evidence },
    failed: failed.checked,
    replacement: failed.reviewed,
  };
}

export async function invoiceExample() {
  return summarizeRuns(await runBoth());
}

/** Public example plus the full check-level replay used by the retry desk. */
export async function retryExperimentData(): Promise<{
  example: InvoiceExample;
  trace: RetryTrace;
}> {
  const runs = await runBoth();
  const { paid, failed } = runs;
  return {
    example: summarizeRuns(runs),
    trace: createRetryTrace({
      paid: paid.raw,
      failed: failed.raw,
      subject: {
        supplier: paid.supplier,
        orderId: paid.orderId,
        invoiceRef: paid.invoiceRef,
        amount: paid.amount,
        currency: "USD",
        purpose: "Market data feed",
      },
    }),
  };
}

export type InvoiceExample = Awaited<ReturnType<typeof invoiceExample>>;
