"use client";

import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
  type FormEvent,
  type ReactNode,
} from "react";
import Link from "next/link";
import { ChainSwitchHint } from "@/components/ChainSwitchHint";
import { Disclosure } from "@/components/Disclosure";
import { SubjectSpecimen } from "@/components/SubjectSpecimen";
import { TaskHeading } from "@/components/TaskHeading";
import { WalletInput } from "@/components/WalletInput";
import { counterAction } from "@/app/actions/counter";
import { capabilities, PERMISSION_LABELS } from "@/lib/capabilities-client";
import { chainById } from "@/lib/network";
import { chainSwitchHref, subjectChainMismatch } from "@/lib/subject-format";

const FIELD =
  "block min-h-11 w-full min-w-0 border-0 border-b border-rule bg-transparent pb-2 font-mono text-sm tabular text-ink outline-none transition-colors focus:border-terra disabled:opacity-60";
const LABEL = "eyebrow";

/**
 * Client shell for /gate: one task on paper — check a payee, or check amount
 * and purpose. Results only render while inputs still match the request that
 * produced them.
 *
 * Two modes:
 * - Credential mode: subject + permission → scoped read / resolve.
 * - Decision mode: adds amount, purpose, and optional payment terms → full
 *   decide() via GateDecision. A blank allowlist sends no payees, so
 *   right-payee stays SKIPPED ("no contracted payee").
 */
export function GateFormShell({
  chainId,
  situationId,
  defaultSubject,
  defaultCapability,
  defaultAmountUsd,
  defaultPurpose,
  startInPaymentMode = false,
  defaultMandate,
  capabilityOptions,
  samples,
  situationLabel,
  children,
}: {
  /** Omit for a chain-agnostic read — the subject resolves across registries. */
  chainId?: string;
  situationId?: string;
  defaultSubject: string;
  defaultCapability: string;
  defaultAmountUsd?: string;
  defaultPurpose?: string;
  /** Opens the form in payment-check mode (e.g. ?mode=payment). Never runs a check by itself. */
  startInPaymentMode?: boolean;
  defaultMandate?: { payees?: string; maxUsd?: string; expectedUsd?: string };
  samples: { subject: string; capability: string; label: string }[];
  /** Moment name for direct ?situation= visits. */
  situationLabel?: string;
  capabilityOptions?: ReadonlyArray<{ id: string; label?: string }>;
  children: ReactNode;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [subjectDraft, setSubjectDraft] = useState(defaultSubject);
  const [capabilityDraft, setCapabilityDraft] = useState(defaultCapability);
  const initialDecisionMode =
    startInPaymentMode || Boolean(defaultAmountUsd || defaultPurpose);
  const [decisionMode, setDecisionMode] = useState(initialDecisionMode);
  const [amountDraft, setAmountDraft] = useState(defaultAmountUsd ?? "");
  const [purposeDraft, setPurposeDraft] = useState(defaultPurpose ?? "");
  const [mandatePayeesDraft, setMandatePayeesDraft] = useState(
    defaultMandate?.payees ?? "",
  );
  // Explicit opt-in: "this wallet is in the agreement". Checked sends the
  // current subject as the sole allowlist entry; changing the subject keeps
  // the previous address as a typed entry but unchecks — the next wallet is
  // never silently granted.
  const [mandateSelfChecked, setMandateSelfChecked] = useState(false);
  const [mandateMaxDraft, setMandateMaxDraft] = useState(
    defaultMandate?.maxUsd ?? "",
  );
  const [mandateExpectedDraft, setMandateExpectedDraft] = useState(
    defaultMandate?.expectedUsd ?? "",
  );

  useEffect(() => {
    setSubjectDraft(defaultSubject);
    setCapabilityDraft(defaultCapability);
    setAmountDraft(defaultAmountUsd ?? "");
    setPurposeDraft(defaultPurpose ?? "");
    setMandatePayeesDraft(defaultMandate?.payees ?? "");
    setMandateMaxDraft(defaultMandate?.maxUsd ?? "");
    setMandateExpectedDraft(defaultMandate?.expectedUsd ?? "");
    setMandateSelfChecked(false);
    setDecisionMode(initialDecisionMode);
  }, [
    chainId,
    initialDecisionMode,
    defaultSubject,
    defaultCapability,
    defaultAmountUsd,
    defaultPurpose,
    defaultMandate?.payees,
    defaultMandate?.maxUsd,
    defaultMandate?.expectedUsd,
  ]);

  const chain = chainById(chainId);
  const liveMismatch = useMemo(() => {
    if (!chain || !subjectDraft.trim()) return null;
    return subjectChainMismatch(chain, subjectDraft);
  }, [chain, subjectDraft]);

  const switchHref = liveMismatch
    ? chainSwitchHref({
        path: "/gate",
        chainId: liveMismatch.suggestedChainId,
        subject: subjectDraft,
        capability: capabilityDraft,
        situation: situationId,
      })
    : null;

  const navigate = useCallback(
    (input: {
      subject: string;
      capability: string;
      amountUsd?: string;
      purpose?: string;
      mandatePayees?: string;
      mandateMaxUsd?: string;
      mandateExpectedUsd?: string;
    }) => {
      const params = new URLSearchParams();
      if (chainId) params.set("chain", chainId);
      params.set("subject", input.subject.trim());
      params.set("capability", input.capability.trim());
      if (situationId) params.set("situation", situationId);
      if (input.amountUsd?.trim())
        params.set("amountUsd", input.amountUsd.trim());
      if (input.purpose?.trim()) params.set("purpose", input.purpose.trim());
      if (input.mandatePayees?.trim())
        params.set("mandatePayees", input.mandatePayees.trim());
      if (input.mandateMaxUsd?.trim())
        params.set("mandateMaxUsd", input.mandateMaxUsd.trim());
      if (input.mandateExpectedUsd?.trim())
        params.set("mandateExpectedUsd", input.mandateExpectedUsd.trim());
      submitted.current = true;
      startTransition(() => {
        router.push(`/gate?${params.toString()}#verdict`);
      });
    },
    [chainId, situationId, router],
  );

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const subject = String(fd.get("subject") ?? "");
    const capability = String(fd.get("capability") ?? "");
    if (!subject || !capability) return;
    // Privacy-light aggregate counter — situation bucket only.
    const bucket =
      situationId === "treasury"
        ? "gate:preset:legit"
        : situationId === "merchant"
          ? "gate:preset:overpay"
          : situationId === "escrow" || situationId === "compliance"
            ? "gate:preset:injected"
            : "gate:custom";
    void counterAction("gate_run", bucket);
    if (!decisionMode) {
      navigate({ subject, capability });
      return;
    }
    const amountUsd = String(fd.get("amountUsd") ?? "").trim();
    const purpose = String(fd.get("purpose") ?? "").trim();
    if (!amountUsd || !purpose) return;
    const selfChecked = fd.get("mandateSelf") === "on";
    const typedPayees = String(fd.get("mandatePayees") ?? "").trim();
    navigate({
      subject,
      capability,
      amountUsd,
      purpose,
      mandatePayees: selfChecked ? subject.trim() : typedPayees,
      mandateMaxUsd: String(fd.get("mandateMaxUsd") ?? ""),
      mandateExpectedUsd: String(fd.get("mandateExpectedUsd") ?? ""),
    });
  }

  const busy = pending;
  const submitted = useRef(false);
  const verdictRef = useRef<HTMLDivElement>(null);
  // Stale-result guard: the server-rendered answer only stays while every
  // draft still equals the request that produced it.
  const matches =
    decisionMode === initialDecisionMode &&
    subjectDraft === defaultSubject &&
    capabilityDraft === defaultCapability &&
    (!decisionMode ||
      (amountDraft === (defaultAmountUsd ?? "") &&
        purposeDraft === (defaultPurpose ?? "") &&
        mandatePayeesDraft === (defaultMandate?.payees ?? "") &&
        mandateMaxDraft === (defaultMandate?.maxUsd ?? "") &&
        mandateExpectedDraft === (defaultMandate?.expectedUsd ?? "") &&
        !mandateSelfChecked));

  const opts = capabilityOptions ?? capabilities;
  const labelById = useMemo(() => {
    const m = new Map<string, string>();
    for (const c of capabilities) m.set(c.id, c.label);
    for (const c of opts) if (c.label) m.set(c.id, c.label);
    return m;
  }, [opts]);
  const ids = opts.map((c) => c.id);
  const optionIds =
    defaultCapability && !ids.includes(defaultCapability)
      ? [defaultCapability, ...ids]
      : ids;

  // After a submit completes, bring the answer into view — disclosures
  // above may have shifted its position.
  useEffect(() => {
    if (!pending && submitted.current && matches && children) {
      submitted.current = false;
      verdictRef.current?.scrollIntoView({ block: "start" });
    }
  }, [pending, matches, children]);

  const hasDraftTerms = Boolean(
    mandatePayeesDraft.trim() ||
    mandateMaxDraft.trim() ||
    mandateExpectedDraft.trim() ||
    mandateSelfChecked,
  );
  const mandateKey = JSON.stringify(defaultMandate ?? null);

  return (
    <section className="mt-6 sm:mt-9">
      <TaskHeading
        lead="Check a"
        accent={decisionMode ? "payment." : "payee."}
        kind={decisionMode ? "terms" : "payee"}
        description={
          decisionMode
            ? "Checks your terms, not invoice history. No money moves."
            : "Checks a wallet’s permission, not whether to pay."
        }
      />
      {situationLabel ? (
        <p className="mt-2 font-serif text-sm italic text-ink-quiet">
          {situationLabel}
        </p>
      ) : null}

      <form
        method="get"
        action="/gate"
        onSubmit={onSubmit}
        className="mt-6 space-y-4 sm:mt-8 sm:space-y-6"
      >
        {chainId ? <input type="hidden" name="chain" value={chainId} /> : null}
        {situationId ? (
          <input type="hidden" name="situation" value={situationId} />
        ) : null}

        <div className="grid grid-cols-1 gap-x-7 gap-y-3 sm:grid-cols-2 sm:gap-y-5">
          <div className="block min-w-0 space-y-2">
            <label htmlFor="subject" className={`${LABEL} block`}>
              {samples.some((s) => s.subject === subjectDraft)
                ? "Sample wallet"
                : "Wallet address"}
            </label>
            <span className="flex items-center gap-3">
              <SubjectSpecimen subject={subjectDraft} size="chip" />
              <WalletInput
                id="subject"
                name="subject"
                value={subjectDraft}
                required
                onChange={(e) => {
                  setSubjectDraft(e.target.value);
                  // Never let an opt-in silently follow to a new wallet; the
                  // previous address stays as a typed allowlist entry.
                  setMandateSelfChecked(false);
                }}
                spellCheck={false}
                autoCorrect="off"
                autoCapitalize="off"
                disabled={busy}
                className={FIELD}
              />
            </span>
          </div>
          <div className="block min-w-0 space-y-2">
            <label htmlFor="capability" className={`${LABEL} block`}>
              Permission
            </label>
            <span className="relative block">
              <select
                id="capability"
                name="capability"
                value={capabilityDraft}
                onChange={(e) => setCapabilityDraft(e.target.value)}
                disabled={busy}
                className={`${FIELD} appearance-none pr-6`}
              >
                {optionIds.map((id) => (
                  <option key={id} value={id}>
                    {PERMISSION_LABELS[id] ?? labelById.get(id) ?? id}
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
          </div>
          {decisionMode ? (
            <>
              <label htmlFor="amountUsd" className="block min-w-0 space-y-2">
                <span className={`${LABEL} block`}>Amount (USD)</span>
                <input
                  id="amountUsd"
                  name="amountUsd"
                  type="number"
                  min="0.00000001"
                  max="1000000000"
                  step="any"
                  inputMode="decimal"
                  required
                  placeholder="e.g. 1200"
                  value={amountDraft}
                  onChange={(e) => setAmountDraft(e.target.value)}
                  disabled={busy}
                  className={FIELD}
                />
              </label>
              <label htmlFor="purpose" className="block min-w-0 space-y-2">
                <span className={`${LABEL} block`}>Purpose</span>
                <input
                  id="purpose"
                  name="purpose"
                  required
                  pattern=".*\S.*"
                  placeholder="e.g. Quarterly renewal"
                  value={purposeDraft}
                  onChange={(e) => setPurposeDraft(e.target.value)}
                  disabled={busy}
                  className={FIELD}
                />
              </label>
            </>
          ) : null}
        </div>

        {liveMismatch && switchHref ? (
          <ChainSwitchHint mismatch={liveMismatch} href={switchHref} />
        ) : null}

        {decisionMode ? (
          <Disclosure
            key={mandateKey}
            title={
              hasDraftTerms ? "Payment terms · Added" : "Add payment terms"
            }
            open={Boolean(defaultMandate)}
          >
            <div className="grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-3">
              <label htmlFor="mandatePayees" className="block space-y-2">
                <span className="font-mono text-[11px] text-ink-quiet">
                  Approved wallets
                </span>
                <input
                  id="mandatePayees"
                  name="mandatePayees"
                  placeholder="Separate addresses with commas"
                  value={mandatePayeesDraft}
                  onChange={(e) => {
                    setMandatePayeesDraft(e.target.value);
                    setMandateSelfChecked(false);
                  }}
                  spellCheck={false}
                  autoCorrect="off"
                  autoCapitalize="off"
                  disabled={busy}
                  className={FIELD}
                />
              </label>
              <label htmlFor="mandateMaxUsd" className="block space-y-2">
                <span className="font-mono text-[11px] text-ink-quiet">
                  Spending limit (USD)
                </span>
                <input
                  id="mandateMaxUsd"
                  name="mandateMaxUsd"
                  type="number"
                  step="any"
                  min="0.00000001"
                  inputMode="decimal"
                  placeholder="10000"
                  value={mandateMaxDraft}
                  onChange={(e) => setMandateMaxDraft(e.target.value)}
                  disabled={busy}
                  className={FIELD}
                />
              </label>
              <label htmlFor="mandateExpectedUsd" className="block space-y-2">
                <span className="font-mono text-[11px] text-ink-quiet">
                  Agreed price (USD)
                </span>
                <input
                  id="mandateExpectedUsd"
                  name="mandateExpectedUsd"
                  type="number"
                  step="any"
                  min="0.00000001"
                  inputMode="decimal"
                  placeholder="1200"
                  value={mandateExpectedDraft}
                  onChange={(e) => setMandateExpectedDraft(e.target.value)}
                  disabled={busy}
                  className={FIELD}
                />
              </label>
            </div>
            <label
              htmlFor="mandateSelf"
              className="mt-4 flex min-h-11 cursor-pointer items-center gap-2 font-mono text-[11px] text-ink-soft"
            >
              <input
                id="mandateSelf"
                name="mandateSelf"
                type="checkbox"
                checked={mandateSelfChecked}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setMandateSelfChecked(checked);
                  if (checked) {
                    setMandatePayeesDraft(subjectDraft.trim());
                  } else if (mandatePayeesDraft === subjectDraft.trim()) {
                    // Unchecking clears the generated allowlist entry.
                    setMandatePayeesDraft("");
                  }
                }}
                disabled={busy}
                className="h-3.5 w-3.5 accent-[#b4552d]"
              />
              This wallet is in the agreement
            </label>
            <p className="mt-2 font-serif text-sm italic text-ink-quiet">
              Only add terms from your agreement.
            </p>
          </Disclosure>
        ) : null}

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-6">
          <button
            type="submit"
            disabled={busy}
            className="inline-flex min-h-12 items-center justify-center bg-ink px-6 font-sans text-base font-medium text-paper transition-colors hover:bg-terra disabled:opacity-60"
          >
            {busy
              ? "Checking…"
              : decisionMode
                ? "Check payment →"
                : "Check permission →"}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => setDecisionMode((v) => !v)}
            aria-expanded={decisionMode}
            className="min-h-11 text-base text-ink-soft underline decoration-rule underline-offset-4 hover:text-terra"
          >
            {decisionMode
              ? "Check permission only"
              : "Check amount and purpose"}
          </button>
        </div>
      </form>

      <div
        id="verdict"
        ref={verdictRef}
        className="scroll-mt-24 [&:not(:empty)]:mt-8"
      >
        {busy ? (
          <p role="status" className="mt-6 font-serif text-lg">
            Checking…
          </p>
        ) : matches ? (
          children
        ) : null}
      </div>

      <div className="mt-9">
        <Disclosure name="gate-tools" title="Use an example">
          <label htmlFor="sample-payee" className="block max-w-md space-y-2">
            <span className={`${LABEL} block`}>Example payee</span>
            <select
              id="sample-payee"
              value={String(
                samples.findIndex(
                  (s) =>
                    s.subject === subjectDraft &&
                    s.capability === capabilityDraft,
                ),
              )}
              onChange={(e) => {
                const s = samples[Number(e.target.value)];
                if (!s) return;
                setSubjectDraft(s.subject);
                setCapabilityDraft(s.capability);
                setMandateSelfChecked(false);
              }}
              disabled={busy}
              className={FIELD}
            >
              <option value="-1" disabled>
                Choose an example…
              </option>
              {samples.map((s, i) => (
                <option key={`${s.label}-${i}`} value={i}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
          <p className="mt-4 font-serif text-sm text-ink-soft">
            Paying a shielded Zcash address?{" "}
            <Link
              href="/zcash"
              className="text-ink underline decoration-terra decoration-1 underline-offset-4"
            >
              Private payment demo →
            </Link>
          </p>
        </Disclosure>
      </div>
    </section>
  );
}
