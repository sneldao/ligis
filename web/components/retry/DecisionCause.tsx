import type { RetryDecisionView } from "@/lib/retry-trace";

const RESULT_TONES = {
  pass: "text-good",
  fail: "text-loss",
  review: "text-terra",
  skipped: "text-ink-quiet",
} as const;

function formatValue(value: unknown): string {
  if (typeof value === "string") return value;
  return JSON.stringify(value);
}

/** Explains the controller decision through its real checks, not a UI copy of them. */
export function DecisionCause({
  decision,
  focusCheckId,
  context,
}: {
  decision: RetryDecisionView;
  focusCheckId?: RetryDecisionView["checks"][number]["id"];
  context: string;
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
          Decision cause
        </h2>
        <p className="font-mono text-xs tabular text-ink-soft">
          {decision.decisionId}
        </p>
      </div>

      <div className="mt-4 border-y border-rule py-4">
        <p className="font-serif text-2xl italic leading-snug text-ink">
          {decision.verdict}
        </p>
        <p className="mt-2 text-sm leading-snug text-ink-soft">{context}</p>
        {cause ? (
          <div className="mt-5">
            <p
              className={`font-mono text-xs uppercase tracking-[0.14em] ${RESULT_TONES[cause.result]}`}
            >
              {cause.id} · {cause.result}
            </p>
            <p className="mt-2 text-base leading-snug text-ink">
              {cause.detail}
            </p>
            {Object.keys(cause.evidence).length > 0 ? (
              <dl className="mt-3 space-y-1 font-mono text-[11px] leading-relaxed text-ink-quiet">
                {Object.entries(cause.evidence).map(([key, value]) => (
                  <div
                    key={key}
                    className="grid grid-cols-[8rem_minmax(0,1fr)] gap-3"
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
        ) : null}
      </div>

      <details className="group mt-4">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-sm text-ink-soft transition-colors marker:hidden hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terra">
          Inspect all {decision.checks.length} checks
          <span
            aria-hidden
            className="motion-safe:transition-transform group-open:rotate-45"
          >
            +
          </span>
        </summary>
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
        <p className="mt-3 break-all font-mono text-[11px] leading-relaxed text-ink-quiet">
          evidence hash {decision.evidenceHash}
        </p>
      </details>
    </section>
  );
}
