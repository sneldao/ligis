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
import { VerdictMark } from "./VerdictMark";
import { ChainSwitchHint } from "./ChainSwitchHint";
import { truncateAddress } from "@/lib/format";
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
  explorerUrl,
  chainId,
}: {
  capabilities: CapOption[];
  defaultSubject: string;
  /** Prefills the capability select (e.g. from a synced moment). */
  defaultCapability?: string;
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
  const [subjectDraft, setSubjectDraft] = useState(defaultSubject);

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
          className={`py-1.5 text-sm transition-colors ${mode === "single" ? "text-ink underline decoration-terra decoration-1 underline-offset-4" : "text-ink-quiet hover:text-ink"}`}
        >
          single
        </button>
        <button
          type="button"
          aria-pressed={mode === "batch"}
          onClick={() => setMode("batch")}
          className={`py-1.5 text-sm transition-colors ${mode === "batch" ? "text-ink underline decoration-terra decoration-1 underline-offset-4" : "text-ink-quiet hover:text-ink"}`}
        >
          batch
        </button>
        {mode === "batch" ? (
          <span className="font-mono text-xs text-ink-quiet">
            isCapableMulti · 1 rpc call
          </span>
        ) : (
          <span className="font-mono text-xs text-ink-quiet">
            isCapable · 1 rpc call
          </span>
        )}
      </div>

      {mode === "single" ? (
        <form
          ref={singleFormRef}
          action={singleAction}
          className="grid grid-cols-1 gap-x-8 gap-y-6 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
        >
          {chainId ? (
            <input type="hidden" name="chainId" value={chainId} />
          ) : null}
          <label htmlFor="subject" className="block space-y-2">
            <span className="eyebrow">subject · wallet</span>
            <input
              id="subject"
              name="subject"
              title={subjectDraft}
              value={subjectDraft}
              onChange={(e) => setSubjectDraft(e.target.value)}
              spellCheck={false}
              autoCorrect="off"
              autoCapitalize="off"
              className="block w-full border-0 border-b border-rule bg-transparent pb-2 font-mono text-sm tabular text-ink outline-none transition-colors focus:border-terra"
            />
            {subjectDraft.trim().length > 42 ? (
              <span className="block break-all font-mono text-[11px] leading-relaxed text-ink-quiet">
                {subjectDraft.trim()}
              </span>
            ) : null}
          </label>
          <label htmlFor="capability" className="block space-y-2">
            <span className="eyebrow">capability</span>
            <span className="relative block">
              <select
                id="capability"
                name="capability"
                defaultValue={initialCapability}
                className="block w-full appearance-none border-0 border-b border-rule bg-transparent pb-2 pr-6 font-mono text-sm tabular text-ink outline-none transition-colors focus:border-terra"
              >
                {capabilities.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.id} — {c.label}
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
            className="inline-flex items-center gap-2 justify-center border border-terra bg-paper px-5 py-2.5 font-mono text-[11px] uppercase tracking-[0.16em] text-ink transition-colors hover:bg-terra hover:text-paper disabled:opacity-50 disabled:hover:bg-paper disabled:hover:text-ink"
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
              "verify →"
            )}
          </button>
          {liveMismatch && switchHref ? (
            <div className="sm:col-span-3">
              <ChainSwitchHint mismatch={liveMismatch} href={switchHref} />
            </div>
          ) : null}
        </form>
      ) : (
        <form
          ref={batchFormRef}
          action={batchAction}
          className="grid grid-cols-1 gap-x-8 gap-y-6 sm:grid-cols-[1fr_auto] sm:items-end"
        >
          {chainId ? (
            <input type="hidden" name="chainId" value={chainId} />
          ) : null}
          <label htmlFor="subject-batch" className="block space-y-2">
            <span className="eyebrow">subject · wallet</span>
            <input
              id="subject-batch"
              name="subject"
              value={subjectDraft}
              onChange={(e) => setSubjectDraft(e.target.value)}
              spellCheck={false}
              autoCorrect="off"
              autoCapitalize="off"
              className="block w-full border-0 border-b border-rule bg-transparent pb-2 font-mono text-sm tabular text-ink outline-none transition-colors focus:border-terra"
            />
          </label>
          <button
            type="submit"
            disabled={pending}
            className="inline-flex items-center gap-2 justify-center border border-terra bg-paper px-5 py-2.5 font-mono text-[11px] uppercase tracking-[0.16em] text-ink transition-colors hover:bg-terra hover:text-paper disabled:opacity-50 disabled:hover:bg-paper disabled:hover:text-ink"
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
              "check all →"
            )}
          </button>
          {liveMismatch && switchHref ? (
            <div className="sm:col-span-2">
              <ChainSwitchHint mismatch={liveMismatch} href={switchHref} />
            </div>
          ) : null}
        </form>
      )}

      <Rule />

      {mode === "single" ? (
        <div
          key={singleState ? resultKey(singleState) : "idle"}
          className="min-h-[5rem] animate-fade-in"
        >
          {singlePending ? (
            <PendingState label="reading from chain…" />
          ) : singleState === null ? (
            <div className="space-y-3">
              <p className="font-serif text-sm italic text-ink-quiet">
                Sample subject pre-filled. Hit verify to read the chain.
              </p>
              <p className="flex flex-wrap items-baseline gap-x-6 gap-y-1 font-mono text-[11px] uppercase tracking-[0.14em]">
                <span>
                  <span className="text-good">
                    <VerdictMark ok /> GO
                  </span>
                  <span className="ml-2 text-ink-quiet">proceed</span>
                </span>
                <span className="text-rule" aria-hidden>
                  ·
                </span>
                <span>
                  <span className="text-loss">
                    <VerdictMark ok={false} /> STOP
                  </span>
                  <span className="ml-2 text-ink-quiet">do not pay</span>
                </span>
              </p>
            </div>
          ) : !singleState.ok ? (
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
          className="min-h-[5rem] animate-fade-in"
        >
          {batchPending ? (
            <PendingState label="reading all capabilities…" />
          ) : batchState === null ? (
            <p className="font-serif text-base italic text-ink-quiet">
              The result of{" "}
              <code className="font-mono not-italic">isCapableMulti</code>{" "}
              appears here. All capabilities, one on-chain read.
            </p>
          ) : !batchState.ok ? (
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
        <div>
          <p className="eyebrow">
            Provenance · {result.provenance.length} registries
          </p>
          <div className="mt-3 border-t border-rule-soft">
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
        </div>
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
          — {heldCount} of {result.results.length} capabilities pass the gate.
        </p>
      </div>
      <p className="pl-[1.5rem] font-mono text-xs text-ink-quiet">
        {result.rpcCalls} rpc call · isCapableMulti(subject, bytes32[]) ·{" "}
        {chainById(result.resolvedChainId)?.name.toLowerCase() ??
          result.resolvedChainId}
      </p>
      <div className="space-y-0">
        {result.results.map((r) => (
          <div key={r.id}>
            <div className="grid grid-cols-[1fr_auto] items-baseline gap-x-8 py-3 text-sm">
              <span className="font-mono tabular text-ink">{r.id}</span>
              <span
                className={`font-mono text-[11px] uppercase tracking-[0.16em] ${r.capable ? "text-good" : "text-loss"}`}
              >
                {r.capable ? "GO" : "STOP"}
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
