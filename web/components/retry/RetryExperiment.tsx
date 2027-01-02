"use client";

import { useEffect, useRef, useState } from "react";
import type {
  RetryDecisionView,
  RetryTotals,
  RetryTrace,
} from "@/lib/retry-trace";
import { AttemptLedger, type AttemptLedgerEntry } from "./AttemptLedger";
import { DecisionCause } from "./DecisionCause";
import { ExperimentShare } from "./ExperimentShare";
import { PayableInvoice } from "./PayableInvoice";
import { RetryTab } from "./RetryTab";

type Step =
  | "ready"
  | "unresolved"
  | "held"
  | "paid-settled"
  | "paid-stopped"
  | "failed-settled"
  | "replacement-sent";

const NARRATIVE: Record<Step, { status: string; instruction: string }> = {
  ready: {
    status: "INV-42 is due. The budget can cover it.",
    instruction: "Send the first payment. Then try to pay it again.",
  },
  unresolved: {
    status: "Sent, not confirmed.",
    instruction:
      "A second copy arrived by email. Pull it to the right, or press Pay again.",
  },
  held: {
    status: "The second copy is held.",
    instruction: "What happened to the first payment?",
  },
  "paid-settled": {
    status: "The original is paid.",
    instruction: "The copied invoice is still on the desk. Try it again.",
  },
  "paid-stopped": {
    status: "The duplicate never became a payment.",
    instruction: "One submission. $1,200 committed. The invoice is closed.",
  },
  "failed-settled": {
    status: "The original failed decisively.",
    instruction:
      "Its commitment was released. Only now can Ligis recheck the obligation.",
  },
  "replacement-sent": {
    status: "One linked replacement is in flight.",
    instruction: "Two submissions across the lifecycle — never two at once.",
  },
};

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

const ACTION_BUTTON =
  "inline-flex min-h-11 items-center justify-center border border-ink px-4 text-sm font-medium text-ink transition-colors hover:border-terra hover:text-terra focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terra";
const QUIET_BUTTON =
  "inline-flex min-h-11 items-center justify-center border border-rule px-4 text-sm text-ink-soft transition-colors hover:border-ink hover:text-terra focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terra";

function totalsFor(step: Step, trace: RetryTrace): RetryTotals {
  if (step === "ready") return { submissions: 0, committed: 0 };
  if (step === "unresolved" || step === "held") return trace.unresolved.totals;
  if (step === "paid-settled") return trace.branches.paid.totalsAfterResolution;
  if (step === "paid-stopped") return trace.branches.paid.finalTotals;
  if (step === "failed-settled")
    return trace.branches.failed.totalsAfterResolution;
  return trace.branches.failed.finalTotals;
}

function decisionFor(step: Step, trace: RetryTrace): RetryDecisionView {
  if (step === "paid-stopped")
    return trace.branches.paid.postResolution.decision;
  if (step === "replacement-sent")
    return trace.branches.failed.postResolution.decision;
  if (step === "ready" || step === "unresolved")
    return trace.unresolved.original.decision;
  return trace.unresolved.retry.decision;
}

function focusCheckFor(
  step: Step,
): RetryDecisionView["checks"][number]["id"] | undefined {
  if (step === "held" || step === "paid-settled" || step === "failed-settled")
    return "prior-attempt";
  if (step === "paid-stopped") return "duplicate-invoice";
  if (step === "replacement-sent") return "prior-attempt";
  return undefined;
}

function contextFor(step: Step): string {
  switch (step) {
    case "ready":
    case "unresolved":
      return "The first request passed order, supplier, amount and mandate checks.";
    case "paid-settled":
      return "This was the copy's hold decision while the original was unresolved. The original is now paid; evaluate the copy again under the new state.";
    case "failed-settled":
      return "This was the copy's hold decision while the original was unresolved. The original has now failed; Ligis can recheck one linked replacement.";
    case "paid-stopped":
      return "After the original was paid, the copied invoice failed the duplicate check.";
    case "replacement-sent":
      return "After decisive failure, the replacement passed because it is linked to the cancelled attempt.";
    default:
      return "The retry was evaluated before it could reach the rail.";
  }
}

function intakeDetail(intake: RetryTrace["unresolved"]["retry"]["intake"]) {
  if (!intake) return "intake provenance unavailable";
  const time = new Date(intake.receivedAt);
  const hhmm = Number.isNaN(time.getTime())
    ? intake.receivedAt
    : `${time.toISOString().slice(11, 16)} UTC`;
  const channel =
    intake.channel === "email-resend"
      ? "resent by email"
      : intake.channel === "api"
        ? "api"
        : intake.channel;
  return `${channel} · ${hhmm}`;
}

function ledgerEntries(step: Step, trace: RetryTrace): AttemptLedgerEntry[] {
  if (step === "ready") return [];
  const retry = trace.unresolved.retry;
  const entries: AttemptLedgerEntry[] = [
    {
      id: "original-decision",
      label: "Original invoice passed checks",
      state: "ALLOWED",
      tone: "good",
      detail: "order, supplier, amount and mandate matched",
    },
    {
      id: "original-submit",
      label: "First payment sent",
      state: "NOT CONFIRMED",
      tone: "progress",
      detail: "confirmation missing · obligation still open",
    },
  ];

  if (step === "unresolved") return entries;

  entries.push(
    {
      id: "copy-arrived",
      label: "Second copy arrived",
      state: "RESENT",
      tone: "ceremony",
      detail: intakeDetail(retry.intake),
    },
    {
      id: "retry-held",
      label: "Second copy evaluated",
      state: "HELD",
      tone: "loss",
      detail: retry.decision.reason,
    },
  );

  if (step === "paid-settled" || step === "paid-stopped") {
    entries.push({
      id: "original-paid",
      label: "Original reconciled",
      state: "PAID",
      tone: "good",
      detail: "the obligation is closed",
    });
  }
  if (step === "paid-stopped") {
    entries.push({
      id: "duplicate-stopped",
      label: "Copy evaluated again",
      state: "HELD",
      tone: "loss",
      detail: trace.branches.paid.postResolution.decision.reason,
    });
  }

  if (step === "failed-settled" || step === "replacement-sent") {
    entries.push({
      id: "original-failed",
      label: "Original reconciled; commitment released",
      state: "FAILED",
      tone: "loss",
      detail: "the first transfer did not complete",
    });
  }
  if (step === "replacement-sent") {
    entries.push(
      {
        id: "replacement-decision",
        label: "Replacement rechecked",
        state: "ALLOWED",
        tone: "good",
        detail: "linked replacement justified after decisive failure",
      },
      {
        id: "replacement-submit",
        label: "Linked replacement sent",
        state: "NOT CONFIRMED",
        tone: "progress",
        detail: "linked to the failed first attempt",
      },
    );
  }
  return entries;
}

function originalStamp(
  step: Step,
): { label: string; tone: "progress" | "good" | "loss" } | undefined {
  if (step === "ready") return undefined;
  if (step === "unresolved") return { label: "SENT", tone: "progress" };
  if (step === "held") return { label: "UNSETTLED", tone: "progress" };
  if (step === "paid-settled" || step === "paid-stopped")
    return { label: "PAID", tone: "good" };
  return { label: "FAILED", tone: "loss" };
}

function duplicateStamp(
  step: Step,
): { label: string; tone: "loss" } | undefined {
  if (step === "unresolved" || step === "paid-settled") return undefined;
  return { label: "HELD", tone: "loss" };
}

export function RetryExperiment({
  trace,
  packHash,
}: {
  trace: RetryTrace;
  packHash?: string;
}) {
  const [step, setStep] = useState<Step>("ready");
  const statusRef = useRef<HTMLHeadingElement>(null);
  const narrative = NARRATIVE[step];
  const totals = totalsFor(step, trace);
  const entries = ledgerEntries(step, trace);
  const decision = decisionFor(step, trace);
  const duplicateActive = step === "unresolved" || step === "paid-settled";
  const subject = trace.subject;

  const initialRender = useRef(true);

  useEffect(() => {
    if (initialRender.current) {
      initialRender.current = false;
      return;
    }
    const heading = statusRef.current;
    if (!heading) return;
    heading.focus({ preventScroll: true });
    const rect = heading.getBoundingClientRect();
    if (rect.top < 84 || rect.bottom > window.innerHeight) {
      heading.scrollIntoView({ block: "start", behavior: "instant" });
    }
  }, [step]);

  const pullDuplicate = () => {
    if (step === "unresolved") setStep("held");
    else if (step === "paid-settled") setStep("paid-stopped");
  };

  const reset = () => setStep("ready");
  const original = originalStamp(step);
  const duplicate = duplicateStamp(step);

  return (
    <section
      aria-labelledby="retry-experiment-title"
      className="mt-4 border-y border-rule py-5 sm:py-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h2
          id="retry-experiment-title"
          className="font-mono text-[11px] uppercase tracking-[0.16em] text-ink-quiet"
        >
          The second-payment trap
        </h2>
        <p className="font-mono text-xs tabular text-ink-quiet">
          {subject.orderId} · {subject.invoiceRef} · fixture replay
        </p>
      </div>

      <div className="mt-5 grid gap-8 lg:grid-cols-2 lg:gap-x-10 xl:grid-cols-[minmax(13rem,0.78fr)_minmax(18rem,1fr)_minmax(17rem,0.92fr)] xl:gap-x-8">
        <div className="min-w-0">
          <div role="status" aria-atomic="true" className="max-w-xl">
            <h3
              ref={statusRef}
              tabIndex={-1}
              className="text-balance scroll-mt-28 font-serif text-2xl italic leading-snug text-ink focus:outline-2 focus:outline-offset-4 focus:outline-terra sm:text-3xl"
            >
              {narrative.status}
            </h3>
            <p className="mt-3 text-base leading-snug text-ink-soft">
              {narrative.instruction}
            </p>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            {step === "ready" ? (
              <button
                type="button"
                onClick={() => setStep("unresolved")}
                className={ACTION_BUTTON}
              >
                Send the first payment
              </button>
            ) : null}

            {step === "held" ? (
              <>
                <button
                  type="button"
                  onClick={() => setStep("paid-settled")}
                  className={ACTION_BUTTON}
                >
                  It paid
                </button>
                <button
                  type="button"
                  onClick={() => setStep("failed-settled")}
                  className={QUIET_BUTTON}
                >
                  It failed
                </button>
              </>
            ) : null}

            {step === "failed-settled" ? (
              <button
                type="button"
                onClick={() => setStep("replacement-sent")}
                className={ACTION_BUTTON}
              >
                Send one replacement
              </button>
            ) : null}

            {step === "paid-stopped" || step === "replacement-sent" ? (
              <>
                <button type="button" onClick={reset} className={ACTION_BUTTON}>
                  Run it again
                </button>
                <button
                  type="button"
                  onClick={() => setStep("held")}
                  className={QUIET_BUTTON}
                >
                  {step === "paid-stopped"
                    ? "What if it had failed?"
                    : "What if it had paid?"}
                </button>
              </>
            ) : null}
          </div>

          {step === "paid-stopped" ? (
            <ExperimentShare
              result="I tried to pay INV-42 twice. Ligis held the duplicate."
              detail={`${totals.submissions} submission · ${usd.format(totals.committed)} committed · invoice closed`}
            />
          ) : null}
          {step === "replacement-sent" ? (
            <ExperimentShare
              result="The original payment failed. Ligis released it, then linked one replacement."
              detail={`${totals.submissions} submissions · ${usd.format(totals.committed)} committed · never two at once`}
            />
          ) : null}
        </div>

        <div className="min-w-0 lg:max-w-xl xl:max-w-none">
          <div className="mt-8 max-w-xl lg:mt-0 xl:max-w-none">
            <PayableInvoice
              supplier={subject.supplier}
              orderId={subject.orderId}
              invoiceRef={subject.invoiceRef}
              amount={subject.amount}
              variant="original"
              intake={trace.unresolved.original.intake}
              stamp={original?.label}
              stampTone={original?.tone}
              stateNote={
                step === "ready"
                  ? "authorized by PO-104 · not yet submitted"
                  : step === "unresolved"
                    ? "submitted · confirmation missing"
                    : step === "held"
                      ? "original transfer remains unresolved"
                      : undefined
              }
            />

            {step !== "ready" ? (
              <div className="relative z-10 -mt-2 ml-3 animate-fade-in sm:-mt-3 sm:ml-8">
                <RetryTab
                  label={
                    step === "unresolved"
                      ? "Pay again"
                      : step === "paid-settled"
                        ? "Try again"
                        : "Copy held"
                  }
                  onRetry={pullDuplicate}
                  disabled={!duplicateActive}
                >
                  <PayableInvoice
                    supplier={subject.supplier}
                    orderId={subject.orderId}
                    invoiceRef={subject.invoiceRef}
                    amount={subject.amount}
                    variant="duplicate"
                    intake={trace.unresolved.retry.intake}
                    stamp={duplicate?.label}
                    stampTone={duplicate?.tone}
                    stateNote={
                      step === "unresolved"
                        ? `same ${subject.orderId} · same ${subject.invoiceRef} · same destination`
                        : step === "held"
                          ? "held before submission"
                          : undefined
                    }
                  />
                </RetryTab>
              </div>
            ) : null}

            {step === "replacement-sent" ? (
              <div className="relative z-20 -mt-2 ml-6 animate-fade-in sm:-mt-3 sm:ml-14">
                <PayableInvoice
                  supplier={subject.supplier}
                  orderId={subject.orderId}
                  invoiceRef={subject.invoiceRef}
                  amount={subject.amount}
                  variant="replacement"
                  intake={trace.branches.failed.postResolution.intake}
                  stamp="SENT"
                  stampTone="progress"
                  stateNote="linked to the failed first attempt"
                />
              </div>
            ) : null}
          </div>
        </div>

        <div className="min-w-0 space-y-10 lg:col-span-2 xl:col-span-1 xl:sticky xl:top-24 xl:self-start">
          <AttemptLedger
            entries={entries}
            submissions={totals.submissions}
            committed={totals.committed}
          />
          {step === "ready" ? (
            <section aria-labelledby="decision-cause-title">
              <h2
                id="decision-cause-title"
                className="font-mono text-[11px] uppercase tracking-[0.16em] text-ink-quiet"
              >
                Proof slip
              </h2>
              <p className="mt-4 border-y border-rule py-4 text-sm leading-snug text-ink-quiet">
                Send the first payment to reveal why the controller allowed it.
              </p>
            </section>
          ) : (
            <DecisionCause
              key={`${step}-${decision.decisionId}`}
              decision={decision}
              focusCheckId={focusCheckFor(step)}
              context={contextFor(step)}
              subject={subject}
              totals={totals}
              packHash={packHash}
            />
          )}
        </div>
      </div>
    </section>
  );
}
