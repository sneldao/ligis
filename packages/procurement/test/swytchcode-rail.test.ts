import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, chmodSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import { destinationFingerprint } from "../src/fingerprint.js";
import { MemoryLedger } from "../src/ledger.js";
import { ProcurementExecutor } from "../src/executor.js";
import { RailError } from "../src/rail.js";
import {
  DEFAULT_SWYTCHCODE_AIRWALLEX_TOOLS,
  FixtureSwytchcodeExecutor,
  SwytchcodeCliExecutor,
  SwytchcodePayoutRail,
  SwytchcodeApprovalPendingError,
  SwytchcodePolicyError,
  encodeGmailRawMessage,
} from "../src/swytchcode.js";
import type { PaymentRequest } from "../src/types.js";

const FP_A = destinationFingerprint({
  country: "US",
  currency: "USD",
  accountNumber: "9990001111",
  routingNumber: "021000021",
});
const FP_FRAUD = destinationFingerprint({
  country: "US",
  currency: "USD",
  accountNumber: "5551234567",
  routingNumber: "021000021",
});

function inputField(args: Record<string, unknown>, name: string): unknown {
  if (args[name] !== undefined) return args[name];
  for (const key of ["body", "params", "query"] as const) {
    const nested = args[key];
    if (
      typeof nested === "object" &&
      nested !== null &&
      !Array.isArray(nested) &&
      (nested as Record<string, unknown>)[name] !== undefined
    ) {
      return (nested as Record<string, unknown>)[name];
    }
  }
  return undefined;
}

function beneficiaryPayload(fingerprintParts: {
  accountNumber: string;
  routingNumber: string;
}) {
  return {
    beneficiary: {
      bank_details: {
        bank_country_code: "US",
        account_currency: "USD",
        account_number: fingerprintParts.accountNumber,
        account_routing_value1: fingerprintParts.routingNumber,
      },
    },
  };
}

function executorForAirwallexFixture() {
  const transfers = new Map<string, Record<string, unknown>>();
  let next = 1;
  const executor = new FixtureSwytchcodeExecutor({
    [DEFAULT_SWYTCHCODE_AIRWALLEX_TOOLS.createTransfer]: (args) => {
      const id = `tr_${next++}`;
      const transfer = {
        id,
        status: "RECEIVED",
        request_id: inputField(args, "request_id"),
        beneficiary_id: inputField(args, "beneficiary_id"),
        transfer_amount: inputField(args, "transfer_amount"),
        transfer_currency: inputField(args, "transfer_currency"),
      };
      transfers.set(id, transfer);
      return transfer;
    },
    [DEFAULT_SWYTCHCODE_AIRWALLEX_TOOLS.getTransfer]: (args) => {
      const transfer = transfers.get(String(inputField(args, "id")));
      if (!transfer) throw new Error("not found");
      return transfer;
    },
    [DEFAULT_SWYTCHCODE_AIRWALLEX_TOOLS.listTransfers]: (args) => ({
      items: [...transfers.values()].filter(
        (t) => t.request_id === inputField(args, "request_id"),
      ),
    }),
    [DEFAULT_SWYTCHCODE_AIRWALLEX_TOOLS.currentBalances]: () => ({
      items: [{ currency: "USD", available_amount: 10000 }],
    }),
    [DEFAULT_SWYTCHCODE_AIRWALLEX_TOOLS.getBeneficiary]: () =>
      beneficiaryPayload({
        accountNumber: "9990001111",
        routingNumber: "021000021",
      }),
    [DEFAULT_SWYTCHCODE_AIRWALLEX_TOOLS.transitionTransfer]: (args) => {
      const transfer = transfers.get(String(inputField(args, "id")));
      const nextStatus = String(inputField(args, "next_status"));
      if (transfer)
        transfer.status = nextStatus === "FAILED" ? "CANCELLED" : nextStatus;
      return transfer ?? { id: inputField(args, "id"), status: nextStatus };
    },
  });
  return { executor, transfers };
}

async function seedLigis(ledger: MemoryLedger) {
  await ledger.putMandate({
    mandateId: "mand-1",
    agentId: "agent-1",
    budget: { amount: 5000, currency: "USD" },
    committed: 0,
  });
  await ledger.putOrder({
    orderId: "PO-1",
    supplier: {
      supplierId: "sup-a",
      name: "Supplier A",
      beneficiaryId: "ben-a",
      destinationFingerprint: FP_A,
    },
    authorized: { amount: 500, currency: "USD" },
    priceTolerancePct: 10,
    purpose: "PO-1 supplies",
    expiresAt: "2099-01-01T00:00:00Z",
    mandateId: "mand-1",
  });
}

function paymentRequest(
  overrides: Partial<PaymentRequest> = {},
): PaymentRequest {
  return {
    orderId: "PO-1",
    invoiceRef: "INV-1",
    amount: { amount: 500, currency: "USD" },
    destination: { beneficiaryId: "ben-a", fingerprint: FP_A },
    agentId: "agent-1",
    ...overrides,
  };
}

describe("SwytchcodePayoutRail", () => {
  it("creates transfers through the canonical Swytchcode Airwallex tool", async () => {
    const { executor } = executorForAirwallexFixture();
    const rail = new SwytchcodePayoutRail({ executor });
    const handle = await rail.createTransfer({
      requestId: "req-1",
      beneficiaryId: "ben-a",
      amount: { amount: 500, currency: "USD" },
      reference: "INV-1",
      reason: "PO-1 supplies",
    });
    assert.equal(handle.transferId, "tr_1");
    assert.equal(handle.status, "RECEIVED");
    assert.equal(executor.calls.length, 1);
    assert.equal(executor.calls[0].tool, "airwallex.transfer.create");
    const body = executor.calls[0].args.body as Record<string, unknown>;
    assert.equal(body.request_id, "req-1");
    assert.equal(body.transfer_amount, "500");
  });

  it("reconciles by request_id through transfer.list", async () => {
    const { executor } = executorForAirwallexFixture();
    const rail = new SwytchcodePayoutRail({ executor });
    assert.equal(await rail.findByRequestId("missing"), null);
    await rail.createTransfer({
      requestId: "req-lookup",
      beneficiaryId: "ben-a",
      amount: { amount: 10, currency: "USD" },
      reference: "INV-lookup",
      reason: "test",
    });
    const found = await rail.findByRequestId("req-lookup");
    assert.equal(found?.transferId, "tr_1");
  });

  it("extracts the beneficiary fingerprint from the governed beneficiary read", async () => {
    const { executor } = executorForAirwallexFixture();
    const rail = new SwytchcodePayoutRail({ executor });
    assert.equal(await rail.getBeneficiaryFingerprint("ben-a"), FP_A);
  });

  it("maps Swytchcode policy blocks to definite rail rejections", async () => {
    const executor = new FixtureSwytchcodeExecutor({
      [DEFAULT_SWYTCHCODE_AIRWALLEX_TOOLS.createTransfer]: () => {
        throw new SwytchcodePolicyError(
          { error: "blocked by policy", policy_id: "quota-transfer-daily-sum" },
          "",
          6,
        );
      },
    });
    const rail = new SwytchcodePayoutRail({ executor });
    await assert.rejects(
      () =>
        rail.createTransfer({
          requestId: "req-1",
          beneficiaryId: "ben-a",
          amount: { amount: 500, currency: "USD" },
          reference: "INV-1",
          reason: "test",
        }),
      (err) =>
        err instanceof RailError &&
        err.code === "swytchcode_policy_blocked:quota-transfer-daily-sum" &&
        err.isDefiniteRejection(),
    );
  });

  it("extracts the policy id from the CLI's documented blocked-by-policy message", async () => {
    const executor = new FixtureSwytchcodeExecutor({
      [DEFAULT_SWYTCHCODE_AIRWALLEX_TOOLS.createTransfer]: () => {
        throw new SwytchcodePolicyError(
          {
            error:
              'blocked by policy "quota-transfer-daily-sum": Daily AP spend would exceed the cap',
            category: "policy_denied",
            source: "policy",
          },
          "",
          6,
        );
      },
    });
    const rail = new SwytchcodePayoutRail({ executor });
    await assert.rejects(
      () =>
        rail.createTransfer({
          requestId: "req-1",
          beneficiaryId: "ben-a",
          amount: { amount: 100, currency: "USD" },
          reference: "INV-1",
          reason: "test",
        }),
      (err) =>
        err instanceof RailError &&
        err.code === "swytchcode_policy_blocked:quota-transfer-daily-sum",
    );
  });

  it("maps provider error responses to RailError", async () => {
    const executor = {
      execute: async () => ({
        success: false,
        status_code: 404,
        error_category: "not_found",
      }),
    };
    const rail = new SwytchcodePayoutRail({ executor });
    await assert.rejects(
      () => rail.getTransfer("missing"),
      (err) =>
        err instanceof RailError &&
        err.code === "not_found" &&
        err.status === 404,
    );
  });

  it("keeps the procurement STOP invariant: no transfer-create call for a changed destination", async () => {
    const { executor } = executorForAirwallexFixture();
    const rail = new SwytchcodePayoutRail({ executor });
    const ledger = new MemoryLedger();
    await seedLigis(ledger);
    const proc = new ProcurementExecutor({ ledger, rail });
    const res = await proc.pay(
      paymentRequest({
        destination: { beneficiaryId: "ben-fraud", fingerprint: FP_FRAUD },
      }),
    );
    assert.equal(res.decision.verdict, "STOP");
    assert.equal(res.executed, false);
    assert.equal(
      executor.calls.some((c) => c.tool === "airwallex.transfer.create"),
      false,
    );
  });

  it("keeps a Swytchcode approval-pending create UNKNOWN for request_id reconciliation", async () => {
    const executor = new FixtureSwytchcodeExecutor({
      [DEFAULT_SWYTCHCODE_AIRWALLEX_TOOLS.getBeneficiary]: () =>
        beneficiaryPayload({
          accountNumber: "9990001111",
          routingNumber: "021000021",
        }),
      [DEFAULT_SWYTCHCODE_AIRWALLEX_TOOLS.createTransfer]: () => {
        throw new SwytchcodeApprovalPendingError(
          { error: "waiting for human approval", approval_id: "swy-apr-1" },
          "",
          7,
        );
      },
    });
    const rail = new SwytchcodePayoutRail({ executor });
    const ledger = new MemoryLedger();
    await seedLigis(ledger);
    const proc = new ProcurementExecutor({ ledger, rail });
    const res = await proc.pay(paymentRequest());
    assert.equal(res.decision.verdict, "GO");
    assert.equal(res.executed, true);
    assert.equal(res.attempt?.state, "UNKNOWN");
    assert.equal(res.attempt?.transferId, undefined);
    assert.equal(
      executor.calls.filter((c) => c.tool === "airwallex.transfer.create")
        .length,
      1,
    );
  });

  it("executes a justified payment through the Swytchcode-governed rail", async () => {
    const { executor } = executorForAirwallexFixture();
    const rail = new SwytchcodePayoutRail({ executor });
    const ledger = new MemoryLedger();
    await seedLigis(ledger);
    const proc = new ProcurementExecutor({ ledger, rail });
    const res = await proc.pay(paymentRequest());
    assert.equal(res.decision.verdict, "GO");
    assert.equal(res.executed, true);
    assert.ok(res.attempt?.transferId);
    assert.equal(
      executor.calls.filter((c) => c.tool === "airwallex.transfer.create")
        .length,
      1,
    );
  });

  it("normalizes the bundle's nested failure object", async () => {
    const executor = new FixtureSwytchcodeExecutor({
      [DEFAULT_SWYTCHCODE_AIRWALLEX_TOOLS.getTransfer]: () => ({
        id: "tr_failed",
        status: "CANCELLED",
        failure: {
          code: "payout_failed",
          message: "bank rejected the transfer",
          details: { type: "beneficiary_error" },
        },
      }),
    });
    const rail = new SwytchcodePayoutRail({ executor });
    const handle = await rail.getTransfer("tr_failed");
    assert.equal(handle.failureType, "beneficiary_error");
    assert.equal(handle.failureReason, "bank rejected the transfer");
  });
});

describe("SwytchcodeCliExecutor", () => {
  function fakeCli(script: string): string {
    const dir = mkdtempSync(join(tmpdir(), "ligis-swy-test-"));
    const path = join(dir, "swy");
    writeFileSync(path, script);
    chmodSync(path, 0o755);
    return path;
  }

  it("passes JSON on stdin and parses the JSON response", async () => {
    const command = fakeCli(`#!/bin/sh
read line
printf '%s' "$line" >&2
printf '{"success":true,"result":{"ok":true}}'
`);
    const executor = new SwytchcodeCliExecutor({ command, timeoutMs: 5000 });
    const out = await executor.execute("airwallex.transfer.list", {
      request_id: "r",
    });
    assert.deepEqual(out, { success: true, result: { ok: true } });
  });

  it("maps CLI exit 6 to SwytchcodePolicyError", async () => {
    const command = fakeCli(`#!/bin/sh
cat >/dev/null
printf '{"error":"blocked by policy"}'
exit 6
`);
    const executor = new SwytchcodeCliExecutor({ command, timeoutMs: 5000 });
    await assert.rejects(
      () => executor.execute("airwallex.transfer.create", {}),
      (err) => err instanceof SwytchcodePolicyError,
    );
  });
  it("parses the CLI error JSON emitted on stderr for policy blocks", async () => {
    const command = fakeCli(`#!/bin/sh
cat >/dev/null
cat >&2 <<'SWY_ERR'
2026/12/26 16:38:32 [swytchcode exec] request tool=airwallex.transfer.create
{"error":"blocked by policy block-unknown-beneficiary: Beneficiary ben-attacker is not approved","category":"policy_denied","source":"policy"}
SWY_ERR
exit 6
`);
    const executor = new SwytchcodeCliExecutor({ command, timeoutMs: 5000 });
    await assert.rejects(
      () => executor.execute("airwallex.transfer.create", {}),
      (err) =>
        err instanceof SwytchcodePolicyError &&
        err.message.includes("block-unknown-beneficiary") &&
        err.output.category === "policy_denied",
    );
  });

  it("maps CLI exit 7 to SwytchcodeApprovalPendingError", async () => {
    const command = fakeCli(`#!/bin/sh
cat >/dev/null
printf '{"error":"waiting for human approval","approval_id":"swy-apr-1"}'
exit 7
`);
    const executor = new SwytchcodeCliExecutor({ command, timeoutMs: 5000 });
    await assert.rejects(
      () => executor.execute("airwallex.transfer.create", {}),
      (err) => err instanceof SwytchcodeApprovalPendingError,
    );
  });
});

describe("Gmail alert encoding", () => {
  it("encodes a plain-text RFC822 message as base64url", () => {
    const raw = encodeGmailRawMessage({
      to: "security@example.com",
      subject: "Ligis blocked a payment",
      text: "Attack details",
    });
    const decoded = Buffer.from(
      raw.replaceAll("-", "+").replaceAll("_", "/"),
      "base64",
    ).toString("utf8");
    assert.match(decoded, /To: security@example\.com/);
    assert.match(decoded, /Subject: Ligis blocked a payment/);
    assert.match(decoded, /Attack details/);
  });
});
