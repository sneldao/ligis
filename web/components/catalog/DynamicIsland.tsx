"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect } from "react";
import {
  CATALOG_CONFIG,
  rigState,
  setActiveId,
  useCatalogUi,
} from "./catalogState";
import { getFieldLiveAgents } from "./catalogState";
import { isInteractiveAgent } from "./agentSeed";
import { truncateAddress } from "@/lib/format";
import { fieldChainId } from "./catalogState";

/**
 * Mobile focus bar — only exists while a specimen is selected. Desktop
 * already has the FocusPanel on the right.
 */
export function DynamicIsland() {
  const ui = useCatalogUi();
  const active = ui.activeId;
  const chainQs = fieldChainId
    ? `?chain=${encodeURIComponent(fieldChainId)}`
    : "";
  const liveAgent = active
    ? getFieldLiveAgents().find(
        (a) => a.address.toLowerCase() === active.toLowerCase(),
      )
    : undefined;
  const canOpen = Boolean(liveAgent && isInteractiveAgent(liveAgent));

  if (!active) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-5 z-30 flex justify-center px-2 sm:hidden">
      <motion.div
        layout
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 8 }}
        transition={{ type: "spring", stiffness: 350, damping: 32 }}
        className="pointer-events-auto flex items-center gap-x-4 bg-ink/85 px-4 py-2 text-ivory backdrop-blur-md"
        style={{ color: "#F4F1EC", borderRadius: 999 }}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={active}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="font-mono text-sm tabular text-paper"
          >
            {truncateAddress(active, 5, 3)}
          </motion.span>
        </AnimatePresence>
        {canOpen ? (
          <a
            href={`/agent/${encodeURIComponent(active)}${chainQs}`}
            className="inline-flex min-h-11 items-center font-mono text-[11px] uppercase tracking-[0.14em] text-terra hover:text-paper"
          >
            Profile →
          </a>
        ) : null}
        <button
          type="button"
          onClick={() => {
            setActiveId(null);
            rigState.target.set(0, 0, 0);
            rigState.zoom = CATALOG_CONFIG.zoomOut;
          }}
          aria-label="Clear focus"
          className="inline-flex min-h-11 min-w-11 items-center justify-center font-mono text-[11px] uppercase tracking-[0.14em] text-paper-deep/70 hover:text-paper"
        >
          ×
        </button>
      </motion.div>
    </div>
  );
}

export function EscListener() {
  const ui = useCatalogUi();
  useEffect(() => {
    if (!ui.activeId) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setActiveId(null);
        rigState.target.set(0, 0, 0);
        rigState.zoom = CATALOG_CONFIG.zoomDefault;
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [ui.activeId]);
  return null;
}
