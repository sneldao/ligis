import { randomBytes } from "node:crypto";
import {
  encodeExportTraceServiceRequest,
  type OtlpAttributeValue,
  type OtlpSpan,
} from "./otlp.js";

type FetchLike = typeof fetch;

export type SpanType = "agent" | "tool" | "llm" | "span";

export interface RecordedSpan extends OtlpSpan {
  type: SpanType;
  tags?: string[];
}

export interface TraceContext {
  traceId: string;
  spanId?: string;
}

export interface TraceRootClientOptions {
  apiKey?: string;
  hostUrl?: string;
  serviceName?: string;
  enabled?: boolean;
  fetch?: FetchLike;
}

function hex(bytes: number): string {
  return randomBytes(bytes).toString("hex");
}

function nanoNow(): bigint {
  return BigInt(Date.now()) * 1_000_000n;
}

/** Records spans in memory and exports OTLP protobuf to TraceRoot. */
export class TraceRootClient {
  private hostUrl: string;
  private serviceName: string;
  private f: FetchLike;
  private enabled: boolean;
  private spans: RecordedSpan[] = [];
  private buffer: OtlpSpan[] = [];

  constructor(private opts: TraceRootClientOptions = {}) {
    this.hostUrl = opts.hostUrl ?? "https://app.traceroot.ai";
    this.serviceName = opts.serviceName ?? "ligis-personal-agent";
    this.f = opts.fetch ?? fetch;
    this.enabled = opts.enabled ?? true;
  }

  startTrace(name: string): TraceContext {
    void name;
    return { traceId: hex(16) };
  }

  async withSpan<T>(
    ctx: TraceContext,
    name: string,
    type: SpanType,
    fn: (span: RecordedSpan, childCtx: TraceContext) => Promise<T> | T,
    attrs?: Record<string, OtlpAttributeValue>,
    tags?: string[],
  ): Promise<T> {
    const start = nanoNow();
    const span: RecordedSpan = {
      traceId: ctx.traceId,
      spanId: hex(8),
      parentSpanId: ctx.spanId,
      name,
      type,
      kind: 1,
      startTimeUnixNano: start,
      endTimeUnixNano: start,
      attributes: {
        "traceroot.span.type": { string: type },
        ...(tags?.length
          ? { "traceroot.tags": { string: tags.join(",") } }
          : {}),
        ...(attrs ?? {}),
      },
      tags,
    };
    try {
      const out = await fn(span, { traceId: ctx.traceId, spanId: span.spanId });
      span.statusCode = 1;
      return out;
    } catch (err) {
      span.statusCode = 2;
      span.statusMessage = (err as Error).message;
      throw err;
    } finally {
      span.endTimeUnixNano = nanoNow();
      this.spans.push(span);
      this.buffer.push(span);
    }
  }

  /** Record a standalone already-completed span (e.g. for failure tagging). */
  pushSpan(span: RecordedSpan): void {
    this.spans.push(span);
    this.buffer.push(span);
  }

  async flush(): Promise<{
    exported: number;
    status?: number;
    fileKey?: string;
    error?: string;
  }> {
    if (!this.enabled || this.buffer.length === 0) {
      return { exported: 0 };
    }
    const n = this.buffer.length;
    const pb = encodeExportTraceServiceRequest(this.buffer, this.serviceName);
    const res = await this.f(`${this.hostUrl}/api/v1/public/traces`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.opts.apiKey ?? ""}`,
        "Content-Type": "application/x-protobuf",
      },
      body: pb,
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      return {
        exported: 0,
        status: res.status,
        error: `${res.status} ${text.slice(0, 200)}`,
      };
    }
    const body = (await res.json().catch(() => null)) as {
      file_key?: string;
      fileKey?: string;
    } | null;
    this.buffer = [];
    return {
      exported: n,
      status: res.status,
      fileKey: body?.file_key ?? body?.fileKey,
    };
  }

  async listTraces(limit = 10): Promise<unknown> {
    const res = await this.f(
      `${this.hostUrl}/api/v1/public/traces?limit=${limit}`,
      { headers: { Authorization: `Bearer ${this.opts.apiKey ?? ""}` } },
    );
    if (!res.ok) throw new Error(`traceroot list failed: ${res.status}`);
    return res.json();
  }

  async fetchTrace(traceId: string): Promise<unknown> {
    const res = await this.f(
      `${this.hostUrl}/api/v1/public/traces/${traceId}?fields=full`,
      { headers: { Authorization: `Bearer ${this.opts.apiKey ?? ""}` } },
    );
    if (!res.ok) throw new Error(`traceroot fetch failed: ${res.status}`);
    return res.json();
  }

  getLocalSpans(traceId?: string): RecordedSpan[] {
    return traceId
      ? this.spans.filter((s) => s.traceId === traceId)
      : [...this.spans];
  }
}
