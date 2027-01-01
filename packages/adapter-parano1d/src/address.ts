const CHARSET = "qpzry9x8gf2tvdw0s3jn54khce6mua7l";
const GENERATORS = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3];
const BECH32M_CONST = 0x2bc830a3;

function polymod(values: number[]): number {
  let chk = 1;
  for (const value of values) {
    const top = chk >>> 25;
    chk = ((chk & 0x1ffffff) << 5) ^ value;
    for (let index = 0; index < GENERATORS.length; index += 1) {
      if ((top >>> index) & 1) chk ^= GENERATORS[index];
    }
  }
  return chk >>> 0;
}

function hrpExpand(hrp: string): number[] {
  return [
    ...Array.from(hrp, (char) => char.charCodeAt(0) >>> 5),
    0,
    ...Array.from(hrp, (char) => char.charCodeAt(0) & 31),
  ];
}

function wordsToBytes(words: number[]): Uint8Array | null {
  let accumulator = 0;
  let bits = 0;
  const output: number[] = [];
  for (const word of words) {
    accumulator = (accumulator << 5) | word;
    bits += 5;
    while (bits >= 8) {
      bits -= 8;
      output.push((accumulator >>> bits) & 0xff);
    }
  }
  if (bits >= 5) return null;
  if (((accumulator << (8 - bits)) & 0xff) !== 0) return null;
  return Uint8Array.from(output);
}

export function decodeO1Address(value: string): Uint8Array {
  if (value.length > 90 || value !== value.toLowerCase())
    throw new TypeError("address must be canonical lowercase bech32m");
  if (!value.startsWith("o1"))
    throw new TypeError("address must use the o1 bech32m prefix");
  const encoded = value.slice(2);
  if (encoded.length < 7)
    throw new TypeError("address is missing its payload or checksum");
  const words: number[] = [];
  for (const char of encoded) {
    const word = CHARSET.indexOf(char);
    if (word < 0) throw new TypeError("address contains non-bech32 characters");
    words.push(word);
  }
  if (polymod([...hrpExpand("o"), ...words]) !== BECH32M_CONST)
    throw new TypeError("address checksum is invalid");
  const payload = wordsToBytes(words.slice(0, -6));
  if (!payload || payload.length !== 32)
    throw new TypeError("address payload is not 32 bytes");
  return payload;
}

export function requireO1Address(value: string, name: string): string {
  try {
    decodeO1Address(value);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new TypeError(`${name}: ${detail}`);
  }
  return value;
}
