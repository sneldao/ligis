#!/usr/bin/env node
const to = process.argv[2];
if (!to) {
  console.error("usage: node scripts/holiday-hacks/gmail-recipient-prefix.mjs <email>");
  process.exit(2);
}
const base = `To: ${to.trim().toLowerCase()}`;
const len = Buffer.byteLength(`${base}\r\n`, "utf8");
const line = `${base}${" ".repeat((3 - (len % 3)) % 3)}\r\n`;
const prefix = Buffer.from(line, "utf8")
  .toString("base64")
  .replaceAll("+", "-")
  .replaceAll("/", "_")
  .replace(/=+$/g, "");
console.log(prefix);
