import type { ReactNode } from "react";

export function Disclosure({
  title,
  children,
  name,
  id,
  open,
}: {
  title: ReactNode;
  children: ReactNode;
  name?: string;
  id?: string;
  open?: boolean;
}) {
  return (
    <details
      name={name}
      id={id}
      open={open}
      className="scroll-mt-24 border-t border-rule [&[open]>summary>span:last-child]:rotate-45"
    >
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 font-sans text-base font-medium text-ink marker:hidden hover:text-terra focus-visible:outline-terra">
        {title}
        <span
          aria-hidden
          className="text-xl font-normal text-ink-quiet motion-safe:transition-transform"
        >
          +
        </span>
      </summary>
      <div className="pb-6">{children}</div>
    </details>
  );
}
