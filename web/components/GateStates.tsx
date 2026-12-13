"use client";

import { useId, useState, type ReactNode } from "react";
import { Rule } from "@/components/Rule";

type Branch = "no-credential" | "credential-no-pay" | "credential-and-pay";

const BRANCHES: {
  id: Branch;
  label: string;
  status: string;
  statusClass: string;
  body: string;
}[] = [
  {
    id: "no-credential",
    label: "No credential",
    status: "401",
    statusClass: "text-loss",
    body: "Refuse. Payment never starts.",
  },
  {
    id: "credential-no-pay",
    label: "Credential only",
    status: "402",
    statusClass: "text-progress",
    body: "Eligible — return x402 price. Not paid yet.",
  },
  {
    id: "credential-and-pay",
    label: "Credential + pay",
    status: "200",
    statusClass: "text-good",
    body: "Deliver. Capability checked, payment settled.",
  },
];

/**
 * Interactive three-state gate branch with a living path line.
 */
export function GateStates({ receipt }: { receipt?: ReactNode }) {
  const [branch, setBranch] = useState<Branch>("no-credential");
  const active = BRANCHES.find((b) => b.id === branch)!;
  const panelId = useId();

  return (
    <div>
      <p className="eyebrow">Walk the branch</p>
      <Rule className="mt-3" />

      <div
        className="mt-5 grid grid-cols-1 border-t border-rule-soft sm:flex sm:flex-wrap sm:items-baseline sm:gap-x-5 sm:border-t-0"
        role="tablist"
        aria-label="Gate branch"
      >
        {BRANCHES.map((b) => {
          const selected = branch === b.id;
          return (
            <button
              key={b.id}
              type="button"
              role="tab"
              id={`branch-tab-${b.id}`}
              aria-selected={selected}
              aria-controls={panelId}
              onClick={() => setBranch(b.id)}
              className={`flex items-baseline justify-between gap-4 border-b border-rule-soft py-2.5 text-left font-mono text-[11px] uppercase tracking-[0.14em] transition-colors sm:inline-flex sm:justify-start sm:gap-0 sm:border-b-0 sm:py-1 ${
                selected
                  ? "text-ink underline decoration-terra decoration-1 underline-offset-4"
                  : "text-ink-quiet hover:text-ink"
              }`}
            >
              <span>{b.label}</span>
              <span
                className={`sm:hidden ${selected ? b.statusClass : "text-ink-quiet"}`}
                aria-hidden
              >
                {b.status}
              </span>
            </button>
          );
        })}
      </div>

      <p
        key={`path-${branch}`}
        className="animate-fade-in mt-6 font-mono text-[11px] uppercase tracking-[0.14em] text-ink-quiet"
        aria-hidden
      >
        agent
        <span className="mx-2 text-rule">──</span>
        gate
        <span className="mx-2 text-rule">──</span>
        <span className={active.statusClass}>{active.status}</span>
      </p>

      <div
        key={`panel-${branch}`}
        id={panelId}
        className="animate-fade-in mt-4 border-t border-rule pt-4"
        role="tabpanel"
        aria-labelledby={`branch-tab-${branch}`}
        aria-live="polite"
      >
        <div className="flex items-baseline gap-4">
          <span
            className={`font-mono text-3xl tabular tracking-tight sm:text-4xl ${active.statusClass}`}
          >
            {active.status}
          </span>
          <p className="max-w-md font-serif text-sm leading-relaxed text-ink sm:text-base">
            {active.body}
          </p>
        </div>
        {receipt && branch === "credential-and-pay" ? (
          <div className="mt-4">{receipt}</div>
        ) : null}
      </div>
    </div>
  );
}
