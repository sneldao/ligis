"use client";

import { useActionState, useState } from "react";
import { vouchAction, type VouchResult } from "@/app/actions";
import { capabilities, PERMISSION_LABELS } from "@/lib/capabilities-client";
import { chainById } from "@/lib/network";
import { truncateAddress } from "@/lib/format";

/**
 * The issuer desk — the supply side of the gate. The demo issuer (the Ligis
 * steward key) signs an EIP-712 issue or revokes its live credential, then
 * the result links straight into the canonical /gate read.
 */
export function VouchDesk({
  chainId,
  issuer,
  defaultSubject,
}: {
  chainId: string;
  issuer: string | null;
  defaultSubject: string;
}) {
  const [state, action, pending] = useActionState<VouchResult | null, FormData>(
    vouchAction,
    null,
  );
  const [subject, setSubject] = useState(defaultSubject);
  const [capability, setCapability] = useState(capabilities[0]?.id ?? "");
  const [intent, setIntent] = useState<"issue" | "revoke">("issue");

  const chain = chainById(chainId);
  const explorer = chain?.explorerUrl ?? "";

  return (
    <div className="space-y-8">
      <div
        role="group"
        aria-label="Issuer action"
        className="flex items-baseline gap-6"
      >
        <button
          type="button"
          aria-pressed={intent === "issue"}
          onClick={() => setIntent("issue")}
          className={`inline-flex min-h-11 items-center text-sm transition-colors ${intent === "issue" ? "text-ink underline decoration-terra decoration-1 underline-offset-4" : "text-ink-quiet hover:text-ink"}`}
          disabled={pending}
        >
          Issue
        </button>
        <button
          type="button"
          aria-pressed={intent === "revoke"}
          onClick={() => setIntent("revoke")}
          className={`inline-flex min-h-11 items-center text-sm transition-colors ${intent === "revoke" ? "text-ink underline decoration-loss decoration-1 underline-offset-4" : "text-ink-quiet hover:text-ink"}`}
          disabled={pending}
        >
          Revoke
        </button>
      </div>

      <form
        action={action}
        className="grid grid-cols-1 gap-x-7 gap-y-5 sm:grid-cols-2"
      >
        <input type="hidden" name="chainId" value={chainId} />
        <input type="hidden" name="intent" value={intent} />
        <label htmlFor="vouch-subject" className="block space-y-2">
          <span className="eyebrow">Wallet address</span>
          <input
            id="vouch-subject"
            name="subject"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            spellCheck={false}
            autoCorrect="off"
            autoCapitalize="off"
            disabled={pending || !issuer}
            className="block min-h-11 w-full min-w-0 border-0 border-b border-rule bg-transparent pb-2 font-mono text-sm tabular text-ink outline-none transition-colors focus:border-terra disabled:opacity-60"
          />
        </label>
        <label htmlFor="vouch-capability" className="block space-y-2">
          <span className="eyebrow">Permission</span>
          <span className="relative block">
            <select
              id="vouch-capability"
              name="capability"
              value={capability}
              onChange={(e) => setCapability(e.target.value)}
              disabled={pending || !issuer}
              className="block min-h-11 w-full appearance-none border-0 border-b border-rule bg-transparent pb-2 pr-6 font-mono text-sm tabular text-ink outline-none transition-colors focus:border-terra disabled:opacity-60"
            >
              {capabilities.map((c) => (
                <option key={c.id} value={c.id}>
                  {PERMISSION_LABELS[c.id] ?? c.label ?? c.id}
                </option>
              ))}
            </select>
            <svg
              width="9"
              height="9"
              viewBox="0 0 9 9"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              aria-hidden
              className="pointer-events-none absolute right-1 top-1/2 -translate-y-1/2 text-ink-quiet"
            >
              <path d="M1.5 3 L4.5 6 L7.5 3" />
            </svg>
          </span>
        </label>
        <button
          type="submit"
          disabled={pending || !issuer}
          className="inline-flex min-h-12 items-center justify-center bg-ink px-6 font-sans text-base font-medium text-paper transition-colors hover:bg-terra disabled:opacity-60 sm:col-span-2"
        >
          {pending
            ? intent === "issue"
              ? "Issuing…"
              : "Revoking…"
            : intent === "issue"
              ? "Issue credential →"
              : "Revoke credential →"}
        </button>
      </form>

      {!issuer ? (
        <p className="font-serif text-sm italic text-ink-quiet">
          Read only. No demo issuer is configured.
        </p>
      ) : (
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-quiet">
          issuing as{" "}
          <a
            href={`${explorer}/address/${issuer}`}
            target="_blank"
            rel="noreferrer"
            className="text-ink-soft underline decoration-rule decoration-1 underline-offset-4 hover:text-ink hover:decoration-terra"
          >
            {truncateAddress(issuer, 6, 4)} ↗
          </a>{" "}
          · the demo issuer
        </p>
      )}

      {pending || state !== null ? (
        <div className="border-t border-rule pt-6" aria-live="polite">
          {pending ? (
            <p className="font-serif text-sm italic text-ink-soft">
              writing to the registry…
            </p>
          ) : state === null ? null : !state.ok ? (
            <p role="alert" className="font-serif text-base text-loss">
              {state.error}
            </p>
          ) : (
            <div className="space-y-4 animate-fade-in">
              <p className="font-serif text-lg leading-snug text-ink">
                Last update:{" "}
                {state.action === "issue"
                  ? "Credential issued."
                  : "Credential revoked."}{" "}
                <span className="text-ink-soft">
                  {state.capable
                    ? "Permission recorded"
                    : "Permission not found"}{" "}
                  for{" "}
                  <span className="break-all font-mono text-sm tabular">
                    {truncateAddress(state.subject, 6, 4)} ·{" "}
                    {state.capabilityId}
                  </span>
                </span>
              </p>
              <ul className="space-y-1.5">
                {state.txs.map((tx) => (
                  <li key={tx} className="font-mono text-xs tabular">
                    <a
                      href={`${explorer}/tx/${tx}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-ink-soft underline decoration-rule decoration-1 underline-offset-4 hover:text-ink hover:decoration-terra"
                    >
                      tx {truncateAddress(tx, 8, 6)} ↗
                    </a>
                  </li>
                ))}
              </ul>
              <p className="font-mono text-[11px] uppercase tracking-[0.14em]">
                <a
                  href={`/gate?chain=${chainId}&subject=${state.subject}&capability=${state.capabilityId}`}
                  className="text-ink-soft underline decoration-rule decoration-1 underline-offset-4 hover:text-ink hover:decoration-terra"
                >
                  Check this permission →
                </a>
              </p>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
