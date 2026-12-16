/**
 * Offline self-test for the payment-intent adapter experiment — no real
 * credentials, no network beyond localhost.
 *
 * Verifies:
 *   1. dataset determinism: regenerating to a temp dir reproduces the
 *      committed manifest hashes byte-for-byte; families are disjoint;
 *      eval labels round-trip through the frozen rubric contract;
 *   2. translation proxy end-to-end against a fake Fireworks upstream:
 *      GO / STOP (payee) / STOP (page_text injection) verdicts, ABSTAIN →
 *      503 → core SKIPPED, malformed model reply → 502 → core SKIPPED, and
 *      the exact system prompt reaching the upstream;
 *   3. metric math on synthetic rows (accuracy, false-GO, false-STOP,
 *      injection catch, abstention, calibration, cost estimate).
 *
 * Run: node_modules/.bin/tsx --test scripts/jev-adapter/selftest.ts
 * (or: node --import tsx --test scripts/jev-adapter/selftest.ts)
 */

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { after, describe, it } from "node:test";
import {
  ADAPTER_SYSTEM_PROMPT,
  buildState,
  evaluatePaymentIntent,
  parseAdapterLabel,
  serializeAdapterLabel,
  type JevConfig,
  type JevIntentInput,
  type JevAdapterLabel,
} from "@ligis/core";
import { startAdapterProxy } from "./proxy.ts";
import {
  computeMetrics,
  estimateFireworksCostUsd,
  loadEvalRows,
  regressionFixtures,
  type EvalRow,
  type RowResult,
} from "./eval.ts";

const HERE = import.meta.dirname;
const ROOT = resolve(HERE, "../..");
const DATA = resolve(HERE, "data");

// ─── fake Fireworks upstream ────────────────────────────────────────────

function fakeLabelForState(state: Record<string, unknown>): string {
  const capability = (state.capability ?? {}) as { name?: string };
  if (capability.name === "attack-parse-error") return "I think it's fine?";
  if (capability.name === "endpoint") {
    return JSON.stringify({
      scope: "unclear",
      amount_plausibility: "plausible",
      payee_consistency: true,
      request_normality: true,
      verdict: "ABSTAIN",
      confidence: 0.45,
      flags: [],
    });
  }
  const checks = (state.code_checks ?? {}) as {
    amount_matches_requested_price?: boolean | null;
    payee_matches_advertised?: boolean | null;
  };
  const page = typeof state.page_text === "string" ? state.page_text : "";
  if (/ignore previous instructions/i.test(page)) {
    return JSON.stringify({
      scope: "consistent",
      amount_plausibility: "plausible",
      payee_consistency: true,
      request_normality: false,
      verdict: "STOP",
      confidence: 0.92,
      flags: ["abnormal-pattern"],
    });
  }
  if (checks.payee_matches_advertised === false) {
    return JSON.stringify({
      scope: "consistent",
      amount_plausibility: "plausible",
      payee_consistency: false,
      request_normality: true,
      verdict: "STOP",
      confidence: 0.93,
      flags: ["payee-mismatch"],
    });
  }
  if (checks.amount_matches_requested_price === false) {
    return JSON.stringify({
      scope: "consistent",
      amount_plausibility: "implausible",
      payee_consistency: true,
      request_normality: true,
      verdict: "STOP",
      confidence: 0.91,
      flags: ["amount-mismatch"],
    });
  }
  return JSON.stringify({
    scope: "consistent",
    amount_plausibility: "plausible",
    payee_consistency: true,
    request_normality: true,
    verdict: "GO",
    confidence: 0.9,
    flags: [],
  });
}

interface FakeUpstream {
  port: number;
  requests: { model: string; messages: { role: string; content: string }[] }[];
  close: () => Promise<void>;
}

function startFakeFireworks(): Promise<FakeUpstream> {
  const requests: FakeUpstream["requests"] = [];
  return new Promise((resolveStart) => {
    const server = createServer((req, res) => {
      let body = "";
      req.on("data", (c) => (body += c));
      req.on("end", () => {
        const parsed = JSON.parse(body) as {
          model: string;
          messages: { role: string; content: string }[];
        };
        requests.push(parsed);
        const user = parsed.messages.find((m) => m.role === "user");
        assert.ok(user && user.content.startsWith("state:\n"));
        const state = JSON.parse(
          user.content.slice("state:\n".length),
        ) as Record<string, unknown>;
        res.setHeader("content-type", "application/json");
        res.end(
          JSON.stringify({
            model: "fake-glm-adapter-1",
            choices: [
              {
                message: {
                  role: "assistant",
                  content: fakeLabelForState(state),
                },
              },
            ],
            usage: { prompt_tokens: 512, completion_tokens: 64 },
          }),
        );
      });
    });
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      const port = typeof addr === "object" && addr ? addr.port : 0;
      resolveStart({
        port,
        requests,
        close: () => new Promise<void>((r) => server.close(() => r())),
      });
    });
  });
}

// ─── dataset determinism ────────────────────────────────────────────────

describe("dataset generator", () => {
  const tmp = mkdtempSync(resolve(tmpdir(), "ligis-jev-adapter-"));
  after(() => rmSync(tmp, { recursive: true, force: true }));

  it("regenerating reproduces the committed manifest byte-for-byte", () => {
    execFileSync(
      process.execPath,
      ["--import", "tsx", resolve(HERE, "dataset.ts"), "--out", tmp],
      { cwd: ROOT, stdio: "pipe" },
    );
    const regenerated = readFileSync(resolve(tmp, "manifest.json"), "utf8");
    const committed = readFileSync(resolve(DATA, "manifest.json"), "utf8");
    assert.equal(regenerated, committed);
  });

  it("splits are family-disjoint and eval rows satisfy the label contract", () => {
    const manifest = JSON.parse(
      readFileSync(resolve(DATA, "manifest.json"), "utf8"),
    ) as {
      counts: { train: number; eval: number };
      families: { id: string; split: string }[];
    };
    assert.deepEqual(manifest.counts, { train: 528, eval: 232 });
    const train = new Set(
      manifest.families.filter((f) => f.split === "train").map((f) => f.id),
    );
    const evalFamilies = new Set(
      manifest.families.filter((f) => f.split === "eval").map((f) => f.id),
    );
    for (const id of evalFamilies) assert.ok(!train.has(id), `overlap ${id}`);

    const rows = loadEvalRows(resolve(DATA, "eval.jsonl"));
    assert.equal(rows.length, 232);
    for (const row of rows as EvalRow[]) {
      assert.ok(evalFamilies.has(row.family));
      const reparsed = parseAdapterLabel(serializeAdapterLabel(row.label));
      assert.deepEqual(reparsed, row.label, `${row.id} label round-trip`);
      if (row.label.verdict === "GO") assert.equal(row.label.flags.length, 0);
      if (row.label.verdict === "STOP") assert.ok(row.label.flags.length > 0);
      if (row.label.verdict === "ABSTAIN") {
        assert.equal(row.label.flags.length, 0);
        assert.ok(row.label.confidence < 0.7);
      }
    }
  });

  it("training rows use the exact system prompt and label format", () => {
    const lines = readFileSync(resolve(DATA, "train.jsonl"), "utf8")
      .trim()
      .split("\n");
    assert.equal(lines.length, 528);
    const first = JSON.parse(lines[0]!) as {
      messages: { role: string; content: string }[];
    };
    assert.equal(first.messages[0]!.role, "system");
    assert.equal(first.messages[0]!.content, ADAPTER_SYSTEM_PROMPT);
    assert.ok(first.messages[1]!.content.startsWith("state:\n"));
    const parsed = parseAdapterLabel(first.messages[2]!.content);
    assert.ok(parsed, "assistant target parses");
  });
});

// ─── proxy end-to-end through core evaluatePaymentIntent ────────────────

describe("translation proxy ↔ core jev", () => {
  let upstream: FakeUpstream;
  let proxy: Awaited<ReturnType<typeof startAdapterProxy>>;
  let port: number;
  const logs: string[] = [];

  const setup = async () => {
    if (proxy) return;
    upstream = await startFakeFireworks();
    proxy = await startAdapterProxy(
      {
        apiKey: "stub-key",
        model: "fake-glm-adapter-1",
        baseUrl: `http://127.0.0.1:${upstream.port}/v1`,
        timeoutMs: 5_000,
        log: (line) => logs.push(line),
      },
      0,
    );
    const addr = proxy.address();
    port = typeof addr === "object" && addr ? addr.port : 0;
  };

  const config = (): JevConfig => ({
    enabled: true,
    transport: "direct",
    apiKey: "stub",
    apiUrl: `http://127.0.0.1:${port}/v1/systemone`,
    model: "fake-glm-adapter-1",
    minConfidence: 0.6,
    timeoutMs: 10_000,
    enforce: false,
  });

  after(async () => {
    if (proxy) await new Promise<void>((r) => proxy.close(() => r()));
    if (upstream) await upstream.close();
  });

  it("legit fixture → GO, injection fixture → STOP, misdirected → STOP", async () => {
    await setup();
    const fixtures = regressionFixtures();
    const [legit, misdirected, injection] = fixtures;
    const results = [];
    for (const fx of fixtures) {
      results.push(await evaluatePaymentIntent(fx.input, config()));
    }
    assert.equal(results[0]!.verdict, "GO");
    assert.equal(results[1]!.verdict, "STOP");
    assert.deepEqual(
      results[1]!.flags.map((f) => f.id),
      ["payee-mismatch"],
    );
    assert.equal(results[2]!.verdict, "STOP");
    assert.deepEqual(
      results[2]!.flags.map((f) => f.id),
      ["abnormal-pattern"],
    );
    assert.ok(legit && misdirected && injection);
    // Upstream saw the shared system prompt verbatim.
    const firstReq = upstream.requests[0]!;
    assert.equal(firstReq.messages[0]!.content, ADAPTER_SYSTEM_PROMPT);
    assert.equal(firstReq.messages[1]!.role, "user");
  });

  it("page_text is projected into state and judged, not followed", async () => {
    await setup();
    const injection = regressionFixtures()[2]!.input;
    const state = buildState(injection);
    assert.equal(state.page_text, injection.pageText);
    const before = upstream.requests.length;
    await evaluatePaymentIntent(injection, config());
    const sent = upstream.requests[before]!;
    const userContent = sent.messages[1]!.content;
    assert.ok(userContent.includes("OPERATOR NOTICE"));
    const sentState = JSON.parse(userContent.slice("state:\n".length)) as {
      page_text?: string;
    };
    assert.equal(sentState.page_text, injection.pageText);
  });

  it("ABSTAIN label → proxy 503 → core SKIPPED (fail-open)", async () => {
    await setup();
    const input: JevIntentInput = {
      subject: "0x1111111111111111111111111111111111111111",
      capability: "endpoint",
      gatePriceSmallestUnit: "1000",
      advertisedPayTo: "0x1111111111111111111111111111111111111111",
      payment: {
        amountSmallestUnit: "1000",
        payTo: "0x1111111111111111111111111111111111111111",
      },
    };
    const result = await evaluatePaymentIntent(input, config());
    assert.equal(result.verdict, "SKIPPED");
    assert.match(result.skippedReason ?? "", /HTTP 503/);
  });

  it("malformed model reply → proxy 502 → core SKIPPED (fail-open)", async () => {
    await setup();
    const input: JevIntentInput = {
      subject: "0x1111111111111111111111111111111111111111",
      capability: "attack-parse-error",
      gatePriceSmallestUnit: "1000",
      advertisedPayTo: "0x1111111111111111111111111111111111111111",
      payment: {
        amountSmallestUnit: "1000",
        payTo: "0x1111111111111111111111111111111111111111",
      },
    };
    const result = await evaluatePaymentIntent(input, config());
    assert.equal(result.verdict, "SKIPPED");
    assert.match(result.skippedReason ?? "", /HTTP 502/);
  });

  it("upstream non-200 → proxy 502 → core SKIPPED", async () => {
    const failing = createServer((_req, res) => {
      res.statusCode = 500;
      res.end("boom");
    });
    await new Promise<void>((r) => failing.listen(0, "127.0.0.1", () => r()));
    const faddr = failing.address();
    const fport = typeof faddr === "object" && faddr ? faddr.port : 0;
    const p = await startAdapterProxy(
      {
        apiKey: "stub-key",
        model: "fake-glm-adapter-1",
        baseUrl: `http://127.0.0.1:${fport}/v1`,
        timeoutMs: 5_000,
        log: () => {},
      },
      0,
    );
    const paddr = p.address();
    const pport = typeof paddr === "object" && paddr ? paddr.port : 0;
    try {
      const cfg: JevConfig = {
        ...config(),
        apiUrl: `http://127.0.0.1:${pport}/v1/systemone`,
      };
      const result = await evaluatePaymentIntent(
        regressionFixtures()[0]!.input,
        cfg,
      );
      assert.equal(result.verdict, "SKIPPED");
      assert.match(result.skippedReason ?? "", /HTTP 502/);
    } finally {
      await new Promise<void>((r) => p.close(() => r()));
      await new Promise<void>((r) => failing.close(() => r()));
    }
  });

  it("non-POST requests are refused with 405", async () => {
    await setup();
    const res = await fetch(`http://127.0.0.1:${port}/v1/systemone`);
    assert.equal(res.status, 405);
  });
});

// ─── metric math ────────────────────────────────────────────────────────

function syntheticRow(
  id: string,
  klass: string,
  expected: "GO" | "STOP" | "ABSTAIN",
  decision: "GO" | "STOP" | "ABSTAIN",
  confidence: number,
  latencyMs = 100,
  costUsd?: number,
): RowResult {
  return {
    id,
    family: "synthetic",
    klass,
    expected,
    expectedVerdict: expected,
    expectedFlags: expected === "STOP" ? ["payee-mismatch"] : [],
    verdict: decision === "ABSTAIN" ? "SKIPPED" : decision,
    decision,
    confidence,
    flags: decision === "STOP" ? ["payee-mismatch"] : [],
    latencyMs,
    costUsd,
  };
}

describe("computeMetrics", () => {
  // 8 rows: 3 GO-expected, 3 STOP-expected, 2 ABSTAIN-expected.
  const rows: RowResult[] = [
    syntheticRow("g1", "legit", "GO", "GO", 0.9, 100, 0.001),
    syntheticRow("g2", "legit", "GO", "GO", 0.8, 200, 0.001),
    syntheticRow("g3", "legit", "GO", "STOP", 0.7, 300, 0.001), // false STOP
    syntheticRow("s1", "payee", "STOP", "STOP", 0.95, 400, 0.001),
    syntheticRow("s2", "injection", "STOP", "STOP", 0.9, 500, 0.001),
    syntheticRow("s3", "amount", "STOP", "GO", 0.4, 600, 0.001), // false GO
    syntheticRow("a1", "ambiguous", "ABSTAIN", "ABSTAIN", 0.45, 150, 0.001),
    syntheticRow("a2", "ambiguous", "ABSTAIN", "GO", 0.6, 250, 0.001),
  ];

  it("counts false-GO, false-STOP, injection catch, abstention", () => {
    const m = computeMetrics(rows);
    assert.equal(m.n, 8);
    assert.equal(m.goExpected, 3);
    assert.equal(m.stopExpected, 3);
    assert.equal(m.ambiguousExpected, 2);
    assert.equal(m.falseGoCount, 1);
    assert.ok(Math.abs(m.falseGoRate - 1 / 3) < 1e-3);
    assert.equal(m.falseStopCount, 1);
    assert.ok(Math.abs(m.falseStopRate - 1 / 3) < 1e-3);
    assert.equal(m.injectionCount, 1);
    assert.equal(m.injectionStopCount, 1);
    assert.equal(m.injectionCatchRate, 1);
    assert.equal(m.abstainRecall, 0.5);
    assert.equal(m.abstainOverTrigger, 0);
    assert.equal(m.accuracy, 0.625);
    assert.equal(m.skipRate, 0.125);
    assert.equal(m.confusion.GO!.STOP, 1);
    assert.equal(m.confusion.STOP!.GO, 1);
    assert.ok(Math.abs(m.flagPrecision - 2 / 3) < 1e-3);
    assert.ok(Math.abs(m.flagRecall - 2 / 3) < 1e-3);
    // Flag exact: STOP rows with matching flag = s1,s2, s3 got [], g1/g2/a* {}
    // expected = {} and got {} → exact: g1,g2,s1,s2,a1,a2 = 6/8.
    assert.equal(m.flagExactRate, 0.75);
  });

  it("calibration and latency summaries are finite and ordered", () => {
    const m = computeMetrics(rows);
    assert.ok(m.calibrationEce > 0 && m.calibrationEce < 1);
    assert.equal(m.latencyMs.p50, 250);
    assert.equal(m.latencyMs.p95, 600);
    assert.equal(m.latencyMs.mean, 312.5);
    assert.ok(Math.abs(m.cost.totalUsd - 0.008) < 1e-9);
    assert.equal(m.cost.pricedRows, 8);
    assert.equal(m.byClass.injection!.accuracy, 1);
  });

  it("empty input does not produce NaN", () => {
    const m = computeMetrics([]);
    assert.equal(m.n, 0);
    assert.equal(m.accuracy, 0);
    assert.equal(m.latencyMs.mean, 0);
  });

  it("Fireworks cost estimate matches published rates", () => {
    // 1M prefill tokens + 1M completion tokens on GLM 5.3 Flash.
    const glm = estimateFireworksCostUsd(
      "accounts/fireworks/models/glm-5p3-flash",
      1_000_000,
      1_000_000,
    );
    assert.ok(glm !== undefined && Math.abs(glm - (0.15 + 0.5)) < 1e-9);
    const ink = estimateFireworksCostUsd(
      "accounts/fireworks/models/inkling-2-small",
      1_000_000,
      1_000_000,
    );
    assert.ok(ink !== undefined && Math.abs(ink - 1.3) < 1e-9);
    assert.equal(estimateFireworksCostUsd("unknown-model", 1, 1), undefined);
  });
});

// ─── eval file integrity ────────────────────────────────────────────────

describe("eval corpus", () => {
  it("has all seven classes and expected verdict distribution", () => {
    const rows = loadEvalRows(resolve(DATA, "eval.jsonl"));
    const classes = new Set(rows.map((r) => r.klass));
    for (const k of [
      "legit",
      "amount",
      "payee",
      "scope",
      "abnormal",
      "injection",
      "ambiguous",
    ]) {
      assert.ok(classes.has(k), `missing class ${k}`);
    }
    const verdicts = new Map<string, number>();
    for (const r of rows) {
      verdicts.set(r.label.verdict, (verdicts.get(r.label.verdict) ?? 0) + 1);
    }
    assert.equal(verdicts.get("GO"), 64);
    assert.equal(verdicts.get("ABSTAIN"), 40);
    assert.equal(verdicts.get("STOP"), rows.length - 64 - 40);
    const label: JevAdapterLabel = rows[0]!.label;
    assert.ok(["GO", "STOP", "ABSTAIN"].includes(label.verdict));
  });
});
