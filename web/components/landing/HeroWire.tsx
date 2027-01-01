"use client";

import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { HeroCtaCounter } from "@/components/landing/HeroCtaCounter";
import { InvoiceArt } from "@/components/landing/InvoiceArt";
import type { InvoiceExample } from "@/lib/invoice-example";

type Step = "pending" | "paid" | "failed" | "replacement";

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

const STATUS: Record<Step, (e: InvoiceExample) => string> = {
  pending: (e) =>
    `Your agent tried to pay ${usd.format(e.amount)}. With no confirmation, Ligis blocked a retry.`,
  paid: () => "The first payment went through. Ligis blocked the duplicate.",
  failed: () => "The first payment failed. Ligis can now recheck the invoice.",
  replacement: () =>
    "The invoice passed. One replacement was sent and is awaiting confirmation.",
};

const PRIMARY: Record<Step, { label: string; next: Step }> = {
  pending: { label: "Check payment status →", next: "paid" },
  paid: { label: "Start over", next: "pending" },
  failed: { label: "Recheck and retry →", next: "replacement" },
  replacement: { label: "Start over", next: "pending" },
};

const SECONDARY: Partial<Record<Step, { label: string; next: Step }>> = {
  pending: { label: "What if it failed?", next: "failed" },
  paid: { label: "What if it failed?", next: "failed" },
  failed: { label: "Reset", next: "pending" },
};

export function HeroWire({ example: e }: { example: InvoiceExample }) {
  const [step, setStep] = useState<Step>("pending");
  const totals =
    step === "pending"
      ? e.pending
      : step === "paid"
        ? e.reviewed
        : step === "failed"
          ? e.failed
          : e.replacement;
  const primary = PRIMARY[step];
  const secondary = SECONDARY[step];
  const history = [
    ["Original authorized", e.pending.first],
    ["Confirmation missing", "—"],
    ["Retry blocked", e.pending.retry],
    ...(step === "paid"
      ? [
          ["Original paid", e.checked.state],
          ["Duplicate blocked", e.reviewed.verdict],
        ]
      : []),
    ...(step === "failed" || step === "replacement"
      ? [
          ["Original failed", e.failed.state],
          ["Budget released", "—"],
        ]
      : []),
    ...(step === "replacement"
      ? [
          ["Fresh checks", e.replacement.verdict],
          ["Replacement sent", "Pending"],
        ]
      : []),
  ];

  return (
    <article
      aria-label="Invoice retry example"
      className="landing-cascade mx-auto grid max-w-6xl items-center gap-x-10 gap-y-4 px-5 pb-10 pt-24 text-fog sm:px-8 sm:pb-16 sm:pt-32 lg:grid-cols-[1fr_1.08fr] lg:gap-y-6 lg:pt-36 lg:pb-20"
    >
      <p className="sr-only">
        {e.supplier} · {e.invoiceRef} · {e.orderId}
      </p>
      <div className="lg:self-end">
        <p
          className="font-mono text-[11px] uppercase tracking-[0.14em] text-fog-quiet"
          style={{ ["--cascade-step" as string]: 0 }}
        >
          Simulation · No money moves
        </p>
        <h1
          id="hero-title"
          className="mt-4 text-balance font-sans text-[clamp(2.5rem,7vw,4.75rem)] font-medium leading-[1.00] tracking-tight lg:text-[clamp(3.5rem,5.1vw,4rem)]"
          style={{ ["--cascade-step" as string]: 1 }}
        >
          Should your agent{" "}
          <em className="whitespace-nowrap font-serif font-normal text-terra-soft">
            pay twice?
          </em>
        </h1>
      </div>

      <div
        className="mx-auto w-full max-w-[23rem] lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:max-w-none lg:self-start"
        style={{ ["--cascade-step" as string]: 1 } as CSSProperties}
      >
        <InvoiceArt
          step={step}
          amount={usd.format(e.amount)}
          supplier={e.supplier}
          invoice={e.invoiceRef}
        />
      </div>

      <div
        className="min-w-0 lg:self-start"
        style={{ ["--cascade-step" as string]: 2 } as CSSProperties}
      >
        <div role="status" aria-atomic="true">
          <p
            key={step}
            className="verdict-settle max-w-[25rem] text-lg leading-snug text-fog/90 sm:text-xl"
          >
            {STATUS[step](e)}
          </p>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1">
          <button
            type="button"
            onClick={() => setStep(primary.next)}
            className="inline-flex min-h-11 w-full items-center justify-center bg-fog px-5 font-sans text-base font-medium text-night transition-colors hover:bg-fog-quiet focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fog sm:w-auto"
          >
            {primary.label}
          </button>
          {secondary ? (
            <button
              type="button"
              onClick={() => setStep(secondary.next)}
              className="inline-flex min-h-11 w-full items-center justify-center font-sans text-base font-medium text-fog-quiet underline decoration-night-rule decoration-1 underline-offset-4 transition-colors hover:text-fog focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fog sm:w-auto"
            >
              {secondary.label}
            </button>
          ) : null}
        </div>

        <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.14em] text-fog-quiet">
          <Link
            href="/parano1d"
            className="inline-flex min-h-11 items-center text-fog underline decoration-terra decoration-2 underline-offset-8 transition-colors hover:text-terra-soft"
          >
            Try the INV-42 retry desk →
          </Link>
        </p>

        <details className="group mt-5 max-w-[25rem] border-t border-night-rule">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between font-sans text-base font-medium text-fog-quiet transition-colors marker:hidden hover:text-fog">
            Payment history
            <span
              aria-hidden
              className="motion-safe:transition-transform group-open:rotate-45"
            >
              +
            </span>
          </summary>
          <div className="pb-4">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-fog-quiet">
              {e.orderId} · {e.invoiceRef}
            </p>
            <ul className="mt-3">
              {history.map(([label, value]) => (
                <li
                  key={label}
                  className="flex items-baseline justify-between gap-4 border-b border-night-rule py-2 last:border-b-0"
                >
                  <span className="font-mono text-xs text-fog-quiet">
                    {label}
                  </span>
                  <span className="font-mono text-xs text-fog">{value}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 font-mono text-[11px] uppercase tracking-[0.14em] text-fog-quiet">
              <span className="tabular text-fog">{totals.submissions}</span>{" "}
              {totals.submissions === 1 ? "submission" : "submissions"} ·{" "}
              <span className="tabular text-fog">
                {usd.format(totals.committed)}
              </span>{" "}
              committed
            </p>
            <p className="mt-3">
              <HeroCtaCounter
                bucket="hero:proofs"
                href="/proofs#procurement"
                className="inline-flex min-h-11 items-center font-sans text-base font-medium text-fog underline decoration-terra decoration-2 underline-offset-8 transition-colors hover:text-terra-soft"
              >
                Inspect the evidence →
              </HeroCtaCounter>
            </p>
          </div>
        </details>
      </div>
    </article>
  );
}
