"use client";

import { useState, useActionState, useRef, useMemo } from "react";
import {
  verifyAction,
  batchVerifyAction,
  type VerifyResult,
  type BatchVerifyResult,
} from "@/app/actions";
import { GateVerdict } from "./GateVerdict";
import { Rule } from "./Rule";
import { ChainSwitchHint } from "./ChainSwitchHint";
import { truncateAddress } from "@/lib/format";
import { WalletInput } from "@/components/WalletInput";
import { PERMISSION_LABELS } from "@/lib/capabilities-client";
import { chainSwitchHref, subjectChainMismatch } from "@/lib/subject-format";
import { chainById } from "@/lib/network";

type CapOption = { id: string; label: string };

/** Verify results carry `expiresAt: bigint`, which JSON.stringify rejects. */
function resultKey(value: unknown): string {
  return JSON.stringify(value, (_key, v) =>
    typeof v === "bigint" ? v.toString() : v,
  );
}

export function VerifyDemo({
  capabilities,
  defaultSubject,
  defaultCapability,
  initialSubject,
  explorerUrl,
  chainId,
}: {
  capabilities: CapOption[];
  defaultSubject: string;
  /** Prefills the capability select (e.g. from a synced moment). */
  defaultCapability?: string;
  /** Address from a deep link — distinct from the sample defaultSubject. */
  initialSubject?: string;
  /** Fallback explorer — resolvedChainId on the result takes precedence. */
  explorerUrl?: string;
  /** Omit to resolve the subject across every live registry. */
  chainId?: string;
}) {
  const initialCapability =
    defaultCapability && capabilities.some((c) => c.id === defaultCapability)
      ? defaultCapability
      : capabilities[0]?.id;
  const [mode, setMode] = useState<"single" | "batch">("single");
  const [singleState, singleAction, singlePending] = useActionState<
    VerifyResult | null,
    FormData
  >(verifyAction, null);
  const [batchState, batchAction, batchPending] = useActionState<
    BatchVerifyResult | null,
    FormData
  >(batchVerifyAction, null);

  const pending = singlePending || batchPending;
  const singleFormRef = useRef<HTMLFormElement>(null);
  const batchFormRef = useRef<HTMLFormElement>(null);
  const [subjectDraft, setSubjectDraft] = useState(
    initialSubject ?? defaultSubject,
  );
  const [capabilityDraft, setCapabilityDraft] = useState(initialCapability);
  const [edited, setEdited] = useState({ single: false, batch: false });
  const editSubject = (value: string) => {
    setSubjectDraft(value);
    setEdited({ single: true, batch: true });
  };
  const showResult =
    mode === "single"
      ? singlePending || (singleState !== null && !edited.single)
      : batchPending || (batchState !== null && !edited.batch);

  const chain = chainId ? chainById(chainId) : undefined;
  const liveMismatch = useMemo(() => {
    if (!chain || !subjectDraft.trim()) return null;
    return subjectChainMismatch(chain, subjectDraft);
  }, [chain, subjectDraft]);

  const switchHref = liveMismatch
    ? chainSwitchHref({
        path: "/",
        chainId: liveMismatch.suggestedChainId,
        subject: subjectDraft,
      }) + "#verify"
    : null;

  return (
    <div className="space-y-8">
      <div
        role="group"
        aria-label="Check mode"
        className="flex items-baseline gap-6"
      >
        <button
          type="button"
          aria-pressed={mode === "single"}
          onClick={() => setMode("single")}
          className="inline-flex min-h-11 items-center text-base transition-colors"
        >
          <span
            className={`${mode === "single" ? "text-ink underline decoration-terra decoration-1 underline-offset-8" : "text-ink-quiet hover:text-ink"}`}
          >
            One permission
          </span>
        </button>
        <button
          type="button"
          aria-pressed={mode === "batch"}
          onClick={() => setMode("batch")}
          className="inline-flex min-h-11 items-center text-base transition-colors"
        >
          <span
            className={`${mode === "batch" ? "text-ink underline decoration-terra decoration-1 underline-offset-8" : "text-ink-quiet hover:text-ink"}`}
          >
            All permissions
          </span>
        </button>
      </div>

      {mode === "single" ? (
        <form
          ref={singleFormRef}
          action={singleAction}
          onSubmit={() => setEdited((e) => ({ ...e, single: false }))}
          className="grid grid-cols-1 gap-x-8 gap-y-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] lg:items-end"
        >
          {chainId ? (
            <input type="hidden" name="chainId" value={chainId} />
          ) : null}
          <label htmlFor="subject" className="block min-w-0 space-y-2">
            <span className="eyebrow">
              {subjectDraft === defaultSubject
                ? "Sample wallet"
                : "Wallet address"}
            </span>
            <WalletInput
              id="subject"
              name="subject"
              value={subjectDraft}
              onChange={(e) => editSubject(e.target.value)}
              spellCheck={false}
              autoCorrect="off"
              autoCapitalize="off"
              disabled={pending}
              className="block min-h-11 w-full border-0 border-b border-rule bg-transparent pb-2 font-mono text-sm tabular text-ink outline-none transition-colors focus:border-terra disabled:opacity-60"
            />
          </label>
          <label htmlFor="capability" className="block min-w-0 space-y-2">
            <span className="eyebrow">permission</span>
            <span className="relative block">
              <select
                id="capability"
                name="capability"
                value={capabilityDraft}
                onChange={(e) => {
                  setCapabilityDraft(e.target.value);
                  setEdited((prev) => ({ ...prev, single: true }));
                }}
                disabled={pending}
                className="block w-full appearance-none border-0 border-b border-rule bg-transparent pb-2 pr-6 font-mono text-sm tabular text-ink outline-none transition-colors focus:border-terra disabled:opacity-60"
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
            disabled={pending}
            className="inline-flex min-h-11 items-center gap-2 justify-center border border-terra bg-paper px-5 py-2.5 font-mono text-[11px] uppercase tracking-[0.16em] text-ink transition-colors hover:bg-terra hover:text-paper disabled:opacity-50 disabled:hover:bg-paper disabled:hover:text-ink"
            style={{ borderRadius: 0 }}
          >
            {singlePending ? (
              <>
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 12 12"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  aria-hidden
                  className="spinner"
                >
                  <path d="M6 1.5 A4.5 4.5 0 0 1 10.5 6" />
                </svg>
                verifying…
              </>
            ) : (
              "Check permission"
            )}
          </button>
          {liveMismatch && switchHref ? (
            <div className="lg:col-span-3">
              <ChainSwitchHint mismatch={liveMismatch} href={switchHref} />
            </div>
          ) : null}
        </form>
      ) : (
        <form
          ref={batchFormRef}
          action={batchAction}
          onSubmit={() => setEdited((e) => ({ ...e, batch: false }))}
          className="grid grid-cols-1 gap-x-8 gap-y-6 sm:grid-cols-[1fr_auto] sm:items-end"
        >
          {chainId ? (
            <input type="hidden" name="chainId" value={chainId} />
          ) : null}
          <label htmlFor="subject-batch" className="block min-w-0 space-y-2">
            <span className="eyebrow">
              {subjectDraft === defaultSubject
                ? "Sample wallet"
                : "Wallet address"}
            </span>
            <WalletInput
              id="subject-batch"
              name="subject"
              value={subjectDraft}
              onChange={(e) => editSubject(e.target.value)}
              spellCheck={false}
              autoCorrect="off"
              autoCapitalize="off"
              disabled={pending}
              className="block min-h-11 w-full border-0 border-b border-rule bg-transparent pb-2 font-mono text-sm tabular text-ink outline-none transition-colors focus:border-terra disabled:opacity-60"
            />
          </label>
          <button
            type="submit"
            disabled={pending}
            className="inline-flex min-h-11 items-center gap-2 justify-center border border-terra bg-paper px-5 py-2.5 font-mono text-[11px] uppercase tracking-[0.16em] text-ink transition-colors hover:bg-terra hover:text-paper disabled:opacity-50 disabled:hover:bg-paper disabled:hover:text-ink"
            style={{ borderRadius: 0 }}
          >
            {batchPending ? (
              <>
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 12 12"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  aria-hidden
                  className="spinner"
                >
                  <path d="M6 1.5 A4.5 4.5 0 0 1 10.5 6" />
                </svg>
                checking all…
              </>
            ) : (
              "Check all"
            )}
          </button>
          {liveMismatch && switchHref ? (
            <div className="sm:col-span-2">
              <ChainSwitchHint mismatch={liveMismatch} href={switchHref} />
            </div>
          ) : null}
        </form>
      )}

      {showResult ? (
        <>
          <Rule />
          {mode === "single" ? (
            <div
              key={singleState ? resultKey(singleState) : "idle"}
              className="animate-fade-in"
            >
              {singlePending ? (
                <PendingState label="Checking permission…" />
              ) : singleState === null ? null : !singleState.ok ? (
                <ErrorRetry
                  message={singleState.error}
                  formRef={singleFormRef}
                  mismatch={singleState.mismatch}
                  subject={subjectDraft}
                />
              ) : (
                <SingleGate result={singleState} explorerUrl={explorerUrl} />
              )}
            </div>
          ) : (
            <div
              key={batchState ? resultKey(batchState) : "idle-batch"}
              className="animate-fade-in"
            >
              {batchPending ? (
                <PendingState label="Reading permissions…" />
              ) : batchState === null ? null : !batchState.ok ? (
                <ErrorRetry
                  message={batchState.error}
                  formRef={batchFormRef}
                  mismatch={batchState.mismatch}
                  subject={subjectDraft}
                />
              ) : (
                <BatchGate result={batchState} explorerUrl={explorerUrl} />
              )}
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}

function SingleGate({
  result,
  explorerUrl,
}: {
  result: Extract<VerifyResult, { ok: true }>;
  explorerUrl?: string;
}) {
  const resolvedExplorer =
    chainById(result.resolvedChainId)?.explorerUrl ?? explorerUrl;
  return (
    <div className="space-y-8">
      <GateVerdict
        verdict={{
          capable: result.capable,
          subject: result.subject,
          capabilityId: result.capabilityId,
          issuer: result.issuer,
          expiresAt: result.expiresAt,
          revoked: result.revoked,
        }}
        explorerUrl={resolvedExplorer}
      />
      {result.provenance.length > 1 ? (
        <details className="group/registry">
          <summary className="inline-flex min-h-11 cursor-pointer list-none items-center font-sans text-base font-medium text-ink-soft marker:hidden hover:text-ink">
            <span className="group-open/registry:hidden">
              Registry details +
            </span>
            <span className="hidden group-open/registry:inline">
              Registry details −
            </span>
          </summary>
          <div className="border-t border-rule-soft">
            {result.provenance.map((p) => (
              <div
                key={p.chainId}
                className="flex items-baseline justify-between gap-4 border-t border-rule-soft py-2.5 font-mono text-[11px] uppercase tracking-[0.14em] first:border-t-0"
              >
                <span className="text-ink-soft">{p.name.toLowerCase()}</span>
                {p.unreachable ? (
                  <span className="text-ink-quiet">read unreachable</span>
                ) : p.capable ? (
                  <span className="text-good">
                    vouched{p.passkey ? " · passkey" : ""}
                  </span>
                ) : p.revoked ? (
                  <span className="text-loss">revoked</span>
                ) : (
                  <span className="text-ink-quiet">no credential</span>
                )}
              </div>
            ))}
          </div>
        </details>
      ) : null}
    </div>
  );
}

function BatchGate({
  result,
  explorerUrl,
}: {
  result: Extract<BatchVerifyResult, { ok: true }>;
  explorerUrl?: string;
}) {
  const resolvedExplorer =
    chainById(result.resolvedChainId)?.explorerUrl ?? explorerUrl;
  const heldCount = result.results.filter((r) => r.capable).length;
  return (
    <div className="space-y-6">
      <div className="flex items-baseline gap-3">
        <span
          className={`inline-block h-1.5 w-1.5 translate-y-[-2px] rounded-full ${heldCount > 0 ? "bg-good" : "bg-loss"}`}
          aria-hidden
        />
        <p className="font-serif text-lg leading-snug text-ink">
          <a
            href={`${resolvedExplorer}/address/${result.subject}`}
            target="_blank"
            rel="noreferrer"
            className="font-mono text-base tabular text-ink underline decoration-rule decoration-1 underline-offset-4 hover:decoration-terra"
          >
            {truncateAddress(result.subject, 6, 4)}
          </a>{" "}
          — {heldCount} of {result.results.length} permissions recorded.
        </p>
      </div>
      <p className="pl-[1.5rem] font-mono text-xs text-ink-quiet">
        {chainById(result.resolvedChainId)?.name.toLowerCase() ??
          result.resolvedChainId}
      </p>
      <div className="space-y-0">
        {result.results.map((r) => (
          <div key={r.id}>
            <div className="grid grid-cols-[1fr_auto] items-baseline gap-x-8 py-3 text-sm">
              <span className="break-all font-mono tabular text-ink">
                {r.id}
              </span>
              <span
                className={`font-mono text-[11px] uppercase tracking-[0.16em] ${r.capable ? "text-good" : "text-loss"}`}
              >
                {r.capable ? "recorded" : "not found"}
              </span>
            </div>
            <Rule tone="soft" />
          </div>
        ))}
      </div>
    </div>
  );
}

function ErrorRetry({
  message,
  formRef,
  mismatch,
  subject,
}: {
  message: string;
  formRef: React.RefObject<HTMLFormElement | null>;
  mismatch?: {
    suggestedChainId: string;
    suggestedChainName: string;
    message: string;
  };
  subject?: string;
}) {
  const href = mismatch
    ? chainSwitchHref({
        path: "/",
        chainId: mismatch.suggestedChainId,
        subject: subject ?? "",
      }) + "#verify"
    : null;

  return (
    <div className="space-y-3">
      <p className="font-serif text-base text-loss">{message}</p>
      {mismatch && href ? (
        <ChainSwitchHint mismatch={mismatch} href={href} />
      ) : (
        <button
          type="button"
          onClick={() => formRef.current?.requestSubmit()}
          className="inline-block py-2 font-mono text-[11px] uppercase tracking-[0.16em] text-ink-soft underline decoration-rule decoration-1 underline-offset-4 transition-colors hover:text-ink hover:decoration-terra"
        >
          retry →
        </button>
      )}
    </div>
  );
}

function PendingState({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-3 py-2">
      <svg
        width="14"
        height="14"
        viewBox="0 0 12 12"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        aria-hidden
        className="spinner text-terra"
      >
        <path d="M6 1.5 A4.5 4.5 0 0 1 10.5 6" />
      </svg>
      <span className="font-serif text-sm italic text-ink-soft">{label}</span>
    </div>
  );
}
