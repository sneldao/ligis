import type { RetryIntakeView } from "@/lib/retry-trace";
import { TruthStamp, type TruthStampTone } from "./TruthStamp";

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

const VARIANT_COPY = {
  original: "Original invoice",
  duplicate: "Second copy",
  replacement: "Linked replacement",
} as const;

const CHANNEL_COPY: Record<string, string> = {
  api: "API",
  "email-resend": "Resent by email",
};

function intakeText(intake: RetryIntakeView) {
  const time = new Date(intake.receivedAt);
  const hhmm = Number.isNaN(time.getTime())
    ? intake.receivedAt
    : time.toISOString().slice(11, 16);
  return `${CHANNEL_COPY[intake.channel] ?? intake.channel} · ${hhmm} UTC`;
}

/**
 * A square paper invoice built from hairlines, offsets and rotation rather
 * than shadows. It is presentational; interactivity belongs to RetryTab.
 */
export function PayableInvoice({
  supplier,
  orderId,
  invoiceRef,
  amount,
  variant,
  intake,
  stamp,
  stampTone = "ceremony",
  stateNote,
  subdued = false,
  className = "",
}: {
  supplier: string;
  orderId: string;
  invoiceRef: string;
  amount: number;
  variant: keyof typeof VARIANT_COPY;
  intake?: RetryIntakeView;
  stamp?: string;
  stampTone?: TruthStampTone;
  stateNote?: string;
  subdued?: boolean;
  className?: string;
}) {
  return (
    <div className={`relative ${className}`}>
      <div
        aria-hidden
        className="absolute inset-x-2 inset-y-3 translate-x-2 rotate-[0.8deg] border border-rule bg-paper-deep"
      />
      <div
        className={`relative border bg-paper p-5 transition-colors sm:p-6 ${
          subdued ? "border-rule text-ink-quiet" : "border-ink text-ink"
        }`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-rule pb-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-ink-quiet">
              {VARIANT_COPY[variant]}
            </p>
            <p className="mt-2 font-serif text-2xl leading-none text-ink">
              {supplier}
            </p>
          </div>
          <div className="shrink-0 whitespace-nowrap text-right font-mono text-xs tabular text-ink-soft">
            <p>
              <span className="inline-block border-b border-terra/60 pb-1">
                {invoiceRef}
              </span>
            </p>
            <p className="mt-1">
              <span className="inline-block border-b border-terra/60 pb-1">
                {orderId}
              </span>
            </p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-[1fr_auto] items-end gap-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-ink-quiet">
              Amount due
            </p>
            <p className="mt-1 font-sans text-4xl font-semibold tracking-tight text-ink">
              {usd.format(amount)}
            </p>
          </div>
          {stamp ? (
            <div className="rotate-[-5deg] pb-1">
              <TruthStamp label={stamp} tone={stampTone} />
            </div>
          ) : null}
        </div>

        <dl className="mt-6 space-y-2 border-t border-rule pt-4 font-mono text-xs tabular">
          {intake ? (
            <div className="flex justify-between gap-4">
              <dt className="text-ink-quiet">arrived</dt>
              <dd className="text-right text-ink-soft">{intakeText(intake)}</dd>
            </div>
          ) : null}
          <div className="flex justify-between gap-4">
            <dt className="text-ink-quiet">purpose</dt>
            <dd className="text-right text-ink-soft">Market data feed</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-ink-quiet">destination</dt>
            <dd className="text-right text-ink-soft">approved fingerprint</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-ink-quiet">terms</dt>
            <dd className="text-right text-ink-soft">exact amount only</dd>
          </div>
        </dl>

        {stateNote ? (
          <p className="mt-5 border-t border-dashed border-rule pt-3 font-mono text-[11px] uppercase leading-relaxed tracking-[0.12em] text-ink-quiet">
            {stateNote}
          </p>
        ) : null}
      </div>
    </div>
  );
}
