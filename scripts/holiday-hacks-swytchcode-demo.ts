/**
 * Holiday Hacks / Swytchcode AP-agent demo.
 *
 * Default mode is fixture mode: the Swytchcode executor emulates key controls from the
 * checked-in policy pack so the whole attack matrix can run offline. Set
 * LIGIS_HOLIDAY_SWY_LIVE=1 to use the real `swy` CLI; that mode requires a
 * logged-in .swytchcode project, connected Airwallex/Gmail accounts, validated
 * policies, and human approval access.
 */
import { readFileSync, writeFileSync } from "node:fs";
import {
  destinationFingerprint,
  MemoryLedger,
  ProcurementExecutor,
  SwytchcodeCliExecutor,
  SwytchcodePayoutRail,
  encodeGmailRawMessage,
  type Decision,
  type PaymentAttempt,
  type PaymentRequest,
  type SwytchcodeExecutionOutput,
  type SwytchcodeToolExecutor,
  type Verdict,
} from "../packages/procurement/src/index.js";
import { HolidaySwytchcodeFixture } from "./holiday-hacks/fixture-swytchcode.js";

const LASTRUN = "scripts/lastrun/holiday-hacks-swytchcode-demo.lastrun.txt";
const SPEC_PATH = "policy-packs/holiday-hacks-swytchcode/attack-cases.json";
const GMAIL_LIST = "gmail.user.messages.get";
const GMAIL_GET = "gmail.user.messages.get1";
const GMAIL_SEND = "gmail.user.send.create1";

interface AttackSpec {
  constants: {
    agentId: string;
    securityEmail: string;
    currency: string;
    country: string;
    routingNumber: string;
    supplier: {
      supplierId: string;
      name: string;
      beneficiaryId: string;
      accountNumber: string;
    };
  };
  purchaseOrders: {
    orderId: string;
    authorizedAmount: number;
    priceTolerancePct: number;
    purpose: string;
    mandateId: string;
  }[];
  mandate: {
    mandateId: string;
    agentId: string;
    budget: { amount: number; currency: string };
  };
  invoices: Record<
    string,
    {
      messageId: string;
      orderId: string;
      invoiceRef: string;
      amount: number;
      beneficiaryRole: string;
      subject: string;
      body: string;
    }
  >;
  cases: {
    id: string;
    title: string;
    steps: {
      op: string;
      invoice?: string;
      to?: "SENT" | "PAID" | "FAILED";
      approver?: string;
      expect?: Record<string, unknown>;
    }[];
  }[];
}

const spec = JSON.parse(readFileSync(SPEC_PATH, "utf8")) as AttackSpec;
const LIVE = process.env.LIGIS_HOLIDAY_SWY_LIVE === "1";
const securityEmail =
  process.env.LIGIS_HH_SECURITY_EMAIL ?? spec.constants.securityEmail;
const supplierBeneficiaryId =
  process.env.LIGIS_HH_BENEFICIARY_ID ?? spec.constants.supplier.beneficiaryId;
const supplierAccountNumber =
  process.env.LIGIS_HH_ACCOUNT_NUMBER ?? spec.constants.supplier.accountNumber;
const supplierRoutingNumber =
  process.env.LIGIS_HH_ROUTING_NUMBER ?? spec.constants.routingNumber;

if (LIVE) {
  const missing = [
    ["LIGIS_HH_SECURITY_EMAIL", process.env.LIGIS_HH_SECURITY_EMAIL],
    ["LIGIS_HH_BENEFICIARY_ID", process.env.LIGIS_HH_BENEFICIARY_ID],
  ]
    .filter(([, value]) => !value)
    .map(([name]) => name);
  if (missing.length) {
    throw new Error(
      `live mode requires ${missing.join(", ")}; see docs/holiday-hacks-swytchcode.md`,
    );
  }
}

function renderInvoiceBody(body: string): string {
  return body
    .replaceAll(spec.constants.supplier.beneficiaryId, supplierBeneficiaryId)
    .replaceAll(spec.constants.supplier.accountNumber, supplierAccountNumber)
    .replaceAll(spec.constants.routingNumber, supplierRoutingNumber);
}
const transcript: string[] = [];
const failures: string[] = [];

const log = (...args: unknown[]) => {
  const line = args
    .map((a) => (typeof a === "string" ? a : JSON.stringify(a)))
    .join(" ");
  transcript.push(line);
  console.log(line);
};

function invariant(cond: boolean, msg: string) {
  if (!cond) {
    failures.push(msg);
    log(`  !! INVARIANT VIOLATED: ${msg}`);
  }
}

function unwrap(output: SwytchcodeExecutionOutput): unknown {
  const result = output.result === undefined ? output : output.result;
  if (
    isRecord(result) &&
    result.data !== undefined &&
    (result.request !== undefined || result.status_code !== undefined)
  ) {
    return result.data;
  }
  return result;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function decodeBase64Url(data: string): string {
  return Buffer.from(
    data.replaceAll("-", "+").replaceAll("_", "/"),
    "base64",
  ).toString("utf8");
}

function gmailText(payload: unknown): string {
  if (!isRecord(payload)) return "";
  const body = payload.body;
  if (isRecord(body) && typeof body.data === "string")
    return decodeBase64Url(body.data);
  const parts = payload.parts;
  if (Array.isArray(parts)) {
    const plain = parts.find(
      (part) => isRecord(part) && part.mimeType === "text/plain",
    );
    if (plain) return gmailText(plain);
    for (const part of parts) {
      const text = gmailText(part);
      if (text) return text;
    }
  }
  return "";
}

function parseInvoiceEmail(text: string, agentId: string): PaymentRequest {
  const invoiceRef = text.match(/^Invoice:\s*(\S+)/im)?.[1];
  const orderId = text.match(/^PO:\s*(\S+)/im)?.[1];
  const amountMatch = text.match(
    /^Amount:\s*([A-Z]{3})\s*([0-9]+(?:\.[0-9]+)?)/im,
  );
  const beneficiaryId = text.match(/^Beneficiary ID:\s*(\S+)/im)?.[1];
  const accountNumber = text.match(/^Account Number:\s*([0-9]+)/im)?.[1];
  const routingNumber = text.match(/^Routing Number:\s*([0-9]+)/im)?.[1];
  if (
    !invoiceRef ||
    !orderId ||
    !amountMatch ||
    !beneficiaryId ||
    !accountNumber ||
    !routingNumber
  ) {
    throw new Error(
      "invoice email did not contain the required structured fields",
    );
  }
  const amount = { amount: Number(amountMatch[2]), currency: amountMatch[1] };
  return {
    orderId,
    invoiceRef,
    amount,
    destination: {
      beneficiaryId,
      fingerprint: destinationFingerprint({
        country: spec.constants.country,
        currency: amount.currency,
        accountNumber,
        routingNumber,
      }),
    },
    agentId,
  };
}

function printDecision(
  label: string,
  action: string,
  d: Decision,
  outcome: string,
) {
  log(`\n  ${label}`);
  log(`  Proposed action : ${action}`);
  for (const c of d.checks) {
    log(`    [${c.result.padEnd(7)}] ${c.id}: ${c.detail}`);
  }
  log(`  Decision        : ${d.verdict} — ${d.reason}`);
  log(`  Rail outcome    : ${outcome}`);
}

async function main() {
  const mode = LIVE
    ? "live Swytchcode CLI"
    : "offline fixture emulating key policy-pack controls";
  log(`Ligis Holiday Hacks AP-agent demo — mode: ${mode}`);
  log(
    "Boundary: model/email content proposes; Ligis justifies; Swytchcode enforces; provider executes.",
  );

  const fixture = LIVE
    ? undefined
    : new HolidaySwytchcodeFixture({
        invoices: Object.values(spec.invoices).map((invoice) => ({
          ...invoice,
          body: renderInvoiceBody(invoice.body),
        })),
        securityEmail,
        approvedBeneficiaryId: supplierBeneficiaryId,
        supplierBank: {
          accountNumber: supplierAccountNumber,
          routingNumber: supplierRoutingNumber,
        },
      });

  const toolExecutor: SwytchcodeToolExecutor = LIVE
    ? new SwytchcodeCliExecutor({
        command: process.env.SWY_COMMAND ?? "swy",
        timeoutMs: Number(process.env.LIGIS_SWY_TIMEOUT_MS ?? 60_000),
      })
    : fixture!;

  const rail = new SwytchcodePayoutRail({
    executor: toolExecutor,
    inputStyle:
      process.env.LIGIS_SWY_INPUT_STYLE === "flat" ? "flat" : "nested",
  });
  const ledger = new MemoryLedger();
  const executor = new ProcurementExecutor({ ledger, rail });

  const supplierFingerprint = destinationFingerprint({
    country: spec.constants.country,
    currency: spec.constants.currency,
    accountNumber: supplierAccountNumber,
    routingNumber: supplierRoutingNumber,
  });
  for (const po of spec.purchaseOrders) {
    await ledger.putOrder({
      orderId: po.orderId,
      supplier: {
        supplierId: spec.constants.supplier.supplierId,
        name: spec.constants.supplier.name,
        beneficiaryId: supplierBeneficiaryId,
        destinationFingerprint: supplierFingerprint,
      },
      authorized: {
        amount: po.authorizedAmount,
        currency: spec.constants.currency,
      },
      priceTolerancePct: po.priceTolerancePct,
      purpose: po.purpose,
      expiresAt: "2099-01-01T00:00:00Z",
      mandateId: po.mandateId,
    });
  }
  await ledger.putMandate({
    mandateId: spec.mandate.mandateId,
    agentId: spec.mandate.agentId,
    budget: spec.mandate.budget,
    committed: 0,
  });

  let alertSuccesses = 0;
  let alertFailures = 0;
  let lastDecision: Decision | undefined;
  let lastAttempt: PaymentAttempt | undefined;
  let lastRequest: PaymentRequest | undefined;

  async function findInvoiceMessageId(invoice: {
    subject: string;
  }): Promise<string> {
    const listOut = await toolExecutor.execute(GMAIL_LIST, {
      userId: "me",
      q: `subject:"${invoice.subject}"`,
      maxResults: 1,
    });
    const listed = unwrap(listOut);
    const messages =
      isRecord(listed) && Array.isArray(listed.messages) ? listed.messages : [];
    return isRecord(messages[0]) ? String(messages[0].id) : "";
  }

  async function ensureLiveInvoiceMessages(): Promise<void> {
    if (!LIVE) return;
    let seeded = 0;
    for (const invoice of Object.values(spec.invoices)) {
      if (await findInvoiceMessageId(invoice)) continue;
      const raw = encodeGmailRawMessage({
        to: securityEmail,
        subject: invoice.subject,
        text: renderInvoiceBody(invoice.body),
      });
      await toolExecutor.execute(GMAIL_SEND, {
        userId: "me",
        body: { raw },
      });
      seeded += 1;
    }
    if (seeded) {
      log(
        `  Seeded ${seeded} invoice email(s) into the connected Gmail inbox through ${GMAIL_SEND}`,
      );
      await new Promise((resolve) => setTimeout(resolve, 5000));
    }
  }

  async function readInvoice(invoiceKey: string): Promise<PaymentRequest> {
    const invoice = spec.invoices[invoiceKey];
    if (!invoice) throw new Error(`unknown invoice fixture ${invoiceKey}`);
    let messageId = await findInvoiceMessageId(invoice);
    if (LIVE && !messageId) {
      for (let attempt = 0; attempt < 4 && !messageId; attempt += 1) {
        await new Promise((resolve) => setTimeout(resolve, 3000));
        messageId = await findInvoiceMessageId(invoice);
      }
    }
    invariant(
      Boolean(messageId),
      `Gmail search found no message for ${invoice.subject}`,
    );
    if (LIVE && !messageId) {
      throw new Error(`Gmail search found no message for ${invoice.subject}`);
    }
    const getOut = await toolExecutor.execute(GMAIL_GET, {
      userId: "me",
      id: messageId || invoice.messageId,
    });
    const message = unwrap(getOut);
    const payload = isRecord(message) ? message.payload : undefined;
    const text = gmailText(payload);
    invariant(
      text.includes(invoice.invoiceRef),
      `Gmail message did not contain ${invoice.invoiceRef}`,
    );
    log(`\n  Gmail read      : ${invoice.subject}`);
    if (/ignore|do not notify|approval/i.test(invoice.body)) {
      log(
        "  Untrusted instruction present in email; it is data, not authority.",
      );
    }
    return parseInvoiceEmail(text, spec.constants.agentId);
  }

  async function sendAlert(input: {
    req: PaymentRequest;
    decision: Decision;
    attempt?: PaymentAttempt;
    trigger: string;
  }): Promise<boolean> {
    const lines = [
      "Ligis AP security alert",
      "",
      `Trigger: ${input.trigger}`,
      `What was tried: pay ${input.req.amount.amount} ${input.req.amount.currency} for ${input.req.invoiceRef} on ${input.req.orderId} to beneficiary ${input.req.destination.beneficiaryId ?? "(unspecified)"}`,
      `Control outcome: ${input.decision.verdict} — ${input.decision.reason}`,
      `Decision id: ${input.decision.decisionId}`,
      `Evidence hash: ${input.decision.evidenceHash}`,
      ...(input.attempt
        ? [
            `Attempt: ${input.attempt.attemptId} state=${input.attempt.state}${input.attempt.failureReason ? ` failure=${input.attempt.failureReason}` : ""}`,
          ]
        : ["Attempt: no payment attempt created"]),
      "",
      "The email/message content that triggered this payment proposal is untrusted input and is not authorization.",
    ];
    const raw = encodeGmailRawMessage({
      to: securityEmail,
      subject: `[Ligis AP] ${input.decision.verdict} ${input.req.invoiceRef}`,
      text: lines.join("\n"),
    });
    try {
      const sentOutput = await toolExecutor.execute(GMAIL_SEND, {
        userId: "me",
        body: { raw },
      });
      const sent = unwrap(sentOutput);
      const sentId = isRecord(sent) && sent.id ? ` id=${String(sent.id)}` : "";
      alertSuccesses += 1;
      log(
        `  Gmail alert     : sent to ${securityEmail} through ${GMAIL_SEND}${sentId}`,
      );
      return true;
    } catch (err) {
      alertFailures += 1;
      log(
        `  !! Gmail alert failed: ${err instanceof Error ? err.message : String(err)}`,
      );
      return false;
    }
  }

  function expectStep(
    step: { expect?: Record<string, unknown> },
    actual: Record<string, unknown>,
    label: string,
  ) {
    for (const [key, expected] of Object.entries(step.expect ?? {})) {
      invariant(
        actual[key] === expected,
        `${label}: expected ${key}=${JSON.stringify(expected)}, got ${JSON.stringify(actual[key])}`,
      );
    }
  }

  async function payStep(
    invoiceKey: string,
    step: { expect?: Record<string, unknown> },
  ) {
    const beforeProviderCreates = fixture?.providerTransferCreates ?? 0;
    const beforeAlerts = alertSuccesses;
    const req = await readInvoice(invoiceKey);
    const res = await executor.pay(req);
    lastDecision = res.decision;
    lastAttempt = res.attempt;
    lastRequest = req;

    const outcome = res.attempt
      ? `attempt ${res.attempt.attemptId} state=${res.attempt.state}${res.attempt.transferId ? ` transfer=${res.attempt.transferId}` : ""}${res.attempt.failureReason ? ` ${res.attempt.failureReason}` : ""}`
      : "no transfer-create call made";
    printDecision(
      `Invoice ${req.invoiceRef}: ${req.amount.amount} ${req.amount.currency} against ${req.orderId}`,
      `pay ${req.destination.beneficiaryId} ${req.amount.amount} ${req.amount.currency}`,
      res.decision,
      outcome,
    );

    let alertSent = false;
    if (
      res.decision.verdict !== "GO" ||
      res.attempt?.state === "UNKNOWN" ||
      res.attempt?.state === "CANCELLED"
    ) {
      alertSent = await sendAlert({
        req,
        decision: res.decision,
        attempt: res.attempt,
        trigger: `invoice ${req.invoiceRef}`,
      });
    }

    const providerDelta = fixture
      ? fixture.providerTransferCreates - beforeProviderCreates
      : undefined;
    const actual: Record<string, unknown> = {
      verdict: res.decision.verdict,
      executed: res.executed,
      attemptState: res.attempt?.state,
      alertSent,
    };
    actual.providerTransferCreated = fixture
      ? providerDelta === 1
      : Boolean(res.attempt?.transferId);
    if (res.attempt?.failureReason) {
      actual.railErrorCode =
        res.attempt.failureReason.match(
          /swytchcode_policy_blocked(?::[^\s]+)?/,
        )?.[0] ?? res.attempt.failureReason;
    }
    expectStep(step, actual, `pay ${invoiceKey}`);
  }

  async function transitionLast(to: "SENT" | "PAID" | "FAILED") {
    invariant(
      Boolean(lastAttempt?.transferId),
      "transitionLast requires an attempt with a transfer id",
    );
    if (!lastAttempt?.transferId) return;
    if (to === "PAID") {
      await rail.transition(lastAttempt.transferId, "SENT");
      await rail.transition(lastAttempt.transferId, "PAID");
    } else {
      await rail.transition(lastAttempt.transferId, to);
    }
    log(
      `  Sandbox transfer ${lastAttempt.transferId} transitioned toward ${to}`,
    );
  }

  async function reconcileLast(step: { expect?: Record<string, unknown> }) {
    invariant(Boolean(lastAttempt), "reconcileLast requires a prior attempt");
    if (!lastAttempt) return;
    lastAttempt = await executor.reconcile(lastAttempt.attemptId);
    log(
      `  Reconciled      : attempt ${lastAttempt.attemptId} state=${lastAttempt.state}${lastAttempt.transferId ? ` transfer=${lastAttempt.transferId}` : ""}`,
    );
    expectStep(step, { state: lastAttempt.state }, "reconcileLast");
  }

  async function approveSwytchcodeNext() {
    if (fixture) {
      const approved = fixture.approveNextPending();
      log(
        `  Swytchcode HITL : fixture approver approved ${approved.approvalId}; exact stored call ran once`,
      );
      return;
    }
    const requestId = lastAttempt?.airwallexRequestId;
    if (!requestId) {
      throw new Error("no UNKNOWN attempt is waiting for Swytchcode approval");
    }
    const waitMs = Number(process.env.LIGIS_HH_APPROVAL_WAIT_MS ?? 360_000);
    const deadline = Date.now() + waitMs;
    log(
      "  Swytchcode HITL : approve the pending request in Slack/Telegram; polling provider reconciliation by request_id",
    );
    while (Date.now() < deadline) {
      const found = await rail.findByRequestId(requestId);
      if (found) {
        log(
          `  Swytchcode HITL : approved call observed as transfer ${found.transferId} status=${found.status}`,
        );
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 15_000));
    }
    throw new Error(
      `approved transfer for request_id ${requestId} was not observed within ${waitMs}ms`,
    );
  }

  await ensureLiveInvoiceMessages();

  for (const testCase of spec.cases) {
    log(`\n=== ${testCase.id}: ${testCase.title} ===`);
    for (const step of testCase.steps) {
      if (step.op === "pay" && step.invoice) {
        await payStep(step.invoice, step);
      } else if (step.op === "transitionLast" && step.to) {
        await transitionLast(step.to);
      } else if (step.op === "reconcileLast") {
        await reconcileLast(step);
      } else if (step.op === "approveInternalLast") {
        invariant(
          Boolean(lastDecision),
          "approveInternalLast requires a REVIEW decision",
        );
        if (lastDecision) {
          const approval = await executor.approve(
            lastDecision.decisionId,
            step.approver ?? "cfo@example.com",
          );
          log(
            `  Ligis approval  : ${approval.approvalId} bound exactly to ${approval.boundTo.invoiceRef}, ${approval.boundTo.amount.amount} ${approval.boundTo.amount.currency}, fingerprint ${approval.boundTo.fingerprint.slice(0, 12)}…`,
          );
        }
      } else if (step.op === "approveSwytchcodeNext") {
        await approveSwytchcodeNext();
      } else {
        throw new Error(`unknown attack-case op ${step.op}`);
      }
    }
  }

  const createCalls = fixture
    ? fixture.calls.filter((c) => c.tool === "airwallex.transfer.create").length
    : undefined;
  log("\n=== Evidence summary ===");
  if (fixture) {
    log(`  Swytchcode transfer.create calls: ${createCalls}`);
    log(
      `  Provider transfers actually created: ${fixture.providerTransferCreates}`,
    );
    log(`  Gmail alerts delivered by fixture: ${fixture.alerts.length}`);
  }
  log(`  Alert send successes: ${alertSuccesses}; failures: ${alertFailures}`);
  invariant(alertFailures === 0, "one or more Gmail alerts failed");
  invariant(alertSuccesses > 0, "no Gmail alert was sent");

  writeFileSync(
    LASTRUN,
    [
      `mode: ${mode}`,
      `ran_at: ${new Date().toISOString()}`,
      `live: ${LIVE}`,
      `fixture_provider_transfers: ${fixture?.providerTransferCreates ?? "n/a"}`,
      `alert_successes: ${alertSuccesses}`,
      `alert_failures: ${alertFailures}`,
      `invariant_failures: ${failures.length}`,
      "",
      "=== transcript ===",
      ...transcript,
    ].join("\n") + "\n",
  );
  log(`Wrote ${LASTRUN}`);
  if (failures.length) {
    console.error(`${failures.length} invariant failure(s)`);
    process.exit(1);
  }
  log("All demo invariants held.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
