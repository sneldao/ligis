import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { invoiceExample } from "../lib/invoice-example";
import { buildPaymentMemoryPack } from "../lib/payment-memory-pack";

function usage(): never {
  console.error(`Usage:
  node --conditions=react-server --import tsx scripts/reproduce-payment-memory-pack.ts [options]

Options:
  --out FILE          write the regenerated pack JSON to FILE; otherwise JSON goes to stdout
  --compare FILE|URL  compare the regenerated pack with a saved or public pack
  --expect-hash HEX   require the regenerated packHash to equal HEX
`);
  process.exit(2);
}

function normalize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(normalize);
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(
      Object.keys(value as Record<string, unknown>)
        .sort()
        .map((key) => [
          key,
          normalize((value as Record<string, unknown>)[key]),
        ]),
    );
  }
  return value;
}

function sameJson(a: unknown, b: unknown): boolean {
  try {
    assert.deepStrictEqual(normalize(a), normalize(b));
    return true;
  } catch {
    return false;
  }
}

function differingTopLevelKeys(a: unknown, b: unknown): string[] {
  if (
    a === null ||
    b === null ||
    typeof a !== "object" ||
    typeof b !== "object" ||
    Array.isArray(a) ||
    Array.isArray(b)
  )
    return [];
  const left = a as Record<string, unknown>;
  const right = b as Record<string, unknown>;
  return [...new Set([...Object.keys(left), ...Object.keys(right)])]
    .sort()
    .filter((key) => !sameJson(left[key], right[key]));
}

async function readJson(source: string): Promise<unknown> {
  if (source.startsWith("https://") || source.startsWith("http://")) {
    const response = await fetch(source, {
      headers: { accept: "application/json" },
    });
    if (!response.ok)
      throw new Error(`fetch failed with HTTP ${response.status}: ${source}`);
    return response.json();
  }
  return JSON.parse(await readFile(source, "utf8"));
}

const args = parseArgs({
  args: process.argv.slice(2),
  allowPositionals: false,
  options: {
    out: { type: "string" },
    compare: { type: "string" },
    "expect-hash": { type: "string" },
    help: { type: "boolean", default: false },
  },
}).values;

if (args.help) usage();

const pack = buildPaymentMemoryPack(await invoiceExample());
const text = `${JSON.stringify(pack, null, 2)}\n`;
if (args.out) await writeFile(args.out, text, "utf8");
else process.stdout.write(text);

const human = (line = "") => {
  if (args.out) console.log(line);
  else console.error(line);
};

let failed = false;
human("Ligis payment-memory pack reproduced");
human(`packHash: ${pack.packHash}`);
human(`generatedAt: ${pack.generatedAt}`);
human(`status: ${pack.status}`);
human(`artifacts: ${pack.artifacts.length}`);

if (args["expect-hash"]) {
  const expected = args["expect-hash"].toLowerCase();
  if (pack.packHash === expected) human(`expected hash: match ${expected}`);
  else {
    failed = true;
    human(`expected hash: mismatch ${pack.packHash} != ${expected}`);
  }
}

if (args.compare) {
  try {
    const comparison = await readJson(args.compare);
    if (sameJson(pack, comparison)) {
      human(`comparison: match ${args.compare}`);
    } else {
      failed = true;
      const keys = differingTopLevelKeys(pack, comparison);
      human(`comparison: mismatch ${args.compare}`);
      if (keys.length) human(`differing top-level keys: ${keys.join(", ")}`);
    }
  } catch (error) {
    failed = true;
    human(
      `comparison: error ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

if (args.out) {
  human(`wrote: ${args.out}`);
  human(
    `verify independently: python3 scripts/verify-payment-memory-pack.py ${args.out}`,
  );
}

if (failed) process.exit(1);
