import type {
  RetryDecisionView,
  RetryTotals,
  RetryTrace,
} from "@/lib/retry-trace";

const RESULT_TONES = {
  pass: "text-good",
  fail: "text-loss",
  review: "text-terra",
  skipped: "text-ink-quiet",
} as const;

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

function formatValue(value: unknown): string {
  if (typeof value === "string") return value;
  return JSON.stringify(value);
}

function shortHash(value: string) {
  return `${value.slice(0, 8)}…${value.slice(-4)}`;
}

function slipTitle(verdict: RetryDecisionView["verdict"]) {
  if (verdict === "STOP") return "Why held";
  if (verdict === "REVIEW") return "Why reviewed";
  return "Why sent";
}

function causeLabel(verdict: RetryDecisionView["verdict"]) {
  if (verdict === "STOP") return "Blocked by";
  if (verdict === "REVIEW") return "Review caused by";
  return "Key check";
}

/** The first proof surface: one legible slip, with controller detail disclosed on intent. */
export function DecisionCause({
  decision,
  focusCheckId,
  context,
  subject,
  totals,
  packHash,
  chainNote = "No funded receipt. Nothing here proves a NOID payment.",
}: {
  decision: RetryDecisionView;
  focusCheckId?: RetryDecisionView["checks"][number]["id"];
  context: string;
  subject: RetryTrace["subject"];
  totals: RetryTotals;
  packHash?: string;
  chainNote?: string;
}) {
  const cause =
    decision.checks.find((check) => check.id === focusCheckId) ??
    decision.checks.find((check) => check.result === "fail") ??
    decision.checks.find((check) => check.result === "review") ??
    decision.checks.find((check) => check.id === "prior-attempt") ??
    decision.checks[0];

  return (
    <section aria-labelledby="decision-cause-title" className="min-w-0">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h2
          id="decision-cause-title"
          className="font-mono text-[11px] uppercase tracking-[0.16em] text-ink-quiet"
        >
          {slipTitle(decision.verdict)}
        </h2>
        <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-quiet">
          proof slip
        </p>
      </div>

      <div className="mt-4 border-y border-rule py-4">
        <dl className="space-y-3">
          <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-3">
            <dt className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-quiet">
              Matched
            </dt>
            <dd className="font-mono text-xs tabular text-ink">
              {subject.orderId} · {subject.invoiceRef}
            </dd>
          </div>
          {cause ? (
            <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-3">
              <dt className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-quiet">
                {causeLabel(decision.verdict)}
              </dt>
              <dd className="text-sm leading-snug text-ink">{cause.detail}</dd>
            </div>
          ) : null}
          <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-3">
            <dt className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-quiet">
              Money now
            </dt>
            <dd className="font-mono text-xs tabular text-ink">
              {totals.submissions}{" "}
              {totals.submissions === 1 ? "submission" : "submissions"} ·{" "}
              {usd.format(totals.committed)} committed
            </dd>
          </div>
          <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-3">
            <dt className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-quiet">
              Chain
            </dt>
            <dd className="text-sm leading-snug text-ink-soft">{chainNote}</dd>
          </div>
        </dl>

        <p className="mt-4 border-t border-dashed border-rule pt-3 text-sm leading-snug text-ink-soft">
          {context}
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
          <a
            href="/api/parano1d/evidence-pack"
            className="inline-flex min-h-11 items-center text-sm text-terra underline decoration-terra/40 decoration-1 underline-offset-4 hover:decoration-terra"
          >
            Download evidence file
          </a>
          {packHash ? (
            <p className="font-mono text-[11px] tabular text-ink-quiet">
              {shortHash(packHash)}
            </p>
          ) : null}
        </div>
      </div>

      <details className="group mt-4">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-sm text-ink-soft transition-colors marker:hidden hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terra">
          Controller detail · {decision.checks.length} checks
          <span
            aria-hidden
            className="motion-safe:transition-transform group-open:rotate-45"
          >
            +
          </span>
        </summary>
        <div className="border-t border-rule py-4">
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <p className="font-serif text-xl italic leading-snug text-ink">
              {decision.verdict}
            </p>
            <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-quiet">
              {decision.at}
            </p>
          </div>
          <p className="mt-2 text-sm leading-snug text-ink-soft">
            {decision.reason}
          </p>
          <dl className="mt-3 space-y-1 font-mono text-[11px] leading-relaxed text-ink-quiet">
            <div className="grid grid-cols-[7rem_minmax(0,1fr)] gap-3">
              <dt>decision</dt>
              <dd className="break-all text-ink-soft">{decision.decisionId}</dd>
            </div>
            <div className="grid grid-cols-[7rem_minmax(0,1fr)] gap-3">
              <dt>evidence hash</dt>
              <dd className="break-all text-ink-soft">
                {decision.evidenceHash}
              </dd>
            </div>
          </dl>
          {cause && Object.keys(cause.evidence).length > 0 ? (
            <dl className="mt-4 border-t border-dashed border-rule pt-3 font-mono text-[11px] leading-relaxed text-ink-quiet">
              {Object.entries(cause.evidence).map(([key, value]) => (
                <div
                  key={key}
                  className="grid grid-cols-[7rem_minmax(0,1fr)] gap-3"
                >
                  <dt>{key}</dt>
                  <dd className="break-all text-ink-soft">
                    {formatValue(value)}
                  </dd>
                </div>
              ))}
            </dl>
          ) : null}
        </div>
        <ol className="border-t border-rule">
          {decision.checks.map((check) => (
            <li key={check.id} className="border-b border-rule py-3">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <p className="font-mono text-xs uppercase tracking-[0.12em] text-ink">
                  {check.id}
                </p>
                <p
                  className={`font-mono text-[11px] uppercase tracking-[0.12em] ${RESULT_TONES[check.result]}`}
                >
                  {check.result}
                </p>
              </div>
              <p className="mt-1 text-sm leading-snug text-ink-soft">
                {check.detail}
              </p>
            </li>
          ))}
        </ol>
      </details>
    </section>
  );
}
