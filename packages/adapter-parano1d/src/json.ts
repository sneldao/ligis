const NUMBER = /^-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?/;

export function canonicalJson(value: unknown): string {
  if (value === null) return "null";
  if (typeof value === "string") return JSON.stringify(value);
  if (typeof value === "boolean") return value ? "true" : "false";
  if (typeof value === "bigint") return value.toString();
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new TypeError("non-finite number");
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries
      .map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`)
      .join(",")}}`;
  }
  throw new TypeError(`unsupported canonical JSON value: ${typeof value}`);
}

export function parseJsonLossless(text: string): unknown {
  let index = 0;

  function whitespace() {
    while (/\s/.test(text[index] ?? "")) index += 1;
  }

  function fail(message: string): never {
    throw new SyntaxError(`${message} at JSON offset ${index}`);
  }

  function parseString(): string {
    if (text[index] !== '"') fail("expected string");
    let end = index + 1;
    let escaped = false;
    while (end < text.length) {
      const ch = text[end];
      if (escaped) {
        escaped = false;
      } else if (ch === "\\") {
        escaped = true;
      } else if (ch === '"') {
        const raw = text.slice(index, end + 1);
        index = end + 1;
        return JSON.parse(raw) as string;
      }
      end += 1;
    }
    fail("unterminated string");
  }

  function parseNumber(): number | bigint {
    const match = NUMBER.exec(text.slice(index));
    if (!match) fail("expected number");
    const raw = match[0];
    index += raw.length;
    if (!/[.eE]/.test(raw)) {
      const integer = BigInt(raw);
      if (
        integer <= BigInt(Number.MAX_SAFE_INTEGER) &&
        integer >= BigInt(Number.MIN_SAFE_INTEGER)
      )
        return Number(integer);
      return integer;
    }
    return Number(raw);
  }

  function parseArray(): unknown[] {
    index += 1;
    const out: unknown[] = [];
    whitespace();
    if (text[index] === "]") {
      index += 1;
      return out;
    }
    for (;;) {
      out.push(parseValue());
      whitespace();
      if (text[index] === "]") {
        index += 1;
        return out;
      }
      if (text[index] !== ",") fail("expected array separator");
      index += 1;
    }
  }

  function parseObject(): Record<string, unknown> {
    index += 1;
    const out: Record<string, unknown> = {};
    whitespace();
    if (text[index] === "}") {
      index += 1;
      return out;
    }
    for (;;) {
      whitespace();
      const key = parseString();
      whitespace();
      if (text[index] !== ":") fail("expected object separator");
      index += 1;
      out[key] = parseValue();
      whitespace();
      if (text[index] === "}") {
        index += 1;
        return out;
      }
      if (text[index] !== ",") fail("expected object separator");
      index += 1;
    }
  }

  function literal(raw: string, value: unknown): unknown {
    if (!text.startsWith(raw, index)) fail(`expected ${raw}`);
    index += raw.length;
    return value;
  }

  function parseValue(): unknown {
    whitespace();
    const ch = text[index];
    if (ch === '"') return parseString();
    if (ch === "[") return parseArray();
    if (ch === "{") return parseObject();
    if (ch === "t") return literal("true", true);
    if (ch === "f") return literal("false", false);
    if (ch === "n") return literal("null", null);
    return parseNumber();
  }

  const value = parseValue();
  whitespace();
  if (index !== text.length) fail("trailing data");
  return value;
}
