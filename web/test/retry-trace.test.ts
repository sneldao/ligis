import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { retryExperimentData } from "@/lib/invoice-example";

describe("controller-backed retry trace", () => {
  it("preserves the real decision evidence and every check for the desk", async () => {
    const { example, trace } = await retryExperimentData();
    assert.equal(trace.schema, "ligis.retry-trace/v1");
    assert.equal(
      trace.unresolved.original.decision.evidenceHash,
      example.evidence.paid.first.evidenceHash,
    );
    assert.equal(
      trace.unresolved.retry.decision.evidenceHash,
      example.evidence.paid.unresolvedRetry.evidenceHash,
    );
    assert.equal(trace.unresolved.original.decision.checks.length, 11);
    assert.equal(trace.unresolved.retry.decision.checks.length, 11);
    assert.deepEqual(trace.unresolved.original.intake, {
      channel: "api",
      receivedAt: "2027-01-01T09:00:00.000Z",
    });
    assert.deepEqual(trace.unresolved.retry.intake, {
      channel: "email-resend",
      receivedAt: "2027-01-01T09:14:00.000Z",
    });
    assert.deepEqual(
      trace.unresolved.retry.decision.checks.map((check) => check.id),
      [
        "order",
        "expiry",
        "currency",
        "supplier-destination",
        "supplier-identity",
        "price",
        "approval",
        "duplicate-invoice",
        "prior-attempt",
        "order-cumulative",
        "mandate",
      ],
    );
  });

  it("shows why the unresolved retry cannot become a second submission", async () => {
    const { trace } = await retryExperimentData();
    const retry = trace.unresolved.retry;
    const cause = retry.decision.checks.find(
      (check) => check.id === "prior-attempt",
    );
    assert.equal(retry.decision.verdict, "STOP");
    assert.equal(retry.executed, false);
    assert.equal(retry.attempt, undefined);
    assert.equal(cause?.result, "fail");
    assert.equal(
      cause?.detail,
      "prior attempt unresolved; reconcile before retrying",
    );
    assert.deepEqual(cause?.evidence.attemptIds, [
      trace.unresolved.original.attempt?.attemptId,
    ]);
    assert.equal(trace.unresolved.original.attempt?.state, "UNKNOWN");
    assert.equal(trace.unresolved.originalAfterRefresh.state, "IN_FLIGHT");
    assert.equal(trace.unresolved.totals.submissions, 1);
    assert.equal(trace.unresolved.totals.committed, 1200);
  });

  it("keeps the paid branch closed as a duplicate without another transfer", async () => {
    const { trace } = await retryExperimentData();
    const branch = trace.branches.paid;
    const duplicate = branch.postResolution.decision.checks.find(
      (check) => check.id === "duplicate-invoice",
    );
    assert.equal(branch.originalState, "PAID");
    assert.equal(branch.postResolution.decision.verdict, "STOP");
    assert.equal(branch.postResolution.executed, false);
    assert.equal(branch.postResolution.attempt, undefined);
    assert.equal(duplicate?.result, "fail");
    assert.match(duplicate?.detail ?? "", /already paid/);
    assert.equal(branch.finalTotals.submissions, 1);
    assert.equal(branch.finalTotals.committed, 1200);
  });

  it("links exactly one replacement after decisive failure", async () => {
    const { trace } = await retryExperimentData();
    const branch = trace.branches.failed;
    const prior = branch.postResolution.decision.checks.find(
      (check) => check.id === "prior-attempt",
    );
    assert.equal(branch.originalState, "CANCELLED");
    assert.equal(branch.totalsAfterResolution.committed, 0);
    assert.equal(branch.postResolution.decision.verdict, "GO");
    assert.equal(branch.postResolution.executed, true);
    assert.equal(branch.postResolution.intake?.channel, "email-resend");
    assert.equal(prior?.result, "pass");
    assert.equal(prior?.evidence.replaces, branch.settledOriginal.attemptId);
    assert.equal(
      branch.replacement?.replaces,
      branch.settledOriginal.attemptId,
    );
    assert.equal(branch.replacement?.state, "IN_FLIGHT");
    assert.equal(branch.finalTotals.submissions, 2);
    assert.equal(branch.finalTotals.committed, 1200);
  });

  it("is deterministic across independent replays", async () => {
    const [first, second] = await Promise.all([
      retryExperimentData(),
      retryExperimentData(),
    ]);
    assert.deepEqual(first.trace, second.trace);
  });
});
