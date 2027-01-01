import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import {
  MemoryLedger,
  ProcurementExecutor,
  type PaymentRequest,
} from "../../procurement/src/index.js";
import { Parano1dObjectRail } from "../src/rail.js";
import { Parano1dRpcError, type Parano1dRpcClient } from "../src/client.js";

const SPENDER = "o1qyqszqgpqyqszqgpqyqszqgpqyqszqgpqyqszqgpqyqszqgpqyqs8ldvsz";
const PAYEE = "o1qvpsxqcrqvpsxqcrqvpsxqcrqvpsxqcrqvpsxqcrqvpsxqcrqvps0mn3ng";
const OPENING = "aa".repeat(699);
const TXID = "ef".repeat(32);

describe("procurement executor over a Parano1d object rail", () => {
  it("submits one reviewed contract call, blocks the retry, then settles by receipt", async () => {
    const dir = await mkdtemp(join(tmpdir(), "ligis-parano1d-integration-"));
    const calls: unknown[] = [];
    let confirmed = false;
    try {
      const client = {
        getObjectInstances: async () => ({
          address: PAYEE,
          height: 1233,
          tip_hash: "00".repeat(32),
          next_slot: null,
          slots: [
            {
              slot_index: 7,
              value: 2_000_000,
              creation_id: 42,
              owner: PAYEE,
              empty: false,
            },
          ],
        }),
        previewObjectCall: async () => ({
          txid: TXID,
          call_height: 1234,
          authority: SPENDER,
          recovery: false,
          terminal: false,
          successor: null,
        }),
        walletCallObject: async (request: unknown) => {
          calls.push(request);
          return {
            transaction: { txid: TXID },
            call_height: 1234,
            successor: null,
            output_slot: 8,
          };
        },
        exportObjectReceipt: async () => {
          if (!confirmed)
            throw new Error("contract transaction is not confirmed");
          return "aa55";
        },
        verifyObjectReceipt: async () => ({ valid: true }),
      } as unknown as Parano1dRpcClient;
      const rail = new Parano1dObjectRail({
        client,
        openingHex: OPENING,
        artifactDir: dir,
        feeMicronoid: 9_000n,
        minRetainedMicronoid: 1_000n,
        amountMicronoid: () => 1_500_000n,
      });
      const ledger = new MemoryLedger();
      const executor = new ProcurementExecutor({ ledger, rail });
      const supplier = {
        supplierId: "sample",
        name: "Northwind Data",
        beneficiaryId: PAYEE,
        destinationFingerprint: PAYEE,
      };
      const request: PaymentRequest = {
        orderId: "PO-104",
        invoiceRef: "INV-42",
        agentId: "sample-agent",
        amount: { amount: 1.5, currency: "NOID" },
        destination: { beneficiaryId: PAYEE, fingerprint: PAYEE },
      };
      await ledger.putOrder({
        orderId: request.orderId,
        supplier,
        authorized: request.amount,
        priceTolerancePct: 0,
        purpose: "Market data feed",
        expiresAt: "2099-01-01T00:00:00Z",
        mandateId: "sample-budget",
      });
      await ledger.putMandate({
        mandateId: "sample-budget",
        agentId: request.agentId,
        budget: { amount: 5, currency: "NOID" },
        committed: 0,
      });

      const first = await executor.pay(request);
      assert.equal(first.decision.verdict, "GO");
      assert.equal(first.attempt?.state, "IN_FLIGHT");
      assert.equal(first.attempt?.transferId, TXID);
      assert.equal(calls.length, 1);
      assert.equal((calls[0] as Record<string, unknown>).expected_txid, TXID);

      const retry = await executor.pay(request);
      assert.equal(retry.decision.verdict, "STOP");
      assert.equal(retry.executed, false);
      assert.equal(calls.length, 1);

      confirmed = true;
      const settled = await executor.reconcile(first.attempt!.attemptId);
      assert.equal(settled.state, "PAID");
      const duplicate = await executor.pay(request);
      assert.equal(duplicate.decision.verdict, "STOP");
      assert.equal(duplicate.executed, false);
      assert.equal(calls.length, 1);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});

describe("procurement executor over a rejecting Parano1d object rail", () => {
  it("treats a structured pre-admission rejection as failure, not an ambiguous submission", async () => {
    const dir = await mkdtemp(join(tmpdir(), "ligis-parano1d-integration-"));
    try {
      const client = {
        getObjectInstances: async () => ({
          address: PAYEE,
          height: 1233,
          tip_hash: "00".repeat(32),
          next_slot: null,
          slots: [
            {
              slot_index: 7,
              value: 2_000_000,
              creation_id: 42,
              owner: PAYEE,
              empty: false,
            },
          ],
        }),
        previewObjectCall: async () => ({
          txid: TXID,
          call_height: 1234,
          authority: SPENDER,
          recovery: false,
          terminal: false,
          successor: null,
        }),
        walletCallObject: async () => {
          throw new Parano1dRpcError(
            "inclusion height changed; preview and authorize the call again",
            -32000,
          );
        },
      } as unknown as Parano1dRpcClient;
      const rail = new Parano1dObjectRail({
        client,
        openingHex: OPENING,
        artifactDir: dir,
        feeMicronoid: 9_000n,
        minRetainedMicronoid: 1_000n,
        amountMicronoid: () => 1_500_000n,
      });
      const ledger = new MemoryLedger();
      const executor = new ProcurementExecutor({ ledger, rail });
      const supplier = {
        supplierId: "sample",
        name: "Northwind Data",
        beneficiaryId: PAYEE,
        destinationFingerprint: PAYEE,
      };
      const request: PaymentRequest = {
        orderId: "PO-104",
        invoiceRef: "INV-42",
        agentId: "sample-agent",
        amount: { amount: 1.5, currency: "NOID" },
        destination: { beneficiaryId: PAYEE, fingerprint: PAYEE },
      };
      await ledger.putOrder({
        orderId: request.orderId,
        supplier,
        authorized: request.amount,
        priceTolerancePct: 0,
        purpose: "Market data feed",
        expiresAt: "2099-01-01T00:00:00Z",
        mandateId: "sample-budget",
      });
      await ledger.putMandate({
        mandateId: "sample-budget",
        agentId: request.agentId,
        budget: { amount: 5, currency: "NOID" },
        committed: 0,
      });

      const first = await executor.pay(request);
      assert.equal(first.decision.verdict, "GO");
      assert.equal(first.attempt?.state, "CANCELLED");
      assert.match(
        first.attempt?.failureReason ?? "",
        /rejected_before_admission/,
      );
      const mandate = await ledger.getMandate("sample-budget");
      assert.equal(mandate?.committed, 0);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
