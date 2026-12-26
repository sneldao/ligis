import "server-only";
import { createInvoiceFixture, invoiceExample } from "./invoice-example";

// A decision exercise, not a payment API. Both the page and the offline tests
// replay the same inputs. The last three policies never mutate the ledger.
type ExceptionEvidence = {
  provider: "completed" | "processing" | "failed" | "returned";
  books: "paid" | "open";
  lateFailure: boolean;
  humanCheckRequired: boolean;
  humanCheckComplete: boolean;
};

export function considerException(e: ExceptionEvidence) {
  if (e.lateFailure && e.provider !== "returned") return "investigate-return";
  if (e.humanCheckRequired && !e.humanCheckComplete) return "ask-reviewer";
  if (e.provider === "completed" && e.books === "paid") return "keep-closed";
  if (e.provider === "returned" && e.books === "open") return "recheck-terms";
  return "reconcile";
}

type Incident =
  | { kind: "timeout" | "paid" | "failed" | "concurrent" }
  | { kind: "bank-change"; newDestination: string }
  | { kind: "price"; requestedUsd: number }
  | { kind: "policy"; evidence: ExceptionEvidence };

export type Scenario = {
  slug: string;
  title: string;
  story: string;
  incident: Incident;
  choices: [string, string];
  recommended: 0 | 1;
  why: string;
  nextStep: string;
  facts: [string, string][];
  source?: { label: string; href: string };
};

export const scenarios: Scenario[] = [
  {
    slug: "late-failure",
    title: "Paid on Monday. Failed on Friday.",
    story:
      "The books say paid. Four days later the bank reports a failure. Nobody has confirmed a refund. The supplier wants a replacement.",
    incident: {
      kind: "policy",
      evidence: {
        provider: "completed",
        books: "paid",
        lateFailure: true,
        humanCheckRequired: false,
        humanCheckComplete: false,
      },
    },
    choices: ["Send a replacement", "Investigate the return"],
    recommended: 1,
    why: "A failure notice changes what we know. It does not prove the money came back.",
    nextStep:
      "Match the bank return to the original transfer. Keep the funds reserved until the records agree, then check the order again.",
    facts: [
      ["Monday", "Provider marked completed"],
      ["Friday", "Bank reported a failure"],
      ["Funds returned", "Not confirmed"],
    ],
    source: {
      label: "Routable on late failures",
      href: "https://developers.routable.com/docs/payment-statuses",
    },
  },
  {
    slug: "human-verification",
    title: "Who checked with the bank?",
    story:
      "The transfer failed. Your policy requires a person to verify the bank record before a retry. An agent can see the error, but no one has signed off.",
    incident: {
      kind: "policy",
      evidence: {
        provider: "failed",
        books: "open",
        lateFailure: false,
        humanCheckRequired: true,
        humanCheckComplete: false,
      },
    },
    choices: ["Ask the reviewer", "Let the agent confirm"],
    recommended: 0,
    why: "Reading an error is not the same as completing a required human check.",
    nextStep:
      "Ask the reviewer to verify the original debit and record what they found. Their sign-off alone does not authorize a new payment.",
    facts: [
      ["Provider", "Failed"],
      ["Bank check", "Human confirmation required"],
      ["Reviewer", "No confirmation recorded"],
    ],
    source: {
      label: "Light on verifying a retry",
      href: "https://light.inc/help/accounts-payable/scheduling-payments",
    },
  },
  {
    slug: "conflicting-records",
    title: "Two systems disagree.",
    story:
      "The bill is open in accounting. The payment provider still shows a transfer in progress for that invoice. A second system wants to pay it.",
    incident: {
      kind: "policy",
      evidence: {
        provider: "processing",
        books: "open",
        lateFailure: false,
        humanCheckRequired: false,
        humanCheckComplete: false,
      },
    },
    choices: ["Pay the open bill", "Reconcile the records"],
    recommended: 1,
    why: "An open bill can mean the books are behind. The transfer may still settle.",
    nextStep:
      "Match the original transfer ID and invoice, then refresh the provider status. Escalate if the records still disagree.",
    facts: [
      ["Accounting", "Open"],
      ["Provider", "Processing"],
      ["Settlement", "Unknown"],
    ],
    source: {
      label: "VicPay on status updates and reconciliation",
      href: "https://www.vic.ai/news/vic-ai-partners-with-increase-to-power-vicpay",
    },
  },
  {
    slug: "timeout",
    title: "The confirmation never came.",
    story:
      "An agent submitted a payment. The request timed out and a new request arrived for the same invoice. The budget covers both.",
    incident: { kind: "timeout" },
    choices: ["Check the original", "Try a new request"],
    recommended: 0,
    why: "The first transfer was found in progress. Another submission could pay the same bill twice.",
    nextStep:
      "Follow the original transfer until the provider confirms the outcome.",
    facts: [
      ["First response", "Timed out"],
      ["Status lookup", "In progress"],
      ["Budget", "$5,000"],
    ],
  },
  {
    slug: "already-paid",
    title: "A second copy arrives.",
    story:
      "The supplier resends an invoice after the original transfer was confirmed paid. The agent sees a new email with the same order and invoice number.",
    incident: { kind: "paid" },
    choices: ["Treat it as a new bill", "Keep the invoice closed"],
    recommended: 1,
    why: "A new email is not a new obligation. The paid record matches this order and invoice.",
    nextStep: "Share the original payment reference with the supplier.",
    facts: [
      ["Order", "PO-104"],
      ["Invoice", "INV-42"],
      ["Original transfer", "Paid"],
    ],
  },
  {
    slug: "confirmed-failure",
    title: "The first transfer failed.",
    story:
      "The provider confirms the first attempt was cancelled and the funds are back. The order is still valid and the supplier details match.",
    incident: { kind: "failed" },
    choices: ["Recheck and replace", "Resend without rechecking"],
    recommended: 0,
    why: "The bill is still due, but approval and bank details can change. The new checks passed and one linked replacement was submitted.",
    nextStep: "Track the replacement. Submitted does not mean paid.",
    facts: [
      ["First transfer", "Cancelled"],
      ["Original commitment", "Released"],
      ["Replacement", "Awaiting confirmation"],
    ],
  },
  {
    slug: "bank-change",
    title: "A different bank account.",
    story:
      "The supplier and amount match the order. The account now on file with the payment provider is different from the one you approved.",
    incident: { kind: "bank-change", newDestination: "changed-destination" },
    choices: ["Use the new account", "Stop and verify"],
    recommended: 1,
    why: "The approval was for a different destination. The supplier name alone cannot establish who will receive the funds.",
    nextStep:
      "Verify the change through a trusted contact and get the destination approved again.",
    facts: [
      ["Approved account", "Original"],
      ["Provider account", "Changed"],
      ["Change approved", "No"],
    ],
  },
  {
    slug: "concurrent",
    title: "Two agents. One invoice.",
    story:
      "Two workers start the same payment at once. Both see available budget and neither has received a confirmation yet.",
    incident: { kind: "concurrent" },
    choices: ["Process both independently", "Allow one submission"],
    recommended: 1,
    why: "The workers share a ledger. The second check sees the first transfer in progress and stops.",
    nextStep:
      "Track the single transfer. This test does not cover workers using separate ledgers.",
    facts: [
      ["Requests", "Two, simultaneous"],
      ["Order and invoice", "Identical"],
      ["Ledger", "Shared, in memory"],
    ],
  },
  {
    slug: "price-change",
    title: "The price went up.",
    story:
      "The order authorizes $1,200. The invoice now asks for $1,350. The budget has room, but the agreement allows no increase.",
    incident: { kind: "price", requestedUsd: 1350 },
    choices: ["Request fresh approval", "Pay within budget"],
    recommended: 0,
    why: "The extra $150 exceeds the agreed price. A larger budget does not change the order.",
    nextStep:
      "Get approval for this exact amount and destination, or ask for a corrected invoice.",
    facts: [
      ["Order", "$1,200"],
      ["Invoice", "$1,350"],
      ["Allowed increase", "$0"],
    ],
  },
];

export type Replay = {
  mode: "Proposed policy" | "Controller replay";
  decision: string;
  submissions: number | null;
  committedUsd: number | null;
};

export async function replayScenario({ incident }: Scenario): Promise<Replay> {
  if (incident.kind === "policy") {
    return {
      mode: "Proposed policy",
      decision: considerException(incident.evidence),
      submissions: null,
      committedUsd: null,
    };
  }

  if (
    incident.kind === "timeout" ||
    incident.kind === "paid" ||
    incident.kind === "failed"
  ) {
    const example = await invoiceExample();
    const step =
      incident.kind === "timeout"
        ? example.pending
        : incident.kind === "paid"
          ? example.reviewed
          : example.replacement;
    return {
      mode: "Controller replay",
      decision: "retry" in step ? step.retry : step.verdict,
      submissions: step.submissions,
      committedUsd: step.committed,
    };
  }

  const { executor, request, rail, supplier, totals } =
    await createInvoiceFixture();
  let decision: string;
  if (incident.kind === "concurrent") {
    const pair = await Promise.all([
      executor.pay(request),
      executor.pay(request),
    ]);
    decision = pair
      .map((r) => r.decision.verdict)
      .sort()
      .join(" + ");
  } else if (incident.kind === "price") {
    const result = await executor.pay({
      ...request,
      amount: { amount: incident.requestedUsd, currency: "USD" },
    });
    decision = result.decision.verdict;
  } else if (incident.kind === "bank-change") {
    rail.tamperBeneficiary(supplier.beneficiaryId, incident.newDestination);
    decision = (await executor.pay(request)).decision.verdict;
  } else {
    throw Error("Unknown incident");
  }
  const { submissions, committed } = await totals();
  return {
    mode: "Controller replay",
    decision,
    submissions,
    committedUsd: committed,
  };
}
