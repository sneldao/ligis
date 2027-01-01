import "server-only";
import {
  FixtureRail,
  MemoryLedger,
  ProcurementExecutor,
  type Decision,
  type PaymentRequest,
} from "@ligis/procurement";

/**
 * A deterministic replay of the existing procurement fixture: one order, one
 * invoice, an in-memory ledger and the simulated rail. No API, no env, no
 * persistence, no live money path — it exists so the homepage can show the
 * real controller's outputs without a wallet or terminal.
 */
export async function createInvoiceFixture() {
  const ledger = new MemoryLedger();
  let sequence = 0;
  const id = (kind: string) => `fixture-${kind}-${++sequence}`;
  const now = () => new Date(Date.UTC(2027, 0, 1, 0, 0, ++sequence));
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
  return { ledger, rail, executor, supplier, request, totals };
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

async function run(outcome: "PAID" | "FAILED") {
  const { ledger, rail, executor, supplier, request, totals } =
    await createInvoiceFixture();
  rail.failNextCreateWithTimeout();
  const first = await executor.pay(request);
  if (first.decision.verdict !== "GO" || first.attempt?.state !== "UNKNOWN")
    throw Error("Expected an ambiguous fixture transfer");
  const retry = await executor.pay(request);
  const original = await ledger.getAttempt(first.attempt.attemptId);
  if (
    !original?.transferId ||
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
  const settled = await executor.reconcile(original.attemptId);
  const checked = { ...(await totals()), state: settled.state };
  const next = await executor.pay(request);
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
  return {
    supplier: supplier.name,
    orderId: request.orderId,
    invoiceRef: request.invoiceRef,
    amount: request.amount.amount,
    pending,
    checked,
    reviewed,
    evidence: {
      first: decisionEvidence(first.decision),
      unresolvedRetry: decisionEvidence(retry.decision),
      afterSettlement: decisionEvidence(next.decision),
    },
  };
}

export async function invoiceExample() {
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
  return {
    ...paid,
    evidence: { paid: paid.evidence, failed: failed.evidence },
    failed: failed.checked,
    replacement: failed.reviewed,
  };
}

export type InvoiceExample = Awaited<ReturnType<typeof invoiceExample>>;
