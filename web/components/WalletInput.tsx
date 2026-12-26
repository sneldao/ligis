import type { ComponentProps } from "react";
import { truncateAddress } from "@/lib/format";

/**
 * Wallet input that shows a truncated echo while blurred so long addresses
 * never clip mid-string; focusing reveals the real full value for editing.
 */
export function WalletInput({
  value,
  className,
  ...props
}: Omit<ComponentProps<"input">, "value"> & { value: string }) {
  const compact = value.length > 24;
  return (
    <span className="relative block min-w-0 flex-1">
      <input
        {...props}
        value={value}
        title={value}
        className={`${className ?? ""} peer ${compact ? "[&:not(:focus)]:text-transparent" : ""}`}
      />
      {compact ? (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 flex h-full items-center overflow-hidden pb-2 font-mono text-sm tabular text-ink peer-focus:hidden"
        >
          {truncateAddress(value, 8, 6)}
        </span>
      ) : null}
    </span>
  );
}
