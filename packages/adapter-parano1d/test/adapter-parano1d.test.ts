import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import {
  allowanceWalletDefinition,
  bindReviewToRequest,
  decodeO1Address,
  microNoidToNoidText,
  noidToMicroNoid,
  objectCallRequest,
  parseJsonLossless,
  planObjectFundingArtifact,
  previewObjectCallArtifact,
  previewRecoveryArtifact,
  submitObjectCallArtifact,
  submitObjectFundingArtifact,
  Parano1dObjectRail,
  RailError,
  Parano1dRpcClient,
  Parano1dRpcError,
  periodBudgetWalletDefinition,
  stringifyJsonWithBigInt,
  type FetchLike,
  type ObjectCallPreview,
  type ObjectCallResult,
} from "../src/index.js";

const SPENDER = "o1qyqszqgpqyqszqgpqyqszqgpqyqszqgpqyqszqgpqyqszqgpqyqs8ldvsz";
const RECOVERY = "o1qgpqyqszqgpqyqszqgpqyqszqgpqyqszqgpqyqszqgpqyqszqgpq2f2t92";
const PAYEE = "o1qvpsxqcrqvpsxqcrqvpsxqcrqvpsxqcrqvpsxqcrqvpsxqcrqvps0mn3ng";

function budgetInput() {
  return {
    spendingKey: SPENDER,
    recoveryKey: RECOVERY,
    payoutRecipient: PAYEE,
    startHeight: "1000",
    periodBlocks: "2880",
    budgetMicronoid: noidToMicroNoid("5"),
    recoverAt: "4000",
    maxFeeMicronoid: noidToMicroNoid("0.01"),
    maxPayoutMicronoid: noidToMicroNoid("1.25"),
    minRetainedMicronoid: 0n,
  };
}

describe("exact amount helpers", () => {
  it("converts decimal NOID to integer μNOID without floating point", () => {
    assert.equal(noidToMicroNoid("1.234567"), 1_234_567n);
    assert.equal(noidToMicroNoid("0.000001"), 1n);
    assert.equal(noidToMicroNoid("5"), 5_000_000n);
    assert.throws(() => noidToMicroNoid("0.0000001"), /six decimal/);
  });

  it("formats μNOID as concise decimal text", () => {
    assert.equal(microNoidToNoidText(1_234_567n), "1.234567");
    assert.equal(microNoidToNoidText(5_000_000n), "5");
    assert.equal(microNoidToNoidText(1n), "0.000001");
  });

  it("serializes bigint fields as JSON numbers, not strings", () => {
    const encoded = stringifyJsonWithBigInt({ amount: 9_007_199_254_740_991n });
    assert.equal(encoded, '{"amount":9007199254740991}');
  });

  it("parses large JSON integers losslessly", () => {
    const decoded = parseJsonLossless(
      '{"small":42,"large":18446744073709551615,"negative":-18446744073709551615,"decimal":1.5,"text":"ok"}',
    ) as Record<string, unknown>;
    assert.equal(decoded.small, 42);
    assert.equal(decoded.large, 18_446_744_073_709_551_615n);
    assert.equal(decoded.negative, -18_446_744_073_709_551_615n);
    assert.equal(decoded.decimal, 1.5);
    assert.equal(decoded.text, "ok");
  });
});

describe("contract definitions", () => {
  it("builds a period-budget definition with exact integer fields", () => {
    const definition = periodBudgetWalletDefinition(budgetInput());
    assert.equal(definition.kind, "period_budget_wallet");
    assert.equal(definition.spending_key, SPENDER);
    assert.equal(definition.recovery_key, RECOVERY);
    assert.equal(definition.payout_recipient, PAYEE);
    assert.equal(definition.start_height, 1000n);
    assert.equal(definition.period_blocks, 2880n);
    assert.equal(definition.budget_micronoid, 5_000_000n);
    assert.equal(definition.max_payout_micronoid, 1_250_000n);
  });

  it("builds an allowance definition with nullable recipient", () => {
    const definition = allowanceWalletDefinition({
      spendingKey: SPENDER,
      recoveryKey: RECOVERY,
      payoutRecipient: null,
      recoverAt: "4000",
      maxFeeMicronoid: 10_000n,
      maxPayoutMicronoid: 1_000_000n,
      minRetainedMicronoid: 0n,
    });
    assert.equal(definition.kind, "allowance_wallet");
    assert.equal(definition.payout_recipient, null);
  });

  it("rejects a zero period", () => {
    assert.throws(
      () =>
        periodBudgetWalletDefinition({
          ...budgetInput(),
          periodBlocks: 0n,
        }),
      /period_blocks/,
    );
  });

  it("validates bech32m payload length and checksum", () => {
    assert.equal(decodeO1Address(SPENDER).length, 32);
    assert.throws(
      () =>
        allowanceWalletDefinition({
          ...budgetInput(),
          spendingKey: "o1spender",
        }),
      /spending key/,
    );
    const corrupted =
      SPENDER.slice(0, -1) + (SPENDER.endsWith("q") ? "p" : "q");
    assert.throws(
      () =>
        allowanceWalletDefinition({ ...budgetInput(), spendingKey: corrupted }),
      /checksum/,
    );
  });

  it("requires distinct spending and recovery authorities", () => {
    assert.throws(
      () =>
        allowanceWalletDefinition({
          ...budgetInput(),
          recoveryKey: SPENDER,
        }),
      /distinct/,
    );
  });
});

describe("RPC client", () => {
  it("refuses non-loopback owner RPC by default", () => {
    assert.throws(
      () => new Parano1dRpcClient({ url: "http://example.com" }),
      /loopback/,
    );
  });

  it("sends exact positional params with the paranoid_ prefix", async () => {
    const calls: string[] = [];
    const fetchImpl: FetchLike = async (_url, init) => {
      calls.push(init.body);
      return {
        ok: true,
        status: 200,
        text: async () =>
          JSON.stringify({ jsonrpc: "2.0", id: 1, result: { ok: true } }),
      };
    };
    const client = new Parano1dRpcClient({
      url: "http://127.0.0.1:9601",
      fetchImpl,
    });
    await client.createObject(periodBudgetWalletDefinition(budgetInput()));
    const body = JSON.parse(calls[0]);
    assert.equal(body.method, "paranoid_createObject");
    assert.equal(body.params[0].kind, "period_budget_wallet");
    assert.match(calls[0], /"budget_micronoid":5000000/);
    assert.match(calls[0], /"max_payout_micronoid":1250000/);
  });

  it("surfaces JSON-RPC errors", async () => {
    const fetchImpl: FetchLike = async () => ({
      ok: true,
      status: 200,
      text: async () =>
        JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          error: { code: -32000, message: "runtime unavailable" },
        }),
    });
    const client = new Parano1dRpcClient({
      url: "http://localhost:9601",
      fetchImpl,
    });
    await assert.rejects(
      () => client.getContractProtocol(),
      (err) =>
        err instanceof Parano1dRpcError &&
        err.code === -32000 &&
        /runtime unavailable/.test(err.message),
    );
  });
});

describe("review-bound calls", () => {
  it("builds a payout call request with exact u64 values", () => {
    const req = objectCallRequest({
      openingHex: "aa".repeat(699),
      slotIndex: 7,
      creationId: "42",
      terminal: false,
      payout: { address: PAYEE, amountMicronoid: noidToMicroNoid("1.25") },
      feeMicronoid: 9_000n,
      expectedAuthority: SPENDER,
    });
    assert.equal(req.creation_id, 42n);
    assert.equal(req.payout?.amount_micronoid, 1_250_000n);
    assert.equal(req.fee_micronoid, 9_000n);
    assert.equal(req.expected_authority, SPENDER);
  });

  it("binds the exact preview instead of silently editing the authorized body", () => {
    const req = objectCallRequest({
      openingHex: "aa".repeat(699),
      slotIndex: 7,
      creationId: 42n,
      terminal: true,
      payout: null,
      feeMicronoid: 0n,
    });
    const bound = bindReviewToRequest(req, {
      txid: "ab".repeat(32),
      call_height: 1234,
      authority: RECOVERY,
      recovery: true,
      terminal: true,
      successor: null,
    });
    assert.equal(bound.expected_txid, "ab".repeat(32));
    assert.equal(bound.expected_call_height, 1234n);
    assert.equal(bound.expected_authority, RECOVERY);
    assert.equal(bound.expected_recovery, true);
  });

  it("rejects malformed preview transaction IDs", () => {
    const req = objectCallRequest({
      openingHex: "aa".repeat(699),
      slotIndex: 7,
      creationId: 42n,
      terminal: true,
      payout: null,
      feeMicronoid: 0n,
    });
    assert.throws(
      () =>
        bindReviewToRequest(req, {
          txid: "not-a-txid",
          call_height: 1234,
          authority: RECOVERY,
          recovery: true,
          terminal: true,
          successor: null,
        }),
      /64 hex/,
    );
  });

  it("rejects a malformed opening or payout address before RPC", () => {
    assert.throws(
      () =>
        objectCallRequest({
          openingHex: "aa",
          slotIndex: 7,
          creationId: 42n,
          terminal: true,
          payout: null,
          feeMicronoid: 0n,
        }),
      /699-byte opening/,
    );
    assert.throws(
      () =>
        objectCallRequest({
          openingHex: "aa".repeat(699),
          slotIndex: 7,
          creationId: 42n,
          terminal: true,
          payout: { address: "o1payee", amountMicronoid: 1n },
          feeMicronoid: 0n,
        }),
      /payout address/,
    );
  });
});

describe("review artifact lifecycle", () => {
  const txid = "ab".repeat(32);
  const basePreview: ObjectCallPreview = {
    txid,
    call_height: 1234,
    authority: SPENDER,
    recovery: false,
    terminal: false,
    successor: { state: ["0", "42"] },
  };
  const baseResult: ObjectCallResult = {
    transaction: { txid },
    call_height: 1234,
    successor: { state: ["0", "42"] },
  };

  function request() {
    return objectCallRequest({
      openingHex: "aa".repeat(699),
      slotIndex: 7,
      creationId: 42n,
      terminal: false,
      payout: { address: PAYEE, amountMicronoid: 1_250_000n },
      feeMicronoid: 9_000n,
    });
  }

  it("persists the exact preview before submission and binds the matching result", async () => {
    const dir = await mkdtemp(join(tmpdir(), "ligis-parano1d-"));
    const artifactPath = join(dir, "call.json");
    const calls: unknown[] = [];
    try {
      const client = {
        previewObjectCall: async () => basePreview,
        walletCallObject: async (req: unknown) => {
          calls.push(req);
          return baseResult;
        },
      } as unknown as Parano1dRpcClient;

      await previewObjectCallArtifact({
        client,
        request: request(),
        artifactPath,
        now: () => new Date("2027-01-01T00:00:00Z"),
      });
      const persisted = parseJsonLossless(
        await readFile(artifactPath, "utf8"),
      ) as Record<string, unknown>;
      assert.equal(persisted.status, "previewed");
      assert.equal(
        (persisted.request as Record<string, unknown>).expected_txid,
        txid,
      );

      const submitted = await submitObjectCallArtifact({
        client,
        artifactPath,
        now: () => new Date("2027-01-01T00:01:00Z"),
      });
      assert.equal(submitted.status, "submitted");
      assert.equal(calls.length, 1);
      assert.equal((calls[0] as Record<string, unknown>).expected_txid, txid);
      await assert.rejects(
        () => submitObjectCallArtifact({ client, artifactPath }),
        /already submitted/,
      );
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("refuses to replace an existing saved review", async () => {
    const dir = await mkdtemp(join(tmpdir(), "ligis-parano1d-"));
    const artifactPath = join(dir, "call.json");
    try {
      const client = {
        previewObjectCall: async () => basePreview,
      } as unknown as Parano1dRpcClient;
      await previewObjectCallArtifact({
        client,
        request: request(),
        artifactPath,
      });
      await assert.rejects(
        () =>
          previewObjectCallArtifact({
            client,
            request: request(),
            artifactPath,
          }),
        /already exists/,
      );
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("records a response mismatch instead of treating it as the reviewed call", async () => {
    const dir = await mkdtemp(join(tmpdir(), "ligis-parano1d-"));
    const artifactPath = join(dir, "call.json");
    try {
      const client = {
        previewObjectCall: async () => basePreview,
        walletCallObject: async () => ({
          ...baseResult,
          transaction: { txid: "cd".repeat(32) },
        }),
      } as unknown as Parano1dRpcClient;
      await previewObjectCallArtifact({
        client,
        request: request(),
        artifactPath,
      });
      await assert.rejects(
        () => submitObjectCallArtifact({ client, artifactPath }),
        /differs from the saved review/,
      );
      const artifact = parseJsonLossless(
        await readFile(artifactPath, "utf8"),
      ) as Record<string, unknown>;
      assert.equal(artifact.status, "response-mismatch");
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("records submission as unknown after a transport failure and refuses automatic retry", async () => {
    const dir = await mkdtemp(join(tmpdir(), "ligis-parano1d-"));
    const artifactPath = join(dir, "call.json");
    try {
      const client = {
        previewObjectCall: async () => basePreview,
        walletCallObject: async () => {
          throw new Error("socket hangup");
        },
      } as unknown as Parano1dRpcClient;
      await previewObjectCallArtifact({
        client,
        request: request(),
        artifactPath,
      });
      await assert.rejects(
        () => submitObjectCallArtifact({ client, artifactPath }),
        /socket hangup/,
      );
      const artifact = parseJsonLossless(
        await readFile(artifactPath, "utf8"),
      ) as Record<string, unknown>;
      assert.equal(artifact.status, "submission-unknown");
      await assert.rejects(
        () => submitObjectCallArtifact({ client, artifactPath }),
        /outcome is unknown/,
      );
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("treats an already-admitted structured response as ambiguous, not a decisive rejection", async () => {
    const dir = await mkdtemp(join(tmpdir(), "ligis-parano1d-"));
    const artifactPath = join(dir, "call.json");
    try {
      const client = {
        previewObjectCall: async () => basePreview,
        walletCallObject: async () => {
          throw new Parano1dRpcError(
            "already admitted: TxBodyHash([…])",
            -32000,
          );
        },
      } as unknown as Parano1dRpcClient;
      await previewObjectCallArtifact({
        client,
        request: request(),
        artifactPath,
      });
      await assert.rejects(
        () => submitObjectCallArtifact({ client, artifactPath }),
        /already admitted/,
      );
      const artifact = parseJsonLossless(
        await readFile(artifactPath, "utf8"),
      ) as Record<string, unknown>;
      assert.equal(artifact.status, "submission-unknown");
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("records a structured RPC rejection as definite rather than unknown", async () => {
    const dir = await mkdtemp(join(tmpdir(), "ligis-parano1d-"));
    const artifactPath = join(dir, "call.json");
    try {
      const client = {
        previewObjectCall: async () => basePreview,
        walletCallObject: async () => {
          throw new Parano1dRpcError(
            "inclusion height changed; preview and authorize the call again",
            -32000,
          );
        },
      } as unknown as Parano1dRpcClient;
      await previewObjectCallArtifact({
        client,
        request: request(),
        artifactPath,
      });
      await assert.rejects(
        () => submitObjectCallArtifact({ client, artifactPath }),
        /inclusion height changed/,
      );
      const artifact = parseJsonLossless(
        await readFile(artifactPath, "utf8"),
      ) as Record<string, unknown>;
      assert.equal(artifact.status, "rejected");
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});

describe("object funding artifacts", () => {
  const openingHex = "aa".repeat(699);
  const fundingObject = {
    opening_hex: openingHex,
    address: PAYEE,
  } as Parameters<typeof planObjectFundingArtifact>[0]["object"];

  function fundingClient(behavior: {
    planCalls?: unknown[];
    fundCalls?: unknown[];
    failFund?: Error;
    result?: Record<string, unknown>;
  }) {
    return {
      walletPlanSend: async (...args: unknown[]) => {
        behavior.planCalls?.push(args);
        return {
          amount_micronoid: 1_000_000,
          fee_micronoid: 9_000,
          total_spend_micronoid: 1_009_000,
          input_count: 1,
          output_count: 2,
          change_micronoid: 500_000,
        };
      },
      walletFundObject: async (...args: unknown[]) => {
        behavior.fundCalls?.push(args);
        if (behavior.failFund) throw behavior.failFund;
        return (
          behavior.result ?? {
            txid: "cd".repeat(32),
            amount_micronoid: 1_000_000,
            fee_micronoid: 9_000,
            input_count: 1,
            output_count: 2,
          }
        );
      },
    } as unknown as Parano1dRpcClient;
  }

  it("plans, persists and submits exactly one funding transaction", async () => {
    const dir = await mkdtemp(join(tmpdir(), "ligis-parano1d-funding-"));
    const artifactPath = join(dir, "funding.json");
    const planCalls: unknown[] = [];
    const fundCalls: unknown[] = [];
    try {
      const client = fundingClient({ planCalls, fundCalls });
      await planObjectFundingArtifact({
        client,
        object: fundingObject,
        amountMicronoid: 1_000_000n,
        feeMicronoid: 9_000n,
        artifactPath,
        expectedSender: SPENDER,
      });
      assert.equal(planCalls.length, 1);
      assert.deepEqual((planCalls[0] as unknown[]).slice(0, 3), [
        PAYEE,
        1_000_000n,
        9_000n,
      ]);
      const submitted = await submitObjectFundingArtifact({
        client,
        artifactPath,
      });
      assert.equal(submitted.status, "submitted");
      assert.equal(fundCalls.length, 1);
      assert.deepEqual(fundCalls[0] as unknown[], [
        openingHex,
        1_000_000n,
        9_000n,
        SPENDER,
      ]);
      await assert.rejects(
        () => submitObjectFundingArtifact({ client, artifactPath }),
        /already submitted/,
      );
      assert.equal(fundCalls.length, 1);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("records funding submission as unknown after a transport failure", async () => {
    const dir = await mkdtemp(join(tmpdir(), "ligis-parano1d-funding-"));
    const artifactPath = join(dir, "funding.json");
    try {
      const client = fundingClient({ failFund: new Error("socket hangup") });
      await planObjectFundingArtifact({
        client,
        object: fundingObject,
        amountMicronoid: 1_000_000n,
        feeMicronoid: 9_000n,
        artifactPath,
      });
      await assert.rejects(
        () => submitObjectFundingArtifact({ client, artifactPath }),
        /socket hangup/,
      );
      const artifact = parseJsonLossless(
        await readFile(artifactPath, "utf8"),
      ) as Record<string, unknown>;
      assert.equal(artifact.status, "submission-unknown");
      assert.equal(artifact.reviewExact, false);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("does not silently accept a mismatched funding response", async () => {
    const dir = await mkdtemp(join(tmpdir(), "ligis-parano1d-funding-"));
    const artifactPath = join(dir, "funding.json");
    try {
      const client = fundingClient({
        result: {
          txid: "cd".repeat(32),
          amount_micronoid: 999_999,
          fee_micronoid: 9_000,
        },
      });
      await planObjectFundingArtifact({
        client,
        object: fundingObject,
        amountMicronoid: 1_000_000n,
        feeMicronoid: 9_000n,
        artifactPath,
      });
      await assert.rejects(
        () => submitObjectFundingArtifact({ client, artifactPath }),
        /differs from the saved plan/,
      );
      const artifact = parseJsonLossless(
        await readFile(artifactPath, "utf8"),
      ) as Record<string, unknown>;
      assert.equal(artifact.status, "response-mismatch");
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});

describe("recovery call preparation", () => {
  it("selects a live successor and previews a terminal no-payout call", async () => {
    const dir = await mkdtemp(join(tmpdir(), "ligis-parano1d-recovery-"));
    const artifactPath = join(dir, "recovery.call.json");
    const successorOpening = "bb".repeat(699);
    const previews: unknown[] = [];
    try {
      const client = {
        walletWatchObject: async () => ({}),
        walletListObjectStates: async () => ({
          states: [
            {
              object: { opening_hex: successorOpening },
              has_balance: true,
            },
          ],
          height: 1300,
          tip_hash: "00".repeat(32),
          next_root: null,
        }),
        getObjectInstances: async (opening: string) => ({
          address: PAYEE,
          height: 1300,
          tip_hash: "00".repeat(32),
          next_slot: null,
          slots:
            opening === successorOpening
              ? [
                  {
                    slot_index: 11,
                    value: 500_000,
                    creation_id: 88,
                    owner: PAYEE,
                    empty: false,
                  },
                ]
              : [],
        }),
        previewObjectCall: async (request: unknown) => {
          previews.push(request);
          return {
            txid: "cd".repeat(32),
            call_height: 1301,
            authority: RECOVERY,
            recovery: true,
            terminal: true,
            successor: null,
          };
        },
      } as unknown as Parano1dRpcClient;
      const artifact = await previewRecoveryArtifact({
        client,
        rootOpeningHex: "aa".repeat(699),
        artifactPath,
        feeMicronoid: 9_000n,
      });
      assert.equal(artifact.status, "previewed");
      const request = previews[0] as Record<string, unknown>;
      assert.equal(request.opening_hex, successorOpening);
      assert.equal(request.slot_index, 11);
      assert.equal(request.creation_id, 88n);
      assert.equal(request.terminal, true);
      assert.equal(request.payout, null);
      assert.equal(artifact.request.expected_txid, "cd".repeat(32));
      assert.equal(artifact.request.expected_recovery, true);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});

describe("Parano1d object payout rail", () => {
  const openingHex = "aa".repeat(699);
  const railTxid = "ef".repeat(32);

  function objectClient(behavior: {
    failExport?: boolean;
    calls?: unknown[];
    previews?: unknown[];
  }) {
    return {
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
      previewObjectCall: async (request: unknown) => {
        behavior.previews?.push(request);
        return {
          txid: railTxid,
          call_height: 1234,
          authority: SPENDER,
          recovery: false,
          terminal: false,
          successor: null,
        };
      },
      walletCallObject: async (request: unknown) => {
        behavior.calls?.push(request);
        return {
          transaction: { txid: railTxid },
          call_height: 1234,
          successor: null,
          output_slot: 8,
        };
      },
      exportObjectReceipt: async () => {
        if (behavior.failExport)
          throw new Error("contract transaction is not confirmed");
        return "aa55";
      },
      verifyObjectReceipt: async () => ({ valid: true }),
    } as unknown as Parano1dRpcClient;
  }

  function transferInput() {
    return {
      requestId: "invoice-inv-42-attempt-1",
      beneficiaryId: PAYEE,
      amount: { amount: 1, currency: "NOID" },
      reference: "INV-42",
      reason: "Market data feed",
    };
  }

  function rail(client: Parano1dRpcClient, artifactDir: string) {
    return new Parano1dObjectRail({
      client,
      openingHex,
      artifactDir,
      feeMicronoid: 9_000n,
      minRetainedMicronoid: 1_000n,
      amountMicronoid: () => 1_000_000n,
    });
  }

  it("previews, persists and submits exactly one object call for a request id", async () => {
    const dir = await mkdtemp(join(tmpdir(), "ligis-parano1d-rail-"));
    const calls: unknown[] = [];
    const previews: unknown[] = [];
    try {
      const client = objectClient({ calls, previews });
      const first = await rail(client, dir).createTransfer(transferInput());
      assert.deepEqual(first, { transferId: railTxid, status: "RECEIVED" });
      assert.equal(previews.length, 1);
      assert.equal(calls.length, 1);
      assert.equal(
        (calls[0] as Record<string, unknown>).expected_txid,
        railTxid,
      );
      assert.equal((calls[0] as Record<string, unknown>).slot_index, 7);
      assert.equal((calls[0] as Record<string, unknown>).creation_id, 42n);

      const second = await rail(client, dir).createTransfer(transferInput());
      assert.deepEqual(second, first);
      assert.equal(previews.length, 1);
      assert.equal(calls.length, 1);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("selects a retained successor incarnation and exports its receipt against that opening", async () => {
    const dir = await mkdtemp(join(tmpdir(), "ligis-parano1d-rail-"));
    const successorOpening = "bb".repeat(699);
    const previews: unknown[] = [];
    const exportedOpenings: string[] = [];
    try {
      const client = {
        walletWatchObject: async () => ({}),
        walletListObjectStates: async () => ({
          states: [
            {
              object: { opening_hex: successorOpening },
              has_balance: true,
            },
          ],
          height: 1233,
          tip_hash: "00".repeat(32),
          next_root: null,
        }),
        getObjectInstances: async (opening: string) => ({
          address: PAYEE,
          height: 1233,
          tip_hash: "00".repeat(32),
          next_slot: null,
          slots:
            opening === successorOpening
              ? [
                  {
                    slot_index: 9,
                    value: 2_000_000,
                    creation_id: 77,
                    owner: PAYEE,
                    empty: false,
                  },
                ]
              : [],
        }),
        previewObjectCall: async (request: unknown) => {
          previews.push(request);
          return {
            txid: railTxid,
            call_height: 1234,
            authority: SPENDER,
            recovery: false,
            terminal: false,
            successor: null,
          };
        },
        walletCallObject: async () => ({
          transaction: { txid: railTxid },
          call_height: 1234,
          successor: null,
          output_slot: 10,
        }),
        exportObjectReceipt: async (opening: string) => {
          exportedOpenings.push(opening);
          return "aa55";
        },
        verifyObjectReceipt: async () => ({ valid: true }),
      } as unknown as Parano1dRpcClient;
      const first = await rail(client, dir).createTransfer(transferInput());
      assert.equal(
        (previews[0] as Record<string, unknown>).opening_hex,
        successorOpening,
      );
      assert.equal((previews[0] as Record<string, unknown>).slot_index, 9);
      assert.equal((previews[0] as Record<string, unknown>).creation_id, 77n);
      assert.deepEqual(await rail(client, dir).getTransfer(first.transferId), {
        transferId: railTxid,
        status: "PAID",
      });
      assert.deepEqual(exportedOpenings, [successorOpening]);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("treats missing canonical receipt as unresolved and a verified receipt as paid", async () => {
    const dir = await mkdtemp(join(tmpdir(), "ligis-parano1d-rail-"));
    try {
      const unconfirmed = rail(objectClient({ failExport: true }), dir);
      await assert.rejects(
        () => unconfirmed.getTransfer(railTxid),
        (err) => err instanceof RailError && err.code === "not_confirmed",
      );
      const confirmed = rail(objectClient({}), dir);
      assert.deepEqual(await confirmed.getTransfer(railTxid), {
        transferId: railTxid,
        status: "PAID",
      });
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("fails before preview when no instance covers amount, fee and reserve", async () => {
    const dir = await mkdtemp(join(tmpdir(), "ligis-parano1d-rail-"));
    const previews: unknown[] = [];
    try {
      const client = objectClient({ previews });
      const underfunded = new Parano1dObjectRail({
        client,
        openingHex,
        artifactDir: dir,
        feeMicronoid: 9_000n,
        minRetainedMicronoid: 1_000n,
        amountMicronoid: () => 2_000_000n,
      });
      await assert.rejects(
        () => underfunded.createTransfer(transferInput()),
        /insufficient_object_balance|no funded Parano1d object instance/,
      );
      assert.equal(previews.length, 0);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
