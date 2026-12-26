"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SubjectSpecimen } from "@/components/SubjectSpecimen";
import { TaskHeading } from "@/components/TaskHeading";
import { truncateAddress } from "@/lib/format";

type Agent = { address: string; tokenId: string };

/**
 * `/field?view=list` — the accessible directory twin of the map. Same
 * endpoint, no extra reads.
 */
export function PayeeDirectory({
  chainId,
  chainName,
}: {
  chainId: string;
  chainName: string;
}) {
  const [agents, setAgents] = useState<Agent[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    const c = new AbortController();
    fetch(`/api/field/agents?chain=${encodeURIComponent(chainId)}`, {
      signal: c.signal,
    })
      .then(async (r) => {
        if (!r.ok) throw new Error();
        const data = await r.json();
        if (!Array.isArray(data.agents)) throw new Error();
        if (!c.signal.aborted)
          setAgents(
            data.agents.filter((a: { origin?: string }) => a.origin === "live"),
          );
      })
      .catch(() => {
        if (!c.signal.aborted) setFailed(true);
      });
    return () => c.abort();
  }, [chainId]);

  const needle = query.trim().toLowerCase();
  const shown = agents?.filter(
    (a) =>
      a.address.toLowerCase().includes(needle) ||
      `#${a.tokenId}`.includes(needle),
  );

  return (
    <main className="route-shell max-w-3xl">
      <div className="field-texture" aria-hidden />
      <div className="field-fog" aria-hidden />
      <header className="route-header text-xs">
        <p className="eyebrow">Ligis · Directory</p>
        <span className="font-mono tabular text-ink-quiet">
          {chainName.toLowerCase()}
        </span>
      </header>

      <TaskHeading
        lead="Find a"
        accent="payee."
        kind="payee"
        description="Open a profile to see its recorded permissions."
      />

      <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <label
          htmlFor="directory-search"
          className="block min-w-0 flex-1 space-y-2"
        >
          <span className="eyebrow block">Search</span>
          <input
            id="directory-search"
            type="search"
            placeholder="Wallet address or agent number"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoComplete="off"
            spellCheck={false}
            className="block min-h-11 w-full min-w-0 border-0 border-b border-rule bg-transparent pb-2 font-mono text-sm tabular text-ink outline-none transition-colors focus:border-terra"
          />
        </label>
        <Link
          href={`/field?chain=${chainId}`}
          className="inline-flex min-h-11 items-center text-sm text-ink underline decoration-rule underline-offset-4 hover:decoration-terra"
        >
          Explore the map →
        </Link>
      </div>

      <p
        role="status"
        className="mt-6 font-serif text-sm italic text-ink-quiet"
      >
        {failed
          ? "The directory is unavailable. Try again later."
          : agents === null
            ? "Loading profiles…"
            : shown && shown.length === 0
              ? needle
                ? "No matches in this list."
                : "No profiles returned for this network."
              : `${shown?.length ?? 0} ${shown?.length === 1 ? "profile" : "profiles"}`}
      </p>

      {shown && shown.length > 0 ? (
        <ul className="mt-2 border-t border-rule">
          {shown.map((a) => (
            <li key={a.address}>
              <Link
                prefetch={false}
                href={`/agent/${encodeURIComponent(a.address)}?chain=${chainId}`}
                title={a.address}
                className="flex min-h-14 items-center gap-4 border-b border-rule py-3 text-ink transition-colors hover:text-terra"
              >
                <SubjectSpecimen subject={a.address} size="chip" />
                <span className="min-w-0 flex-1">
                  <span className="block font-sans text-base font-medium">
                    Agent #{a.tokenId}
                  </span>
                  <span className="block font-mono text-xs tabular text-ink-quiet">
                    {truncateAddress(a.address, 6, 4)}
                  </span>
                </span>
                <span aria-hidden className="text-xl text-ink-quiet">
                  →
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}

      <footer className="route-footer mt-16 text-xs text-ink-quiet">
        <Link
          href={`/gate?chain=${chainId}`}
          className="text-ink-soft underline decoration-rule decoration-1 underline-offset-4 hover:text-ink hover:decoration-terra"
        >
          Check a wallet →
        </Link>
      </footer>
    </main>
  );
}
