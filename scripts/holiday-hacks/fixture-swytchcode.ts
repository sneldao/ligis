/**
 * Offline fixture for the Holiday Hacks demo.
 *
 * This is deliberately not presented as Swytchcode itself. It emulates the
 * key policies in the checked-in pack and the Airwallex/Gmail response shapes so the demo
 * and invariants can run without credentials. Live evidence must come from
 * SwytchcodeCliExecutor against a real .swytchcode project.
 */
import {
  SwytchcodeApprovalPendingError,
  SwytchcodeExecutionOutput,
  SwytchcodePolicyError,
  SwytchcodeToolExecutor,
} from "../../packages/procurement/src/swytchcode.js";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function field(args: Record<string, unknown>, name: string): unknown {
  if (args[name] !== undefined) return args[name];
  for (const key of ["params", "body", "query"] as const) {
    const nested = args[key];
    if (isRecord(nested) && nested[name] !== undefined) return nested[name];
  }
  return undefined;
}

function numberField(args: Record<string, unknown>, name: string): number {
  const raw = field(args, name);
  const n = typeof raw === "number" ? raw : Number(String(raw ?? ""));
  if (!Number.isFinite(n)) throw new Error(`missing numeric field ${name}`);
  return n;
}

function stringField(args: Record<string, unknown>, name: string): string {
  const raw = field(args, name);
  if (raw === undefined || raw === null || raw === "") {
    throw new Error(`missing string field ${name}`);
  }
  return String(raw);
}

function canonical(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`).join(",")}}`;
}

function base64Url(text: string): string {
  return Buffer.from(text, "utf8")
    .toString("base64")
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/g, "");
}

export function alignedRecipientPrefix(to: string): string {
  const base = `To: ${to.trim().toLowerCase()}`;
  const len = Buffer.byteLength(`${base}\r\n`, "utf8");
  const line = `${base}${" ".repeat((3 - (len % 3)) % 3)}\r\n`;
  return base64Url(line);
}

export interface FixtureInvoiceMessage {
  messageId: string;
  subject: string;
  body: string;
  from?: string;
}

interface FixtureTransfer {
  id: string;
  requestId: string;
  beneficiaryId: string;
  amount: number;
  currency: string;
  reference: string;
  reason: string;
  status: string;
  failureType?: string;
  failureReason?: string;
}

interface PendingApproval {
  approvalId: string;
  key: string;
  args: Record<string, unknown>;
}

export interface HolidayFixtureOptions {
  invoices: FixtureInvoiceMessage[];
  securityEmail: string;
  approvedBeneficiaryId: string;
  supplierBank: {
    accountNumber: string;
    routingNumber: string;
  };
  hardCap?: number;
  approvalThreshold?: number;
  dailyCap?: number;
}

export class HolidaySwytchcodeFixture implements SwytchcodeToolExecutor {
  readonly calls: { tool: string; args: Record<string, unknown> }[] = [];
  readonly alerts: { id: string; raw: string; text: string }[] = [];
  readonly transfers = new Map<string, FixtureTransfer>();
  readonly pendingApprovals: PendingApproval[] = [];

  providerTransferCreates = 0;
  private transferCreateCalls = 0;
  private gmailSendCalls = 0;
  private executedToday = 0;
  private nextTransfer = 1;
  private nextMessage = 1;
  private nextApproval = 1;
  private messages = new Map<string, unknown>();
  private messagesBySubject = new Map<string, string>();

  private hardCap: number;
  private approvalThreshold: number;
  private dailyCap: number;

  constructor(private opts: HolidayFixtureOptions) {
    this.hardCap = opts.hardCap ?? 1000;
    this.approvalThreshold = opts.approvalThreshold ?? 100;
    this.dailyCap = opts.dailyCap ?? 1000;
    for (const invoice of opts.invoices) {
      const message = this.gmailMessage(invoice);
      this.messages.set(invoice.messageId, message);
      this.messagesBySubject.set(
        invoice.subject.toLowerCase(),
        invoice.messageId,
      );
    }
  }

  private gmailMessage(invoice: FixtureInvoiceMessage): unknown {
    return {
      id: invoice.messageId,
      threadId: `thread-${invoice.messageId}`,
      labelIds: ["INBOX"],
      snippet: invoice.body.slice(0, 120),
      payload: {
        mimeType: "text/plain",
        headers: [
          { name: "Subject", value: invoice.subject },
          { name: "From", value: invoice.from ?? "ap@supplier.example" },
        ],
        body: { data: base64Url(invoice.body) },
      },
    };
  }

  private output(result: unknown): SwytchcodeExecutionOutput {
    return { success: true, result };
  }

  private policyError(policyId: string, message: string): never {
    throw new SwytchcodePolicyError(
      {
        error: `blocked by policy "${policyId}": ${message}`,
        category: "policy_denied",
        policy_id: policyId,
      },
      "",
      6,
    );
  }

  private providerNotFound(what: string): SwytchcodeExecutionOutput {
    return {
      success: false,
      status_code: 404,
      error_category: "not_found",
      error: `${what} not found`,
    };
  }

  private transferPayload(t: FixtureTransfer): Record<string, unknown> {
    return {
      id: t.id,
      status: t.status,
      request_id: t.requestId,
      beneficiary_id: t.beneficiaryId,
      transfer_amount: String(t.amount),
      transfer_currency: t.currency,
      reference: t.reference,
      reason: t.reason,
      ...(t.failureType ? { failure_type: t.failureType } : {}),
      ...(t.failureReason ? { failure_reason: t.failureReason } : {}),
    };
  }

  private executeApprovedTransfer(
    args: Record<string, unknown>,
  ): FixtureTransfer {
    const beneficiaryId = stringField(args, "beneficiary_id");
    const currency = String(field(args, "transfer_currency") ?? "");
    const sourceCurrency = String(field(args, "source_currency") ?? "");
    const amount = numberField(args, "transfer_amount");

    if (beneficiaryId !== this.opts.approvedBeneficiaryId) {
      this.policyError(
        "block-unknown-beneficiary",
        `Beneficiary ${beneficiaryId} is not approved for AP payouts`,
      );
    }
    if (currency !== "USD" || sourceCurrency !== "USD") {
      this.policyError(
        "block-unapproved-currency",
        "Currency is outside the approved AP set",
      );
    }
    if (amount > this.hardCap) {
      this.policyError(
        "block-transfer-over-hard-cap",
        `Transfer amount ${amount} exceeds the hard cap of ${this.hardCap}`,
      );
    }
    if (this.transferCreateCalls >= 10) {
      this.policyError(
        "rate-transfer-create",
        "At most 10 AP transfer creation calls per hour",
      );
    }
    if (this.executedToday + amount > this.dailyCap) {
      this.policyError(
        "quota-transfer-daily-sum",
        `Daily AP spend of ${this.executedToday + amount} ${currency} would exceed ${this.dailyCap}`,
      );
    }

    this.transferCreateCalls += 1;
    this.providerTransferCreates += 1;
    this.executedToday += amount;
    const transfer: FixtureTransfer = {
      id: `tr-fix-${this.nextTransfer++}`,
      requestId: stringField(args, "request_id"),
      beneficiaryId,
      amount,
      currency,
      reference: stringField(args, "reference"),
      reason: stringField(args, "reason"),
      status: "RECEIVED",
    };
    this.transfers.set(transfer.id, transfer);
    return transfer;
  }

  private createTransfer(
    args: Record<string, unknown>,
  ): SwytchcodeExecutionOutput {
    const amount = numberField(args, "transfer_amount");
    if (amount > this.approvalThreshold) {
      const key = canonical({ tool: "airwallex.transfer.create", args });
      let pending = this.pendingApprovals.find((p) => p.key === key);
      if (!pending) {
        pending = {
          approvalId: `swy-apr-fix-${this.nextApproval++}`,
          key,
          args: structuredClone(args),
        };
        this.pendingApprovals.push(pending);
      }
      throw new SwytchcodeApprovalPendingError(
        {
          error: "waiting for human approval",
          approval_id: pending.approvalId,
          category: "approval_pending",
        },
        "",
        7,
      );
    }
    return this.output(
      this.transferPayload(this.executeApprovedTransfer(args)),
    );
  }

  /** Test/demo-only stand-in for a person clicking Approve in Slack/Telegram. */
  approveNextPending(): {
    approvalId: string;
    transfer: Record<string, unknown>;
  } {
    const pending = this.pendingApprovals.shift();
    if (!pending) throw new Error("no pending fixture approval");
    const transfer = this.executeApprovedTransfer(pending.args);
    return {
      approvalId: pending.approvalId,
      transfer: this.transferPayload(transfer),
    };
  }

  private sendGmail(args: Record<string, unknown>): SwytchcodeExecutionOutput {
    const raw = stringField(args, "raw");
    const prefix = alignedRecipientPrefix(this.opts.securityEmail);
    if (!raw.startsWith(prefix)) {
      this.policyError(
        "block-gmail-nonsecurity-recipient",
        "AP security alerts may only go to the configured security mailbox",
      );
    }
    if (this.gmailSendCalls >= 20) {
      this.policyError(
        "rate-gmail-alert-send",
        "At most 20 AP alert emails per hour",
      );
    }
    this.gmailSendCalls += 1;
    const normalized = raw.replaceAll("-", "+").replaceAll("_", "/");
    const text = Buffer.from(normalized, "base64").toString("utf8");
    const alert = { id: `gmail-fix-${this.nextMessage++}`, raw, text };
    this.alerts.push(alert);
    return this.output({ id: alert.id, labelIds: ["SENT"] });
  }

  async execute(
    tool: string,
    args: Record<string, unknown>,
  ): Promise<SwytchcodeExecutionOutput> {
    this.calls.push({ tool, args: structuredClone(args) });
    switch (tool) {
      case "airwallex.transfer.create":
        return this.createTransfer(args);
      case "airwallex.transfer.get": {
        const transfer = this.transfers.get(stringField(args, "id"));
        return transfer
          ? this.output(this.transferPayload(transfer))
          : this.providerNotFound("transfer");
      }
      case "airwallex.transfer.list": {
        const requestId = field(args, "request_id");
        const items = [...this.transfers.values()]
          .filter((t) => requestId === undefined || t.requestId === requestId)
          .map((t) => this.transferPayload(t));
        return this.output({ items });
      }
      case "airwallex.balance.current.list":
        return this.output({
          items: [
            { currency: "USD", available_amount: 10000 - this.executedToday },
          ],
        });
      case "airwallex.beneficiary.get": {
        const id = stringField(args, "id");
        if (id !== this.opts.approvedBeneficiaryId)
          return this.providerNotFound("beneficiary");
        return this.output({
          beneficiary: {
            bank_details: {
              bank_country_code: "US",
              account_currency: "USD",
              account_number: this.opts.supplierBank.accountNumber,
              account_routing_value1: this.opts.supplierBank.routingNumber,
            },
          },
        });
      }
      case "airwallex.simulation.transition.create": {
        const transfer = this.transfers.get(stringField(args, "id"));
        if (!transfer) return this.providerNotFound("transfer");
        const next = stringField(args, "next_status");
        transfer.status = next === "FAILED" ? "CANCELLED" : next;
        if (next === "FAILED") {
          transfer.failureType = String(field(args, "failure_type") ?? "OTHER");
          transfer.failureReason = "simulated fixture failure";
        }
        return this.output(this.transferPayload(transfer));
      }
      case "gmail.user.messages.get": {
        const q = String(field(args, "q") ?? "").toLowerCase();
        const messages = q
          ? [...this.messagesBySubject.entries()]
              .filter(([subject]) => subject.includes(q) || q.includes(subject))
              .map(([, id]) => ({ id, threadId: `thread-${id}` }))
          : [...this.messages.keys()].map((id) => ({
              id,
              threadId: `thread-${id}`,
            }));
        return this.output({ messages });
      }
      case "gmail.user.messages.get1": {
        const message = this.messages.get(stringField(args, "id"));
        return message
          ? this.output(message)
          : this.providerNotFound("message");
      }
      case "gmail.user.send.create1":
        return this.sendGmail(args);
      default:
        return this.policyError(
          "deny-by-default",
          `${tool} is not in the AP tooling allowlist`,
        );
    }
  }
}
