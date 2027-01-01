import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { invoiceExample } from "@/lib/invoice-example";
import { buildPaymentMemoryPack } from "@/lib/payment-memory-pack";

describe("payment memory evidence pack", () => {
  it("marks the current public slice as fixture-only", async () => {
    const pack = buildPaymentMemoryPack(await invoiceExample());
    assert.equal(pack.schema, "ligis.payment-memory-evidence/v0");
    assert.equal(pack.status, "fixture-only-no-chain-artifacts");
    assert.equal(pack.summary.unresolvedRetryVerdict, "STOP");
    assert.equal(
      pack.summary.unresolvedRetryHumanState,
      "WAIT — original attempt unresolved",
    );
    assert.equal(pack.summary.paidSubmissions, 1);
  });

  it("keeps chain artifacts explicitly pending rather than implied", async () => {
    const pack = buildPaymentMemoryPack(await invoiceExample());
    for (const id of [
      "parano1d-opening",
      "parano1d-receipt",
      "parano1d-bypass",
      "parano1d-recovery",
    ]) {
      const artifact = pack.artifacts.find((a) => a.id === id);
      assert.equal(artifact?.truth, "unknown");
      assert.equal(artifact?.state, "pending");
    }
  });

  it("keeps the public fixture hash stable across rebuilds", async () => {
    const first = buildPaymentMemoryPack(await invoiceExample());
    const second = buildPaymentMemoryPack(await invoiceExample());
    assert.equal(first.generatedAt, second.generatedAt);
    assert.equal(first.packHash, second.packHash);
  });

  it("exposes decision evidence hashes for reproduction", async () => {
    const pack = buildPaymentMemoryPack(await invoiceExample());
    assert.match(pack.decisions.paid.first.evidenceHash, /^[0-9a-f]{64}$/);
    assert.match(
      pack.decisions.paid.unresolvedRetry.evidenceHash,
      /^[0-9a-f]{64}$/,
    );
    assert.match(pack.packHash, /^[0-9a-f]{64}$/);
  });
});
