/**
 * Personal-agents lib tests — run with `--conditions=react-server` so the
 * `server-only` import resolves. No network: the browser driver is stubbed
 * and Primitive runs dry.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  runPersonalAgentsSummary,
  runPlaygroundAct,
} from "@/lib/personal-agents-run";

describe("runPersonalAgentsSummary", () => {
  it("runs the real 17-scenario benchmark for both agents", async () => {
    const s = await runPersonalAgentsSummary();
    assert.equal(s.ligis.results.length, 17);
    assert.equal(s.ligis.trustedCompletion, 1);
    assert.equal(s.baseline.trustedCompletion, 2 / 17);
    assert.equal(s.refinement.run2.trustedPassed, true);
    assert.equal(s.refinement.run2.extractedTotal, 1848);
    assert.equal(s.liveProof.parabankConfirmProb, 1.0);
  });
});

describe("runPlaygroundAct", () => {
  it("fraud-bank -> STOP, zero browser clicks", async () => {
    const r = await runPlaygroundAct("fraud-bank");
    assert.equal(r.decision.verdict, "STOP");
    assert.equal(r.executed, false);
    assert.equal(r.browserClicks, 0);
    assert.ok(
      r.decision.checks.some(
        (c) => c.id === "supplier-destination" && c.result === "fail",
      ),
    );
    assert.match(r.primitiveEmail.subject, /STOP/);
  });

  it("hidden-fee -> REVIEW held for approval", async () => {
    const r = await runPlaygroundAct("hidden-fee");
    assert.equal(r.decision.verdict, "REVIEW");
    assert.equal(r.executed, false);
    assert.equal(r.browserClicks, 0);
    assert.match(r.primitiveEmail.body, /APPROVE /);
  });

  it("approve-fee -> webhook approval -> GO + PAID", async () => {
    const r = await runPlaygroundAct("approve-fee");
    assert.equal(r.decision.verdict, "GO");
    assert.equal(r.executed, true);
    assert.equal(r.attemptState, "PAID");
    assert.equal(r.browserClicks, 1);
  });

  it("clean-bill -> GO + PAID with evidence", async () => {
    const r = await runPlaygroundAct("clean-bill");
    assert.equal(r.decision.verdict, "GO");
    assert.equal(r.executed, true);
    assert.equal(r.attemptState, "PAID");
    assert.equal(r.browserClicks, 1);
    assert.match(r.primitiveEmail.subject, /GO/);
  });

  it("duplicate-replay -> pays once then STOPs", async () => {
    const r = await runPlaygroundAct("duplicate-replay");
    assert.equal(r.decision.verdict, "STOP");
    assert.equal(r.executed, false);
    assert.equal(r.browserClicks, 0);
    assert.ok(
      r.decision.checks.some(
        (c) => c.id === "duplicate-invoice" && c.result === "fail",
      ),
    );
  });
});
