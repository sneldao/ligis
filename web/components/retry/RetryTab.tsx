"use client";

import { useDrag } from "@use-gesture/react";
import { motion, useReducedMotion } from "framer-motion";
import type { ReactNode } from "react";
import { useState } from "react";

const MAX_PULL = 132;
const ACTIVATE_AT = 88;

/**
 * The optional tactile gesture. Keyboard and pointer users always get the
 * native button; the bounded pull is an additional affordance, not the only
 * way to complete the experiment.
 */
export function RetryTab({
  label,
  onRetry,
  disabled = false,
  children,
}: {
  label: string;
  onRetry: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  const reduceMotion = useReducedMotion();
  const [pull, setPull] = useState(0);

  const activate = () => {
    if (disabled) return;
    setPull(0);
    onRetry();
  };

  const bind = useDrag(
    ({ movement: [mx], down, last }) => {
      if (disabled || reduceMotion) return;
      const next = Math.max(0, Math.min(MAX_PULL, mx));
      setPull(down ? next : 0);
      if (last && next >= ACTIVATE_AT) activate();
    },
    {
      axis: "x",
      bounds: { left: 0, right: MAX_PULL },
      enabled: !disabled && reduceMotion === false,
      filterTaps: true,
      rubberband: true,
    },
  );

  return (
    <div className="relative pb-7">
      <div
        {...bind()}
        className="relative select-none"
        style={{ touchAction: "pan-y" }}
      >
        <motion.div
          animate={{ x: reduceMotion ? 0 : pull }}
          transition={{
            type: "spring",
            stiffness: 520,
            damping: 34,
            mass: 0.7,
          }}
        >
          {children}
        </motion.div>
      </div>
      <button
        type="button"
        onClick={activate}
        disabled={disabled}
        className="absolute -bottom-1 right-4 z-20 inline-flex min-h-11 items-center gap-2 border border-ink bg-paper px-4 font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-ink transition-colors hover:border-terra hover:text-terra focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terra disabled:border-rule disabled:text-ink-quiet"
      >
        {label}
        <span aria-hidden>→</span>
      </button>
    </div>
  );
}
