import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";

function loadEnvFile(path: string) {
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}

function scrub(value: string, secrets: Array<string | undefined>) {
  let out = value;
  for (const secret of secrets) {
    if (secret) out = out.split(secret).join("[redacted]");
  }
  return out;
}

function runSwy(
  args: string[],
  input: string,
  secrets: Array<string | undefined>,
) {
  const res = spawnSync("pnpm", ["exec", "swy", ...args], {
    input,
    encoding: "utf8",
  });
  const stdout = scrub(res.stdout ?? "", secrets);
  const stderr = scrub(res.stderr ?? "", secrets);
  if (res.error) throw new Error(`failed to launch swy: ${res.error.message}`);
  if (res.status !== 0) {
    throw new Error(
      `swy ${args.join(" ")} failed with exit ${res.status}\n${stdout}${stderr}`,
    );
  }
  return { stdout, stderr };
}

async function main() {
  loadEnvFile(".env.d/airwallex.env");
  const clientId = process.env.AWX_CLIENT_ID;
  const apiKey = process.env.AWX_API_KEY;
  const missing = [
    ["AWX_CLIENT_ID", clientId],
    ["AWX_API_KEY", apiKey],
  ]
    .filter(([, value]) => !value)
    .map(([key]) => key);
  if (missing.length) {
    throw new Error(
      `${missing.join(" and ")} not set. Copy .env.d/airwallex.env.example to gitignored .env.d/airwallex.env, fill in scoped sandbox credentials, then rerun. Do not paste credentials into chat.`,
    );
  }

  const authUrl =
    process.env.AWX_AUTH_URL ??
    "https://api.sandbox.airwallex.com/api/v1/authentication/login";
  const res = await fetch(authUrl, {
    method: "POST",
    headers: {
      "x-client-id": clientId!,
      "x-api-key": apiKey!,
    },
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(
      `Airwallex sandbox token exchange failed with HTTP ${res.status}: ${scrub(text, [clientId, apiKey]).slice(0, 500)}`,
    );
  }
  const body = JSON.parse(text) as { token?: string; expires_at?: string };
  if (!body.token)
    throw new Error("Airwallex token exchange returned no token");

  runSwy(["auth", "connect", "airwallex", "--json"], `${body.token}\n`, [
    clientId,
    apiKey,
    body.token,
  ]);
  console.log(
    `connected Airwallex sandbox bearer token to Swytchcode; token expires at ${body.expires_at ?? "unknown time"}`,
  );

  if (!process.argv.includes("--no-verify")) {
    const verified = runSwy(
      ["exec", "airwallex.balance.current.list", "--stdin", "--json"],
      "{}",
      [clientId, apiKey, body.token],
    );
    const firstLine = verified.stdout.trim().split("\n")[0] ?? "{}";
    console.log(`verified governed Airwallex balance read: ${firstLine}`);
  }

  console.log(
    "note: Airwallex bearer tokens are short-lived (about 30 minutes); rerun pnpm connect:holiday-hacks:airwallex before each live demo or recording session.",
  );
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
