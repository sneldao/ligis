"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { Replay, Scenario } from "@/lib/payment-scenarios";
import { copyToClipboard } from "@/lib/clipboard";
import { Disclosure } from "@/components/Disclosure";
import { ScenarioArt } from "@/components/ScenarioArt";
import { Snippet } from "@/components/Snippet";

const usd = (n: number) =>
  n.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });

export function ScenarioPlay({
  scenario: s,
  replay,
  nextSlug,
}: {
  scenario: Scenario;
  replay: Replay;
  nextSlug: string;
}) {
  const [choice, setChoice] = useState<0 | 1 | null>(null);
  const answered = choice !== null;
  const [copy, setCopy] = useState<"idle" | "ok" | "error">("idle");
  const first = useRef<HTMLButtonElement>(null);
  const result = useRef<HTMLHeadingElement>(null);
  const policy = s.incident.kind === "policy";
  const displayDecision =
    s.slug === "timeout" && replay.decision === "STOP"
      ? "WAIT — original unresolved"
      : replay.decision;
  const price = s.incident.kind === "price" ? s.incident.requestedUsd : 1200;
  const link = "/scenarios/" + s.slug;
  const split = s.title.lastIndexOf(" ");
  const [fallback, setFallback] = useState("");

  useEffect(() => {
    const heading = result.current;
    if (choice === null || !heading) return;
    heading.focus({ preventScroll: true });
    if (
      (heading.parentElement?.getBoundingClientRect().bottom ?? 0) >
        window.innerHeight ||
      heading.getBoundingClientRect().top < 84
    )
      heading.scrollIntoView({ block: "center", behavior: "instant" });
  }, [choice]);

  const retry = () => {
    setChoice(null);
    requestAnimationFrame(() => first.current?.focus());
  };

  const copyLink = async () => {
    const url = new URL(link, window.location.origin).href;
    const ok = await copyToClipboard(url);
    setFallback(ok ? "" : url);
    setCopy(ok ? "ok" : "error");
  };

  return (
    <div className="mt-6 grid grid-cols-1 gap-y-8 sm:mt-10 sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-x-10">
      <div className="min-w-0">
        <p className="eyebrow">{replay.mode} · No money moves</p>
        <h1 className="mt-4 text-balance font-sans text-3xl font-medium leading-[1.05] tracking-tight text-ink min-[390px]:text-4xl sm:text-5xl">
          {s.title.slice(0, split)}{" "}
          <em className="font-serif font-normal text-terra">
            {s.title.slice(split + 1)}
          </em>
        </h1>
        <ScenarioArt
          kind={s.incident.kind}
          slug={s.slug}
          className="mx-auto mt-6 max-h-32 w-full sm:hidden"
        />
        <p className="mt-5 max-w-md text-lg leading-snug text-ink-soft">
          {s.story}
        </p>
        <p className="mt-3 font-mono text-xs tabular text-ink-quiet">
          Simulated · Northwind Data · INV-42 · {usd(price)}
        </p>

        {!answered ? (
          <fieldset className="mt-8">
            <legend className="font-serif text-xl italic text-ink">
              What would you do?
            </legend>
            <div className="mt-4 space-y-3">
              {s.choices.map((label, i) => (
                <button
                  key={label}
                  ref={i === 0 ? first : undefined}
                  type="button"
                  onClick={() => setChoice(i as 0 | 1)}
                  className="flex min-h-12 w-full min-w-0 items-baseline gap-4 border border-rule bg-transparent px-4 py-3 text-left text-base text-ink transition-colors hover:border-ink hover:text-terra focus-visible:outline-terra"
                >
                  <span className="font-mono text-xs uppercase tracking-[0.16em] text-ink-quiet">
                    {i === 0 ? "A" : "B"}
                  </span>
                  <span className="min-w-0 flex-1">{label}</span>
                  <span aria-hidden>→</span>
                </button>
              ))}
            </div>
          </fieldset>
        ) : (
          <div className="mt-8" aria-live="polite">
            <p className="font-mono text-xs uppercase tracking-[0.14em] text-ink-quiet">
              You chose: {s.choices[choice]}
            </p>
            <h2
              ref={result}
              tabIndex={-1}
              className="verdict-settle mt-3 scroll-mt-24 font-serif text-2xl italic leading-snug text-ink outline-none sm:text-3xl"
            >
              {policy ? "Ligis suggests: " : "Ligis: "}
              <span className="text-terra">{s.choices[s.recommended]}</span>
            </h2>
            <p className="mt-4 max-w-md text-base leading-snug text-ink">
              {s.why}
            </p>
            <p className="mt-2 max-w-md text-sm leading-snug text-ink-soft">
              {s.nextStep}
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={retry}
                className="inline-flex min-h-11 items-center border border-rule px-4 text-sm text-ink transition-colors hover:border-ink hover:text-terra focus-visible:outline-terra"
              >
                Try again
              </button>
              <Link
                href={"/scenarios/" + nextSlug}
                className="inline-flex min-h-11 items-center text-sm text-terra underline decoration-terra/40 decoration-1 underline-offset-4 transition-colors hover:decoration-terra"
              >
                Next scenario →
              </Link>
            </div>
          </div>
        )}
      </div>

      <ScenarioArt
        kind={s.incident.kind}
        slug={s.slug}
        className="verdict-settle hidden w-44 shrink-0 self-start sm:block md:w-64 lg:w-80"
      />

      {answered ? (
        <div className="min-w-0 sm:col-span-2">
          <Disclosure name="scenario" title="See the evidence">
            <dl className="max-w-md space-y-2 pb-2">
              {s.facts.map(([k, v]) => (
                <div
                  key={k}
                  className="grid grid-cols-1 gap-y-0.5 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-x-6"
                >
                  <dt className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-quiet">
                    {k}
                  </dt>
                  <dd className="text-sm text-ink">{v}</dd>
                </div>
              ))}
            </dl>
            {policy ? (
              <>
                <p className="mt-4 max-w-md font-serif text-sm italic leading-relaxed text-ink-quiet">
                  Proposed rule only. No bank connection or transfer. This is an
                  independent example, not a test of the provider.
                </p>
                {s.source ? (
                  <p className="mt-3 text-sm">
                    <a
                      href={s.source.href}
                      target="_blank"
                      rel="noreferrer"
                      className="text-ink-soft underline decoration-rule decoration-1 underline-offset-4 transition-colors hover:text-ink hover:decoration-terra"
                    >
                      {s.source.label} ↗
                    </a>
                  </p>
                ) : null}
              </>
            ) : (
              <>
                <p className="mt-4 max-w-md font-serif text-sm italic leading-relaxed text-ink-quiet">
                  In-memory ledger and simulated provider. Same order and
                  invoice reference.
                </p>
                <dl className="mt-4 max-w-md space-y-2">
                  <div className="grid grid-cols-1 gap-y-0.5 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-x-6">
                    <dt className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-quiet">
                      Decision
                    </dt>
                    <dd className="font-mono text-sm tabular text-ink">
                      {displayDecision}
                    </dd>
                  </div>
                  <div className="grid grid-cols-1 gap-y-0.5 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-x-6">
                    <dt className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-quiet">
                      Submissions
                    </dt>
                    <dd className="font-mono text-sm tabular text-ink">
                      {replay.submissions}
                    </dd>
                  </div>
                  <div className="grid grid-cols-1 gap-y-0.5 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-x-6">
                    <dt className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-quiet">
                      Committed
                    </dt>
                    <dd className="font-mono text-sm tabular text-ink">
                      {replay.committedUsd === null
                        ? "—"
                        : usd(replay.committedUsd)}
                    </dd>
                  </div>
                </dl>
              </>
            )}
          </Disclosure>
          <Disclosure name="scenario" title="Reuse this test">
            <p className="mb-4 text-sm">
              <a
                download={s.slug + ".json"}
                href={
                  "data:application/json;charset=utf-8," +
                  encodeURIComponent(
                    JSON.stringify({ scenario: s, expected: replay }, null, 2),
                  )
                }
                className="text-ink-soft underline decoration-rule decoration-1 underline-offset-4 transition-colors hover:text-ink hover:decoration-terra"
              >
                Download case (JSON)
              </a>
            </p>
            <p className="mb-4 max-w-md font-serif text-sm leading-relaxed text-ink-soft">
              Run it from a{" "}
              <a
                href="https://github.com/sneldao/ligis"
                target="_blank"
                rel="noreferrer"
                className="text-ink underline decoration-rule decoration-1 underline-offset-4 transition-colors hover:decoration-terra"
              >
                Ligis checkout
              </a>{" "}
              with Node 22 and pnpm 10.
            </p>
            <Snippet
              lang="shell"
              code={`pnpm install --frozen-lockfile\npnpm --filter @ligis/procurement build\npnpm --dir web exec node --conditions=react-server --import tsx --test --test-name-pattern='^${s.slug}$' test/payment-scenarios.test.ts`}
            />
          </Disclosure>
        </div>
      ) : null}

      <footer className="sm:col-span-2">
        <button
          type="button"
          onClick={copyLink}
          className="inline-flex min-h-11 items-center text-sm text-ink-soft underline decoration-rule decoration-1 underline-offset-4 transition-colors hover:text-ink hover:decoration-terra focus-visible:outline-terra"
        >
          Copy scenario link
        </button>
        <span
          role="status"
          className={`ml-3 font-mono text-xs tabular text-ink-quiet ${copy === "error" ? "select-all break-all" : ""}`}
        >
          {copy === "ok" ? "Link copied" : copy === "error" ? fallback : ""}
        </span>
      </footer>
    </div>
  );
}
