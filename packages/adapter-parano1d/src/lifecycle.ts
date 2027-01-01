import { readFile } from "node:fs/promises";
import {
  bindReviewToRequest,
  Parano1dRpcError,
  type Parano1dRpcClient,
} from "./client.js";
import { writeJsonAtomic } from "./artifact-io.js";
import { canonicalJson, parseJsonLossless } from "./json.js";
import type {
  ObjectCallPreview,
  ObjectCallRequest,
  ObjectCallResult,
} from "./types.js";

export type ObjectCallArtifact = {
  schema: "ligis.parano1d-call-artifact/v0";
  status:
    | "previewed"
    | "submitted"
    | "rejected"
    | "submission-unknown"
    | "response-mismatch";
  request: ObjectCallRequest;
  preview: ObjectCallPreview;
  result?: ObjectCallResult;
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

function normalizeArtifactNumbers(
  artifact: ObjectCallArtifact,
): ObjectCallArtifact {
  artifact.request.creation_id = asU64BigInt(
    artifact.request.creation_id,
    "creation_id",
  );
  artifact.request.fee_micronoid = asU64BigInt(
    artifact.request.fee_micronoid,
    "fee_micronoid",
  );
  if (artifact.request.payout)
    artifact.request.payout.amount_micronoid = asU64BigInt(
      artifact.request.payout.amount_micronoid,
      "payout.amount_micronoid",
    );
  if (artifact.request.expected_call_height !== undefined)
    artifact.request.expected_call_height = asU64BigInt(
      artifact.request.expected_call_height,
      "expected_call_height",
    );
  return artifact;
}

export async function readObjectCallArtifact(
  path: string,
): Promise<ObjectCallArtifact> {
  const artifact = parseJsonLossless(
    await readFile(path, "utf8"),
  ) as ObjectCallArtifact;
  if (artifact.schema !== "ligis.parano1d-call-artifact/v0")
    throw new TypeError("not a Ligis Parano1d call artifact");
  return normalizeArtifactNumbers(artifact);
}

export async function previewObjectCallArtifact(input: {
  client: Parano1dRpcClient;
  request: ObjectCallRequest;
  artifactPath: string;
  now?: () => Date;
}): Promise<ObjectCallArtifact> {
  try {
    await readObjectCallArtifact(input.artifactPath);
    throw new Error(
      "call artifact already exists; inspect it instead of replacing the saved review",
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
  const preview = await input.client.previewObjectCall(input.request);
  const request = bindReviewToRequest(input.request, preview);
  const at = (input.now?.() ?? new Date()).toISOString();
  const artifact: ObjectCallArtifact = {
    schema: "ligis.parano1d-call-artifact/v0",
    status: "previewed",
    request,
    preview,
    createdAt: at,
    updatedAt: at,
  };
  await writeJsonAtomic(input.artifactPath, artifact);
  return artifact;
}

function sameCanonical(a: unknown, b: unknown): boolean {
  return canonicalJson(a) === canonicalJson(b);
}

export async function submitObjectCallArtifact(input: {
  client: Parano1dRpcClient;
  artifactPath: string;
  now?: () => Date;
}): Promise<ObjectCallArtifact> {
  const artifact = await readObjectCallArtifact(input.artifactPath);
  if (artifact.status === "submitted")
    throw new Error(
      "call artifact is already submitted; inspect its transaction before authorizing another call",
    );
  if (artifact.status === "submission-unknown")
    throw new Error(
      "prior call submission outcome is unknown; inspect the saved transaction/review before retrying",
    );
  if (artifact.status !== "previewed")
    throw new Error(`cannot submit call artifact in state ${artifact.status}`);

  const at = () => (input.now?.() ?? new Date()).toISOString();
  let result: ObjectCallResult;
  try {
    result = await input.client.walletCallObject(artifact.request);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const definiteRejection =
      error instanceof Parano1dRpcError &&
      error.code !== undefined &&
      !/transaction identity changed|already admitted/i.test(message);
    const failed: ObjectCallArtifact = {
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

  const matches =
    result.transaction?.txid === artifact.preview.txid &&
    sameCanonical(result.call_height, artifact.preview.call_height) &&
    sameCanonical(result.successor, artifact.preview.successor);

  const next: ObjectCallArtifact = {
    ...artifact,
    status: matches ? "submitted" : "response-mismatch",
    result,
    updatedAt: at(),
  };
  await writeJsonAtomic(input.artifactPath, next);
  if (!matches)
    throw new Error(
      "call response differs from the saved review; inspect the reviewed transaction before authorizing again",
    );
  return next;
}
