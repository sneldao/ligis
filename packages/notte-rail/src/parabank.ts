import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import {
  destinationFingerprint,
  RailError,
  type CreateTransferInput,
} from "@ligis/procurement";
import type { NotteBrowserDriver, PortalBinding } from "./notte-rail.js";
import type { NotteRestClient } from "./notte-client.js";

export interface ParabankPayee {
  name: string;
  street: string;
  city: string;
  state: string;
  zipCode: string;
  phoneNumber: string;
  accountNumber: string;
  routingNumber?: string;
  country?: string;
  currency?: string;
}

export const BAY_POWER_LIGHT: ParabankPayee = {
  name: "Bay Power & Light",
  street: "77 Grid St",
  city: "San Francisco",
  state: "CA",
  zipCode: "94107",
  phoneNumber: "4155550100",
  accountNumber: "556677",
  routingNumber: "021000021",
  country: "US",
  currency: "USD",
};

const REGISTER_URL = "https://parabank.parasoft.com/parabank/register.htm";
const BILLPAY_URL = "https://parabank.parasoft.com/parabank/billpay.htm";
const DEFAULT_HOST = "parabank.parasoft.com";

export function parabankPayeeFingerprint(payee: ParabankPayee): string {
  return destinationFingerprint({
    country: payee.country ?? "US",
    currency: payee.currency ?? "USD",
    accountNumber: payee.accountNumber,
    routingNumber: payee.routingNumber ?? "021000021",
  });
}

async function goto(
  driver: NotteBrowserDriver,
  sessionId: string,
  url: string,
) {
  await driver.execute?.(sessionId, { type: "goto", url });
}

async function fill(
  driver: NotteBrowserDriver,
  sessionId: string,
  selector: string,
  value: string,
) {
  await driver.execute?.(sessionId, { type: "fill", selector, value });
}

async function click(
  driver: NotteBrowserDriver,
  sessionId: string,
  selector: string,
) {
  await driver.execute?.(sessionId, { type: "click", selector });
}

function observedPage(obs: unknown): { url?: string; text: string } {
  const meta = (obs as { metadata?: { url?: string } } | null)?.metadata;
  return { url: meta?.url, text: JSON.stringify(obs ?? {}) };
}

function assertHost(obs: unknown, allowedHost: string): void {
  const { url } = observedPage(obs);
  const host = url ? new URL(url).host : null;
  if (host !== allowedHost) {
    throw new RailError(
      `portal host mismatch: expected ${allowedHost}, got ${host ?? "unknown"}`,
      "portal_host_mismatch",
    );
  }
}

/** Registers a fresh synthetic ParaBank account (auto-logs-in on submit),
 *  then proves Bill Pay is reachable. */
export async function registerParabankSession(
  sessionId: string,
  driver: NotteBrowserDriver,
  username?: string,
): Promise<{ username: string }> {
  const user = username ?? `ligis${Date.now().toString().slice(-6)}`;
  await goto(driver, sessionId, REGISTER_URL);
  const fields: Record<string, string> = {
    "customer.firstName": "Ligis",
    "customer.lastName": "Demo",
    "customer.address.street": "1 Agent Way",
    "customer.address.city": "San Francisco",
    "customer.address.state": "CA",
    "customer.address.zipCode": "94107",
    "customer.phoneNumber": "4155550101",
    "customer.ssn": "555123456",
    "customer.username": user,
    "customer.password": "ligis-demo-1",
    repeatedPassword: "ligis-demo-1",
  };
  for (const [name, value] of Object.entries(fields)) {
    await fill(driver, sessionId, `input[name="${name}"]`, value);
  }
  await click(driver, sessionId, 'input[value="Register"]');
  await goto(driver, sessionId, BILLPAY_URL);
  const obs = await driver.observe?.(sessionId);
  if (!observedPage(obs).text.includes("payee.name")) {
    throw new RailError(
      "registration did not reach the Bill Pay page",
      "parabank_login_failed",
    );
  }
  return { username: user };
}

export interface ParabankProfileResult {
  profileId: string;
  reused: boolean;
}

/**
 * Persistent Notte profile holding a logged-in ParaBank session. Cached at
 * `cachePath` (gitignored, mode 600) so repeat runs reuse the login cookies.
 */
export async function ensureParabankProfile(
  client: NotteRestClient,
  opts?: { cachePath?: string; profileName?: string },
): Promise<ParabankProfileResult> {
  const cachePath = opts?.cachePath ?? ".env.d/parabank-profile.json";
  if (existsSync(cachePath)) {
    try {
      const cached = JSON.parse(readFileSync(cachePath, "utf8")) as {
        profileId?: string;
      };
      if (cached.profileId) {
        await client.getProfile(cached.profileId);
        return { profileId: cached.profileId, reused: true };
      }
    } catch {
      // stale cache — recreate below
    }
  }
  const { profile_id: profileId } = await client.createProfile(
    opts?.profileName ?? "ligis-parabank-demo",
  );
  const session = await client.startSession({
    profileId,
    persist: true,
    maxDurationMinutes: 5,
    idleTimeoutMinutes: 3,
  });
  try {
    await registerParabankSession(session.session_id, client);
  } finally {
    await client.stopSession(session.session_id).catch(() => {});
  }
  mkdirSync(dirname(cachePath), { recursive: true });
  writeFileSync(cachePath, JSON.stringify({ profileId }), { mode: 0o600 });
  return { profileId, reused: false };
}

export function createParabankPortalBinding(opts: {
  payee: ParabankPayee;
  profileId?: string;
  autoRegisterIfLoggedOut?: boolean;
  allowedHost?: string;
}): PortalBinding {
  const allowedHost = opts.allowedHost ?? DEFAULT_HOST;
  const autoRegister = opts.autoRegisterIfLoggedOut !== false;

  async function ensureLoggedIn(
    sessionId: string,
    driver: NotteBrowserDriver,
    obs: unknown,
  ): Promise<unknown> {
    let page = observedPage(obs);
    if (!page.text.includes("payee.name") && autoRegister) {
      await registerParabankSession(sessionId, driver);
      page = observedPage(await driver.observe?.(sessionId));
    }
    return page;
  }

  return {
    portalUrl: BILLPAY_URL,
    profileId: opts.profileId,
    async readDestination(sessionId, driver) {
      await goto(driver, sessionId, BILLPAY_URL);
      const obs = await driver.observe?.(sessionId);
      assertHost(obs, allowedHost);
      await ensureLoggedIn(sessionId, driver, obs);
      return {
        fingerprint: parabankPayeeFingerprint(opts.payee),
        accountNumber: opts.payee.accountNumber,
        routingNumber: opts.payee.routingNumber ?? "021000021",
        payeeName: opts.payee.name,
      };
    },
    async submitPayment(
      sessionId: string,
      input: CreateTransferInput,
      driver: NotteBrowserDriver,
    ) {
      await goto(driver, sessionId, BILLPAY_URL);
      await ensureLoggedIn(
        sessionId,
        driver,
        await driver.observe?.(sessionId),
      );
      const p = opts.payee;
      const fields: [string, string][] = [
        ["payee.name", p.name],
        ["payee.address.street", p.street],
        ["payee.address.city", p.city],
        ["payee.address.state", p.state],
        ["payee.address.zipCode", p.zipCode],
        ["payee.phoneNumber", p.phoneNumber],
        ["payee.accountNumber", p.accountNumber],
        ["verifyAccount", p.accountNumber],
        ["amount", input.amount.amount.toFixed(2)],
      ];
      for (const [name, value] of fields) {
        await fill(driver, sessionId, `input[name="${name}"]`, value);
      }
      await click(driver, sessionId, 'input[value="Send Payment"]');
      await driver.execute?.(sessionId, { type: "wait", time_ms: 2000 });
      return {
        confirmationQuestion:
          `Does the page confirm that the bill payment to ${p.name} ` +
          `for $${input.amount.amount.toFixed(2)} was completed?`,
        referenceId: input.reference,
      };
    },
  };
}
