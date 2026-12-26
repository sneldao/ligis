/**
 * Client-safe capability catalog (ids only). Avoids importing server-only
 * `web/lib/chain.ts` into client components like GateFormShell.
 */
import credentialsRef from "../../assets/credentials.example.json";

export const capabilities: ReadonlyArray<{ id: string; label: string }> =
  credentialsRef.capabilities.map((c) => ({ id: c.id, label: c.label }));

/** Friendly short names for well-known permission ids. */
export const PERMISSION_LABELS: Readonly<Record<string, string>> = {
  "agent.commerce.escrow": "Escrow payments",
  "kyc.basic": "Basic identity check",
  "rwa.accredited": "Accredited investor",
};
