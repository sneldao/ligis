// Minimal spec-compliant OTLP/protobuf wire encoder for trace export.

export interface OtlpAttributeValue {
  string?: string;
  bool?: boolean;
  int?: number | bigint;
  double?: number;
}

export interface OtlpSpan {
  traceId: string; // 32 hex chars
  spanId: string; // 16 hex chars
  parentSpanId?: string;
  name: string;
  kind?: number;
  startTimeUnixNano: bigint;
  endTimeUnixNano: bigint;
  attributes?: Record<string, OtlpAttributeValue>;
  statusMessage?: string;
  statusCode?: number; // 0 unset, 1 ok, 2 error
}

export function encodeVarint(value: number | bigint): Uint8Array {
  let v = BigInt(value);
  const out: number[] = [];
  while (v > 0x7fn) {
    out.push(Number(v & 0x7fn) | 0x80);
    v >>= 7n;
  }
  out.push(Number(v));
  return Uint8Array.from(out);
}

export function encodeFixed64Le(value: number | bigint): Uint8Array {
  const buf = new Uint8Array(8);
  let v = BigInt(value);
  for (let i = 0; i < 8; i++) {
    buf[i] = Number(v & 0xffn);
    v >>= 8n;
  }
  return buf;
}

export function encodeDoubleLe(value: number): Uint8Array {
  const buf = new Uint8Array(8);
  new DataView(buf.buffer).setFloat64(0, value, true);
  return buf;
}

export function encodeTag(field: number, wireType: number): Uint8Array {
  return encodeVarint((field << 3) | wireType);
}

export function encodeBytesField(field: number, bytes: Uint8Array): Uint8Array {
  return concat(encodeTag(field, 2), encodeVarint(bytes.length), bytes);
}

export function encodeStringField(field: number, value: string): Uint8Array {
  return encodeBytesField(field, new TextEncoder().encode(value));
}

function encodeVarintField(field: number, value: number | bigint): Uint8Array {
  return concat(encodeTag(field, 0), encodeVarint(value));
}

function encodeFixed64Field(field: number, value: number | bigint): Uint8Array {
  return concat(encodeTag(field, 1), encodeFixed64Le(value));
}

function concat(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let off = 0;
  for (const p of parts) {
    out.set(p, off);
    off += p.length;
  }
  return out;
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.replace(/^0x/, "");
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function encodeAnyValue(v: OtlpAttributeValue): Uint8Array {
  if (v.string !== undefined) return encodeStringField(1, v.string);
  if (v.bool !== undefined) return encodeVarintField(2, v.bool ? 1 : 0);
  if (v.int !== undefined) return encodeVarintField(3, v.int);
  if (v.double !== undefined)
    return concat(encodeTag(4, 1), encodeDoubleLe(v.double));
  return new Uint8Array();
}

function encodeKeyValue(key: string, value: OtlpAttributeValue): Uint8Array {
  return concat(
    encodeStringField(1, key),
    encodeBytesField(2, encodeAnyValue(value)),
  );
}

function encodeAttributes(
  field: number,
  attrs: Record<string, OtlpAttributeValue> | undefined,
): Uint8Array {
  if (!attrs) return new Uint8Array();
  return concat(
    ...Object.entries(attrs).map(([k, v]) =>
      encodeBytesField(field, encodeKeyValue(k, v)),
    ),
  );
}

function encodeSpan(s: OtlpSpan): Uint8Array {
  const parts: Uint8Array[] = [
    encodeBytesField(1, hexToBytes(s.traceId)),
    encodeBytesField(2, hexToBytes(s.spanId)),
  ];
  if (s.parentSpanId)
    parts.push(encodeBytesField(4, hexToBytes(s.parentSpanId)));
  parts.push(
    encodeStringField(5, s.name),
    encodeVarintField(6, s.kind ?? 1),
    encodeFixed64Field(7, s.startTimeUnixNano),
    encodeFixed64Field(8, s.endTimeUnixNano),
    encodeAttributes(9, s.attributes),
  );
  if (s.statusCode !== undefined || s.statusMessage !== undefined) {
    const status = concat(
      s.statusMessage
        ? encodeStringField(2, s.statusMessage)
        : new Uint8Array(),
      s.statusCode !== undefined
        ? encodeVarintField(3, s.statusCode)
        : new Uint8Array(),
    );
    parts.push(encodeBytesField(15, status));
  }
  return concat(...parts);
}

export function encodeExportTraceServiceRequest(
  spans: OtlpSpan[],
  serviceName: string,
  scopeName = "ligis/notte-rail",
  scopeVersion = "0.1.0",
): Uint8Array {
  const resource = encodeBytesField(
    1,
    encodeKeyValue("service.name", { string: serviceName }),
  );
  const scope = concat(
    encodeStringField(1, scopeName),
    encodeStringField(2, scopeVersion),
  );
  const scopeSpans = concat(
    encodeBytesField(1, scope),
    ...spans.map((s) => encodeBytesField(2, encodeSpan(s))),
  );
  const resourceSpans = concat(
    encodeBytesField(1, resource),
    encodeBytesField(2, scopeSpans),
  );
  return encodeBytesField(1, resourceSpans);
}
