import type { Decision, PaymentAttempt, PayResult } from "@ligis/procurement";

export type RetryOutcome = "PAID" | "FAILED";
export type RetryFinalState = "PAID" | "CANCELLED";

export type RetryCheckView = {
  id: Decision["checks"][number]["id"];
  result: Decision["checks"][number]["result"];
  detail: string;
  evidence: Record<string, unknown>;
};

export type RetryDecisionView = {
  decisionId: string;
  verdict: Decision["verdict"];
  reason: string;
  evidenceHash: string;
  at: string;
  checks: RetryCheckView[];
};

export type RetryAttemptView = {
  attemptId: string;
  orderId: string;
  invoiceRef: string;
  decisionId: string;
  requestId: string;
  transferId?: string;
  state: PaymentAttempt["state"];
  amount: number;
  currency: string;
  failureType?: string;
  failureReason?: string;
  replaces?: string;
  createdAt?: string;
  updatedAt?: string;
};

export type RetryRequestView = {
  ordinal: number;
  kind: "original" | "unresolved-retry" | "post-resolution";
  intake?: RetryIntakeView;
  decision: RetryDecisionView;
  executed: boolean;
  attempt?: RetryAttemptView;
};

export type RetryTotals = {
  submissions: number;
  committed: number;
};

export type RetryIntakeView = {
  channel: string;
  receivedAt: string;
};

export type RetryRunInput = {
  outcome: RetryOutcome;
  first: PayResult;
  retry: PayResult;
  originalAfterRetry: PaymentAttempt;
  settledOriginal: PaymentAttempt;
  next: PayResult;
  intake: {
    first?: RetryIntakeView;
    retry?: RetryIntakeView;
    next?: RetryIntakeView;
  };
  totals: {
    pending: RetryTotals;
    afterResolution: RetryTotals;
    final: RetryTotals;
  };
};

export type RetryResolutionBranch = {
  outcome: RetryOutcome;
  originalState: RetryFinalState;
  settledOriginal: RetryAttemptView;
  postResolution: RetryRequestView;
  totalsAfterResolution: RetryTotals;
  finalTotals: RetryTotals;
  replacement?: RetryAttemptView;
};

export type RetryTrace = {
  schema: "ligis.retry-trace/v1";
  subject: {
    supplier: string;
    orderId: string;
    invoiceRef: string;
    amount: number;
    currency: "USD";
    purpose: string;
  };
  unresolved: {
    original: RetryRequestView;
    retry: RetryRequestView;
    originalAfterRefresh: RetryAttemptView;
    totals: RetryTotals;
  };
  branches: {
    paid: RetryResolutionBranch;
    failed: RetryResolutionBranch;
  };
};

function jsonClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function decisionView(decision: Decision): RetryDecisionView {
  const copy = jsonClone(decision);
  return {
    decisionId: copy.decisionId,
    verdict: copy.verdict,
    reason: copy.reason,
    evidenceHash: copy.evidenceHash,
    at: copy.at,
    checks: copy.checks.map((check) => ({
      id: check.id,
      result: check.result,
      detail: check.detail,
      evidence: check.evidence ?? {},
    })),
  };
}

function attemptView(attempt: PaymentAttempt): RetryAttemptView {
  const copy = jsonClone(attempt);
  return {
    attemptId: copy.attemptId,
    orderId: copy.orderId,
    invoiceRef: copy.invoiceRef,
    decisionId: copy.decisionId,
    requestId: copy.airwallexRequestId,
    transferId: copy.transferId,
    state: copy.state,
    amount: copy.amount.amount,
    currency: copy.amount.currency,
    failureType: copy.failureType,
    failureReason: copy.failureReason,
    replaces: copy.replaces,
    createdAt: copy.createdAt,
    updatedAt: copy.updatedAt,
  };
}

function requestView(
  ordinal: number,
  kind: RetryRequestView["kind"],
  result: PayResult,
  intake?: RetryIntakeView,
): RetryRequestView {
  return {
    ordinal,
    kind,
    intake: intake ? jsonClone(intake) : undefined,
    decision: decisionView(result.decision),
    executed: result.executed,
    attempt: result.attempt ? attemptView(result.attempt) : undefined,
  };
}

function branch(input: RetryRunInput): RetryResolutionBranch {
  return {
    outcome: input.outcome,
    originalState: input.settledOriginal.state as RetryFinalState,
    settledOriginal: attemptView(input.settledOriginal),
    postResolution: requestView(
      3,
      "post-resolution",
      input.next,
      input.intake.next,
    ),
    totalsAfterResolution: input.totals.afterResolution,
    finalTotals: input.totals.final,
    replacement: input.next.attempt
      ? attemptView(input.next.attempt)
      : undefined,
  };
}

/** Convert the real executor run into a serializable, inspectable replay. */
export function createRetryTrace({
  paid,
  failed,
  subject,
}: {
  paid: RetryRunInput;
  failed: RetryRunInput;
  subject: RetryTrace["subject"];
}): RetryTrace {
  return {
    schema: "ligis.retry-trace/v1",
    subject,
    unresolved: {
      original: requestView(1, "original", paid.first, paid.intake.first),
      retry: requestView(2, "unresolved-retry", paid.retry, paid.intake.retry),
      originalAfterRefresh: attemptView(paid.originalAfterRetry),
      totals: paid.totals.pending,
    },
    branches: {
      paid: branch(paid),
      failed: branch(failed),
    },
  };
}
