/**
 * Minimal Fireworks OpenAI-compatible chat-completions client for the
 * payment-intent adapter experiment. Shared by the translation proxy and the
 * eval harness so both arms hit the model with identical messages.
 */

import {
  buildAdapterMessages,
  parseAdapterLabel,
  type JevAdapterLabel,
} from "@ligis/core";

export const DEFAULT_FIREWORKS_BASE_URL =
  "https://api.fireworks.ai/inference/v1";
export const BASE_MODEL = "accounts/fireworks/models/glm-5p3-flash";

export interface FireworksOptions {
  apiKey: string;
  model: string;
  baseUrl?: string;
  timeoutMs?: number;
  temperature?: number;
  maxTokens?: number;
  /** GLM-5.3 only supports low/medium/high; low is recommended for short answers. */
  reasoningEffort?: string;
  /** Total attempts for 429/503 responses (default 8). */
  maxAttempts?: number;
  retryBaseMs?: number;
}

export interface FireworksUsage {
  promptTokens?: number;
  completionTokens?: number;
}

export type FireworksVerdict =
  | {
      ok: true;
      label: JevAdapterLabel;
      model?: string;
      usage?: FireworksUsage;
      raw: string;
      latencyMs: number;
    }
  | {
      ok: false;
      reason: string;
      status?: number;
      raw?: string;
      latencyMs: number;
    };

interface ChatCompletionResponse {
  model?: string;
  choices?: { message?: { content?: unknown } }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number };
}

export async function callFireworksLabel(
  state: Record<string, unknown>,
  opts: FireworksOptions,
  fetchImpl: FetchLike = fetch,
): Promise<FireworksVerdict> {
  const t0 = Date.now();
  const base = (opts.baseUrl ?? DEFAULT_FIREWORKS_BASE_URL).replace(/\/+$/, "");
  const url = `${base}/chat/completions`;
  const maxAttempts = opts.maxAttempts ?? 8;
  const retryBaseMs = opts.retryBaseMs ?? 1000;

  const body = JSON.stringify({
    model: opts.model,
    messages: buildAdapterMessages(state),
    temperature: opts.temperature ?? 0,
    // GLM-5.3 is thinking-only and rejects reasoning_effort="none"; the
    // budget must cover reasoning_content plus the JSON label.
    max_tokens: opts.maxTokens ?? 1024,
    ...(opts.reasoningEffort ? { reasoning_effort: opts.reasoningEffort } : {}),
  });

  let res: Response | undefined;
  let text = "";
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      res = await fetchImpl(url, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${opts.apiKey}`,
        },
        body,
        signal: AbortSignal.timeout(opts.timeoutMs ?? 30_000),
      });
    } catch (err) {
      return {
        ok: false,
        reason: `fireworks unreachable: ${err instanceof Error ? err.message : String(err)}`,
        latencyMs: Date.now() - t0,
      };
    }
    text = await res.text().catch(() => "");
    if (res.ok || (res.status !== 429 && res.status !== 503)) break;
    if (attempt === maxAttempts) break;
    const retryAfter = Number(res.headers?.get?.("retry-after") ?? NaN);
    const waitMs = Number.isFinite(retryAfter)
      ? Math.min(60_000, Math.max(0, retryAfter * 1000))
      : Math.min(30_000, retryBaseMs * 2 ** (attempt - 1)) +
        Math.floor(Math.random() * 250);
    await new Promise((resolveWait) => setTimeout(resolveWait, waitMs));
  }
  if (!res) {
    return {
      ok: false,
      reason: "fireworks request failed",
      latencyMs: Date.now() - t0,
    };
  }

  if (!res.ok) {
    return {
      ok: false,
      reason: `fireworks HTTP ${res.status}`,
      status: res.status,
      raw: text.slice(0, 2000),
      latencyMs: Date.now() - t0,
    };
  }

  let data: ChatCompletionResponse;
  try {
    data = JSON.parse(text) as ChatCompletionResponse;
  } catch {
    return {
      ok: false,
      reason: "fireworks returned malformed JSON",
      status: res.status,
      raw: text.slice(0, 2000),
      latencyMs: Date.now() - t0,
    };
  }

  const content = data.choices?.[0]?.message?.content;
  if (typeof content !== "string") {
    return {
      ok: false,
      reason: "fireworks response missing message content",
      status: res.status,
      raw: text.slice(0, 2000),
      latencyMs: Date.now() - t0,
    };
  }

  const label = parseAdapterLabel(content);
  if (!label) {
    return {
      ok: false,
      reason: "model reply is not a valid adapter label",
      status: res.status,
      raw: content.slice(0, 2000),
      latencyMs: Date.now() - t0,
    };
  }

  return {
    ok: true,
    label,
    model: data.model,
    usage: {
      promptTokens: data.usage?.prompt_tokens,
      completionTokens: data.usage?.completion_tokens,
    },
    raw: content,
    latencyMs: Date.now() - t0,
  };
}

export type FetchLike = typeof fetch;
