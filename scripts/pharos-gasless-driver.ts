#!/usr/bin/env tsx
/**
 * Build Gasless on Pharos — LigisSponsor policy driver.
 *
 * Read-only rehearsal of the real Pharos type-0x53 contract-payer path:
 *
 *   1. ENVELOPE — build the 8-field `PaymentContext` the node constructs
 *      from a 0x53 transaction and ABI-encode `willPay(ctx)` offline. The
 *      selector must be 0x1e0cf379; `payerData` is opaque bytes.
 *   2. POLICY   — when LIGIS_SPONSOR_ADDRESS is set and the RPC is reachable,
 *      read the deployed policy and evaluate `checkPayment` for the baseline,
 *      over-cap, wrong-target, and not-eligible boundary contexts. No writes,
 *      no funds needed.
 *
 * Usage:
 *   npx tsx scripts/pharos-gasless-driver.ts
 *
 * Optional env:
 *   LIGIS_NETWORK            network key (default "atlantic-testnet")
 *   LIGIS_RPC_URL            RPC override (default from assets/networks.json)
 *   LIGIS_SPONSOR_ADDRESS    deployed LigisSponsor (skips live policy if unset)
 *   LIGIS_SPONSOR_SENDER     sender address to check (default zero address)
 *   LIGIS_SPONSOR_CAPABILITY capability string (default "kyc.basic")
 *
 * Exit codes: 0 ok · 2 config error · 3 RPC/chain error · 4 policy failure.
 * A STOP decision on a boundary case is an expected PASS, not a failure.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createPublicClient, http, keccak256, toHex, type Address } from "viem";
import { capabilityHash } from "@ligis/core";

const NETWORK = process.env.LIGIS_NETWORK ?? "atlantic-testnet";
const WILLPAY_SIGNATURE =
  "willPay((uint256,address,uint64,uint64,uint256,uint256,(address,uint256,bytes)[],bytes))";
const WILLPAY_SELECTOR = "0x1e0cf379";
const RUN_UINT256_SELECTOR = "0xa444f5e9";

/** Enum order in LigisSponsor.Decision; index 0 is the only approval. */
const DECISION = [
  "Approved",
  "Paused",
  "SenderMismatch",
  "WrongChain",
  "NotSingleCall",
  "WrongTarget",
  "NonZeroValue",
  "WrongSelector",
  "GasLimitTooHigh",
  "NotEligible",
  "InsufficientBudget",
] as const;

const CTX_COMPONENTS = [
  { name: "chainId", type: "uint256" },
  { name: "sender", type: "address" },
  { name: "nonce", type: "uint64" },
  { name: "gasLimit", type: "uint64" },
  { name: "maxFeePerGas", type: "uint256" },
  { name: "effectivePriorityFeePerGas", type: "uint256" },
  {
    name: "calls",
    type: "tuple[]",
    components: [
      { name: "to", type: "address" },
      { name: "value", type: "uint256" },
      { name: "data", type: "bytes" },
    ],
  },
  { name: "payerData", type: "bytes" },
] as const;

const SPONSOR_ABI = [
  {
    type: "function",
    name: "willPay",
    stateMutability: "nonpayable",
    inputs: [{ name: "ctx", type: "tuple", components: CTX_COMPONENTS }],
    outputs: [{ name: "", type: "bool" }],
  },
  {
    type: "function",
    name: "checkPayment",
    stateMutability: "view",
    inputs: [{ name: "ctx", type: "tuple", components: CTX_COMPONENTS }],
    outputs: [
      { name: "decision", type: "uint8" },
      { name: "reserveWei", type: "uint256" },
      { name: "remainingWei", type: "uint256" },
    ],
  },
  {
    type: "function",
    name: "paused",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "bool" }],
  },
  {
    type: "function",
    name: "eligible",
    stateMutability: "view",
    inputs: [{ name: "", type: "address" }],
    outputs: [{ name: "", type: "bool" }],
  },
  {
    type: "function",
    name: "remainingBudgetWei",
    stateMutability: "view",
    inputs: [{ name: "", type: "address" }],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "function",
    name: "allowedTarget",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "address" }],
  },
  {
    type: "function",
    name: "allowedSelector",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "bytes4" }],
  },
  {
    type: "function",
    name: "maxGasLimitPerTx",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint64" }],
  },
  {
    type: "function",
    name: "requiredCapability",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "bytes32" }],
  },
] as const;

const BOLD = "\x1b[1m";
const DIM = "\x1b[2m";
const GREEN = "\x1b[32m";
const CYAN = "\x1b[36m";
const RED = "\x1b[31m";
const RESET = "\x1b[0m";

function ok(msg: string): void {
  console.log(`  ${GREEN}✓${RESET} ${msg}`);
}
function fail(msg: string): void {
  console.error(`  ${RED}✗${RESET} ${msg}`);
}
function info(label: string, value: string): void {
  console.log(`  ${CYAN}${label}:${RESET} ${value}`);
}

type Call = { to: Address; value: bigint; data: `0x${string}` };
type PaymentContext = {
  chainId: bigint;
  sender: Address;
  nonce: bigint;
  gasLimit: bigint;
  maxFeePerGas: bigint;
  effectivePriorityFeePerGas: bigint;
  calls: Call[];
  payerData: `0x${string}`;
};

const PAYMENT_CONTEXT_FIELDS = [
  "chainId",
  "sender",
  "nonce",
  "gasLimit",
  "maxFeePerGas",
  "effectivePriorityFeePerGas",
  "calls",
  "payerData",
] as const;

async function main(): Promise<void> {
  console.log(`${BOLD}${CYAN}`);
  console.log(
    "╔══════════════════════════════════════════════════════════════╗",
  );
  console.log(
    "║  Build Gasless — LigisSponsor policy rehearsal               ║",
  );
  console.log(
    "║  8-field PaymentContext + checkPayment (read-only)           ║",
  );
  console.log(
    "╚══════════════════════════════════════════════════════════════╝",
  );
  console.log(`${RESET}`);

  // ---------- config (exit 2) ----------
  const networksPath = resolve(import.meta.dirname, "../assets/networks.json");
  let nets: {
    networks: Record<
      string,
      { chainId: number; rpcUrl: string; explorerUrl: string; name: string }
    >;
    deployment: Record<
      string,
      {
        credentialRegistry: string;
        pharosAgentId: string;
        ligisSponsor?: string;
      }
    >;
  };
  try {
    nets = JSON.parse(readFileSync(networksPath, "utf8"));
  } catch (err) {
    fail(
      `Cannot read assets/networks.json: ${err instanceof Error ? err.message : err}`,
    );
    process.exit(2);
  }
  const net = nets.networks[NETWORK];
  if (!net) {
    fail(`Unknown network "${NETWORK}".`);
    process.exit(2);
  }
  const rpc =
    process.env.LIGIS_RPC_URL ?? process.env.PHAROS_RPC_URL ?? net.rpcUrl;
  const capability = process.env.LIGIS_SPONSOR_CAPABILITY ?? "kyc.basic";
  const capHash = capabilityHash(capability);
  const registry = nets.deployment[NETWORK]?.credentialRegistry as
    Address | undefined;
  if (!registry) {
    fail(`No deployment.credentialRegistry recorded for "${NETWORK}".`);
    process.exit(2);
  }

  info("Network", `${net.name} (chainId ${net.chainId})`);
  info("RPC", rpc);
  info("Registry", registry);
  info("Capability", `${capability} → ${capHash}`);
  ok("Config OK");

  // ---------- [1] real 8-field PaymentContext, offline (exit 4) ----------
  console.log(`\n${BOLD}[1] willPay PaymentContext (offline)${RESET}`);
  const sender = (process.env.LIGIS_SPONSOR_SENDER ??
    "0x0000000000000000000000000000000000000001") as Address;
  const ctx: PaymentContext = {
    chainId: BigInt(net.chainId),
    sender,
    nonce: 0n,
    gasLimit: 60_000n,
    maxFeePerGas: 10_000_000_000n,
    effectivePriorityFeePerGas: 0n,
    calls: [{ to: registry, value: 0n, data: RUN_UINT256_SELECTOR }],
    payerData: "0x",
  };
  const fieldCount = Object.keys(ctx).length;
  if (fieldCount !== 8) {
    fail(`PaymentContext has ${fieldCount} fields, expected 8.`);
    process.exit(4);
  }
  const encoderSelector = keccak256(toHex(WILLPAY_SIGNATURE)).slice(0, 10);
  if (encoderSelector !== WILLPAY_SELECTOR) {
    fail(
      `willPay selector is ${encoderSelector}, expected ${WILLPAY_SELECTOR}.`,
    );
    process.exit(4);
  }
  info("willPay selector", WILLPAY_SELECTOR);
  info("PaymentContext fields", PAYMENT_CONTEXT_FIELDS.join(", "));
  ok("8-field PaymentContext + willPay selector valid");

  // ---------- [2] live policy reads (exit 3 on RPC/chain failure) ----------
  console.log(`\n${BOLD}[2] checkPayment boundary reads (read-only)${RESET}`);
  const sponsorAddr = process.env.LIGIS_SPONSOR_ADDRESS as Address | undefined;
  const results: Array<{ step: string; check: string; result: string }> = [
    {
      step: "paymentContext",
      check: "8 fields + willPay selector 0x1e0cf379",
      result: "PASS",
    },
  ];
  if (!sponsorAddr) {
    info("LIGIS_SPONSOR_ADDRESS", "(unset — live policy skipped)");
    ok("Offline rehearsal complete (set LIGIS_SPONSOR_ADDRESS for live reads)");
  } else {
    const client = createPublicClient({
      transport: http(rpc, { retryCount: 3, timeout: 20_000 }),
    });
    let chainId: number;
    try {
      chainId = await client.getChainId();
    } catch (err) {
      fail(`RPC unreachable: ${err instanceof Error ? err.message : err}`);
      process.exit(3);
    }
    if (chainId !== net.chainId) {
      fail(
        `RPC reports chainId ${chainId}, expected ${net.chainId}. Refusing to continue.`,
      );
      process.exit(3);
    }
    info("Chain", String(chainId));
    ok("RPC chain matches");

    const read = <T>(functionName: string, args?: unknown[]): Promise<T> =>
      client.readContract({
        address: sponsorAddr,
        abi: SPONSOR_ABI,
        functionName,
        args,
      } as never) as Promise<T>;

    const state = await Promise.allSettled([
      read<boolean>("paused"),
      read<boolean>("eligible", [sender]),
      read<Address>("allowedTarget"),
      read<`0x${string}`>("allowedSelector"),
      read<bigint>("maxGasLimitPerTx"),
      read<`0x${string}`>("requiredCapability"),
    ]).then((settled) => {
      const missing = settled.filter((s) => s.status === "rejected").length;
      if (missing > 0) {
        fail(`Policy state read failed (${missing} of 6 calls).`);
        process.exit(3);
      }
      const [paused, , target, selector, maxGas, cap] = settled as Array<
        PromiseFulfilledResult<unknown>
      >;
      return {
        paused: paused.value as boolean,
        target: target.value as Address,
        selector: selector.value as `0x${string}`,
        maxGas: maxGas.value as bigint,
        capability: cap.value as `0x${string}`,
      };
    });

    info("paused", String(state.paused));
    info("allowedTarget", state.target);
    info("allowedSelector", state.selector);
    info("maxGasLimitPerTx", String(state.maxGas));
    info("requiredCapability", state.capability);
    if (state.capability.toLowerCase() !== capHash.toLowerCase()) {
      info(
        "capability note",
        `on-chain ${state.capability} != computed ${capHash}`,
      );
    }

    const base: PaymentContext = {
      ...ctx,
      calls: [{ to: state.target, value: 0n, data: state.selector }],
    };
    const cases: Array<{
      name: string;
      ctx: PaymentContext;
      expect: number[];
    }> = [
      { name: "baseline", ctx: base, expect: [] },
      {
        name: "gas-limit-too-high",
        ctx: { ...base, gasLimit: state.maxGas + 1n },
        expect: [8, 10],
      },
      {
        name: "wrong-target",
        ctx: {
          ...base,
          calls: [
            {
              to: "0x000000000000000000000000000000000000dEaD",
              value: 0n,
              data: state.selector,
            },
          ],
        },
        expect: [5],
      },
      {
        name: "not-eligible",
        ctx: {
          ...base,
          sender: "0x0000000000000000000000000000000000000001",
        },
        expect: [9, 10],
      },
    ];

    const settled = await Promise.allSettled(
      cases.map((c) =>
        client.readContract({
          address: sponsorAddr,
          abi: SPONSOR_ABI,
          functionName: "checkPayment",
          args: [c.ctx],
        }),
      ),
    );
    for (let i = 0; i < cases.length; i++) {
      const s = settled[i];
      if (s.status === "fulfilled") {
        const [decision, reserveWei, remainingWei] = s.value as [
          number,
          bigint,
          bigint,
        ];
        const name = DECISION[Number(decision)] ?? `unknown(${decision})`;
        info(
          `checkPayment[${cases[i].name}]`,
          `${name} (reserve ${reserveWei}, remaining ${remainingWei})`,
        );
        results.push({
          step: `checkPayment:${cases[i].name}`,
          check: `decision=${name}`,
          result: String(name),
        });
        if (
          cases[i].expect.length > 0 &&
          !cases[i].expect.includes(Number(decision))
        ) {
          fail(
            `Boundary ${cases[i].name} returned ${name}, expected one of ${cases[
              i
            ].expect
              .map((d) => DECISION[d])
              .join(" / ")}.`,
          );
          process.exit(4);
        }
      } else {
        fail(
          `checkPayment[${cases[i].name}] reverted: ${
            s.reason instanceof Error ? s.reason.message : s.reason
          }`,
        );
        results.push({
          step: `checkPayment:${cases[i].name}`,
          check: "no revert",
          result: "RPC-ERROR",
        });
        process.exit(4);
      }
    }
    ok("Boundary reads hold (gas cap, target, eligibility STOP)");
  }

  // ---------- receipt ----------
  const lastrunDir = resolve(import.meta.dirname, "lastrun");
  mkdirSync(lastrunDir, { recursive: true });
  const receipt = {
    network: NETWORK,
    chainId: net.chainId,
    rpc,
    registry: registry.toLowerCase(),
    capability,
    capabilityHash: capHash,
    envelopeType: "0x53",
    willPaySelector: WILLPAY_SELECTOR,
    paymentContextFields: [...PAYMENT_CONTEXT_FIELDS],
    sponsor: (process.env.LIGIS_SPONSOR_ADDRESS ?? "").toLowerCase() || null,
    sender: sender.toLowerCase(),
    results,
  };
  const sorted = Object.fromEntries(
    Object.entries(receipt).sort(([a], [b]) => (a < b ? -1 : 1)),
  );
  writeFileSync(
    resolve(lastrunDir, "pharos-gasless-driver.lastrun.json"),
    `${JSON.stringify(sorted, null, 2)}\n`,
  );
  writeFileSync(
    resolve(lastrunDir, "pharos-gasless-driver.lastrun.txt"),
    [
      `network=${NETWORK}`,
      `chainId=${net.chainId}`,
      `registry=${registry.toLowerCase()}`,
      `capability=${capability}`,
      `capabilityHash=${capHash}`,
      `envelope=0x53`,
      `willPaySelector=${WILLPAY_SELECTOR}`,
      `paymentContext=${PAYMENT_CONTEXT_FIELDS.join(",")}`,
      `sender=${sender.toLowerCase()}`,
      ...results.map((r) => `${r.step}=${r.result}`),
      `receiptSha256=${keccak256(toHex(JSON.stringify(sorted)))}`,
      "",
    ].join("\n"),
  );
  console.log(
    `\n  ${DIM}Receipt: scripts/lastrun/pharos-gasless-driver.lastrun.{json,txt}${RESET}`,
  );
  console.log(
    `\n${GREEN}${BOLD}SUCCESS${RESET} — real 8-field context, policy rehearsed read-only.\n`,
  );
}

main().catch((err) => {
  fail(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
