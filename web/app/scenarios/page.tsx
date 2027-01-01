import Link from "next/link";
import { scenarios } from "@/lib/payment-scenarios";
import { ScenarioArt } from "@/components/ScenarioArt";
import { TaskHeading } from "@/components/TaskHeading";

export const metadata = {
  title: "Can you pay INV-42 twice?",
  description:
    "Try duplicate, timeout, changed-destination and concurrent-agent payment attacks. No wallet, no real transfers.",
};

export default function ScenariosPage() {
  const group = (policy: boolean) =>
    scenarios.filter((s) => (s.incident.kind === "policy") === policy);

  return (
    <main className="route-shell max-w-3xl">
      <div className="field-texture" aria-hidden />
      <div className="field-fog" aria-hidden />
      <header className="route-header text-xs">
        <p className="eyebrow">Ligis · Payment scenarios</p>
      </header>
      <TaskHeading
        lead="Can you break"
        accent="the bookkeeper?"
        kind="terms"
        description="Pick an attack. Make a call, then compare it with Ligis payment memory. No money moves."
      />
      {(["Proposed policies", "Controller replays"] as const).map(
        (heading, i) => (
          <section key={heading} className="mt-12 sm:mt-16">
            <h2 className="eyebrow">{heading}</h2>
            <ul className="mt-2">
              {group(i === 0).map((s) => {
                const n = scenarios.indexOf(s) + 1;
                return (
                  <li key={s.slug}>
                    <Link
                      href={"/scenarios/" + s.slug}
                      className="flex min-h-16 items-center gap-4 border-t border-rule py-3 text-ink transition-colors hover:text-terra focus-visible:outline-terra"
                    >
                      <span className="w-7 shrink-0 font-mono text-xs tabular text-ink-quiet">
                        {String(n).padStart(2, "0")}
                      </span>
                      <ScenarioArt
                        kind={s.incident.kind}
                        slug={s.slug}
                        className="w-14 shrink-0 sm:w-20"
                      />
                      <span className="min-w-0 flex-1 font-serif text-lg leading-snug sm:text-xl">
                        {s.title}
                      </span>
                      <span aria-hidden>→</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ),
      )}
      <footer className="route-footer mt-20 flex flex-wrap items-baseline gap-x-8 gap-y-3 text-xs text-ink-quiet sm:mt-32">
        <Link
          href="/"
          className="text-ink-soft underline decoration-rule decoration-1 underline-offset-4 transition-colors hover:text-ink hover:decoration-terra"
        >
          ← Home
        </Link>
        <Link
          href="/journal"
          className="text-ink-soft underline decoration-rule decoration-1 underline-offset-4 transition-colors hover:text-ink hover:decoration-terra"
        >
          Journal →
        </Link>
        <Link
          href="/parano1d"
          className="text-ink-soft underline decoration-rule decoration-1 underline-offset-4 transition-colors hover:text-ink hover:decoration-terra"
        >
          INV-42 challenge →
        </Link>
        <Link
          href="/proofs"
          className="text-ink-soft underline decoration-rule decoration-1 underline-offset-4 transition-colors hover:text-ink hover:decoration-terra"
        >
          Evidence →
        </Link>
      </footer>
    </main>
  );
}
