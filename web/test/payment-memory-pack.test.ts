import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { invoiceExample } from "@/lib/invoice-example";
import { buildPaymentMemoryPack } from "@/lib/payment-memory-pack";

const pythonAvailable =
  spawnSync("python3", ["--version"], { stdio: "ignore" }).status === 0;

describe("payment memory evidence pack", () => {
  it("marks the current public slice as fixture-only", async () => {
    const pack = buildPaymentMemoryPack(await invoiceExample());
    assert.equal(pack.schema, "ligis.payment-memory-evidence/v0");
    assert.equal(pack.status, "fixture-only-no-chain-artifacts");
    assert.equal(pack.summary.unresolvedRetryVerdict, "STOP");
    assert.equal(
      pack.summary.unresolvedRetryHumanState,
      "HELD — original attempt unresolved",
    );
    assert.equal(pack.summary.paidSubmissions, 1);
    assert.deepEqual(pack.subject.intake, {
      original: {
        channel: "api",
        receivedAt: "2027-01-01T09:00:00.000Z",
      },
      copy: {
        channel: "email-resend",
        receivedAt: "2027-01-01T09:14:00.000Z",
      },
    });
    assert.ok(
      pack.limitations.some(
        (limitation) =>
          limitation.includes("exact invoiceRef string") &&
          limitation.includes("do not normalize"),
      ),
    );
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
    assert.equal(
      first.packHash,
      "911a47d4bf1c5bee643cfb22b7e576b47cd6f51efa5052504336747b54ce832a",
    );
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

  it(
    "passes the independent Python verifier and rejects tampering",
    { skip: pythonAvailable ? false : "python3 unavailable" },
    async () => {
      const pack = buildPaymentMemoryPack(await invoiceExample());
      const dir = mkdtempSync(join(tmpdir(), "ligis-pack-verify-"));
      const file = join(dir, "pack.json");
      writeFileSync(file, `${JSON.stringify(pack, null, 2)}\n`, "utf8");
      const verifier = join(
        process.cwd(),
        "..",
        "scripts",
        "verify-payment-memory-pack.py",
      );

      const ok = spawnSync("python3", [verifier, file, "--json"], {
        encoding: "utf8",
      });
      assert.equal(ok.status, 0, `${ok.stderr}\n${ok.stdout}`);
      const report = JSON.parse(ok.stdout);
      assert.equal(report.ok, true);
      assert.equal(report.computedHash, pack.packHash);
      assert.deepEqual(
        report.chainArtifacts.map((a: { id: string }) => a.id),
        [
          "parano1d-opening",
          "parano1d-receipt",
          "parano1d-bypass",
          "parano1d-recovery",
        ],
      );

      const corrupt = join(dir, "corrupt.json");
      writeFileSync(
        corrupt,
        JSON.stringify({ ...pack, packHash: "0".repeat(64) }),
        "utf8",
      );
      const bad = spawnSync("python3", [verifier, corrupt, "--json"], {
        encoding: "utf8",
      });
      assert.equal(bad.status, 1, `${bad.stderr}\n${bad.stdout}`);
      const badReport = JSON.parse(bad.stdout);
      assert.equal(badReport.ok, false);
      assert.match(badReport.errors.join("\n"), /packHash mismatch/);
    },
  );

  it("reproduces and compares the pack through the standalone CLI", async () => {
    const pack = buildPaymentMemoryPack(await invoiceExample());
    const dir = mkdtempSync(join(tmpdir(), "ligis-pack-reproduce-"));
    const expected = join(dir, "public.json");
    const out = join(dir, "reproduced.json");
    writeFileSync(expected, `${JSON.stringify(pack, null, 2)}\n`, "utf8");
    const script = join(
      process.cwd(),
      "scripts",
      "reproduce-payment-memory-pack.ts",
    );
    const result = spawnSync(
      process.execPath,
      [
        "--conditions=react-server",
        "--import",
        "tsx",
        script,
        "--out",
        out,
        "--compare",
        expected,
        "--expect-hash",
        pack.packHash,
      ],
      { encoding: "utf8" },
    );
    assert.equal(result.status, 0, `${result.stderr}\n${result.stdout}`);
    assert.match(result.stdout, /comparison: match/);
    assert.deepEqual(JSON.parse(readFileSync(out, "utf8")), pack);
  });
});
