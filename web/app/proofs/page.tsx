import Link from "next/link";
import type { Metadata } from "next";
import { Disclosure } from "@/components/Disclosure";
import { Spot } from "@/components/Spot";

export const metadata: Metadata = {
  title: "Evidence",
  description:
    "Inspect the invoice retry example, credential lookup and payment policy checks.",
};

/**
 * `/proofs` — the evidence bench. Three artifacts a skeptic can verify in
 * under five minutes, then the honest ledger of what does not work. The
 * ledger is not a confession booth; it is the artifact that makes the other
 * three believable. Mirrors docs/proofs.md — when one moves, the other moves.
 */

const BENCH = [
  {
    id: "procurement",
    name: "Invoice retry",
    claim:
      "A missing confirmation blocks a second payment. Only a confirmed failure allows a fresh attempt.",
    freshness: "Real controller, simulated payment provider. No money moves.",
    href: "https://github.com/sneldao/ligis/blob/main/packages/procurement/test/procurement.test.ts#L239-L303",
    action: "Read the retry test",
    replay: true,
  },
  {
    id: "gate",
    name: "Credential lookup",
    claim: "Look up a wallet’s permission without authorizing a payment.",
    freshness: "Live registry read.",
    href: "/gate",
    action: "Try it",
    replay: false,
  },
  {
    id: "intent",
    name: "Payment policy",
    claim:
      "Compare a request with the terms you supply. Skipped checks are listed.",
    freshness: "No invoice history is checked and no money moves.",
    href: "/gate?mode=payment",
    action: "See it in a decision",
    replay: false,
  },
] as const;

const LEDGER = [
  {
    what: "The gated-vault demo",
    state:
      "Broken at the protocol level — the pre-2.x Odra build cannot receive value on the Casper 2.x runtime. It never verifiably completed end-to-end, and its old success artifact was withdrawn. Repair path documented, not scheduled.",
  },
  {
    what: "The x402 server",
    state:
      "Runs nowhere. There is no hosted instance for a merchant to integrate against — dev-local only. Making the gate reachable is on the consolidation roadmap.",
  },
  {
    what: "GenLayer, Zcash, arena surfaces",
    state:
      "Frozen. Their venues closed in 2026 without wins. The surfaces still render, but they are not maintained evidence and are absent from this bench.",
  },
  {
    what: "Monad and Pharos demo artifacts",
    state:
      "The smoke fixtures pass live, but the demo scripts' recorded runs are months stale. Not citation-grade until re-run.",
  },
] as const;

const HISTORY = [
  {
    venue: "The Agent Arena (Vultr)",
    outcome:
      "Prompt-injected $60k payment stopped live by two intent judges — never reached the wire.",
    href: "/arena",
  },
  {
    venue: "GenLayer Agent Tank",
    outcome:
      "JobEscrow lifecycle with the gate approving the parties first. Venue closed, no win.",
    href: "/genlayer",
  },
  {
    venue: "Metropolis (Monad)",
    outcome:
      "Live gate against Envio's full history; the revoked fixture was the demo. Venue closed, no win.",
    href: "/field?chain=monad-testnet",
  },
  {
    venue: "Zecathon",
    outcome:
      "Zero-knowledge credential presentation for shielded payees. Venue closed, no win.",
    href: "/zcash",
  },
  {
    venue: "CROO Agent Store",
    outcome:
      "Provider selling the spend decision itself — still live, still serving.",
    href: "/croo",
  },
] as const;

export default function ProofsPage() {
  return (
    <main className="route-shell max-w-3xl">
      <div className="field-texture" aria-hidden />
      <div className="field-fog" aria-hidden />
      <header className="route-header text-xs">
        <p className="eyebrow">Ligis · Evidence</p>
      </header>

      <div className="mt-12 flex items-center justify-between gap-3 sm:gap-8">
        <h1 className="text-balance font-sans text-4xl font-medium leading-[1.05] tracking-tight text-ink sm:text-5xl">
          What did Ligis{" "}
          <em className="font-serif font-normal text-terra">check?</em>
        </h1>
        <Spot kind="terms" className="w-20 shrink-0 sm:w-36" />
      </div>

      <ol className="mt-12 flex flex-col gap-10">
        {BENCH.map((b) => (
          <li
            key={b.name}
            id={b.id}
            className="flex scroll-mt-28 flex-col gap-2"
          >
            <p className="font-serif text-2xl leading-snug text-ink">
              {b.name}
            </p>
            <p className="max-w-xl font-serif text-base leading-relaxed text-ink-soft">
              {b.claim}
            </p>
            <p className="font-mono text-[11px] leading-relaxed break-words text-ink-quiet">
              {b.freshness}
            </p>
            {b.replay ? (
              <>
                <p className="flex flex-wrap items-baseline gap-x-6 text-sm">
                  <Link
                    href="/#invoice-example"
                    className="inline-flex min-h-11 items-center font-mono text-xs uppercase tracking-[0.14em] text-ink underline decoration-terra decoration-2 underline-offset-8 hover:decoration-terra"
                  >
                    Replay the invoice →
                  </Link>
                  <Link
                    href="/scenarios"
                    className="inline-flex min-h-11 items-center font-mono text-xs uppercase tracking-[0.14em] text-ink-soft underline decoration-rule decoration-1 underline-offset-8 hover:text-ink hover:decoration-terra"
                  >
                    Try more scenarios →
                  </Link>
                </p>
                <details className="group mt-2">
                  <summary className="inline-flex min-h-11 cursor-pointer list-none items-center font-mono text-[11px] uppercase tracking-[0.14em] text-ink-soft marker:hidden hover:text-ink">
                    <span className="group-open:hidden">
                      Inspect the tests +
                    </span>
                    <span className="hidden group-open:inline">
                      Hide the tests −
                    </span>
                  </summary>
                  <div className="mt-3 space-y-3">
                    <p className="font-serif text-sm leading-relaxed text-ink-soft">
                      After{" "}
                      <code className="font-mono not-italic">pnpm install</code>
                      :
                    </p>
                    <pre
                      tabIndex={0}
                      aria-label="Run the controller tests"
                      className="overflow-x-auto whitespace-pre-wrap break-all bg-paper-deep px-4 py-3 font-mono text-[11px] leading-relaxed text-ink"
                    >
                      node --import tsx --test
                      packages/procurement/test/procurement.test.ts
                    </pre>
                    {b.href ? (
                      <p className="text-sm">
                        <Link
                          href={b.href}
                          className="text-ink underline decoration-rule decoration-1 underline-offset-4 hover:decoration-terra"
                        >
                          {b.action}
                        </Link>
                      </p>
                    ) : null}
                  </div>
                </details>
              </>
            ) : b.href ? (
              <p className="text-sm">
                <Link
                  href={b.href}
                  className="text-ink underline decoration-rule decoration-1 underline-offset-4 hover:decoration-terra"
                >
                  {b.action}
                </Link>
              </p>
            ) : null}
          </li>
        ))}
      </ol>

      <div className="mt-16 pb-8">
        <Disclosure name="evidence" title="Known limitations">
          <ol className="flex flex-col gap-8">
            {LEDGER.map((l) => (
              <li key={l.what} className="flex flex-col gap-1.5">
                <p className="font-mono text-sm tabular text-loss">{l.what}</p>
                <p className="font-serif text-base leading-relaxed text-ink-soft">
                  {l.state}
                </p>
              </li>
            ))}
          </ol>
        </Disclosure>

        <Disclosure name="evidence" title="Project history">
          <ol className="flex flex-col gap-8">
            {HISTORY.map((p) => (
              <li key={p.venue} className="flex flex-col gap-1.5">
                <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-ink-quiet">
                  {p.venue}
                </p>
                <p className="font-serif text-base leading-relaxed text-ink-soft">
                  {p.outcome}
                </p>
                <p className="text-sm">
                  <Link
                    href={p.href}
                    className="text-ink-quiet underline decoration-rule decoration-1 underline-offset-4 hover:text-ink hover:decoration-terra"
                  >
                    See the surface
                  </Link>
                </p>
              </li>
            ))}
          </ol>
        </Disclosure>
      </div>
    </main>
  );
}
