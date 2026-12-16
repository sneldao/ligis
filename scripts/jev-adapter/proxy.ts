/**
 * Jev systemone ↔ Fireworks translation proxy.
 *
 * Accepts the same `POST /v1/systemone` request shape the core `jev.ts`
 * route sends (`{model, state, questions}`), wraps `state` in the shared
 * adapter prompt from `@ligis/core`, asks a Fireworks OpenAI-compatible
 * chat-completions endpoint, parses the compact JSON label, and projects it
 * back into systemone answers (`adapterLabelToSystemoneAnswers`).
 *
 * Fail-open contract (matches core's SKIPPED behavior):
 *   model abstains            → HTTP 503 → core records `jev HTTP 503` + SKIPPED
 *   upstream/parse failure    → HTTP 502 → core records `jev HTTP 502` + SKIPPED
 *   label present with STOP   → HTTP 200 with low noul/confidence answers
 *
 * Run:
 *   set -a; source .env.d/fireworks.env; set +a
 *   FIREWORKS_MODEL=accounts/fireworks/models/glm-5p3-flash \
 *     LIGIS_JEV_TRANSPORT=direct LIGIS_JEV_API_URL=http://localhost:4100/v1/systemone \
 *     LIGIS_JEV_API_KEY=stub pnpm x402:dev
 */

import { createServer, type IncomingMessage, type Server } from "node:http";
import { pathToFileURL } from "node:url";
import {
  adapterLabelToSystemoneAnswers,
  type JevAdapterLabel,
} from "@ligis/core";
import {
  BASE_MODEL,
  callFireworksLabel,
  type FetchLike,
  type FireworksOptions,
} from "./client.ts";

export interface AdapterProxyOptions {
  apiKey: string;
  model?: string;
  baseUrl?: string;
  timeoutMs?: number;
  reasoningEffort?: string;
  fetchImpl?: FetchLike;
  /** Called once per request; defaults to a single stderr line. */
  log?: (line: string) => void;
}

interface SystemoneBody {
  model?: string;
  state?: unknown;
  questions?: unknown;
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => resolve(body));
    req.on("error", reject);
  });
}

function sendJson(
  res: import("node:http").ServerResponse,
  status: number,
  payload: unknown,
): void {
  res.statusCode = status;
  res.setHeader("content-type", "application/json");
  res.end(JSON.stringify(payload));
}

/** Rough input-token estimate so receipts still carry a cost basis if the
 * provider omits usage. 4 chars/token is the usual English rule of thumb. */
function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

export function startAdapterProxy(
  opts: AdapterProxyOptions,
  port = 0,
): Promise<Server> {
  const log = opts.log ?? ((line: string) => process.stderr.write(`${line}\n`));
  const model = opts.model ?? BASE_MODEL;
  const fireworks: FireworksOptions = {
    apiKey: opts.apiKey,
    model,
    baseUrl: opts.baseUrl,
    timeoutMs: opts.timeoutMs ?? 30_000,
    reasoningEffort:
      opts.reasoningEffort ??
      process.env.LIGIS_ADAPTER_REASONING_EFFORT ??
      "low",
  };

  const server = createServer(async (req, res) => {
    if (req.method !== "POST") {
      sendJson(res, 405, { error: "POST /v1/systemone only" });
      return;
    }
    let parsed: SystemoneBody;
    try {
      parsed = JSON.parse(await readBody(req)) as SystemoneBody;
    } catch {
      sendJson(res, 400, { error: "malformed JSON body" });
      return;
    }
    const state = parsed.state;
    if (!state || typeof state !== "object" || Array.isArray(state)) {
      sendJson(res, 400, { error: "body.state must be a JSON object" });
      return;
    }

    const result = await callFireworksLabel(
      state as Record<string, unknown>,
      fireworks,
      opts.fetchImpl,
    );
    if (!result.ok) {
      log(
        `[jev-adapter-proxy] error status=${result.status ?? "-"} reason="${result.reason}" ms=${result.latencyMs}`,
      );
      sendJson(res, 502, { error: result.reason });
      return;
    }

    const label: JevAdapterLabel = result.label;
    if (label.verdict === "ABSTAIN") {
      log(
        `[jev-adapter-proxy] verdict=ABSTAIN conf=${label.confidence} ms=${result.latencyMs} → 503 (fail-open)`,
      );
      sendJson(res, 503, { error: "adapter abstained" });
      return;
    }

    const answers = adapterLabelToSystemoneAnswers(label);
    sendJson(res, 200, {
      model: result.model ?? model,
      answers,
      usage: {
        input_tokens:
          result.usage?.promptTokens ?? estimateTokens(JSON.stringify(parsed)),
        output_tokens: result.usage?.completionTokens ?? 0,
      },
    });
    log(
      `[jev-adapter-proxy] verdict=${label.verdict} conf=${label.confidence} flags=${label.flags.join(",") || "-"} ms=${result.latencyMs}`,
    );
  });

  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () => resolve(server));
  });
}

async function main(): Promise<void> {
  const apiKey = process.env.FIREWORKS_API_KEY;
  if (!apiKey) {
    console.error(
      "FIREWORKS_API_KEY is not set — put it in .env.d/fireworks.env (gitignored) and source it first.",
    );
    process.exit(1);
  }
  const port = Number(process.env.JEV_ADAPTER_PROXY_PORT ?? 4100);
  const model =
    process.env.FIREWORKS_ADAPTER_MODEL ??
    process.env.FIREWORKS_MODEL ??
    BASE_MODEL;
  const server = await startAdapterProxy(
    {
      apiKey,
      model,
      baseUrl: process.env.FIREWORKS_BASE_URL,
      timeoutMs: Number(process.env.LIGIS_JEV_TIMEOUT_MS ?? 30_000),
    },
    port,
  );
  const addr = server.address();
  const bound = typeof addr === "object" && addr ? addr.port : port;
  console.log(
    `jev-adapter proxy on :${bound} → Fireworks model ${model} (systemone-compatible)`,
  );
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
