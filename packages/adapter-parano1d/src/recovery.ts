import { parseU64 } from "./amount.js";
import { objectCallRequest, type Parano1dRpcClient } from "./client.js";
import { selectObjectIncarnationSlot } from "./incarnations.js";
import {
  previewObjectCallArtifact,
  submitObjectCallArtifact,
  type ObjectCallArtifact,
} from "./lifecycle.js";
import type { U64Input } from "./types.js";

export async function previewRecoveryArtifact(input: {
  client: Parano1dRpcClient;
  rootOpeningHex: string;
  artifactPath: string;
  feeMicronoid: U64Input;
  instanceLimit?: number;
  now?: () => Date;
}): Promise<ObjectCallArtifact> {
  const feeMicronoid = parseU64(input.feeMicronoid, "fee_micronoid");
  const selection = await selectObjectIncarnationSlot(
    input.client,
    input.rootOpeningHex,
    feeMicronoid,
    input.instanceLimit ?? 64,
  );
  if (!selection)
    throw new Error(
      "no live Parano1d object instance can cover the recovery call fee",
    );
  const request = objectCallRequest({
    openingHex: selection.openingHex,
    slotIndex: selection.slot.slot_index,
    creationId:
      typeof selection.slot.creation_id === "number"
        ? BigInt(selection.slot.creation_id)
        : selection.slot.creation_id,
    terminal: true,
    payout: null,
    feeMicronoid,
  });
  return previewObjectCallArtifact({
    client: input.client,
    request,
    artifactPath: input.artifactPath,
    now: input.now,
  });
}

export { submitObjectCallArtifact as submitRecoveryArtifact };
