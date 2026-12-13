import type { Decision, PaymentRequest } from "@ligis/procurement";

type FetchLike = typeof fetch;

export interface PrimitiveEmailChannelOptions {
  apiKey?: string;
  fromEmail?: string;
  baseUrl?: string;
  dryRun?: boolean;
  fetch?: FetchLike;
}

export interface SendMailResult {
  sent: boolean;
  dryRun: boolean;
  status?: number;
  payload: Record<string, string>;
}

export interface PrimitiveWebhookEvent {
  event?: string;
  /** Real Primitive shape: { email: { headers: {from,subject}, parsed: {body_text} } } */
  email?: {
    headers?: { from?: string; subject?: string; [key: string]: unknown };
    parsed?: { body_text?: string; text?: string; [key: string]: unknown };
    [key: string]: unknown;
  };
  data?: {
    from?: string;
    subject?: string;
    body_text?: string;
    text?: string;
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

export interface ExtractedInvoice {
  orderId?: string;
  invoiceRef?: string;
  amount?: number;
  currency?: string;
  accountNumber?: string;
  routingNumber?: string;
  iban?: string;
}

export type ParsedInboundEmail =
  | { kind: "approval"; decisionId: string; approver: string }
  | {
      kind: "invoice";
      extracted: ExtractedInvoice;
      from: string;
      subject: string;
      rawBody: string;
    }
  | { kind: "other"; from: string; subject: string; rawBody: string };

const APPROVE_RE = /\bAPPROVE\s+([0-9a-f-]{8,})/i;

function field(re: RegExp, text: string): string | undefined {
  return text.match(re)?.[1]?.trim();
}

function parseInvoice(subject: string, body: string): ExtractedInvoice | null {
  const text = `${subject}\n${body}`;
  const orderId = field(
    /(?:order\s*(?:id|#)|PO\s*#?)\s*[:#-]?\s*([A-Za-z0-9-]+)/i,
    text,
  );
  const invoiceRef = field(
    /invoice\s*(?:ref|#|number)?\s*[:#-]?\s*([A-Za-z0-9-]+)/i,
    text,
  );
  const amountStr = field(
    /(?:amount|total)\s*(?:due|payable)?\s*[:#-]?\s*\$?\s*([0-9,]+(?:\.[0-9]{1,2})?)/i,
    text,
  );
  const accountNumber = field(
    /account\s*(?:number|#)?\s*[:#-]?\s*([0-9]{6,})/i,
    text,
  );
  const routingNumber = field(
    /routing\s*(?:number|#)?\s*[:#-]?\s*([0-9]{6,})/i,
    text,
  );
  const iban = field(/\bIBAN\s*[:#-]?\s*([A-Z0-9]{8,})/i, text);
  if (!orderId && !invoiceRef && !amountStr) return null;
  return {
    orderId,
    invoiceRef,
    amount: amountStr ? Number(amountStr.replace(/,/g, "")) : undefined,
    currency: "USD",
    accountNumber,
    routingNumber,
    iban,
  };
}

/** Primitive email channel — REVIEW/STOP/GO notifications + inbound parse. */
export class PrimitiveEmailChannel {
  private baseUrl: string;
  private f: FetchLike;
  private outbox: SendMailResult[] = [];

  constructor(private opts: PrimitiveEmailChannelOptions = {}) {
    this.baseUrl = opts.baseUrl ?? "https://api.primitive.dev/v1";
    this.f = opts.fetch ?? fetch;
  }

  get sentMail(): SendMailResult[] {
    return this.outbox;
  }

  async listDomains(): Promise<unknown> {
    const res = await this.f(`${this.baseUrl}/domains`, {
      headers: { Authorization: `Bearer ${this.opts.apiKey ?? ""}` },
    });
    const body = await res.json().catch(() => null);
    if (!res.ok) throw new Error(`primitive /domains failed: ${res.status}`);
    return body;
  }

  async sendMail(input: {
    to: string;
    subject: string;
    text: string;
  }): Promise<SendMailResult> {
    const payload: Record<string, string> = {
      from: this.opts.fromEmail ?? "",
      to: input.to,
      subject: input.subject,
      body_text: input.text,
    };
    const dry = this.opts.dryRun || !this.opts.apiKey || !this.opts.fromEmail;
    if (dry) {
      const r = { sent: false, dryRun: true, payload };
      this.outbox.push(r);
      return r;
    }
    const res = await this.f(`${this.baseUrl}/send-mail`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.opts.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
    const r = {
      sent: res.ok,
      dryRun: false,
      status: res.status,
      payload,
    };
    this.outbox.push(r);
    if (!res.ok) throw new Error(`primitive /send-mail failed: ${res.status}`);
    return r;
  }

  /** Format + send a decision notification. Never sends in dry-run. */
  async notifyDecision(
    to: string,
    req: PaymentRequest,
    decision: Decision,
    viewerUrl?: string,
  ): Promise<SendMailResult> {
    const bound =
      `order=${req.orderId} invoice=${req.invoiceRef} ` +
      `amount=${req.amount.amount} ${req.amount.currency} ` +
      `fingerprint=${req.destination.fingerprint.slice(0, 16)}…`;
    let subject: string;
    let text: string;
    if (decision.verdict === "REVIEW") {
      subject = `[LIGIS REVIEW] ${req.invoiceRef} needs your approval`;
      text = [
        `A payment requires human approval.`,
        ``,
        `Bound request : ${bound}`,
        `Reason        : ${decision.reason}`,
        `Decision      : ${decision.decisionId}`,
        `Evidence hash : ${decision.evidenceHash}`,
        ``,
        `To approve, reply exactly:  APPROVE ${decision.decisionId}`,
        `Anything else leaves the payment held.`,
      ].join("\n");
    } else if (decision.verdict === "STOP") {
      const failed = decision.checks
        .filter((c) => c.result === "fail")
        .map((c) => `  - ${c.id}: ${c.detail}`)
        .join("\n");
      subject = `[LIGIS STOP] ${req.invoiceRef} refused`;
      text = [
        `A proposed payment was refused by standing rules. No transfer was made.`,
        ``,
        `Bound request : ${bound}`,
        `Reason        : ${decision.reason}`,
        `Failed checks :`,
        failed || "  (none)",
        `Evidence hash : ${decision.evidenceHash}`,
      ].join("\n");
    } else {
      subject = `[LIGIS GO] ${req.invoiceRef} paid`;
      text = [
        `A payment was executed after all checks passed.`,
        ``,
        `Bound request : ${bound}`,
        `Evidence hash : ${decision.evidenceHash}`,
        viewerUrl ? `Browser proof : ${viewerUrl}` : undefined,
      ]
        .filter(Boolean)
        .join("\n");
    }
    return this.sendMail({ to, subject, text });
  }

  parseInboundWebhook(event: PrimitiveWebhookEvent): ParsedInboundEmail | null {
    if (event.event !== "email.received") return null;
    const from = event.email?.headers?.from ?? event.data?.from ?? "";
    const subject = event.email?.headers?.subject ?? event.data?.subject ?? "";
    const rawBody =
      event.email?.parsed?.body_text ??
      event.email?.parsed?.text ??
      event.data?.body_text ??
      event.data?.text ??
      "";
    const approve = `${subject}\n${rawBody}`.match(APPROVE_RE);
    if (approve) {
      return { kind: "approval", decisionId: approve[1], approver: from };
    }
    const extracted = parseInvoice(subject, rawBody);
    if (extracted) {
      return { kind: "invoice", extracted, from, subject, rawBody };
    }
    return { kind: "other", from, subject, rawBody };
  }
}
