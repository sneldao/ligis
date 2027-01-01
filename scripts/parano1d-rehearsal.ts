import { createHash } from "node:crypto";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";
import {
  microNoidToNoidText,
  noidToMicroNoid,
  objectCallRequest,
  Parano1dObjectRail,
  Parano1dRpcClient,
  periodBudgetWalletDefinition,
  planObjectFundingArtifact,
  previewRecoveryArtifact,
  readObjectCallArtifact,
  selectObjectIncarnationSlot,
  stringifyJsonWithBigInt,
  submitObjectFundingArtifact,
  submitRecoveryArtifact,
  type ObjectInfo,
} from "../packages/adapter-parano1d/src/index.js";

type RehearsalFile = {
  schema: "ligis.parano1d-rehearsal/v0";
  status: string;
  artifactDir: string;
  ownerAddress?: string;
  spenderAddress?: string;
  payeeAddress?: string;
  custodyNote: string;
  definition?: unknown;
  object?: ObjectInfo;
  config?: {
    budgetMicronoid: string;
    paymentMicronoid: string;
    maxPaymentMicronoid: string;
    periodBlocks: string;
    recoverAt: string;
    maxFeeMicronoid: string;
  };
  funding?: unknown;
  payment?: unknown;
  bypass?: unknown;
  recovery?: unknown;
  createdAt: string;
  updatedAt: string;
  [key: string]: unknown;
};

function usage(): never {
  console.error(`Usage:
  tsx scripts/parano1d-rehearsal.ts prepare [options]
  tsx scripts/parano1d-rehearsal.ts fund --yes-spend [options]
  tsx scripts/parano1d-rehearsal.ts pay --yes-spend [options]
  tsx scripts/parano1d-rehearsal.ts verify-payment [options]
  tsx scripts/parano1d-rehearsal.ts bypass-preview [options]
  tsx scripts/parano1d-rehearsal.ts recover --yes-spend [options]
  tsx scripts/parano1d-rehearsal.ts verify-recovery [options]
  tsx scripts/parano1d-rehearsal.ts status [options]

Common options:
  --artifact-dir DIR       rehearsal artifact directory (default .parano1d-rehearsal)
  --owner-rpc URL          owner/recovery wallet node (default http://127.0.0.1:9601)
  --spender-rpc URL        spending wallet node (default http://127.0.0.1:9611)
  --payee-rpc URL          payee wallet node (default http://127.0.0.1:9621)

prepare options:
  --budget NOID            period budget (default 1)
  --max-payment NOID       per-call payment cap (default 0.1)
  --payment NOID           rehearsal payment amount (default 0.01)
  --period-blocks N        budget period length (default 2880)
  --recover-in-blocks N    recovery delay from preparation tip (default 40)
  --max-fee NOID           contract fee ceiling (default 0.02)

spend options:
  --fee NOID               explicit fee, or 0 for live minimum (default 0)
  --yes-spend              required for fund/pay/recover chain submissions
`);
  process.exit(2);
}

function args(argv: string[]) {
  return parseArgs({
    args: argv,
    allowPositionals: false,
    options: {
      "artifact-dir": { type: "string", default: ".parano1d-rehearsal" },
      "owner-rpc": { type: "string", default: "http://127.0.0.1:9601" },
      "spender-rpc": { type: "string", default: "http://127.0.0.1:9611" },
      "payee-rpc": { type: "string", default: "http://127.0.0.1:9621" },
      budget: { type: "string", default: "1" },
      "max-payment": { type: "string", default: "0.1" },
      payment: { type: "string", default: "0.01" },
      "period-blocks": { type: "string", default: "2880" },
      "recover-in-blocks": { type: "string", default: "40" },
      "max-fee": { type: "string", default: "0.02" },
      fee: { type: "string", default: "0" },
      "request-id": {
        type: "string",
        default: "parano1d-rehearsal-inv-42-attempt-1",
      },
      reference: { type: "string", default: "INV-42" },
      txid: { type: "string" },
      "yes-spend": { type: "boolean", default: false },
    },
  }).values;
}

function client(url: string) {
  return new Parano1dRpcClient({ url, timeoutMs: 120_000 });
}

function rehearsalPath(dir: string) {
  return join(dir, "rehearsal.json");
}

async function loadRehearsal(dir: string): Promise<RehearsalFile> {
  const value = JSON.parse(await readFile(rehearsalPath(dir), "utf8"));
  if (value?.schema !== "ligis.parano1d-rehearsal/v0")
    throw new Error("not a Ligis Parano1d rehearsal artifact");
  return value;
}

async function saveRehearsal(value: RehearsalFile): Promise<void> {
  value.updatedAt = new Date().toISOString();
  await mkdir(value.artifactDir, { recursive: true });
  await writeFile(
    rehearsalPath(value.artifactDir),
    `${stringifyJsonWithBigInt(value)}\n`,
    "utf8",
  );
}

function requireSpendApproval(flag: boolean, action: string) {
  if (!flag)
    throw new Error(
      `${action} submits a real chain transaction; rerun with --yes-spend after checking the artifact and custody model`,
    );
}

function sha256Hex(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

async function paymentArtifact(dir: string, txid?: string) {
  const callsDir = join(dir, "calls");
  const names = (await readdir(callsDir)).filter((n) =>
    n.endsWith(".call.json"),
  );
  const artifacts = await Promise.all(
    names.map(async (name) => readObjectCallArtifact(join(callsDir, name))),
  );
  if (txid) {
    const found = artifacts.find(
      (a) => (a.result?.transaction.txid ?? a.preview.txid) === txid,
    );
    if (!found) throw new Error(`no saved payment artifact for txid ${txid}`);
    return found;
  }
  if (artifacts.length !== 1)
    throw new Error(
      `expected exactly one payment artifact, found ${artifacts.length}; pass --txid`,
    );
  return artifacts[0];
}

async function exportAndVerifyReceipt(input: {
  client: Parano1dRpcClient;
  dir: string;
  artifact: Awaited<ReturnType<typeof paymentArtifact>>;
  kind: "payment" | "recovery";
}) {
  const txid =
    input.artifact.result?.transaction.txid ?? input.artifact.preview.txid;
  const receiptHex = await input.client.exportObjectReceipt(
    input.artifact.request.opening_hex,
    txid,
  );
  const verified = await input.client.verifyObjectReceipt(receiptHex);
  if (!verified.valid) throw new Error(`${input.kind} receipt did not verify`);
  await mkdir(join(input.dir, "receipts"), { recursive: true });
  const file = join(input.dir, "receipts", `${input.kind}-${txid}.receipt.hex`);
  await writeFile(file, `${receiptHex}\n`, "utf8");
  return {
    txid,
    file,
    sha256: sha256Hex(receiptHex),
    verified,
  };
}

async function main() {
  const [command, ...rest] = process.argv.slice(2);
  if (!command) usage();
  const o = args(rest);
  const dir = o["artifact-dir"] as string;
  const owner = client(o["owner-rpc"] as string);
  const spender = client(o["spender-rpc"] as string);
  const payee = client(o["payee-rpc"] as string);
  const feeMicronoid = noidToMicroNoid(o.fee as string);

  if (command === "prepare") {
    const [ownerAddress, spenderAddress, payeeAddress, protocol] =
      await Promise.all([
        owner.walletActiveAddress(),
        spender.walletActiveAddress(),
        payee.walletActiveAddress(),
        spender.getContractProtocol(),
      ]);
    if (!protocol.active_at_next_block)
      throw new Error("ABI 3 contract runtime is not active at the next block");
    const tip = BigInt(protocol.tip_height);
    const startHeight = tip + 2n;
    const recoverAt = tip + BigInt(o["recover-in-blocks"] as string);
    const budgetMicronoid = noidToMicroNoid(o.budget as string);
    const paymentMicronoid = noidToMicroNoid(o.payment as string);
    const maxPaymentMicronoid = noidToMicroNoid(o["max-payment"] as string);
    const maxFeeMicronoid = noidToMicroNoid(o["max-fee"] as string);
    const definition = periodBudgetWalletDefinition({
      spendingKey: spenderAddress.address,
      recoveryKey: ownerAddress.address,
      payoutRecipient: payeeAddress.address,
      startHeight: startHeight.toString(),
      periodBlocks: o["period-blocks"] as string,
      budgetMicronoid,
      recoverAt: recoverAt.toString(),
      maxFeeMicronoid,
      maxPayoutMicronoid: maxPaymentMicronoid,
      minRetainedMicronoid: 0n,
    });
    const object = await spender.createObject(definition);
    const now = new Date().toISOString();
    const rehearsal: RehearsalFile = {
      schema: "ligis.parano1d-rehearsal/v0",
      status: "prepared-unfunded",
      artifactDir: dir,
      ownerAddress: ownerAddress.address,
      spenderAddress: spenderAddress.address,
      payeeAddress: payeeAddress.address,
      custodyNote:
        "Separately keyed rehearsal wallets operated for evidence capture; not independent user custody.",
      definition,
      object,
      config: {
        budgetMicronoid: budgetMicronoid.toString(),
        paymentMicronoid: paymentMicronoid.toString(),
        maxPaymentMicronoid: maxPaymentMicronoid.toString(),
        periodBlocks: (o["period-blocks"] as string).toString(),
        recoverAt: recoverAt.toString(),
        maxFeeMicronoid: maxFeeMicronoid.toString(),
      },
      createdAt: now,
      updatedAt: now,
    };
    await saveRehearsal(rehearsal);
    console.log(
      JSON.stringify(
        {
          status: rehearsal.status,
          objectAddress: object.address,
          ownerAddress: ownerAddress.address,
          spenderAddress: spenderAddress.address,
          payeeAddress: payeeAddress.address,
          recoverAt: recoverAt.toString(),
        },
        null,
        2,
      ),
    );
    return;
  }

  const rehearsal = await loadRehearsal(dir);
  if (!rehearsal.object) throw new Error("rehearsal object is missing");
  const rootOpeningHex = rehearsal.object.opening_hex;

  if (command === "fund") {
    requireSpendApproval(o["yes-spend"] as boolean, "fund");
    const active = await owner.walletActiveAddress();
    if (active.address !== rehearsal.ownerAddress)
      throw new Error(
        "owner wallet active address changed; prepare a fresh rehearsal",
      );
    const artifactPath = join(dir, "funding.json");
    await planObjectFundingArtifact({
      client: owner,
      object: rehearsal.object,
      amountMicronoid:
        rehearsal.config?.budgetMicronoid ??
        noidToMicroNoid(o.budget as string),
      feeMicronoid,
      artifactPath,
      expectedSender: active.address,
    });
    const submitted = await submitObjectFundingArtifact({
      client: owner,
      artifactPath,
    });
    rehearsal.status = "funding-submitted-unconfirmed";
    rehearsal.funding = { artifactPath, result: submitted.result };
    await saveRehearsal(rehearsal);
    console.log(JSON.stringify(rehearsal.funding, null, 2));
    return;
  }

  if (command === "pay") {
    requireSpendApproval(o["yes-spend"] as boolean, "pay");
    const amount = BigInt(
      rehearsal.config?.paymentMicronoid ??
        noidToMicroNoid(o.payment as string),
    );
    const rail = new Parano1dObjectRail({
      client: spender,
      openingHex: rootOpeningHex,
      artifactDir: join(dir, "calls"),
      feeMicronoid,
      amountMicronoid: () => amount,
    });
    const handle = await rail.createTransfer({
      requestId: o["request-id"] as string,
      beneficiaryId: rehearsal.payeeAddress!,
      amount: { amount: Number(microNoidToNoidText(amount)), currency: "NOID" },
      reference: o.reference as string,
      reason: "BEYONDQUANTUM payment-memory rehearsal",
    });
    rehearsal.status = "payment-submitted-unconfirmed";
    rehearsal.payment = { handle, requestId: o["request-id"] };
    await saveRehearsal(rehearsal);
    console.log(JSON.stringify(handle, null, 2));
    return;
  }

  if (command === "verify-payment") {
    const artifact = await paymentArtifact(dir, o.txid as string | undefined);
    const receipt = await exportAndVerifyReceipt({
      client: spender,
      dir,
      artifact,
      kind: "payment",
    });
    rehearsal.status = "payment-receipt-verified";
    rehearsal.payment = { ...(rehearsal.payment as object), receipt };
    await saveRehearsal(rehearsal);
    console.log(JSON.stringify(receipt, null, 2));
    return;
  }

  if (command === "bypass-preview") {
    const amount =
      BigInt(
        rehearsal.config?.maxPaymentMicronoid ??
          noidToMicroNoid(o["max-payment"] as string),
      ) + 1n;
    const selection = await selectObjectIncarnationSlot(
      spender,
      rootOpeningHex,
      amount + feeMicronoid,
    );
    if (!selection)
      throw new Error("no live object instance can cover the bypass preview");
    const request = objectCallRequest({
      openingHex: selection.openingHex,
      slotIndex: selection.slot.slot_index,
      creationId:
        typeof selection.slot.creation_id === "number"
          ? BigInt(selection.slot.creation_id)
          : selection.slot.creation_id,
      terminal: false,
      payout: { address: rehearsal.payeeAddress!, amountMicronoid: amount },
      feeMicronoid,
    });
    try {
      await spender.previewObjectCall(request);
      rehearsal.bypass = {
        outcome: "preview-accepted-not-submitted",
        amountMicronoid: amount.toString(),
      };
    } catch (error) {
      rehearsal.bypass = {
        outcome: "preview-rejected-before-submission",
        amountMicronoid: amount.toString(),
        error: error instanceof Error ? error.message : String(error),
      };
    }
    rehearsal.status = "bypass-preview-recorded";
    await saveRehearsal(rehearsal);
    console.log(JSON.stringify(rehearsal.bypass, null, 2));
    return;
  }

  if (command === "recover") {
    requireSpendApproval(o["yes-spend"] as boolean, "recover");
    const recoverAt = BigInt(rehearsal.config?.recoverAt ?? 0);
    const protocol = await owner.getContractProtocol();
    const nextHeight = BigInt(protocol.tip_height) + 1n;
    if (recoverAt > 0n && nextHeight < recoverAt)
      throw new Error(
        `recovery is not active yet: next call height ${nextHeight} is before recoverAt ${recoverAt}`,
      );
    const artifactPath = join(dir, "recovery.call.json");
    await previewRecoveryArtifact({
      client: owner,
      rootOpeningHex,
      artifactPath,
      feeMicronoid,
    });
    const submitted = await submitRecoveryArtifact({
      client: owner,
      artifactPath,
    });
    rehearsal.status = "recovery-submitted-unconfirmed";
    rehearsal.recovery = {
      artifactPath,
      txid: submitted.result?.transaction.txid ?? submitted.preview.txid,
    };
    await saveRehearsal(rehearsal);
    console.log(JSON.stringify(rehearsal.recovery, null, 2));
    return;
  }

  if (command === "verify-recovery") {
    const artifact = await readObjectCallArtifact(
      join(dir, "recovery.call.json"),
    );
    const receipt = await exportAndVerifyReceipt({
      client: owner,
      dir,
      artifact,
      kind: "recovery",
    });
    rehearsal.status = "recovery-receipt-verified";
    rehearsal.recovery = { ...(rehearsal.recovery as object), receipt };
    await saveRehearsal(rehearsal);
    console.log(JSON.stringify(receipt, null, 2));
    return;
  }

  if (command === "status") {
    console.log(
      JSON.stringify(
        {
          status: rehearsal.status,
          objectAddress: rehearsal.object.address,
          funding: rehearsal.funding,
          payment: rehearsal.payment,
          bypass: rehearsal.bypass,
          recovery: rehearsal.recovery,
        },
        null,
        2,
      ),
    );
    return;
  }

  usage();
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
