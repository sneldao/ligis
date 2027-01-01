export type AttemptLedgerEntry = {
  id: string;
  label: string;
  state: string;
  detail?: string;
  tone?: "neutral" | "progress" | "good" | "loss" | "ceremony";
};

const TONES = {
  neutral: "text-ink-soft",
  progress: "text-progress",
  good: "text-good",
  loss: "text-loss",
  ceremony: "text-terra",
} as const;

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

/** The memory surface: attempts, decisions and totals stay visible together. */
export function AttemptLedger({
  entries,
  submissions,
  committed,
}: {
  entries: AttemptLedgerEntry[];
  submissions: number;
  committed: number;
}) {
  return (
    <section aria-labelledby="attempt-ledger-title" className="min-w-0">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h2
          id="attempt-ledger-title"
          className="font-mono text-[11px] uppercase tracking-[0.16em] text-ink-quiet"
        >
          Attempt ledger
        </h2>
        <p className="font-mono text-xs tabular text-ink">
          {submissions} {submissions === 1 ? "submission" : "submissions"} ·{" "}
          {usd.format(committed)} committed
        </p>
      </div>
      <ol className="mt-4 border-t border-rule">
        {entries.length === 0 ? (
          <li className="border-b border-rule py-4 text-sm text-ink-quiet">
            No payment attempt yet.
          </li>
        ) : (
          entries.map((entry, index) => (
            <li
              key={entry.id}
              className="grid grid-cols-[2rem_minmax(0,1fr)_auto] gap-x-4 border-b border-rule py-3"
            >
              <span className="font-mono text-xs tabular text-ink-quiet">
                {String(index + 1).padStart(2, "0")}
              </span>
              <span className="min-w-0">
                <span className="block text-sm leading-snug text-ink">
                  {entry.label}
                </span>
                {entry.detail ? (
                  <span className="mt-1 block break-words font-mono text-[11px] leading-relaxed text-ink-quiet">
                    {entry.detail}
                  </span>
                ) : null}
              </span>
              <span
                className={`font-mono text-xs uppercase tracking-[0.12em] ${TONES[entry.tone ?? "neutral"]}`}
              >
                {entry.state}
              </span>
            </li>
          ))
        )}
      </ol>
      <p className="mt-3 font-mono text-[11px] uppercase leading-relaxed tracking-[0.12em] text-ink-quiet">
        Controller replay · simulated rail · no money moves
      </p>
    </section>
  );
}
