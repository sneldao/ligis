import { existsSync, readFileSync, writeFileSync } from "node:fs";

function loadEnvFile(path: string) {
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}

function upsertEnv(path: string, values: Record<string, string>) {
  const lines = existsSync(path) ? readFileSync(path, "utf8").split("\n") : [];
  const remaining = new Map(Object.entries(values));
  const out = lines.map((line) => {
    const m = line.match(/^([A-Z0-9_]+)=/);
    if (!m || !remaining.has(m[1])) return line;
    const value = remaining.get(m[1])!;
    remaining.delete(m[1]);
    return `${m[1]}=${value}`;
  });
  for (const [key, value] of remaining) out.push(`${key}=${value}`);
  writeFileSync(path, `${out.join("\n").replace(/\n*$/, "\n")}`, {
    mode: 0o600,
  });
}

async function login(clientId: string, apiKey: string) {
  const res = await fetch(
    "https://api.sandbox.airwallex.com/api/v1/authentication/login",
    {
      method: "POST",
      headers: { "x-client-id": clientId, "x-api-key": apiKey },
    },
  );
  if (!res.ok)
    throw new Error(`Airwallex token exchange failed with HTTP ${res.status}`);
  const body = (await res.json()) as { token?: string };
  if (!body.token)
    throw new Error("Airwallex token exchange returned no token");
  return body.token;
}

async function main() {
  const envPath = ".env.d/airwallex.env";
  loadEnvFile(envPath);
  const clientId = process.env.AWX_CLIENT_ID;
  const apiKey = process.env.AWX_API_KEY;
  if (!clientId || !apiKey)
    throw new Error("AWX_CLIENT_ID/AWX_API_KEY are required");
  const token = await login(clientId, apiKey);
  const res = await fetch(
    "https://api.sandbox.airwallex.com/api/v1/beneficiaries?page_size=100",
    { headers: { Authorization: `Bearer ${token}` } },
  );
  const text = await res.text();
  if (!res.ok)
    throw new Error(
      `beneficiary list failed with HTTP ${res.status}: ${text.slice(0, 300)}`,
    );
  const body = JSON.parse(text) as { items?: any[] };
  const items = body.items ?? [];
  const usdLocal = items.filter((item) => {
    const bank = item?.beneficiary?.bank_details ?? {};
    return (
      Array.isArray(item?.transfer_methods) &&
      item.transfer_methods.includes("LOCAL") &&
      bank.account_currency === "USD" &&
      bank.bank_country_code === "US"
    );
  });
  if (!usdLocal.length)
    throw new Error("no default USD LOCAL US beneficiary found");
  const chosen =
    usdLocal.find((item) =>
      String(item?.nickname ?? item?.beneficiary?.company_name ?? "").includes(
        "US USD LOCAL",
      ),
    ) ?? usdLocal[0];
  const bank = chosen.beneficiary?.bank_details ?? {};
  const values = {
    AWX_BENEFICIARY_ID: String(chosen.id),
    AWX_BENEFICIARY_ACCOUNT_NUMBER: String(bank.account_number ?? ""),
    AWX_BENEFICIARY_ROUTING_NUMBER: String(
      bank.account_routing_value1 ?? bank.routing_number ?? "",
    ),
  };
  if (process.argv.includes("--write")) upsertEnv(envPath, values);
  console.log(
    JSON.stringify(
      {
        beneficiaryId: values.AWX_BENEFICIARY_ID,
        nickname: chosen.nickname ?? null,
        accountNumber: values.AWX_BENEFICIARY_ACCOUNT_NUMBER,
        routingNumber: values.AWX_BENEFICIARY_ROUTING_NUMBER,
        routingType: bank.account_routing_type1 ?? null,
        transferMethods: chosen.transfer_methods,
        written: process.argv.includes("--write"),
      },
      null,
      2,
    ),
  );
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
