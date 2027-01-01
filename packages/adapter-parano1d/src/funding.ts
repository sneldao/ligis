import { readFile } from "node:fs/promises";
import { writeJsonAtomic } from "./artifact-io.js";
import { requireO1Address } from "./address.js";
import { parseU64 } from "./amount.js";
import { Parano1dRpcError, type Parano1dRpcClient } from "./client.js";
import { parseJsonLossless } from "./json.js";
import type {
  ObjectInfo,
  U64Input,
  WalletSendPlan,
  WalletSendResult,
} from "./types.js";

export type ObjectFundingArtifact = {
  schema: "ligis.parano1d-funding-artifact/v0";
  status:
    | "planned"
    | "submitted"
    | "rejected"
    | "submission-unknown"
    | "response-mismatch";
  openingHex: string;
  objectAddress: string;
  amountMicronoid: bigint;
  feeMicronoid: bigint;
  expectedSender?: string;
  reviewExact: false;
  plan?: WalletSendPlan;
  result?: WalletSendResult;
  error?: { name: string; message: string };
  createdAt: string;
  updatedAt: string;
};

function asU64BigInt(value: unknown, name: string): bigint {
  if (typeof value === "bigint") return value;
  if (typeof value === "number" && Number.isSafeInteger(value) && value >= 0)
    return BigInt(value);
  throw new TypeError(`${name} is not a safe non-negative integer in artifact`);
}

function normalizeFundingArtifact(
  artifact: ObjectFundingArtifact,
): ObjectFundingArtifact {
  artifact.amountMicronoid = asU64BigInt(
    artifact.amountMicronoid,
    "amountMicronoid",
  );
  artifact.feeMicronoid = asU64BigInt(artifact.feeMicronoid, "feeMicronoid");
  return artifact;
}

export async function readObjectFundingArtifact(
  path: string,
): Promise<ObjectFundingArtifact> {
  const artifact = parseJsonLossless(
    await readFile(path, "utf8"),
  ) as ObjectFundingArtifact;
  if (artifact.schema !== "ligis.parano1d-funding-artifact/v0")
    throw new TypeError("not a Ligis Parano1d funding artifact");
  return normalizeFundingArtifact(artifact);
}

function validateFunding(input: {
  openingHex: string;
  objectAddress: string;
  amountMicronoid: U64Input;
  feeMicronoid: U64Input;
  expectedSender?: string;
}) {
  if (!/^[0-9a-f]{1398}$/.test(input.openingHex))
    throw new TypeError("openingHex must be the exact 699-byte opening hex");
  const amountMicronoid = parseU64(input.amountMicronoid, "amount_micronoid");
  if (amountMicronoid === 0n)
    throw new RangeError("funding amount must be positive");
  return {
    amountMicronoid,
    feeMicronoid: parseU64(input.feeMicronoid, "fee_micronoid"),
    objectAddress: requireO1Address(input.objectAddress, "object address"),
    expectedSender: input.expectedSender
      ? requireO1Address(input.expectedSender, "expected sender")
      : undefined,
  };
}

export async function planObjectFundingArtifact(input: {
  client: Parano1dRpcClient;
  object: ObjectInfo;
  amountMicronoid: U64Input;
  feeMicronoid: U64Input;
  artifactPath: string;
  expectedSender?: string;
  now?: () => Date;
}): Promise<ObjectFundingArtifact> {
  try {
    await readObjectFundingArtifact(input.artifactPath);
    throw new Error(
      "funding artifact already exists; inspect it instead of replacing the saved plan",
    );
  } catch (error) {
    if (!(
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "ENOENT"
    ))
      throw error;
  }
  const checked = validateFunding({
    openingHex: input.object.opening_hex,
    objectAddress: input.object.address,
    amountMicronoid: input.amountMicronoid,
    feeMicronoid: input.feeMicronoid,
    expectedSender: input.expectedSender,
  });
  const plan = await input.client.walletPlanSend(
    checked.objectAddress,
    checked.amountMicronoid,
    checked.feeMicronoid,
  );
  const at = (input.now?.() ?? new Date()).toISOString();
  const artifact: ObjectFundingArtifact = {
    schema: "ligis.parano1d-funding-artifact/v0",
    status: "planned",
    openingHex: input.object.opening_hex,
    objectAddress: checked.objectAddress,
    amountMicronoid: checked.amountMicronoid,
    feeMicronoid: checked.feeMicronoid,
    expectedSender: checked.expectedSender,
    reviewExact: false,
    plan,
    createdAt: at,
    updatedAt: at,
  };
  await writeJsonAtomic(input.artifactPath, artifact);
  return artifact;
}

export async function submitObjectFundingArtifact(input: {
  client: Parano1dRpcClient;
  artifactPath: string;
  now?: () => Date;
}): Promise<ObjectFundingArtifact> {
  const artifact = await readObjectFundingArtifact(input.artifactPath);
  if (artifact.status === "submitted")
    throw new Error(
      "funding artifact is already submitted; inspect its transaction before authorizing another funding payment",
    );
  if (artifact.status === "submission-unknown")
    throw new Error(
      "prior funding submission outcome is unknown; reconcile the wallet and chain before retrying",
    );
  if (artifact.status !== "planned")
    throw new Error(
      `cannot submit funding artifact in state ${artifact.status}`,
    );

  const at = () => (input.now?.() ?? new Date()).toISOString();
  let result: WalletSendResult;
  try {
    result = await input.client.walletFundObject(
      artifact.openingHex,
      artifact.amountMicronoid,
      artifact.feeMicronoid,
      artifact.expectedSender,
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const definiteRejection =
      error instanceof Parano1dRpcError &&
      error.code !== undefined &&
      !/transaction identity changed|already admitted/i.test(message);
    const failed: ObjectFundingArtifact = {
      ...artifact,
      status: definiteRejection ? "rejected" : "submission-unknown",
      error:
        error instanceof Error
          ? { name: error.name, message: error.message }
          : { name: "unknown", message },
      updatedAt: at(),
    };
    await writeJsonAtomic(input.artifactPath, failed);
    throw error;
  }

  const amountMatches =
    result.amount_micronoid === undefined ||
    asU64BigInt(result.amount_micronoid, "result.amount_micronoid") ===
      artifact.amountMicronoid;
  const txidMatches = /^[0-9a-fA-F]{64}$/.test(result.txid);
  const matches = amountMatches && txidMatches;
  const next: ObjectFundingArtifact = {
    ...artifact,
    status: matches ? "submitted" : "response-mismatch",
    result,
    updatedAt: at(),
  };
  await writeJsonAtomic(input.artifactPath, next);
  if (!matches)
    throw new Error(
      "funding response differs from the saved plan; inspect the wallet before authorizing again",
    );
  return next;
}
