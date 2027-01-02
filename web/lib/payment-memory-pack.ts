import "server-only";
import { createHash } from "node:crypto";
import type { InvoiceExample } from "./invoice-example";

export type EvidenceTruth =
  | "chain-verified"
  | "hash-consistent"
  | "operator-attested"
  | "unverified"
  | "unknown";

export type EvidenceArtifact = {
  id: string;
  title: string;
  truth: EvidenceTruth;
  state: "present" | "pending" | "not-applicable";
  summary: string;
};

function canonical(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`).join(",")}}`;
}

function sha256Canonical(value: unknown): string {
  return createHash("sha256").update(canonical(value), "utf8").digest("hex");
}

/**
 * Public evidence-pack schema for the BEYONDQUANTUM payment-memory slice.
 *
 * v0 is deliberately explicit about its limits: the current invoice replay is
 * a controller fixture, not a Parano1d transaction. The chain slots are present
 * so the same surface can be filled with opening/funding/call/receipt artifacts
 * without changing the meaning of the Ligis-side evidence.
 */
export function buildPaymentMemoryPack(example: InvoiceExample) {
  const artifacts: EvidenceArtifact[] = [
    {
      id: "order-evidence-lock",
      title: "Order and invoice terms",
      truth: "operator-attested",
      state: "present",
      summary:
        "PO-104 and INV-42 are bound to one supplier, amount, destination fingerprint and zero price tolerance. The original is recorded as an API intake at 09:00 UTC; the second copy as an email resend at 09:14 UTC.",
    },
    {
      id: "payment-memory",
      title: "Attempt memory",
      truth: "operator-attested",
      state: "present",
      summary:
        "The same invoice stays blocked while the original transfer is unresolved; after PAID it stays blocked as a duplicate.",
    },
    {
      id: "replacement-chain",
      title: "Failure/replacement branch",
      truth: "operator-attested",
      state: "present",
      summary:
        "Only a decisive failure releases the commitment; the replacement links back to the failed attempt.",
    },
    {
      id: "adapter-rail-mock",
      title: "Mocked Parano1d rail integration",
      truth: "operator-attested",
      state: "present",
      summary:
        "Local tests drive the procurement executor through a preview-bound object-call rail: one request id submits once, retries stop, and only a verified canonical receipt becomes PAID.",
    },
    {
      id: "adapter-live-rpc-probe",
      title: "Live node schema probe",
      truth: "operator-attested",
      state: "present",
      summary:
        "A synced v2.1.0 mainnet node accepted the adapter createObject schema at height 446709; the opening stayed unfunded and the only preview was a read-only rejection.",
    },
    {
      id: "rehearsal-runner",
      title: "Scripted lifecycle rehearsal",
      truth: "operator-attested",
      state: "present",
      summary:
        "The local runner can prepare, fund, pay, verify, bypass-preview and recover a period-budget object through persisted artifacts; it has only fake-RPC and mock coverage, not a funded network run.",
    },
    {
      id: "parano1d-opening",
      title: "Parano1d mandate opening",
      truth: "unknown",
      state: "pending",
      summary:
        "No allowance or period-budget object has been funded for this public slice yet.",
    },
    {
      id: "parano1d-receipt",
      title: "Parano1d call receipt",
      truth: "unknown",
      state: "pending",
      summary:
        "No chain receipt exists yet. When present it will prove chain-side execution, not invoice semantics.",
    },
    {
      id: "parano1d-bypass",
      title: "Direct bypass outcome",
      truth: "unknown",
      state: "pending",
      summary:
        "The hard-boundary rehearsal has not run. A local preview refusal, submission outcome and confirmed outcome are different evidence classes.",
    },
    {
      id: "parano1d-recovery",
      title: "Recovery path",
      truth: "unknown",
      state: "pending",
      summary: "No recovery transaction has been attempted or verified.",
    },
  ];

  const generatedAt = [
    example.evidence.paid.first.at,
    example.evidence.paid.unresolvedRetry.at,
    example.evidence.paid.afterSettlement.at,
    example.evidence.failed.first.at,
    example.evidence.failed.unresolvedRetry.at,
    example.evidence.failed.afterSettlement.at,
  ]
    .sort()
    .at(-1);
  const body = {
    schema: "ligis.payment-memory-evidence/v0",
    generatedBy: "ligis-web deterministic fixture replay",
    generatedAt,
    status: "fixture-only-no-chain-artifacts",
    subject: {
      supplier: example.supplier,
      orderId: example.orderId,
      invoiceRef: example.invoiceRef,
      amount: example.amount,
      currency: "USD",
      intake: example.intake,
    },
    summary: {
      firstVerdict: example.evidence.paid.first.verdict,
      unresolvedRetryVerdict: example.evidence.paid.unresolvedRetry.verdict,
      unresolvedRetryHumanState: "HELD — original attempt unresolved",
      paidDuplicateVerdict: example.evidence.paid.afterSettlement.verdict,
      paidSubmissions: example.reviewed.submissions,
      failureState: example.failed.state,
      replacementVerdict: example.evidence.failed.afterSettlement.verdict,
      replacementLinked: example.replacement.linked,
      replacementSubmissions: example.replacement.submissions,
    },
    decisions: example.evidence,
    totals: {
      pending: example.pending,
      paid: example.reviewed,
      failedOriginal: example.failed,
      replacement: example.replacement,
    },
    artifacts,
    truthLabels: {
      "chain-verified":
        "independently verified against chain consensus or a chain receipt",
      "hash-consistent":
        "the published bundle is internally hash-consistent; not a chain fact by itself",
      "operator-attested":
        "produced by the Ligis operator or fixture and not independently verified",
      unverified: "available to inspect, but not yet checked by the reader",
      unknown: "missing, unavailable or not yet produced",
    },
    limitations: [
      "This pack currently contains no Parano1d transaction, opening, call, receipt or recovery artifact.",
      "The payment rail is simulated; invoice memory is real controller behavior but not live settlement.",
      "A receipt would prove chain-side execution. It would not prove invoice semantics, supplier evidence or business approval.",
      "generatedAt is the deterministic replay clock's final decision time, not the wall-clock time of this HTTP response; that keeps the public fixture hash stable.",
      "Decision ids and evidence hashes are deterministic artifacts of the replay. Treat them as operator evidence until independently reproduced.",
      "Intake channel and arrival time describe how each invoice copy arrived. They do not normalize invoice references; matching still uses the exact invoiceRef string.",
    ],
  } as const;

  return {
    ...body,
    packHash: sha256Canonical(body),
  };
}

export type PaymentMemoryPack = ReturnType<typeof buildPaymentMemoryPack>;
