"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { Snippet } from "@/components/Snippet";
import { Spot } from "@/components/Spot";
import { VerifyDemo } from "@/components/VerifyDemo";
import { DEMO_GATE_SAMPLES } from "@/lib/demo-subjects";
import { getSituation } from "@/lib/situations";

const SUMMARY =
  "flex min-h-[5.5rem] cursor-pointer list-none items-center gap-4 py-4 marker:hidden sm:min-h-[7rem] sm:gap-6";
const LABEL =
  "min-w-0 flex-1 font-serif text-xl leading-snug text-ink sm:text-3xl";

/**
 * The home action index — three task rows on paper. One disclosure open at
 * a time (native `details[name]`); no intro text while closed.
 */
export function LandingGate({
  capabilities,
  defaultSubject,
  chainId,
  paymentHref,
}: {
  capabilities: { id: string; label: string }[];
  defaultSubject: string;
  /** Scope the payee read when ?chain= is present; omitted resolves everywhere. */
  chainId?: string;
  paymentHref: string;
}) {
  const searchParams = useSearchParams();
  const situation = getSituation(searchParams?.get("situation") ?? undefined);
  const subjectParam = searchParams?.get("subject") ?? undefined;
  const payeeRef = useRef<HTMLDetailsElement>(null);

  // Deep links: #gate / #verify / #developers open the matching row; an
  // explicit fragment wins over the situation preselect.
  useEffect(() => {
    if ((situation || subjectParam) && payeeRef.current)
      payeeRef.current.open = true;
    const open = () => {
      if (location.hash === "#developers") {
        const el = document.getElementById("developers");
        if (el instanceof HTMLDetailsElement) el.open = true;
        return;
      }
      if (
        (location.hash === "#gate" || location.hash === "#verify") &&
        payeeRef.current
      )
        payeeRef.current.open = true;
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, [situation, subjectParam]);

  const sample = DEMO_GATE_SAMPLES["monad-testnet"][0]!;
  const curl = `curl -X POST https://ligis.vercel.app/api/gate \\
  -H 'content-type: application/json' \\
  -d '{
    "payee":      "${sample.subject}",
    "amountUsd":  1200,
    "purpose":    "Market data feed",
    "capability": "${sample.capability}"
  }'`;

  return (
    <section
      aria-label="Payment tools"
      className="mx-auto max-w-5xl px-5 py-10 sm:px-8 sm:py-14"
    >
      <details
        name="tools"
        id="gate"
        ref={payeeRef}
        className="group scroll-mt-24 border-t border-rule"
      >
        <summary className={SUMMARY}>
          <Spot kind="payee" />
          <span className={LABEL}>Check a payee</span>
          <span
            aria-hidden
            className="shrink-0 text-2xl text-ink-quiet motion-safe:transition-transform group-open:rotate-45"
          >
            +
          </span>
        </summary>
        <div id="verify" className="scroll-mt-24 pb-10 pl-0 sm:pl-30">
          <p className="mb-6 max-w-prose font-serif text-base leading-relaxed text-ink-soft">
            Checks a wallet&rsquo;s permission. It doesn&rsquo;t approve a
            payment.
          </p>
          <VerifyDemo
            key={JSON.stringify([chainId, subjectParam, situation?.capability])}
            capabilities={capabilities}
            defaultSubject={defaultSubject}
            initialSubject={subjectParam ?? defaultSubject}
            defaultCapability={situation?.capability}
            chainId={chainId}
          />
        </div>
      </details>

      <Link
        href={paymentHref}
        className={`${SUMMARY} border-t border-rule no-underline`}
      >
        <Spot kind="terms" />
        <span className={LABEL}>Check amount and purpose</span>
        <span aria-hidden className="shrink-0 text-2xl text-ink-quiet">
          →
        </span>
      </Link>

      <details
        name="tools"
        id="developers"
        className="group scroll-mt-24 border-y border-rule"
      >
        <summary className={SUMMARY}>
          <Spot kind="code" />
          <span className={LABEL}>For developers</span>
          <span
            aria-hidden
            className="shrink-0 text-2xl text-ink-quiet motion-safe:transition-transform group-open:rotate-45"
          >
            +
          </span>
        </summary>
        <div className="pb-10 pl-0 sm:pl-30">
          <p className="mb-6 max-w-prose font-serif text-base leading-relaxed text-ink-soft">
            Check a proposed payment without sending it.
          </p>
          <Snippet code={curl} lang="curl" />
          <nav
            aria-label="Developer destinations"
            className="mt-6 flex flex-wrap gap-x-6 gap-y-3 font-mono text-[11px] uppercase tracking-[0.14em]"
          >
            {(
              [
                ["/compose", "Integration guide"],
                ["/embed", "Credential badge"],
                ["/vouch", "Issue credentials"],
                ["/gate#situations", "Examples"],
                ["/passkey", "Passkey"],
                ["/croo", "CROO"],
              ] as const
            ).map(([href, label]) => (
              <Link
                key={href}
                href={href}
                className="inline-flex min-h-11 items-center text-ink underline decoration-rule decoration-1 underline-offset-4 hover:decoration-terra"
              >
                {label}
              </Link>
            ))}
          </nav>
          <p className="mt-5 max-w-prose font-serif text-xs italic leading-relaxed text-ink-quiet">
            Privacy: only aggregate counters — no payee, amount, IP or user
            agent is recorded.
          </p>
        </div>
      </details>
    </section>
  );
}
