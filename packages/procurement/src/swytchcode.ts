import { spawn } from "node:child_process";
import { destinationFingerprint } from "./fingerprint.js";
import {
  RailError,
  type CreateTransferInput,
  type PayoutRail,
  type TransferHandle,
  type TransferSimulator,
} from "./rail.js";
import type { Money } from "./types.js";

export interface SwytchcodeExecutionOutput {
  success?: boolean;
  result?: unknown;
  status_code?: number;
  error_category?: string;
  retryable?: boolean;
  error?: unknown;
  category?: string;
  source?: string;
  [key: string]: unknown;
}

export interface SwytchcodeToolExecutor {
  execute(
    tool: string,
    args: Record<string, unknown>,
  ): Promise<SwytchcodeExecutionOutput>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseJsonObject(stdout: string): SwytchcodeExecutionOutput {
  const trimmed = stdout.trim();
  if (!trimmed) return {};
  try {
    const parsed = JSON.parse(trimmed) as unknown;
    return isRecord(parsed) ? parsed : { result: parsed };
  } catch {
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        const parsed = JSON.parse(trimmed.slice(start, end + 1)) as unknown;
        if (isRecord(parsed)) return parsed;
      } catch {
        // Fall through to raw output.
      }
    }
    return { error: trimmed };
  }
}

function parseEmbeddedJsonLine(text: string): SwytchcodeExecutionOutput {
  for (const line of text.split(/\r?\n/).reverse()) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("{") || !trimmed.endsWith("}")) continue;
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      if (isRecord(parsed)) return parsed;
    } catch {
      // Keep scanning older lines.
    }
  }
  return {};
}

function parseExecutionOutput(
  stdout: string,
  stderr: string,
): SwytchcodeExecutionOutput {
  const fromStdout = parseJsonObject(stdout);
  if (Object.keys(fromStdout).length > 0) return fromStdout;
  return parseEmbeddedJsonLine(stderr);
}

export class SwytchcodeExecutionError extends Error {
  constructor(
    message: string,
    readonly exitCode: number | null,
    readonly output: SwytchcodeExecutionOutput,
    readonly stderr: string,
  ) {
    super(message);
    this.name = "SwytchcodeExecutionError";
  }
}

export class SwytchcodePolicyError extends SwytchcodeExecutionError {
  constructor(
    output: SwytchcodeExecutionOutput,
    stderr: string,
    exitCode: number | null,
  ) {
    super(
      String(output.error ?? "blocked by Swytchcode policy"),
      exitCode,
      output,
      stderr,
    );
    this.name = "SwytchcodePolicyError";
  }
}

export class SwytchcodeApprovalPendingError extends SwytchcodeExecutionError {
  constructor(
    output: SwytchcodeExecutionOutput,
    stderr: string,
    exitCode: number | null,
  ) {
    super(
      String(output.error ?? "waiting for Swytchcode human approval"),
      exitCode,
      output,
      stderr,
    );
    this.name = "SwytchcodeApprovalPendingError";
  }
}

export class SwytchcodeTransportError extends SwytchcodeExecutionError {
  constructor(
    message: string,
    output: SwytchcodeExecutionOutput,
    stderr: string,
    exitCode: number | null,
  ) {
    super(message, exitCode, output, stderr);
    this.name = "SwytchcodeTransportError";
  }
}

export interface SwytchcodeCliExecutorOptions {
  /** CLI binary. `swy` and `swytchcode` are the same command. */
  command?: string;
  cwd?: string;
  timeoutMs?: number;
  env?: NodeJS.ProcessEnv;
}

interface ProcessResult {
  code: number | null;
  stdout: string;
  stderr: string;
  timedOut: boolean;
}

/**
 * Non-interactive Swytchcode CLI executor.
 *
 * Every call is sent to `swy exec <canonical-id> --json --stdin` as JSON on
 * stdin. The CLI — not this process — owns schema validation, credential
 * resolution, policy enforcement, approval handling, idempotency, retries,
 * and audit.
 */
export class SwytchcodeCliExecutor implements SwytchcodeToolExecutor {
  private command: string;
  private cwd?: string;
  private timeoutMs: number;
  private env?: NodeJS.ProcessEnv;

  constructor(opts: SwytchcodeCliExecutorOptions = {}) {
    this.command = opts.command ?? "swy";
    this.cwd = opts.cwd;
    this.timeoutMs = opts.timeoutMs ?? 60_000;
    this.env = opts.env;
  }

  private runProcess(args: string[], stdin: string): Promise<ProcessResult> {
    return new Promise((resolve, reject) => {
      const child = spawn(this.command, args, {
        cwd: this.cwd,
        env: this.env ?? process.env,
        stdio: ["pipe", "pipe", "pipe"],
      });
      let stdout = "";
      let stderr = "";
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        child.kill("SIGKILL");
      }, this.timeoutMs);
      child.stdout.setEncoding("utf8");
      child.stderr.setEncoding("utf8");
      child.stdout.on("data", (chunk) => {
        stdout += chunk;
      });
      child.stderr.on("data", (chunk) => {
        stderr += chunk;
      });
      child.on("error", (err) => {
        clearTimeout(timer);
        reject(err);
      });
      child.on("close", (code) => {
        clearTimeout(timer);
        resolve({ code, stdout, stderr, timedOut });
      });
      child.stdin.end(stdin);
    });
  }

  async execute(
    tool: string,
    args: Record<string, unknown>,
  ): Promise<SwytchcodeExecutionOutput> {
    let proc: ProcessResult;
    try {
      proc = await this.runProcess(
        ["exec", tool, "--json", "--stdin"],
        JSON.stringify(args),
      );
    } catch (err) {
      throw new SwytchcodeTransportError(
        `unable to start Swytchcode CLI: ${err instanceof Error ? err.message : String(err)}`,
        {},
        "",
        null,
      );
    }
    const output = parseExecutionOutput(proc.stdout, proc.stderr);
    if (proc.timedOut) {
      throw new SwytchcodeTransportError(
        `Swytchcode CLI timed out after ${this.timeoutMs}ms`,
        output,
        proc.stderr,
        proc.code,
      );
    }
    if (proc.code === 0) return output;
    if (proc.code === 6) {
      return Promise.reject(
        new SwytchcodePolicyError(output, proc.stderr, proc.code),
      );
    }
    if (proc.code === 7) {
      return Promise.reject(
        new SwytchcodeApprovalPendingError(output, proc.stderr, proc.code),
      );
    }
    throw new SwytchcodeExecutionError(
      String(
        output.error ??
          proc.stderr.trim() ??
          `Swytchcode CLI exited with code ${proc.code}`,
      ),
      proc.code,
      output,
      proc.stderr,
    );
  }
}

export type SwytchcodeFixtureHandler = (
  args: Record<string, unknown>,
  call: { tool: string; index: number },
) => unknown | Promise<unknown>;

/**
 * Deterministic executor for tests and offline demos. It records every call;
 * it does not claim to enforce Swytchcode policies itself.
 */
export class FixtureSwytchcodeExecutor implements SwytchcodeToolExecutor {
  readonly calls: { tool: string; args: Record<string, unknown> }[] = [];

  constructor(
    private handlers: Record<string, SwytchcodeFixtureHandler> = {},
  ) {}

  setHandler(tool: string, handler: SwytchcodeFixtureHandler): void {
    this.handlers[tool] = handler;
  }

  async execute(
    tool: string,
    args: Record<string, unknown>,
  ): Promise<SwytchcodeExecutionOutput> {
    this.calls.push({ tool, args: structuredClone(args) });
    const handler = this.handlers[tool];
    if (!handler) {
      throw new SwytchcodeExecutionError(
        `no fixture handler for ${tool}`,
        null,
        {},
        "",
      );
    }
    return {
      success: true,
      result: await handler(args, { tool, index: this.calls.length }),
    };
  }
}

export const DEFAULT_SWYTCHCODE_AIRWALLEX_TOOLS = {
  createTransfer: "airwallex.transfer.create",
  getTransfer: "airwallex.transfer.get",
  listTransfers: "airwallex.transfer.list",
  currentBalances: "airwallex.balance.current.list",
  getBeneficiary: "airwallex.beneficiary.get",
  createBeneficiary: "airwallex.beneficiary.create",
  transitionTransfer: "airwallex.simulation.transition.create",
} as const;

export type SwytchcodeAirwallexTools =
  typeof DEFAULT_SWYTCHCODE_AIRWALLEX_TOOLS;

export interface SwytchcodePayoutRailOptions {
  executor: SwytchcodeToolExecutor;
  tools?: Partial<SwytchcodeAirwallexTools>;
  /** Path parameter name used by get/cancel/transition methods. Default `id`. */
  transferIdField?: string;
  /** Path parameter name used by beneficiary methods. Default `id`. */
  beneficiaryIdField?: string;
  /**
   * `nested` is the verified CLI stdin shape for methods with a request body:
   * path/query inputs are grouped under `params`, and body fields under
   * `body`. `flat` is retained only for schema/debug experiments; it can
   * silently route body fields as query parameters on some Gmail methods.
   */
  inputStyle?: "flat" | "nested";
}

function firstString(...values: unknown[]): string | undefined {
  for (const value of values) {
    if (typeof value === "string" && value.length > 0) return value;
    if (typeof value === "number" && Number.isFinite(value))
      return String(value);
  }
  return undefined;
}

function numberValue(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const n = Number(value);
    if (Number.isFinite(n)) return n;
  }
  return undefined;
}

function unwrapResult(output: SwytchcodeExecutionOutput): unknown {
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

function providerFailure(
  output: SwytchcodeExecutionOutput,
): { message: string; status?: number; code: string } | null {
  const status = numberValue(output.status_code);
  const failed =
    output.success === false || (status !== undefined && status >= 400);
  if (!failed) return null;
  const message = firstString(
    isRecord(output.error) ? output.error.message : undefined,
    output.error,
    output.category,
    output.error_category,
  );
  return {
    message:
      message ??
      `provider request failed${status ? ` with HTTP ${status}` : ""}`,
    status,
    code:
      firstString(output.error_category, output.category) ?? "provider_error",
  };
}

function transferFromPayload(payload: unknown): TransferHandle {
  const rec = isRecord(payload) ? payload : {};
  const nested = isRecord(rec.transfer) ? rec.transfer : rec;
  const transferId = firstString(
    nested.id,
    nested.transfer_id,
    nested.transferId,
  );
  if (!transferId) {
    throw new RailError(
      "Swytchcode transfer response did not include an id",
      "bad_response",
    );
  }
  const failure = isRecord(nested.failure) ? nested.failure : {};
  const failureDetails = isRecord(failure.details) ? failure.details : {};
  return {
    transferId,
    status: firstString(nested.status, nested.state) ?? "RECEIVED",
    failureType: firstString(
      nested.failure_type,
      nested.failureType,
      failureDetails.type,
      failure.type,
      failure.code,
    ),
    failureReason: firstString(
      nested.failure_reason,
      nested.failureReason,
      failure.message,
    ),
  };
}

function listItems(payload: unknown): Record<string, unknown>[] {
  if (Array.isArray(payload)) return payload.filter(isRecord);
  if (!isRecord(payload)) return [];
  for (const key of ["items", "data", "results", "transfers"]) {
    const value = payload[key];
    if (Array.isArray(value)) return value.filter(isRecord);
  }
  return [];
}

function moneyAmount(input: Money): string {
  return String(input.amount);
}

/**
 * Payout rail whose every provider operation executes through Swytchcode.
 *
 * This class intentionally implements the existing Ligis `PayoutRail`
 * interface rather than changing `ProcurementExecutor`: Ligis continues to
 * decide payment justification, while Swytchcode governs external execution.
 */
export class SwytchcodePayoutRail implements PayoutRail, TransferSimulator {
  private executor: SwytchcodeToolExecutor;
  private tools: SwytchcodeAirwallexTools;
  private transferIdField: string;
  private beneficiaryIdField: string;
  private inputStyle: "flat" | "nested";

  constructor(opts: SwytchcodePayoutRailOptions) {
    this.executor = opts.executor;
    this.tools = { ...DEFAULT_SWYTCHCODE_AIRWALLEX_TOOLS, ...opts.tools };
    this.transferIdField = opts.transferIdField ?? "id";
    this.beneficiaryIdField = opts.beneficiaryIdField ?? "id";
    this.inputStyle = opts.inputStyle ?? "nested";
  }

  private encodeInput(
    body: Record<string, unknown>,
    params: Record<string, unknown> = {},
  ): Record<string, unknown> {
    if (this.inputStyle === "flat") return { ...params, ...body };
    return {
      ...(Object.keys(params).length ? { params } : {}),
      ...(Object.keys(body).length ? { body } : {}),
    };
  }

  /** Expose governed non-rail calls (notably Gmail alerts) to demo harnesses. */
  async executeTool(
    tool: string,
    args: Record<string, unknown>,
  ): Promise<SwytchcodeExecutionOutput> {
    return this.executor.execute(tool, args);
  }

  private async executeAirwallex(
    tool: string,
    args: Record<string, unknown>,
  ): Promise<unknown> {
    let output: SwytchcodeExecutionOutput;
    try {
      output = await this.executor.execute(tool, args);
    } catch (err) {
      if (err instanceof SwytchcodePolicyError) {
        const policyId =
          firstString(err.output.policy_id, err.output.policyId) ??
          err.message.match(/blocked by policy "([^"]+)"/)?.[1];
        throw new RailError(
          `blocked by Swytchcode policy${policyId ? ` ${policyId}` : ""}: ${err.message}`,
          `swytchcode_policy_blocked${policyId ? `:${policyId}` : ""}`,
          400,
        );
      }
      throw err;
    }
    const failure = providerFailure(output);
    if (failure) {
      throw new RailError(failure.message, failure.code, failure.status);
    }
    return unwrapResult(output);
  }

  async createTransfer(input: CreateTransferInput): Promise<TransferHandle> {
    const payload = await this.executeAirwallex(
      this.tools.createTransfer,
      this.encodeInput({
        request_id: input.requestId,
        beneficiary_id: input.beneficiaryId,
        transfer_currency: input.amount.currency,
        transfer_amount: moneyAmount(input.amount),
        transfer_method: "LOCAL",
        source_currency: input.amount.currency,
        reason: input.reason,
        reference: input.reference,
      }),
    );
    return transferFromPayload(payload);
  }

  async getTransfer(transferId: string): Promise<TransferHandle> {
    const payload = await this.executeAirwallex(
      this.tools.getTransfer,
      this.encodeInput({}, { [this.transferIdField]: transferId }),
    );
    return transferFromPayload(payload);
  }

  async findByRequestId(requestId: string): Promise<TransferHandle | null> {
    const payload = await this.executeAirwallex(
      this.tools.listTransfers,
      this.encodeInput({}, { request_id: requestId }),
    );
    const first = listItems(payload)[0];
    return first ? transferFromPayload(first) : null;
  }

  async getBalance(currency: string): Promise<number> {
    const payload = await this.executeAirwallex(this.tools.currentBalances, {});
    const item = listItems(payload).find(
      (entry) => entry.currency === currency,
    );
    if (!item) return 0;
    return (
      numberValue(item.available_amount) ??
      numberValue(item.total_amount) ??
      numberValue(item.availableAmount) ??
      numberValue(item.totalAmount) ??
      0
    );
  }

  async getBeneficiaryFingerprint(beneficiaryId: string): Promise<string> {
    const payload = await this.executeAirwallex(
      this.tools.getBeneficiary,
      this.encodeInput({}, { [this.beneficiaryIdField]: beneficiaryId }),
    );
    const root = isRecord(payload) ? payload : {};
    const beneficiary = isRecord(root.beneficiary) ? root.beneficiary : root;
    const bankDetails = isRecord(beneficiary.bank_details)
      ? beneficiary.bank_details
      : isRecord(beneficiary.bankDetails)
        ? beneficiary.bankDetails
        : undefined;
    if (!bankDetails) {
      throw new RailError(
        `beneficiary ${beneficiaryId} response did not include bank details`,
        "beneficiary_invalid",
      );
    }
    return destinationFingerprint({
      country:
        firstString(bankDetails.bank_country_code, bankDetails.country) ?? "",
      currency:
        firstString(bankDetails.account_currency, bankDetails.currency) ?? "",
      accountNumber: firstString(
        bankDetails.account_number,
        bankDetails.accountNumber,
      ),
      routingNumber: firstString(
        bankDetails.account_routing_value1,
        bankDetails.routing_number,
        bankDetails.routingNumber,
      ),
      iban: firstString(bankDetails.iban),
      swift: firstString(bankDetails.swift_code, bankDetails.swift),
    });
  }

  async transition(
    transferId: string,
    to: "SENT" | "PAID" | "FAILED",
    failureType?: string,
  ): Promise<void> {
    await this.executeAirwallex(
      this.tools.transitionTransfer,
      this.encodeInput(
        {
          next_status: to,
          ...(failureType ? { failure_type: failureType } : {}),
        },
        { [this.transferIdField]: transferId },
      ),
    );
  }

  /** Beneficiary setup helper for sandbox demos; still executes through Swytchcode. */
  async createBeneficiary(body: Record<string, unknown>): Promise<string> {
    const payload = await this.executeAirwallex(
      this.tools.createBeneficiary,
      this.encodeInput(body),
    );
    const id = isRecord(payload)
      ? firstString(payload.id, payload.beneficiary_id)
      : undefined;
    if (!id) {
      throw new RailError(
        "Swytchcode beneficiary response did not include an id",
        "bad_response",
      );
    }
    return id;
  }
}

function base64UrlUtf8(text: string): string {
  return Buffer.from(text, "utf8")
    .toString("base64")
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/g, "");
}

/**
 * Build a minimal RFC 822 alert body for Gmail's `raw` message field.
 *
 * The To line is first and space-padded to a multiple of three bytes including
 * CRLF. That makes its base64url representation a stable prefix, so a
 * Swytchcode policy can enforce the approved alert recipient inside Gmail's
 * otherwise opaque `raw` field.
 */
export function encodeGmailRawMessage(input: {
  to: string;
  subject: string;
  text: string;
  from?: string;
}): string {
  const toLine = `To: ${input.to.trim().toLowerCase()}`;
  const toLineBytes = Buffer.byteLength(`${toLine}\r\n`, "utf8");
  const paddedToLine = `${toLine}${" ".repeat((3 - (toLineBytes % 3)) % 3)}`;
  const headers = [
    paddedToLine,
    ...(input.from ? [`From: ${input.from}`] : []),
    `Subject: ${input.subject}`,
    "MIME-Version: 1.0",
    'Content-Type: text/plain; charset="UTF-8"',
  ];
  return base64UrlUtf8(`${headers.join("\r\n")}\r\n\r\n${input.text}`);
}
