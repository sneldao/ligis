"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";
import Link from "next/link";
import { truncateAddress } from "@/lib/format";
import { chainById } from "@/lib/network";
import { PERMISSION_LABELS } from "@/lib/capabilities-client";
import { getFieldLiveAgents } from "./catalogState";
import { isInteractiveAgent } from "./agentSeed";
import { fieldChainId, setActiveId, useCatalogUi } from "./catalogState";

type HeldCap = { id: string; label: string };

type Snapshot = {
  address: string;
  exists: boolean;
  tokenId: string;
  controller: string | null;
  heldCount: number;
  held: HeldCap[];
  chain?: string;
};

const VERIFY_DEFAULT_CAP = "agent.commerce.escrow";

export function FocusPanel() {
  const ui = useCatalogUi();
  const active = ui.activeId;
  const [response, setSnap] = useState<Snapshot | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const chainSlug = fieldChainId ?? "casper-testnet";
  const chain = chainById(chainSlug);
  const chainQs = `?chain=${encodeURIComponent(chainSlug)}`;

  const catalogAgent = active
    ? getFieldLiveAgents().find(
        (a) => a.address.toLowerCase() === active.toLowerCase(),
      )
    : undefined;
  const knownLive = Boolean(catalogAgent && isInteractiveAgent(catalogAgent));

  useEffect(() => {
    // Drop the previous snapshot before any new read — no stale permission
    // flash while the next profile loads.
    setSnap(null);
    setError(null);
    if (!active || !knownLive) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    fetch(`/api/agent/${encodeURIComponent(active)}${chainQs}`)
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        if (data.error) setError(data.error);
        else setSnap(data);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err.message || "failed to read");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [active, chainQs, knownLive]);

  // Only render a snapshot that still matches the selected address and
  // chain — prevents prior data showing in the frame before the effect.
  const snap =
    knownLive &&
    response?.address.toLowerCase() === active?.toLowerCase() &&
    response?.chain === chainSlug
      ? response
      : null;
  const verifiedCap = snap?.held[0]?.id ?? VERIFY_DEFAULT_CAP;

  return (
    <AnimatePresence>
      {active ? (
        <motion.aside
          key={active}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="pointer-events-auto fixed bottom-6 right-6 top-24 z-30 hidden w-[24rem] flex-col overflow-y-auto bg-paper/95 px-7 py-8 backdrop-blur-md sm:flex"
          style={{ borderLeft: "1px solid var(--color-rule)" }}
        >
          <header className="flex items-baseline justify-between text-xs">
            <p className="eyebrow">Payee profile</p>
            <button
              type="button"
              onClick={() => setActiveId(null)}
              aria-label="Close profile"
              className="inline-flex min-h-11 min-w-11 items-center justify-center font-mono text-[11px] uppercase tracking-[0.14em] text-ink-quiet hover:text-ink"
            >
              ×
            </button>
          </header>

          <p className="mt-4 break-all font-mono text-base tabular text-ink">
            {truncateAddress(active, 6, 4)}
          </p>
          <p className="mt-2 font-serif text-sm leading-relaxed text-ink-soft">
            {!knownLive
              ? "Illustration only. Select a live payee."
              : error
                ? "Could not load this profile."
                : loading || !snap
                  ? "Reading permissions…"
                  : snap.exists
                    ? `${snap.heldCount} permissions on ${chain?.shortName ?? chainSlug}`
                    : "No agent record found."}
          </p>

          {snap?.held && snap.held.length > 0 ? (
            <ul className="mt-6 space-y-2 border-t border-rule pt-4">
              {snap.held.slice(0, 5).map((h) => (
                <li
                  key={h.id}
                  className="flex items-baseline gap-3 font-mono text-[12px] tabular text-ink"
                >
                  <span className="inline-block h-1.5 w-1.5 rounded-full bg-good" />
                  {PERMISSION_LABELS[h.id] ?? h.label ?? h.id}
                </li>
              ))}
            </ul>
          ) : null}

          <div className="mt-auto flex flex-col gap-3 pt-10">
            {knownLive && snap?.exists ? (
              <>
                <Link
                  href={`/agent/${encodeURIComponent(active)}${chainQs}`}
                  className="text-sm text-terra underline decoration-terra/40 decoration-1 underline-offset-4 transition-colors hover:decoration-terra"
                >
                  Profile →
                </Link>
                <Link
                  href={`/gate${chainQs}&subject=${encodeURIComponent(active)}&capability=${encodeURIComponent(verifiedCap)}`}
                  className="text-sm text-ink underline decoration-rule decoration-1 underline-offset-4 transition-colors hover:decoration-terra"
                >
                  Check permission →
                </Link>
              </>
            ) : knownLive && !loading && !error && snap && !snap.exists ? (
              <Link
                href={`/steward${chainQs}`}
                className="text-sm text-terra underline decoration-terra/40 decoration-1 underline-offset-4 transition-colors hover:decoration-terra"
              >
                Bootstrap with the Steward →
              </Link>
            ) : null}
            <Link
              href={`/capabilities${chainQs}`}
              className="text-sm text-ink-soft underline decoration-rule decoration-1 underline-offset-4 transition-colors hover:text-ink hover:decoration-terra"
            >
              Browse capabilities
            </Link>
          </div>
        </motion.aside>
      ) : null}
    </AnimatePresence>
  );
}
