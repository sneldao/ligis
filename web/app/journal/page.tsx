import Link from "next/link";
import { JournalArt } from "./JournalArt";

export const metadata = {
  title: "Journal",
  description: "Illustrated field notes on how payment agents make decisions.",
  alternates: { canonical: "/journal" },
};

export default function JournalPage() {
  return (
    <main className="route-shell max-w-5xl">
      <div className="field-texture" aria-hidden />
      <div className="field-fog" aria-hidden />
      <header className="route-header text-xs">
        <Link href="/" className="eyebrow hover:text-terra">
          Ligis · Home
        </Link>
        <span className="eyebrow">Field notes</span>
      </header>
      <h1 className="mt-6 font-serif text-6xl tracking-tight sm:text-8xl">
        The <em className="text-terra">Journal</em>
      </h1>
      <p className="mt-4 max-w-md text-lg text-ink-soft">
        Illustrated field notes on how payment agents make decisions.
      </p>
      <Link
        href="/journal/paid-on-monday"
        className="group mt-10 grid items-center gap-6 border-y border-rule py-8 focus-visible:outline-terra md:grid-cols-2 md:gap-12"
      >
        <JournalArt />
        <div>
          <p className="eyebrow">No. 01 · December 2026</p>
          <h2 className="mt-4 text-balance font-serif text-4xl leading-tight sm:text-5xl">
            Paid on Monday. <em className="text-terra">Failed on Friday.</em>
          </h2>
          <p className="mt-4 max-w-sm text-lg leading-snug text-ink-soft">
            The supplier wants another $1,200. What would you tell them?
          </p>
          <span className="mt-6 inline-block underline decoration-rule underline-offset-4 group-hover:decoration-terra">
            Read the story →
          </span>
        </div>
      </Link>
      <footer className="route-footer mt-20 flex flex-wrap items-baseline gap-x-8 gap-y-3 text-xs text-ink-quiet sm:mt-32">
        <Link
          href="/"
          className="text-ink-soft underline decoration-rule decoration-1 underline-offset-4 transition-colors hover:text-ink hover:decoration-terra"
        >
          ← Home
        </Link>
        <Link
          href="/scenarios"
          className="text-ink-soft underline decoration-rule decoration-1 underline-offset-4 transition-colors hover:text-ink hover:decoration-terra"
        >
          Payment scenarios →
        </Link>
      </footer>
    </main>
  );
}
