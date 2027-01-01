import { createHash } from "node:crypto";
import { join } from "node:path";
import { readdir } from "node:fs/promises";
import { requireO1Address } from "./address.js";
import { parseU64, microNoidToNoidText } from "./amount.js";
import { objectCallRequest, type Parano1dRpcClient } from "./client.js";
import {
  selectObjectIncarnationSlot,
  selectObjectSlot,
} from "./incarnations.js";
import {
  previewObjectCallArtifact,
  readObjectCallArtifact,
  submitObjectCallArtifact,
  type ObjectCallArtifact,
} from "./lifecycle.js";
import type { U64Input } from "./types.js";

export { selectObjectSlot } from "./incarnations.js";

export interface RailMoney {
  amount: number;
  currency: string;
}

export interface RailTransferHandle {
  transferId: string;
  status: string;
}

export interface RailCreateTransferInput {
  requestId: string;
  beneficiaryId: string;
  amount: RailMoney;
  reference: string;
  reason: string;
}

export class RailError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "RailError";
  }
}

function jsonU64(value: number | bigint, name: string): bigint {
  if (typeof value === "bigint") return value;
  if (Number.isSafeInteger(value) && value >= 0) return BigInt(value);
  throw new TypeError(`${name} is not a safe non-negative integer`);
}

function artifactExists(
  artifact: ObjectCallArtifact | undefined,
): artifact is ObjectCallArtifact {
  return artifact !== undefined;
}

export interface Parano1dObjectRailOptions {
  client: Parano1dRpcClient;
  openingHex: string;
  artifactDir: string;
  feeMicronoid: U64Input;
  minRetainedMicronoid?: U64Input;
  amountMicronoid?: (input: RailCreateTransferInput) => U64Input;
  terminal?: boolean;
  instanceLimit?: number;
}

/**
 * Procurement-rail facade over one funded Parano1d contract object.
 *
 * `createTransfer` means mempool admission of a contract call, not confirmed
 * settlement. Confirmation is deliberately read through canonical receipt
 * export/verification in `getTransfer`; an absent receipt is unresolved, not
 * proof that the payment failed.
 */
export class Parano1dObjectRail {
  private readonly feeMicronoid: bigint;
  private readonly minRetainedMicronoid: bigint;

  constructor(private readonly options: Parano1dObjectRailOptions) {
    if (!/^[0-9a-f]{1398}$/.test(options.openingHex))
      throw new TypeError("openingHex must be the exact 699-byte opening hex");
    this.feeMicronoid = parseU64(options.feeMicronoid, "fee_micronoid");
    this.minRetainedMicronoid = parseU64(
      options.minRetainedMicronoid ?? 0n,
      "min_retained_micronoid",
    );
  }

  private artifactPath(requestId: string): string {
    const digest = createHash("sha256").update(requestId, "utf8").digest("hex");
    return join(this.options.artifactDir, `${digest}.call.json`);
  }

  private async readArtifact(
    requestId: string,
  ): Promise<ObjectCallArtifact | undefined> {
    try {
      return await readObjectCallArtifact(this.artifactPath(requestId));
    } catch (error) {
      if (
        error &&
        typeof error === "object" &&
        "code" in error &&
        error.code === "ENOENT"
      )
        return undefined;
      throw error;
    }
  }

  private amountMicronoid(input: RailCreateTransferInput): bigint {
    if (this.options.amountMicronoid)
      return parseU64(this.options.amountMicronoid(input), "amount_micronoid");
    throw new TypeError(
      "amountMicronoid conversion is required; Ligis invoice amounts are not implicitly NOID amounts",
    );
  }

  private async artifactPaths(): Promise<string[]> {
    let entries: string[];
    try {
      entries = await readdir(this.options.artifactDir);
    } catch (error) {
      if (
        error &&
        typeof error === "object" &&
        "code" in error &&
        error.code === "ENOENT"
      )
        return [];
      throw error;
    }
    return entries
      .filter((entry) => entry.endsWith(".call.json"))
      .sort()
      .map((entry) => join(this.options.artifactDir, entry));
  }

  private async artifactByTxid(transferId: string) {
    for (const path of await this.artifactPaths()) {
      const artifact = await readObjectCallArtifact(path);
      const txid = artifact.result?.transaction.txid ?? artifact.preview.txid;
      if (txid === transferId) return artifact;
    }
    return undefined;
  }

  async createTransfer(
    input: RailCreateTransferInput,
  ): Promise<RailTransferHandle> {
    const existing = await this.readArtifact(input.requestId);
    if (artifactExists(existing)) {
      if (existing.status === "submitted")
        return {
          transferId:
            existing.result?.transaction.txid ?? existing.preview.txid,
          status: "RECEIVED",
        };
      if (existing.status === "submission-unknown")
        throw new RailError(
          "prior Parano1d call submission outcome is unknown; reconcile the saved artifact instead of retrying",
          "submission_unknown",
        );
      if (existing.status === "response-mismatch")
        throw new RailError(
          "prior Parano1d call response differed from its review; manual inspection required",
          "response_mismatch",
          422,
        );
      if (existing.status === "rejected")
        throw new RailError(
          `Parano1d call was rejected before admission: ${existing.error?.message ?? "see artifact"}`,
          "rejected_before_admission",
          422,
        );
      const submitted = await submitObjectCallArtifact({
        client: this.options.client,
        artifactPath: this.artifactPath(input.requestId),
      });
      return {
        transferId:
          submitted.result?.transaction.txid ?? submitted.preview.txid,
        status: "RECEIVED",
      };
    }

    const amount = this.amountMicronoid(input);
    const required = amount + this.feeMicronoid + this.minRetainedMicronoid;
    const selection = await selectObjectIncarnationSlot(
      this.options.client,
      this.options.openingHex,
      required,
      this.options.instanceLimit ?? 64,
    );
    if (!selection)
      throw new RailError(
        "no funded Parano1d object instance can cover amount, fee and retained reserve",
        "insufficient_object_balance",
        422,
      );

    const request = objectCallRequest({
      openingHex: selection.openingHex,
      slotIndex: selection.slot.slot_index,
      creationId: jsonU64(selection.slot.creation_id, "slot.creation_id"),
      terminal: this.options.terminal ?? false,
      payout: {
        address: requireO1Address(input.beneficiaryId, "payout recipient"),
        amountMicronoid: amount,
      },
      feeMicronoid: this.feeMicronoid,
    });
    const artifactPath = this.artifactPath(input.requestId);
    await previewObjectCallArtifact({
      client: this.options.client,
      request,
      artifactPath,
    });
    let submitted;
    try {
      submitted = await submitObjectCallArtifact({
        client: this.options.client,
        artifactPath,
      });
    } catch (error) {
      const artifact = await readObjectCallArtifact(artifactPath);
      if (artifact.status === "rejected")
        throw new RailError(
          `Parano1d call was rejected before admission: ${artifact.error?.message ?? "see artifact"}`,
          "rejected_before_admission",
          422,
        );
      throw error;
    }
    return {
      transferId: submitted.result?.transaction.txid ?? submitted.preview.txid,
      status: "RECEIVED",
    };
  }

  async findByRequestId(requestId: string): Promise<RailTransferHandle | null> {
    const artifact = await this.readArtifact(requestId);
    if (!artifact || artifact.status === "previewed") return null;
    if (artifact.status === "response-mismatch")
      throw new RailError(
        "prior Parano1d call response differed from its review; manual inspection required",
        "response_mismatch",
        422,
      );
    if (artifact.status === "rejected")
      throw new RailError(
        `Parano1d call was rejected before admission: ${artifact.error?.message ?? "see artifact"}`,
        "rejected_before_admission",
        422,
      );
    return {
      transferId: artifact.result?.transaction.txid ?? artifact.preview.txid,
      status: "RECEIVED",
    };
  }

  async getTransfer(transferId: string): Promise<RailTransferHandle> {
    const artifact = await this.artifactByTxid(transferId);
    if (artifact?.status === "response-mismatch")
      throw new RailError(
        "prior Parano1d call response differed from its review; manual inspection required",
        "response_mismatch",
        422,
      );
    const openingHex = artifact?.request.opening_hex ?? this.options.openingHex;
    let receiptHex: string;
    try {
      receiptHex = await this.options.client.exportObjectReceipt(
        openingHex,
        transferId,
      );
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      throw new RailError(
        `Parano1d contract call is not confirmed or no canonical receipt is retained: ${detail}`,
        "not_confirmed",
        404,
      );
    }
    const verified = await this.options.client.verifyObjectReceipt(receiptHex);
    if (!verified.valid)
      throw new RailError(
        "exported Parano1d object receipt did not verify",
        "invalid_receipt",
        422,
      );
    return { transferId, status: "PAID" };
  }

  async getBalance(_currency: string): Promise<number> {
    const instances = await this.options.client.getObjectInstances(
      this.options.openingHex,
      0,
      this.options.instanceLimit ?? 64,
    );
    const total = instances.slots.reduce(
      (sum, slot) =>
        sum + (slot.empty ? 0n : jsonU64(slot.value, "slot.value")),
      0n,
    );
    return Number(microNoidToNoidText(total));
  }

  async getBeneficiaryFingerprint(beneficiaryId: string): Promise<string> {
    return requireO1Address(beneficiaryId, "payout recipient");
  }
}
