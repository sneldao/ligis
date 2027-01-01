import { requireO1Address } from "./address.js";
import { parseU64, stringifyJsonWithBigInt } from "./amount.js";
import { parseJsonLossless } from "./json.js";
import type {
  JsonObject,
  ObjectCallPreview,
  ObjectCallRequest,
  ObjectCallResult,
  ObjectDefinition,
  ObjectInfo,
  ObjectInstances,
  ObjectProtocolInfo,
  ObjectReceiptResult,
  ObjectStatus,
  ObjectKnownStates,
  U64Input,
  WalletAddressInfo,
  WalletSendPlan,
  WalletSendResult,
} from "./types.js";

export type FetchLike = (
  url: string,
  init: {
    method: string;
    headers: Record<string, string>;
    body: string;
    signal: AbortSignal;
  },
) => Promise<{ ok: boolean; status: number; text(): Promise<string> }>;

export interface Parano1dRpcClientOptions {
  url: string;
  fetchImpl?: FetchLike;
  timeoutMs?: number;
  authorization?: string;
  allowRemoteOwnerTransport?: boolean;
}

export class Parano1dRpcError extends Error {
  constructor(
    message: string,
    readonly code?: number,
    readonly data?: unknown,
    readonly httpStatus?: number,
  ) {
    super(message);
    this.name = "Parano1dRpcError";
  }
}

function isLoopback(url: URL): boolean {
  const host = url.hostname.toLowerCase();
  return (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host === "::1" ||
    host === "[::1]" ||
    /^127(?:\.[0-9]{1,3}){3}$/.test(host)
  );
}

export class Parano1dRpcClient {
  private readonly url: string;
  private readonly fetchImpl: FetchLike;
  private readonly timeoutMs: number;
  private readonly authorization?: string;

  constructor(options: Parano1dRpcClientOptions) {
    const url = new URL(options.url);
    if (!isLoopback(url) && options.allowRemoteOwnerTransport !== true) {
      throw new Error(
        "Parano1d owner-scope RPC must stay on loopback unless allowRemoteOwnerTransport is explicitly true and a private authenticated transport is used",
      );
    }
    this.url = options.url;
    this.fetchImpl =
      options.fetchImpl ?? (globalThis.fetch as unknown as FetchLike);
    this.timeoutMs = options.timeoutMs ?? 10_000;
    this.authorization = options.authorization;
  }

  async call<T = unknown>(
    methodSuffix: string,
    params: unknown[] = [],
  ): Promise<T> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.timeoutMs);
    const body = stringifyJsonWithBigInt({
      jsonrpc: "2.0",
      id: 1,
      method: `paranoid_${methodSuffix}`,
      params,
    });
    try {
      const response = await this.fetchImpl(this.url, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...(this.authorization ? { authorization: this.authorization } : {}),
        },
        body,
        signal: controller.signal,
      });
      const text = await response.text();
      if (!response.ok)
        throw new Parano1dRpcError(
          `Parano1d RPC HTTP ${response.status}`,
          undefined,
          text,
          response.status,
        );
      let decoded: unknown;
      try {
        decoded = parseJsonLossless(text);
      } catch {
        throw new Parano1dRpcError("Parano1d RPC returned invalid JSON");
      }
      const envelope = decoded as {
        error?: { code?: number; message?: string; data?: unknown };
        result?: T;
      };
      if (envelope.error)
        throw new Parano1dRpcError(
          envelope.error.message ?? "Parano1d RPC error",
          envelope.error.code,
          envelope.error.data,
        );
      return envelope.result as T;
    } finally {
      clearTimeout(timeout);
    }
  }

  getContractProtocol(): Promise<ObjectProtocolInfo> {
    return this.call("getContractProtocol");
  }

  createObject(definition: ObjectDefinition): Promise<ObjectInfo> {
    return this.call("createObject", [definition]);
  }

  getObjectStatus(
    openingHex: string,
    slotIndex: number,
  ): Promise<ObjectStatus> {
    return this.call("getObjectStatus", [openingHex, slotIndex]);
  }

  getObjectInstances(
    openingHex: string,
    fromSlot = 0,
    limit = 64,
  ): Promise<ObjectInstances> {
    return this.call("getObjectInstances", [openingHex, fromSlot, limit]);
  }

  previewObjectCall(request: ObjectCallRequest): Promise<ObjectCallPreview> {
    return this.call("previewObjectCall", [request]);
  }

  walletActiveAddress(): Promise<WalletAddressInfo> {
    return this.call("walletActiveAddress");
  }

  walletPlanSend(
    toAddress: string,
    amountMicronoid: U64Input,
    feeMicronoid: U64Input,
  ): Promise<WalletSendPlan> {
    return this.call("walletPlanSend", [
      requireO1Address(toAddress, "walletPlanSend recipient"),
      parseU64(amountMicronoid, "amount_micronoid"),
      parseU64(feeMicronoid, "fee_micronoid"),
    ]);
  }

  walletFundObject(
    openingHex: string,
    amountMicronoid: U64Input,
    feeMicronoid: U64Input,
    expectedSender?: string,
  ): Promise<WalletSendResult> {
    const params: unknown[] = [
      openingHex,
      parseU64(amountMicronoid, "amount_micronoid"),
      parseU64(feeMicronoid, "fee_micronoid"),
    ];
    if (expectedSender !== undefined) params.push(expectedSender);
    return this.call("walletFundObject", params);
  }

  walletCallObject(request: ObjectCallRequest): Promise<ObjectCallResult> {
    return this.call("walletCallObject", [request]);
  }

  walletWatchObject(openingHex: string): Promise<ObjectInfo> {
    return this.call("walletWatchObject", [openingHex]);
  }

  walletListObjectStates(
    openingHex: string,
    afterRoot: string | null = null,
    limit = 64,
  ): Promise<ObjectKnownStates> {
    return this.call("walletListObjectStates", [openingHex, afterRoot, limit]);
  }

  walletListObjectReceipts(
    openingHex: string,
    afterCursor: string | null = null,
    limit = 64,
  ): Promise<JsonObject> {
    return this.call("walletListObjectReceipts", [
      openingHex,
      afterCursor,
      limit,
    ]);
  }

  exportObjectReceipt(openingHex: string, txid: string): Promise<string> {
    return this.call("exportObjectReceipt", [openingHex, txid]);
  }

  verifyObjectReceipt(receiptHex: string): Promise<ObjectReceiptResult> {
    return this.call("verifyObjectReceipt", [receiptHex]);
  }

  walletImportObjectReceipt(
    receiptHex: string,
    expectedOpeningHex?: string,
  ): Promise<ObjectReceiptResult> {
    const params: unknown[] = [receiptHex];
    if (expectedOpeningHex !== undefined) params.push(expectedOpeningHex);
    return this.call("walletImportObjectReceipt", params);
  }
}

export function objectCallRequest(input: {
  openingHex: string;
  slotIndex: number;
  creationId: U64Input;
  terminal: boolean;
  payout?: { address: string; amountMicronoid: U64Input } | null;
  feeMicronoid: U64Input;
  expectedAuthority?: string;
}): ObjectCallRequest {
  if (
    !Number.isSafeInteger(input.slotIndex) ||
    input.slotIndex < 0 ||
    input.slotIndex > 0xffffffff
  )
    throw new RangeError("slotIndex must be a u32");
  if (!/^[0-9a-f]{1398}$/.test(input.openingHex))
    throw new TypeError(
      "openingHex must be the exact 699-byte opening as 1,398 hex characters",
    );
  return {
    opening_hex: input.openingHex,
    slot_index: input.slotIndex,
    creation_id: parseU64(input.creationId, "creation_id"),
    terminal: input.terminal,
    payout: input.payout
      ? {
          address: requireO1Address(input.payout.address, "payout address"),
          amount_micronoid: parseU64(
            input.payout.amountMicronoid,
            "payout.amount_micronoid",
          ),
        }
      : null,
    fee_micronoid: parseU64(input.feeMicronoid, "fee_micronoid"),
    ...(input.expectedAuthority
      ? {
          expected_authority: requireO1Address(
            input.expectedAuthority,
            "expected authority",
          ),
        }
      : {}),
  };
}

export function bindReviewToRequest(
  request: ObjectCallRequest,
  preview: ObjectCallPreview,
): ObjectCallRequest {
  if (!/^[0-9a-fA-F]{64}$/.test(preview.txid))
    throw new TypeError("preview transaction ID is not 64 hex characters");
  if (typeof preview.authority !== "string" || preview.authority.length === 0)
    throw new TypeError("preview authority missing");
  requireO1Address(preview.authority, "preview authority");
  if (typeof preview.recovery !== "boolean")
    throw new TypeError("preview recovery flag missing");
  return {
    ...request,
    expected_txid: preview.txid,
    expected_call_height: BigInt(preview.call_height),
    expected_authority: preview.authority,
    expected_recovery: preview.recovery,
  };
}
