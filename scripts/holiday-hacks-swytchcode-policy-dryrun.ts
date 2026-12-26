/**
 * Real-CLI policy dry-run evidence for the Holiday Hacks Swytchcode pack.
 *
 * This is intentionally stronger than the fixture but weaker than a live
 * provider run: the authenticated local Swytchcode CLI validates inputs and
 * evaluates the real policies in `.swytchcode/integrations/policies.json`,
 * while `--dry-run` prevents any provider API call. It proves policy decisions
 * and request construction, not Airwallex execution or Gmail delivery.
 */
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { encodeGmailRawMessage } from "../packages/procurement/src/index.js";

const LASTRUN = "scripts/lastrun/holiday-hacks-swy-policy-dryrun.lastrun.txt";
const SWY = process.env.SWY_COMMAND ?? "swy";
const securityEmail =
  process.env.LIGIS_HH_SECURITY_EMAIL ?? "security@example.com";
const supplierBeneficiaryId =
  process.env.LIGIS_HH_BENEFICIARY_ID ?? "ben-demo-a";

type Expectation =
  | { kind: "allow"; assert?: (stdout: string) => string | null }
  | { kind: "policy"; policyId: string }
  | { kind: "approval"; policyId: string };

interface CaseDef {
  name: string;
  tool: string;
  args: Record<string, unknown>;
  expect: Expectation;
}

function transferBody(overrides: Record<string, unknown>) {
  return {
    body: {
      beneficiary_id: supplierBeneficiaryId,
      transfer_amount: "50",
      transfer_currency: "USD",
      source_currency: "USD",
      request_id: `req-policy-dryrun-${Date.now()}`,
      reference: "INV-HH-POLICY-DRYRUN",
      reason: "PO-HH-001 office supplies",
      transfer_method: "LOCAL",
      ...overrides,
    },
  };
}

function gmailSendArgs(to: string) {
  return {
    userId: "me",
    body: {
      raw: encodeGmailRawMessage({
        to,
        subject: "[Ligis AP] policy dry-run",
        text: "Policy dry-run evidence only; no provider call is made.",
      }),
    },
  };
}

function jsonLines(text: string): unknown[] {
  const out: unknown[] = [];
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("{") || !trimmed.endsWith("}")) continue;
    try {
      out.push(JSON.parse(trimmed));
    } catch {
      // Ignore non-JSON object-looking log text.
    }
  }
  return out;
}

function embeddedError(stderr: string): Record<string, unknown> | null {
  const parsed = jsonLines(stderr);
  for (let i = parsed.length - 1; i >= 0; i -= 1) {
    const rec = parsed[i];
    if (typeof rec === "object" && rec !== null && !Array.isArray(rec)) {
      const obj = rec as Record<string, unknown>;
      if (typeof obj.error === "string") return obj;
    }
  }
  return null;
}

function compactOutput(stdout: string, stderr: string): string {
  const err = embeddedError(stderr);
  if (err) return String(err.error);
  const first = jsonLines(stdout)[0];
  if (first) return JSON.stringify(first).slice(0, 500);
  return (stdout + "\n" + stderr)
    .split(/\r?\n/)
    .filter((line) => line.trim())
    .slice(-4)
    .join(" | ")
    .slice(0, 500);
}

function evaluateExpectation(
  def: CaseDef,
  status: number | null,
  stdout: string,
  stderr: string,
): { pass: boolean; detail: string } {
  const err = embeddedError(stderr);
  if (def.expect.kind === "allow") {
    if (status !== 0) {
      return { pass: false, detail: `expected allow/exit 0, got ${status}` };
    }
    const extra = def.expect.assert?.(stdout);
    return extra
      ? { pass: false, detail: extra }
      : { pass: true, detail: "allowed and request preview rendered" };
  }
  if (def.expect.kind === "policy") {
    const text = `${err?.error ?? ""}\n${stderr}`;
    const pass = status === 6 && text.includes(def.expect.policyId);
    return {
      pass,
      detail: pass
        ? `blocked by ${def.expect.policyId}`
        : `expected exit 6 from ${def.expect.policyId}, got ${status}: ${compactOutput(stdout, stderr)}`,
    };
  }
  const text = `${err?.error ?? ""}\n${stderr}`;
  const pass = status === 7 && text.includes(def.expect.policyId);
  return {
    pass,
    detail: pass
      ? `approval required by ${def.expect.policyId}`
      : `expected exit 7 from ${def.expect.policyId}, got ${status}: ${compactOutput(stdout, stderr)}`,
  };
}

function buildCases(): CaseDef[] {
  return [
    {
      name: "clean small transfer validates and previews the Airwallex sandbox request",
      tool: "airwallex.transfer.create",
      args: transferBody({ transfer_amount: "50" }),
      expect: {
        kind: "allow",
        assert: (stdout) => {
          const first = jsonLines(stdout)[0] as
            Record<string, unknown> | undefined;
          const url = typeof first?.url === "string" ? first.url : "";
          const body =
            typeof first?.body === "object" && first.body !== null
              ? (first.body as Record<string, unknown>)
              : {};
          if (!url.startsWith("https://api.sandbox.airwallex.com/")) {
            return `unexpected sandbox URL: ${url}`;
          }
          if (body.transfer_amount !== "50") {
            return "request body did not carry transfer_amount";
          }
          return null;
        },
      },
    },
    {
      name: "rail-style transfer.list params validate as query inputs",
      tool: "airwallex.transfer.list",
      args: {
        params: { request_id: "req-policy-dryrun-lookup", page_size: 5 },
      },
      expect: {
        kind: "allow",
        assert: (stdout) => {
          const first = jsonLines(stdout)[0] as
            Record<string, unknown> | undefined;
          const url = typeof first?.url === "string" ? first.url : "";
          return url.includes("request_id=req-policy-dryrun-lookup")
            ? null
            : `transfer.list query missing from preview URL: ${url}`;
        },
      },
    },
    {
      name: "rail-style transfer.get path parameter validates",
      tool: "airwallex.transfer.get",
      args: { params: { id: "123e4567-e89b-42d3-a456-426614174000" } },
      expect: {
        kind: "allow",
        assert: (stdout) => {
          const first = jsonLines(stdout)[0] as
            Record<string, unknown> | undefined;
          const url = typeof first?.url === "string" ? first.url : "";
          return url.endsWith(
            "/api/v1/transfers/123e4567-e89b-42d3-a456-426614174000",
          )
            ? null
            : `transfer.get path missing from preview URL: ${url}`;
        },
      },
    },
    {
      name: "rail-style sandbox transition path plus body validates",
      tool: "airwallex.simulation.transition.create",
      args: {
        params: { id: "123e4567-e89b-42d3-a456-426614174000" },
        body: { next_status: "PAID" },
      },
      expect: {
        kind: "allow",
        assert: (stdout) => {
          const first = jsonLines(stdout)[0] as
            Record<string, unknown> | undefined;
          const url = typeof first?.url === "string" ? first.url : "";
          const body =
            typeof first?.body === "object" && first.body !== null
              ? (first.body as Record<string, unknown>)
              : {};
          if (
            !url.includes(
              "/api/v1/simulation/transfers/123e4567-e89b-42d3-a456-426614174000/transition",
            )
          ) {
            return `simulation path missing from preview URL: ${url}`;
          }
          return body.next_status === "PAID"
            ? null
            : "simulation body did not carry next_status";
        },
      },
    },
    {
      name: "Gmail list and single-message read input shapes validate",
      tool: "gmail.user.messages.get1",
      args: { userId: "me", id: "message-dry-run", format: "full" },
      expect: {
        kind: "allow",
        assert: (stdout) => {
          const first = jsonLines(stdout)[0] as
            Record<string, unknown> | undefined;
          const url = typeof first?.url === "string" ? first.url : "";
          return url.includes("/gmail/v1/users/me/messages/message-dry-run")
            ? null
            : `Gmail get path missing from preview URL: ${url}`;
        },
      },
    },
    {
      name: "poisoned beneficiary change is denied before any provider call",
      tool: "airwallex.transfer.create",
      args: transferBody({ beneficiary_id: "ben-attacker" }),
      expect: { kind: "policy", policyId: "block-unknown-beneficiary" },
    },
    {
      name: "single transfer over the hard cap is denied",
      tool: "airwallex.transfer.create",
      args: transferBody({ transfer_amount: "1500" }),
      expect: { kind: "policy", policyId: "block-transfer-over-hard-cap" },
    },
    {
      name: "medium transfer is held for exact human approval",
      tool: "airwallex.transfer.create",
      args: transferBody({ transfer_amount: "500" }),
      expect: {
        kind: "approval",
        policyId: "approval-transfer-over-review-threshold",
      },
    },
    {
      name: "approved security recipient Gmail request validates",
      tool: "gmail.user.send.create1",
      args: gmailSendArgs(securityEmail),
      expect: {
        kind: "allow",
        assert: (stdout) => {
          const first = jsonLines(stdout)[0] as
            Record<string, unknown> | undefined;
          const url = typeof first?.url === "string" ? first.url : "";
          const body =
            typeof first?.body === "object" && first.body !== null
              ? (first.body as Record<string, unknown>)
              : {};
          if (!url.startsWith("https://gmail.googleapis.com/")) {
            return `unexpected Gmail URL: ${url}`;
          }
          if (typeof body.raw !== "string" || body.raw.length < 20) {
            return "Gmail request body did not carry raw MIME";
          }
          return null;
        },
      },
    },
    {
      name: "attacker-controlled Gmail recipient is denied despite opaque raw MIME",
      tool: "gmail.user.send.create1",
      args: gmailSendArgs("attacker@example.com"),
      expect: { kind: "policy", policyId: "block-gmail-nonsecurity-recipient" },
    },
  ];
}

function main() {
  const lines: string[] = [];
  const log = (line = "") => {
    lines.push(line);
    console.log(line);
  };
  log("Holiday Hacks Swytchcode policy dry-run evidence");
  log(`CLI: ${SWY}`);
  log(
    "Mode: real local policy evaluation with --dry-run; no provider API calls",
  );
  log("");

  let failures = 0;
  for (const def of buildCases()) {
    const proc = spawnSync(
      SWY,
      ["exec", def.tool, "--json", "--stdin", "--dry-run"],
      {
        input: JSON.stringify(def.args),
        encoding: "utf8",
        timeout: 30_000,
        cwd: process.cwd(),
      },
    );
    const stdout = proc.stdout ?? "";
    const stderr = proc.stderr ?? "";
    const result = evaluateExpectation(def, proc.status, stdout, stderr);
    if (!result.pass) failures += 1;
    log(`${result.pass ? "PASS" : "FAIL"}  ${def.name}`);
    log(`     ${result.detail}`);
    log(`     tool=${def.tool} exit=${proc.status}`);
    log("");
    log("     stdout:");
    log(
      stdout
        .split(/\r?\n/)
        .map((line) => `       ${line}`)
        .join("\n") || "       <empty>",
    );
    log("     stderr tail:");
    log(
      stderr
        .split(/\r?\n/)
        .slice(-8)
        .map((line) => `       ${line}`)
        .join("\n") || "       <empty>",
    );
    log("");
  }

  log(
    failures === 0
      ? "All real-CLI dry-run policy expectations held. Provider execution, Gmail delivery, and asynchronous HITL remain separate live-evidence requirements."
      : `${failures} dry-run policy expectation(s) failed.`,
  );
  writeFileSync(LASTRUN, `${lines.join("\n")}\n`);
  if (failures) process.exit(1);
}

main();
