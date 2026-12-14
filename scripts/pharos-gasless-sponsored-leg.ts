#!/usr/bin/env tsx
/**
 * Build Gasless on Pharos — LigisSponsor sponsored leg (type 0x53).
 *
 * Runs the last missing piece of the Track 1 submission once the payer is
 * allowlisted and its SponsorRegistry vault is funded:
 *
 *   1. SETUP   — issue `kyc.basic` to the sender (if missing), snapshot
 *                eligibility via permissionless `syncEligibility`, and make the
 *                one-time `grantBudget` (or `topUp` when the reserve is short).
 *                Writes only run with `--setup` or `--broadcast`.
 *   2. DECIDE  — build the real 8-field PaymentContext and require
 *                `checkPayment == Approved`, plus a vault water level that
 *                covers the reserved worst case.
 *   3. SEND    — sign the type-0x53 envelope (same wire format as the v0.20.0
 *                starter kit) and broadcast it. `--broadcast` required.
 *   4. VERIFY  — receipt type/status, zero sender balance delta, and the exact
 *                upfront budget debit; writes docs/pharos-evidence/sponsored-leg.json.
 *
 * Usage:
 *   set -a; source .env.d/deployer.env; source .env.d/pharos-cohort_118.env; set +a
 *   export LIGIS_SPONSOR_SENDER_KEY="$PRIVATE_KEY_B"
 *   node_modules/.bin/tsx scripts/pharos-gasless-sponsored-leg.ts            # preflight
 *   node_modules/.bin/tsx scripts/pharos-gasless-sponsored-leg.ts --setup    # writes
 *   node_modules/.bin/tsx scripts/pharos-gasless-sponsored-leg.ts --broadcast
 *
 * Env:
 *   PRIVATE_KEY | PHAROS_DEPLOYER_KEY  operator/issuer key (required)
 *   LIGIS_SPONSOR_SENDER_KEY           sender key (required; never printed)
 *   LIGIS_SPONSOR_ADDRESS              default: assets/networks.json ligisSponsor
 *   LIGIS_SPONSOR_SENDER               optional expected address cross-check
 *   LIGIS_SPONSOR_CAPABILITY           default "kyc.basic"
 *   LIGIS_SPONSOR_GAS_LIMIT            default 100000 (contract cap 150000)
 *   LIGIS_SPONSOR_MAX_FEE_GWEI         floor for maxFeePerGas, default 1
 *   LIGIS_SPONSOR_VAULT_CAP_GWEI       payer cap guard, default 10
 *   LIGIS_SPONSOR_BUDGET_WEI           one-time grant, default 0.01 PROS
 *   LIGIS_SPONSOR_RUN_ARG              run(uint256) argument, default 1
 *
 * Exit codes: 0 ok/dry-run · 2 config · 3 RPC · 4 not approved · 5 not sponsored.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  bytesToHex,
  createPublicClient,
  hexToBytes,
  http,
  keccak256,
  parseSignature,
  recoverAddress,
  toHex,
  type Address,
  type Hex,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { capabilityHash, loadConfig } from "@ligis/core";
import {
  buildClientContext,
  requireWallet,
} from "../packages/adapter-evm/src/client.js";
import {
  signCredential,
  submitCredential,
} from "../packages/adapter-evm/src/operations.js";

const NETWORK = process.env.LIGIS_NETWORK ?? "atlantic-testnet";
const TX_TYPE = 0x53;
const GWEI = 1_000_000_000n;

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
    name: "granted",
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
    name: "syncEligibility",
    stateMutability: "nonpayable",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ name: "", type: "bool" }],
  },
  {
    type: "function",
    name: "grantBudget",
    stateMutability: "nonpayable",
    inputs: [
      { name: "account", type: "address" },
      { name: "amountWei", type: "uint256" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "topUp",
    stateMutability: "nonpayable",
    inputs: [
      { name: "account", type: "address" },
      { name: "addWei", type: "uint256" },
    ],
    outputs: [],
  },
] as const;

const REGISTRY_ABI = [
  {
    type: "function",
    name: "isCapable",
    stateMutability: "view",
    inputs: [
      { name: "subject", type: "address" },
      { name: "capabilityHash", type: "bytes32" },
    ],
    outputs: [{ name: "", type: "bool" }],
  },
] as const;

const VAULT_ABI = [
  {
    type: "function",
    name: "lockedBalanceOf",
    stateMutability: "view",
    inputs: [{ name: "sponsor", type: "address" }],
    outputs: [{ name: "", type: "uint256" }],
  },
] as const;

const BOLD = "\x1b[1m";
const DIM = "\x1b[2m";
const GREEN = "\x1b[32m";
const CYAN = "\x1b[36m";
const YELLOW = "\x1b[33m";
const RED = "\x1b[31m";
const RESET = "\x1b[0m";

function ok(msg: string): void {
  console.log(`  ${GREEN}✓${RESET} ${msg}`);
}
function fail(msg: string): void {
  console.error(`  ${RED}✗${RESET} ${msg}`);
}
function warn(msg: string): void {
  console.log(`  ${YELLOW}!${RESET} ${msg}`);
}
function info(label: string, value: string): void {
  console.log(`  ${CYAN}${label}:${RESET} ${value}`);
}

// ---------- RLP for the type-0x53 envelope ----------

type RlpItem = Uint8Array | RlpItem[];

function concatU8(...parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

function bigToBytes(value: bigint): Uint8Array {
  if (value < 0n) throw new Error("RLP cannot encode a negative integer");
  if (value === 0n) return new Uint8Array();
  let hex = value.toString(16);
  if (hex.length % 2 !== 0) hex = `0${hex}`;
  return hexToBytes(`0x${hex}`);
}

function lengthPrefix(len: number, shortOffset: number): Uint8Array {
  if (len <= 55) return Uint8Array.of(shortOffset + len);
  const lenBytes = bigToBytes(BigInt(len));
  return concatU8(Uint8Array.of(shortOffset + 55 + lenBytes.length), lenBytes);
}

function rlpEncode(item: RlpItem): Uint8Array {
  if (item instanceof Uint8Array) {
    if (item.length === 1 && item[0] < 0x80) return item;
    return concatU8(lengthPrefix(item.length, 0x80), item);
  }
  const body = concatU8(...item.map(rlpEncode));
  return concatU8(lengthPrefix(body.length, 0xc0), body);
}

// ---------- helpers ----------

function envBig(name: string, fallback: bigint): bigint {
  const raw = process.env[name];
  if (!raw) return fallback;
  if (!/^\d+$/.test(raw)) {
    fail(`${name} must be a decimal integer, got "${raw}".`);
    process.exit(2);
  }
  return BigInt(raw);
}

function envGwei(name: string, fallback: bigint): bigint {
  return envBig(name, fallback) * GWEI;
}

function formatPros(wei: bigint): string {
  const whole = wei / 10n ** 18n;
  const frac = (wei % 10n ** 18n)
    .toString()
    .padStart(18, "0")
    .replace(/0+$/, "");
  return `${whole}.${frac || "0"} PROS`;
}

async function main(): Promise<void> {
  const setup = process.argv.includes("--setup");
  const broadcast = process.argv.includes("--broadcast");
  const writeMode = setup || broadcast;

  console.log(`${BOLD}${CYAN}`);
  console.log(
    "╔══════════════════════════════════════════════════════════════╗",
  );
  console.log(
    "║  Build Gasless — LigisSponsor sponsored 0x53 leg            ║",
  );
  console.log(
    "╚══════════════════════════════════════════════════════════════╝",
  );
  console.log(`${RESET}`);

  const operatorKey =
    process.env.PRIVATE_KEY ?? process.env.PHAROS_DEPLOYER_KEY;
  const senderKey = process.env.LIGIS_SPONSOR_SENDER_KEY;
  const expectedSender = process.env.LIGIS_SPONSOR_SENDER as
    Address | undefined;
  if (!operatorKey) {
    fail("PRIVATE_KEY (or PHAROS_DEPLOYER_KEY) is not set.");
    process.exit(2);
  }
  if (!senderKey || !/^0x[0-9a-fA-F]{64}$/.test(senderKey)) {
    fail("LIGIS_SPONSOR_SENDER_KEY must be a 0x-prefixed 32-byte key.");
    process.exit(2);
  }
  process.env.PRIVATE_KEY ??= operatorKey;

  let loaded: ReturnType<typeof loadConfig>;
  try {
    loaded = loadConfig();
  } catch (err) {
    fail(err instanceof Error ? err.message : String(err));
    process.exit(2);
  }
  if (loaded.networkName !== NETWORK) {
    fail(`loadConfig resolved ${loaded.networkName}, want ${NETWORK}.`);
    process.exit(2);
  }
  const networksPath = resolve(import.meta.dirname, "../assets/networks.json");
  const nets = JSON.parse(readFileSync(networksPath, "utf8")) as {
    deployment: Record<
      string,
      { ligisSponsor?: string; sponsorRegistry?: string }
    >;
  };
  const dep = nets.deployment[NETWORK];
  const sponsor = (process.env.LIGIS_SPONSOR_ADDRESS ?? dep?.ligisSponsor) as
    Address | undefined;
  const vault = dep?.sponsorRegistry as Address | undefined;
  if (!sponsor || !vault) {
    fail(`No ligisSponsor/sponsorRegistry recorded for "${NETWORK}".`);
    process.exit(2);
  }

  const capability = process.env.LIGIS_SPONSOR_CAPABILITY ?? "kyc.basic";
  const capHash = capabilityHash(capability);
  const gasLimit = envBig("LIGIS_SPONSOR_GAS_LIMIT", 100_000n);
  const maxFeeFloor = envGwei("LIGIS_SPONSOR_MAX_FEE_GWEI", 1n);
  const vaultCap = envGwei("LIGIS_SPONSOR_VAULT_CAP_GWEI", 10n);
  const budgetWei = envBig("LIGIS_SPONSOR_BUDGET_WEI", 10_000_000_000_000_000n);
  const runArg = envBig("LIGIS_SPONSOR_RUN_ARG", 1n);

  const senderAccount = privateKeyToAccount(senderKey as Hex);
  const sender = senderAccount.address;
  if (expectedSender && expectedSender.toLowerCase() !== sender.toLowerCase()) {
    fail(
      `sender key resolves to ${sender}, but LIGIS_SPONSOR_SENDER is ${expectedSender}.`,
    );
    process.exit(2);
  }
  const issuer = privateKeyToAccount(operatorKey as Hex).address;

  const ctx = buildClientContext(loaded);
  const { publicClient } = ctx;
  const { walletClient, account } = requireWallet(ctx);

  let chainId: number;
  try {
    chainId = await publicClient.getChainId();
  } catch (err) {
    fail(`RPC unreachable: ${err instanceof Error ? err.message : err}`);
    process.exit(3);
  }
  if (chainId !== loaded.network.chainId) {
    fail(`RPC chainId ${chainId} != ${loaded.network.chainId}.`);
    process.exit(3);
  }

  info("Network", `${loaded.network.name} (chainId ${chainId})`);
  info("Payer", sponsor);
  info("Vault", vault);
  info("Issuer", issuer);
  info("Sender", sender);
  info("Capability", `${capability} → ${capHash}`);

  const readSponsor = <T>(functionName: string, args?: unknown[]): Promise<T> =>
    publicClient.readContract({
      address: sponsor,
      abi: SPONSOR_ABI,
      functionName,
      args,
    } as never) as Promise<T>;

  const block = await publicClient.getBlock({ blockTag: "latest" });
  const baseFee = block.baseFeePerGas ?? 0n;
  const maxFeePerGas = baseFee * 2n > maxFeeFloor ? baseFee * 2n : maxFeeFloor;
  if (maxFeePerGas > vaultCap) {
    fail(
      `maxFeePerGas ${maxFeePerGas} exceeds the payer vault cap ${vaultCap} ` +
        `(base fee ${baseFee}). Raise LIGIS_SPONSOR_VAULT_CAP_GWEI only after ` +
        `capping the vault on-chain.`,
    );
    process.exit(2);
  }
  const reserveWei = gasLimit * maxFeePerGas;
  const value = 0n;
  const tip = 0n;
  type SponsorState = {
    paused: boolean;
    eligible: boolean;
    granted: boolean;
    remainingBudget: bigint;
    target: Address;
    selector: Hex;
    maxGas: bigint;
    capable: boolean;
    locked: bigint;
  };
  const readState = async (): Promise<SponsorState> => {
    const [
      paused,
      eligible,
      granted,
      remainingBudget,
      target,
      selector,
      maxGas,
      capable,
      locked,
    ] = await Promise.all([
      readSponsor<boolean>("paused"),
      readSponsor<boolean>("eligible", [sender]),
      readSponsor<boolean>("granted", [sender]),
      readSponsor<bigint>("remainingBudgetWei", [sender]),
      readSponsor<Address>("allowedTarget"),
      readSponsor<Hex>("allowedSelector"),
      readSponsor<bigint>("maxGasLimitPerTx"),
      publicClient.readContract({
        address: loaded.deployment.credentialRegistry as Address,
        abi: REGISTRY_ABI,
        functionName: "isCapable",
        args: [sender, capHash],
      }) as Promise<boolean>,
      publicClient.readContract({
        address: vault,
        abi: VAULT_ABI,
        functionName: "lockedBalanceOf",
        args: [sponsor],
      }) as Promise<bigint>,
    ]);
    return {
      paused,
      eligible,
      granted,
      remainingBudget,
      target,
      selector,
      maxGas,
      capable,
      locked,
    };
  };

  let state = await readState();
  console.log(`\n${BOLD}[1] State${RESET}`);
  info("paused", String(state.paused));
  info("credential isCapable", String(state.capable));
  info("eligible snapshot", String(state.eligible));
  info("budget granted", String(state.granted));
  info("remaining budget", formatPros(state.remainingBudget));
  info("allowed target", state.target);
  info("allowed selector", state.selector);
  info("gas cap", String(state.maxGas));
  info("vault locked", formatPros(state.locked));

  if (gasLimit > state.maxGas) {
    fail(`gasLimit ${gasLimit} exceeds contract cap ${state.maxGas}.`);
    process.exit(2);
  }

  // ---------- [2] setup (writes gated) ----------
  console.log(`\n${BOLD}[2] Setup${RESET}`);
  const setupTxs: Record<string, string> = {};
  const needsCredential = !state.capable;
  const needsSync = needsCredential || !state.eligible;
  const needsGrant = !state.granted;
  const needsTopUp = state.granted && state.remainingBudget < reserveWei;

  if (!writeMode) {
    const planned = [
      needsCredential ? "issue credential" : null,
      needsSync ? "syncEligibility" : null,
      needsGrant ? "grantBudget" : null,
      needsTopUp ? "topUp" : null,
    ].filter(Boolean);
    info("planned writes", planned.length > 0 ? planned.join(" → ") : "none");
  } else {
    if (needsCredential) {
      const signed = await signCredential(ctx, {
        issuerKey: operatorKey,
        subject: sender,
        capability,
      });
      const res = await submitCredential(ctx, signed);
      setupTxs.credentialIssue = res.txHash;
      ok(`credential issued (${res.txHash})`);
    }
    if (needsSync) {
      const hash = await walletClient.writeContract({
        address: sponsor,
        abi: SPONSOR_ABI,
        functionName: "syncEligibility",
        args: [sender],
        chain: ctx.chain,
        account,
      });
      await publicClient.waitForTransactionReceipt({ hash });
      setupTxs.syncEligibility = hash;
      ok(`eligibility synced (${hash})`);
    }
    if (needsGrant) {
      const hash = await walletClient.writeContract({
        address: sponsor,
        abi: SPONSOR_ABI,
        functionName: "grantBudget",
        args: [sender, budgetWei],
        chain: ctx.chain,
        account,
      });
      await publicClient.waitForTransactionReceipt({ hash });
      setupTxs.grantBudget = hash;
      ok(`budget granted ${formatPros(budgetWei)} (${hash})`);
    } else if (needsTopUp) {
      const add = reserveWei - state.remainingBudget;
      const hash = await walletClient.writeContract({
        address: sponsor,
        abi: SPONSOR_ABI,
        functionName: "topUp",
        args: [sender, add],
        chain: ctx.chain,
        account,
      });
      await publicClient.waitForTransactionReceipt({ hash });
      setupTxs.topUp = hash;
      ok(`budget topped up ${formatPros(add)} (${hash})`);
    }
    if (!needsCredential && !needsSync && !needsGrant && !needsTopUp) {
      ok("already credentialed, synced, and funded");
    }
    state = await readState();
    info("remaining budget", formatPros(state.remainingBudget));
    info("vault locked", formatPros(state.locked));
  }

  // ---------- [3] decision ----------
  console.log(`\n${BOLD}[3] checkPayment${RESET}`);
  const nonce = BigInt(
    await publicClient.getTransactionCount({
      address: sender,
      blockTag: "pending",
    }),
  );
  const data =
    `${state.selector}${toHex(runArg, { size: 32 }).slice(2)}` as Hex;
  const paymentCtx = {
    chainId: BigInt(chainId),
    sender,
    nonce,
    gasLimit,
    maxFeePerGas,
    effectivePriorityFeePerGas: tip,
    calls: [{ to: state.target, value, data }],
    payerData: "0x" as Hex,
  };
  const [rawDecision, reservePreview, remainingPreview] =
    (await publicClient.readContract({
      address: sponsor,
      abi: SPONSOR_ABI,
      functionName: "checkPayment",
      args: [paymentCtx],
    })) as [number, bigint, bigint];
  const decision = DECISION[Number(rawDecision)] ?? `unknown(${rawDecision})`;
  info("decision", decision);
  info("reserve", `${formatPros(reservePreview)} (${reservePreview} wei)`);
  info("remaining", formatPros(remainingPreview));
  info("nonce", String(nonce));
  info("gas limit", String(gasLimit));
  info("max fee", `${maxFeePerGas} wei`);

  if (Number(rawDecision) !== 0) {
    if (!writeMode) {
      warn(
        "not approved yet — rerun with --setup (writes) before --broadcast.",
      );
      ok("dry-run complete; nothing was written or sent.");
      return;
    }
    fail(`payer declined: ${decision}.`);
    process.exit(4);
  }
  if (state.locked < reservePreview) {
    if (broadcast) {
      fail(
        `vault water level ${formatPros(state.locked)} < reserve ${formatPros(
          reservePreview,
        )}; lock funds with lockFor(${sponsor}) first.`,
      );
      process.exit(4);
    }
    warn(
      `vault locked ${formatPros(state.locked)} < reserve ${formatPros(
        reservePreview,
      )} — the node will refuse sponsorship until it is funded.`,
    );
  }

  const signEnvelope = async () => {
    const fields: RlpItem[] = [
      bigToBytes(BigInt(chainId)),
      bigToBytes(nonce),
      bigToBytes(tip),
      bigToBytes(maxFeePerGas),
      bigToBytes(gasLimit),
      hexToBytes(state.target),
      bigToBytes(value),
      hexToBytes(data),
      [],
      hexToBytes(sponsor),
      new Uint8Array(),
    ];
    const digest = keccak256(
      concatU8(Uint8Array.of(TX_TYPE), rlpEncode(fields)),
    );
    const signature = await senderAccount.sign({ hash: digest });
    const { r, s, yParity } = parseSignature(signature);
    const raw = bytesToHex(
      concatU8(
        Uint8Array.of(TX_TYPE),
        rlpEncode([
          ...fields,
          bigToBytes(BigInt(yParity)),
          bigToBytes(BigInt(r)),
          bigToBytes(BigInt(s)),
        ]),
      ),
    ) as Hex;
    return { raw, digest, signature, yParity, txHash: keccak256(raw) };
  };

  if (!broadcast) {
    const signed = await signEnvelope();
    const recovered = await recoverAddress({
      hash: signed.digest,
      signature: signed.signature,
    });
    if (recovered.toLowerCase() !== sender.toLowerCase()) {
      fail(`envelope recovers ${recovered}, expected ${sender}.`);
      process.exit(4);
    }
    info("envelope digest", signed.digest);
    info("envelope tx hash", signed.txHash);
    info("envelope sender", recovered);
    const preflight = {
      generatedAt: new Date().toISOString(),
      network: NETWORK,
      chainId,
      payer: sponsor.toLowerCase(),
      vault: vault.toLowerCase(),
      sender: sender.toLowerCase(),
      capability,
      capabilityHash: capHash,
      nonce: String(nonce),
      gasLimit: String(gasLimit),
      maxFeePerGasWei: String(maxFeePerGas),
      priorityFeeWei: String(tip),
      reserveWei: String(reservePreview),
      decision,
      vaultLockedWei: String(state.locked),
      setupTxs,
      envelope: {
        raw: signed.raw,
        digest: signed.digest,
        txHash: signed.txHash,
        recoveredSender: recovered,
      },
    };
    const lastrunDir = resolve(import.meta.dirname, "lastrun");
    mkdirSync(lastrunDir, { recursive: true });
    writeFileSync(
      resolve(lastrunDir, "pharos-sponsored-leg.preflight.json"),
      `${JSON.stringify(preflight, null, 2)}\n`,
    );
    info(
      "preflight receipt",
      "scripts/lastrun/pharos-sponsored-leg.preflight.json",
    );
    ok(
      "dry-run complete — envelope signs and recovers; rerun with --broadcast to send.",
    );
    return;
  }

  // ---------- [4] sign and broadcast ----------
  console.log(`\n${BOLD}[4] Broadcast${RESET}`);
  const signed = await signEnvelope();
  const raw = signed.raw;
  const txHash = signed.txHash;
  info("signed sender", senderAccount.address);
  info("envelope sha", txHash);

  const senderBefore = await publicClient.getBalance({ address: sender });
  const budgetBefore = state.remainingBudget;
  const vaultBefore = state.locked;

  let sentHash: Hex;
  try {
    sentHash = await walletClient.sendRawTransaction({
      serializedTransaction: raw,
    });
  } catch (err) {
    fail(
      `node rejected the envelope: ${err instanceof Error ? err.message : err}`,
    );
    process.exit(5);
  }
  ok(`sent ${sentHash}`);

  const receipt = await publicClient.waitForTransactionReceipt({
    hash: sentHash,
    timeout: 120_000,
  });
  const [senderAfter, afterState] = await Promise.all([
    publicClient.getBalance({ address: sender }),
    readState(),
  ]);
  const receiptType = String(receipt.type).toLowerCase();
  const senderDelta = senderAfter - senderBefore;
  const budgetDelta = budgetBefore - afterState.remainingBudget;

  console.log(`\n${BOLD}[5] Verify${RESET}`);
  info("status", receipt.status);
  info("type", receiptType);
  info("block", String(receipt.blockNumber));
  info("sender delta", `${senderDelta} wei`);
  info("budget charged", `${budgetDelta} wei (reserved ${reservePreview})`);
  info("vault locked after", formatPros(afterState.locked));

  let failed = false;
  if (receipt.status !== "success") {
    fail("transaction mined with a failed status.");
    failed = true;
  }
  if (receiptType !== "0x53") {
    fail(`receipt type ${receiptType}, expected 0x53.`);
    failed = true;
  }
  if (senderDelta !== 0n) {
    fail(`sender paid ${senderDelta} wei; sponsorship did not cover the tx.`);
    failed = true;
  }
  if (budgetDelta !== reservePreview) {
    fail(`budget debit ${budgetDelta} != reserved ${reservePreview}.`);
    failed = true;
  }

  const evidence = {
    generatedAt: new Date().toISOString(),
    network: NETWORK,
    chainId,
    explorerTxUrl: `${loaded.network.explorerUrl}/tx/${sentHash}`,
    txHash: sentHash,
    transactionType: "0x53",
    status: receipt.status,
    blockNumber: String(receipt.blockNumber),
    payer: sponsor.toLowerCase(),
    vault: vault.toLowerCase(),
    target: state.target.toLowerCase(),
    selector: state.selector,
    calldata: data,
    sender: sender.toLowerCase(),
    nonce: String(nonce),
    gasLimit: String(gasLimit),
    maxFeePerGasWei: String(maxFeePerGas),
    priorityFeeWei: String(tip),
    baseFeeWei: String(baseFee),
    reserveWei: String(reservePreview),
    budgetBeforeWei: String(budgetBefore),
    budgetAfterWei: String(afterState.remainingBudget),
    budgetChargedWei: String(budgetDelta),
    senderBalanceBeforeWei: String(senderBefore),
    senderBalanceAfterWei: String(senderAfter),
    senderDeltaWei: String(senderDelta),
    vaultLockedBeforeWei: String(vaultBefore),
    vaultLockedAfterWei: String(afterState.locked),
    checkPayment: {
      decision,
      reserveWei: String(reservePreview),
      remainingWei: String(remainingPreview),
    },
    setup: setupTxs,
    rawEnvelope: raw,
  };

  const evidenceDir = resolve(import.meta.dirname, "../docs/pharos-evidence");
  mkdirSync(evidenceDir, { recursive: true });
  writeFileSync(
    resolve(evidenceDir, "sponsored-leg.json"),
    `${JSON.stringify(evidence, null, 2)}\n`,
  );
  const lastrunDir = resolve(import.meta.dirname, "lastrun");
  mkdirSync(lastrunDir, { recursive: true });
  writeFileSync(
    resolve(lastrunDir, "pharos-sponsored-leg.lastrun.json"),
    `${JSON.stringify(evidence, null, 2)}\n`,
  );
  info("receipt", "docs/pharos-evidence/sponsored-leg.json");

  if (failed) {
    fail("invariants did not hold; receipt saved for forensics.");
    process.exit(5);
  }
  console.log(
    `\n${GREEN}${BOLD}SUCCESS${RESET} — sponsored 0x53 tx, sender delta 0, quota charged exactly.\n`,
  );
  console.log(`  ${DIM}${evidence.explorerTxUrl}${RESET}\n`);
}

main().catch((err) => {
  fail(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
