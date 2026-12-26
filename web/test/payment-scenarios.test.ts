import assert from "node:assert/strict";
import { it } from "node:test";
import {
  considerException,
  replayScenario,
  scenarios,
} from "@/lib/payment-scenarios";

// Keep the operator's recommendation tied to the actual outcome. Null counts
// distinguish an advisory policy from a controller run with zero submissions.
const expectations = [
  ["late-failure", "Investigate the return", "investigate-return", null, null],
  ["human-verification", "Ask the reviewer", "ask-reviewer", null, null],
  ["conflicting-records", "Reconcile the records", "reconcile", null, null],
  ["timeout", "Check the original", "STOP", 1, 1200],
  ["already-paid", "Keep the invoice closed", "STOP", 1, 1200],
  ["confirmed-failure", "Recheck and replace", "GO", 2, 1200],
  ["bank-change", "Stop and verify", "STOP", 0, 0],
  ["concurrent", "Allow one submission", "GO + STOP", 1, 1200],
  ["price-change", "Request fresh approval", "REVIEW", 0, 0],
] as const;

it("covers each public scenario exactly once", () => {
  assert.deepEqual(
    scenarios.map((s) => s.slug).sort(),
    expectations.map(([slug]) => slug).sort(),
  );
});

for (const [
  slug,
  action,
  decision,
  submissions,
  committedUsd,
] of expectations) {
  it(slug, async () => {
    const entry = scenarios.find((s) => s.slug === slug)!;
    assert.equal(entry.choices[entry.recommended], action);
    assert.deepEqual(await replayScenario(entry), {
      mode: submissions === null ? "Proposed policy" : "Controller replay",
      decision,
      submissions,
      committedUsd,
    });
  });
}

it("a late notice is not proof of return, even with a human sign-off", () => {
  const evidence = {
    provider: "completed",
    books: "paid",
    lateFailure: false,
    humanCheckRequired: true,
    humanCheckComplete: true,
  } as const;
  assert.equal(considerException(evidence), "keep-closed");
  const late = { ...evidence, lateFailure: true };
  assert.equal(considerException(late), "investigate-return");
  const returned = { ...late, provider: "returned" } as const;
  assert.equal(considerException(returned), "reconcile");
  const reopened = { ...returned, books: "open" } as const;
  assert.equal(considerException(reopened), "recheck-terms");
  assert.equal(
    considerException({ ...reopened, humanCheckComplete: false }),
    "ask-reviewer",
  );
});

it("signing off cannot turn a pending or failed status into returned funds", () => {
  for (const provider of ["processing", "failed"] as const) {
    assert.equal(
      considerException({
        provider,
        books: "open",
        lateFailure: false,
        humanCheckRequired: true,
        humanCheckComplete: true,
      }),
      "reconcile",
    );
  }
});
