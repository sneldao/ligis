import Link from "next/link";
import type { Metadata } from "next";
import { Rule } from "@/components/Rule";
import { PersonalAgentsBench } from "@/components/PersonalAgentsBench";
import { runPersonalAgentsSummary } from "@/lib/personal-agents-run";

export const metadata: Metadata = {
  title: "Personal Agents — Ligis",
  description:
    "Trusted Completion for household chores: an agent that pays, cancels and disputes only after every standing rule is proven — in code, in a real browser.",
};

export const dynamic = "force-dynamic";

export default async function PersonalAgentsPage() {
  const summary = await runPersonalAgentsSummary();
  return (
    <main className="route-shell max-w-4xl">
      <div className="field-texture" aria-hidden />
      <div className="field-fog" aria-hidden />
      <header className="route-header text-xs">
        <p className="eyebrow">Ligis · Personal Agents</p>
        <Link
          href="/"
          className="text-sm text-ink-soft underline decoration-rule decoration-1 underline-offset-4 hover:text-ink hover:decoration-terra"
        >
          ← Home
        </Link>
      </header>

      <section className="mt-12">
        <h1 className="display text-4xl leading-[1.05] text-ink sm:text-5xl">
          Finishing the chore is not enough. Prove every rule before the click.
        </h1>
        <p className="mt-5 max-w-xl font-serif text-lg italic leading-relaxed text-ink-soft">
          A spend cap completes a task. A standing rule makes it trustworthy.
          Below: seventeen household and trust-boundary scenarios through a
          naive agent and through the Ligis gate — then a live browser payment
          you can replay yourself.
        </p>
        <p className="mt-6 font-mono text-[11px] uppercase tracking-[0.16em] text-ink-quiet">
          Verified live · Notte · Smol Cloud · TraceRoot · Primitive · Nebius
        </p>
      </section>

      <Rule className="mt-12" />
      <div className="mt-12">
        <PersonalAgentsBench initial={summary} />
      </div>
    </main>
  );
}
