import type { U64Input } from "./types.js";

const MAX_U64 = (1n << 64n) - 1n;
const MICRO_PER_NOID = 1_000_000n;

export function parseU64(value: U64Input, name = "u64"): bigint {
  if (typeof value === "bigint") {
    if (value < 0n || value > MAX_U64)
      throw new RangeError(`${name} is outside u64`);
    return value;
  }
  if (!/^(0|[1-9][0-9]*)$/.test(value))
    throw new TypeError(`${name} must be a canonical decimal u64 string`);
  const parsed = BigInt(value);
  if (parsed > MAX_U64) throw new RangeError(`${name} is outside u64`);
  return parsed;
}

/** Convert decimal NOID text to integer μNOID without floating point. */
export function noidToMicroNoid(noid: string): bigint {
  const match = /^([0-9]+)(?:\.([0-9]+))?$/.exec(noid);
  if (!match) throw new TypeError("NOID amount must be decimal text");
  const whole = BigInt(match[1]);
  const fraction = match[2] ?? "";
  if (fraction.length > 6)
    throw new RangeError("NOID amount has more than six decimal places");
  return whole * MICRO_PER_NOID + BigInt((fraction + "000000").slice(0, 6));
}

export function microNoidToNoidText(micronoid: U64Input): string {
  const value = parseU64(micronoid, "micronoid");
  const whole = value / MICRO_PER_NOID;
  const fraction = (value % MICRO_PER_NOID).toString().padStart(6, "0");
  return `${whole}.${fraction}`.replace(/\.?(0+)$/, "");
}

/** JSON.stringify equivalent that emits bigint values as JSON numbers. */
export function stringifyJsonWithBigInt(value: unknown): string {
  if (value === null) return "null";
  if (typeof value === "string") return JSON.stringify(value);
  if (typeof value === "boolean") return value ? "true" : "false";
  if (typeof value === "bigint") return value.toString();
  if (typeof value === "number") {
    if (!Number.isFinite(value))
      throw new TypeError("non-finite number in JSON");
    return JSON.stringify(value);
  }
  if (Array.isArray(value))
    return `[${value.map((item) => (item === undefined ? "null" : stringifyJsonWithBigInt(item))).join(",")}]`;
  if (typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>).filter(
      ([, v]) => v !== undefined,
    );
    return `{${entries
      .map(([k, v]) => `${JSON.stringify(k)}:${stringifyJsonWithBigInt(v)}`)
      .join(",")}}`;
  }
  throw new TypeError(`unsupported JSON value: ${typeof value}`);
}
