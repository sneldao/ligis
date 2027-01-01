import { parseU64 } from "./amount.js";
import type { Parano1dRpcClient } from "./client.js";
import type { ObjectInstances, U64Input } from "./types.js";

function jsonU64(value: number | bigint, name: string): bigint {
  if (typeof value === "bigint") return value;
  if (Number.isSafeInteger(value) && value >= 0) return BigInt(value);
  throw new TypeError(`${name} is not a safe non-negative integer`);
}

export function selectObjectSlot(
  instances: ObjectInstances,
  requiredMicronoid: U64Input,
) {
  const required = parseU64(requiredMicronoid, "required_micronoid");
  return instances.slots
    .filter((slot) => !slot.empty)
    .find((slot) => jsonU64(slot.value, "slot.value") >= required);
}

export async function retainedOpeningHexes(
  client: Parano1dRpcClient,
  rootOpeningHex: string,
): Promise<string[]> {
  const openings = [rootOpeningHex];
  if (
    typeof client.walletWatchObject !== "function" ||
    typeof client.walletListObjectStates !== "function"
  )
    return openings;
  await client.walletWatchObject(rootOpeningHex);
  const known = await client.walletListObjectStates(rootOpeningHex, null, 64);
  for (const state of known.states) {
    if (!state.has_balance) continue;
    const openingHex = state.object?.opening_hex;
    if (typeof openingHex !== "string") continue;
    if (!/^[0-9a-f]{1398}$/.test(openingHex))
      throw new TypeError("retained successor opening has malformed hex");
    if (!openings.includes(openingHex)) openings.push(openingHex);
  }
  return openings;
}

export async function selectObjectIncarnationSlot(
  client: Parano1dRpcClient,
  rootOpeningHex: string,
  requiredMicronoid: U64Input,
  instanceLimit = 64,
) {
  for (const openingHex of await retainedOpeningHexes(client, rootOpeningHex)) {
    const instances = await client.getObjectInstances(
      openingHex,
      0,
      instanceLimit,
    );
    const slot = selectObjectSlot(instances, requiredMicronoid);
    if (slot) return { openingHex, slot };
  }
  return undefined;
}
