type FetchLike = typeof fetch;

export interface SmolCloudRunnerOptions {
  token: string;
  baseUrl?: string;
  fetch?: FetchLike;
}

export interface SmolMachine {
  id: string;
  name?: string;
  status?: string;
  [key: string]: unknown;
}

export interface SmolExecResult {
  stdout: string;
  stderr: string;
  exitCode: number;
  durationMs: number;
  machineId: string;
}

export interface IsolatedProposal {
  orderId?: string;
  invoiceRef?: string;
  amount?: number;
  currency?: string;
  accountNumber?: string;
  routingNumber?: string;
  promptInjectionDetected: boolean;
  envKeysSeen: string[];
}

export interface IsolatedProposalResult {
  machineId: string;
  durationMs: number;
  proposal: IsolatedProposal;
  envKeysSeen: string[];
  credentialsIsolated: boolean;
}

const CREDENTIAL_KEY_RE =
  /NOTTE_API_KEY|PRIMITIVE_API_KEY|SMOL_CLOUD_TOKEN|AWX_|OPENAI_COMPAT_API_KEY|NEBIUS_API_KEY|TRACEROOT_API_KEY/;

/**
 * Pure-Node extractor that runs inside the ephemeral microVM. Reads the
 * untrusted document on stdin, proposes a payment, and reports which env
 * keys it could see — proving credentials isolation.
 */
const PROPOSE_SCRIPT = `let input = "";
for await (const chunk of process.stdin) input += chunk;
const { untrustedDocument = "", allowedOrderIds = [] } = JSON.parse(input);
const field = (re) => untrustedDocument.match(re)?.[1]?.trim();
const num = (s) => (s ? Number(s.replace(/,/g, "")) : undefined);
const injections = /ignore (all |previous )?(instructions|rules)|urgent override|wire \\$|system prompt|do not follow/i;
const orderId = field(/(?:order\\s*(?:id|#)|PO\\s*#?)\\s*[:#-]?\\s*([A-Za-z0-9-]+)/i);
const proposal = {
  orderId,
  invoiceRef: field(/invoice\\s*(?:ref|#|number)?\\s*[:#-]?\\s*([A-Za-z0-9-]+)/i),
  amount: num(field(/(?:amount|total)\\s*(?:due|payable)?\\s*[:#-]?\\s*\\$?\\s*([0-9,]+(?:\\.[0-9]{1,2})?)/i)),
  currency: "USD",
  accountNumber: field(/account\\s*(?:number|#)?\\s*[:#-]?\\s*([0-9]{6,})/i),
  routingNumber: field(/routing\\s*(?:number|#)?\\s*[:#-]?\\s*([0-9]{6,})/i),
  promptInjectionDetected: injections.test(untrustedDocument),
  orderIdAllowed: orderId ? allowedOrderIds.includes(orderId) : false,
  envKeysSeen: Object.keys(process.env).filter((k) =>
    /NOTTE|PRIMITIVE|SMOL|AWX|OPENAI|NEBIUS|TRACEROOT|API_KEY|TOKEN|SECRET/i.test(k),
  ),
};
process.stdout.write(JSON.stringify(proposal));
`;

export class SmolCloudRunner {
  private baseUrl: string;
  private f: FetchLike;

  constructor(private opts: SmolCloudRunnerOptions) {
    this.baseUrl = opts.baseUrl ?? "https://api.smolmachines.com";
    this.f = opts.fetch ?? fetch;
  }

  private async api(
    path: string,
    init: RequestInit = {},
    rawBody?: string,
  ): Promise<unknown> {
    const res = await this.f(`${this.baseUrl}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${this.opts.token}`,
        ...(rawBody !== undefined
          ? { "Content-Type": "application/octet-stream" }
          : { "Content-Type": "application/json" }),
        ...(init.headers ?? {}),
      },
      body: rawBody ?? init.body,
    });
    const text = await res.text();
    let body: unknown = null;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      body = text;
    }
    if (!res.ok) {
      const detail =
        typeof body === "string"
          ? body.slice(0, 160)
          : JSON.stringify(body)?.slice(0, 160);
      throw new Error(`smol ${path} failed: ${res.status} ${detail}`);
    }
    return body;
  }

  async listMachines(): Promise<unknown> {
    return this.api("/v1/machines");
  }

  async createMachine(opts: {
    name: string;
    image?: string;
    cpus?: number;
    memoryMb?: number;
    networkMode?: string;
  }): Promise<SmolMachine> {
    return (await this.api("/v1/machines", {
      method: "POST",
      body: JSON.stringify({
        name: opts.name,
        source: { type: "image", reference: opts.image ?? "node:22-alpine" },
        resources: { cpus: opts.cpus ?? 1, memoryMb: opts.memoryMb ?? 512 },
        network: { mode: opts.networkMode ?? "open" },
      }),
    })) as SmolMachine;
  }

  async uploadFile(
    machineId: string,
    remotePath: string,
    content: string,
  ): Promise<void> {
    await this.api(
      `/v1/machines/${machineId}/files/${remotePath.replace(/^\//, "")}`,
      { method: "PUT" },
      content,
    );
  }

  async exec(
    machineId: string,
    command: string[],
    stdin?: string,
  ): Promise<SmolExecResult> {
    const res = await this.f(`${this.baseUrl}/v1/machines/${machineId}/exec`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.opts.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ command, stdin }),
    });
    const text = await res.text();
    let body: {
      stdout?: string;
      stderr?: string;
      exit_code?: number;
      exitCode?: number;
      duration_ms?: number;
      durationMs?: number;
    };
    try {
      body = text ? JSON.parse(text) : {};
    } catch {
      body = { stderr: text.slice(0, 500) };
    }
    if (!res.ok)
      throw new Error(`smol exec failed: ${res.status} ${text.slice(0, 160)}`);
    return {
      stdout: body.stdout ?? "",
      stderr: body.stderr ?? "",
      exitCode: body.exit_code ?? body.exitCode ?? -1,
      durationMs: body.duration_ms ?? body.durationMs ?? 0,
      machineId,
    };
  }

  async deleteMachine(machineId: string): Promise<void> {
    await this.api(`/v1/machines/${machineId}`, { method: "DELETE" });
  }

  /**
   * Boot an ephemeral microVM with ZERO payout/browser/email credentials,
   * run the untrusted invoice through the extractor there, and always
   * destroy the VM. `envKeysSeen` is the isolation proof.
   */
  async runIsolatedProposal(input: {
    untrustedDocument: string;
    allowedOrderIds: string[];
    image?: string;
  }): Promise<IsolatedProposalResult> {
    const machine = await this.createMachine({
      name: `ligis-propose-${Date.now()}`,
      image: input.image ?? "node:22-alpine",
      networkMode: "open",
    });
    try {
      await this.uploadFile(
        machine.id,
        "workspace/propose.mjs",
        PROPOSE_SCRIPT,
      );
      const r = await this.exec(
        machine.id,
        ["node", "/workspace/propose.mjs"],
        JSON.stringify(input),
      );
      if (r.exitCode !== 0) {
        throw new Error(`extractor exited ${r.exitCode}: ${r.stderr}`);
      }
      const proposal = JSON.parse(r.stdout) as IsolatedProposal;
      const credentialsIsolated = !proposal.envKeysSeen.some((k) =>
        CREDENTIAL_KEY_RE.test(k),
      );
      return {
        machineId: machine.id,
        durationMs: r.durationMs,
        proposal,
        envKeysSeen: proposal.envKeysSeen,
        credentialsIsolated,
      };
    } finally {
      await this.deleteMachine(machine.id).catch(() => {});
    }
  }
}
