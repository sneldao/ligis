"use client";

import { usePathname, useSearchParams } from "next/navigation";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useCallback, useEffect, useState } from "react";
import { ChainSelector } from "@/components/ChainSelector";
import { UnifiedWalletChip } from "@/components/UnifiedWalletChip";
import { useBodyScrollLock } from "@/lib/use-body-scroll-lock";
import { openCommandPalette } from "@/lib/command-palette";

// Dock inventory is locked: only the verb (Gate) and the field show here.
// Arena, GenLayer, CROO, Passkey, Compose, and the rest of the moat live in
// the command palette and the landing hero — never as peer NAV items.
// See `web/DESIGN.md` "Dock inventory" and `scripts/lint-design.mjs`.
const NAV = [
  { href: "/gate", label: "Gate", description: "Gate a payment" },
  { href: "/field", label: "Field", description: "Field · live registry" },
];

function withChain(path: string, chain: string | null) {
  if (!chain) return path;
  const join = path.includes("?") ? "&" : "?";
  return `${path}${join}chain=${encodeURIComponent(chain)}`;
}

function navActive(pathname: string, href: string) {
  const path = href.split("?")[0];
  return pathname === path || pathname.startsWith(`${path}/`);
}

/** Inline hamburger/close icon — no icon-font dependency, crisp at any DPR. */
function MenuIcon({ open }: { open: boolean }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      aria-hidden
    >
      {open ? (
        <>
          <line x1="3.5" y1="3.5" x2="12.5" y2="12.5" />
          <line x1="12.5" y1="3.5" x2="3.5" y2="12.5" />
        </>
      ) : (
        <>
          <line x1="2" y1="4" x2="14" y2="4" />
          <line x1="2" y1="8" x2="14" y2="8" />
          <line x1="2" y1="12" x2="14" y2="12" />
        </>
      )}
    </svg>
  );
}

export function GlobalDock() {
  const pathname = usePathname() ?? "/";
  const searchParams = useSearchParams();
  const chain = searchParams.get("chain");
  const [navOpen, setNavOpen] = useState(false);
  const reducedMotion = useReducedMotion();
  const directory =
    pathname === "/field" && searchParams.get("view") === "list";
  const onField = pathname === "/field" && !directory;
  const home = pathname === "/";
  const compact =
    home ||
    directory ||
    pathname.startsWith("/agent/") ||
    pathname === "/scenarios" ||
    pathname.startsWith("/scenarios/") ||
    pathname === "/journal" ||
    pathname.startsWith("/journal/") ||
    ["/gate", "/proofs", "/compose", "/embed", "/vouch", "/issuers"].includes(
      pathname,
    );

  // On compact surfaces, chain and wallet live in the menu; the visible nav
  // names the two plain-language destinations instead of the gate/field
  // primitives.
  const navItems = compact
    ? [
        {
          href: home ? "#gate" : withChain("/gate", chain),
          label: "Check payee",
          description: "Check a payee's permission",
        },
        {
          href: withChain("/field?view=list", chain),
          label: "Directory",
          description: "Payee directory · live registry",
        },
      ]
    : onField
      ? NAV.filter((n) => n.href === "/field")
      : NAV;

  const closeDrawer = useCallback(() => setNavOpen(false), []);

  // Next Link does not reliably dispatch hashchange — open the payee
  // disclosure directly when a home nav link points at it.
  const followNav = useCallback(
    (href: string) => {
      closeDrawer();
      if (home && href.endsWith("#gate")) {
        const gate = document.getElementById("gate");
        if (gate instanceof HTMLDetailsElement) gate.open = true;
      }
    },
    [closeDrawer, home],
  );

  // Close mobile drawer on route or scope change
  useEffect(() => {
    closeDrawer();
  }, [pathname, chain, directory, closeDrawer]);

  // Close mobile drawer on Escape
  useEffect(() => {
    if (!navOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeDrawer();
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [navOpen, closeDrawer]);

  // Lock body scroll while the mobile drawer is open so the page
  // doesn't scroll behind the overlay.
  useBodyScrollLock(navOpen);

  // An embed is a borrowed surface. The host owns its navigation and the
  // verification document must contain only the compact result.
  if (pathname.startsWith("/embed/verify")) return null;

  // /parano1d is a focused hackathon incident, not a chain/product browser.
  // Keep the leave affordance and remove chain, wallet and competing product
  // destinations from the first screen.
  if (pathname === "/parano1d") {
    return (
      <header className="pointer-events-none fixed inset-x-0 top-4 z-40 flex justify-center px-3 sm:top-6 sm:px-4">
        <div
          className="pointer-events-auto flex max-w-full items-center gap-x-3 bg-ink/85 px-4 py-2 text-paper backdrop-blur-md sm:px-5 sm:py-2.5"
          style={{ color: "#F4F1EC", borderRadius: 999 }}
        >
          <Link
            href="/"
            aria-label="Ligis · home"
            className="flex items-center font-mono text-[11px] uppercase tracking-[0.18em] text-paper transition-colors hover:text-terra-soft"
          >
            Ligis
          </Link>
          <span className="h-3 w-px bg-paper-deep/30" aria-hidden />
          <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-paper-deep/80">
            INV-42
          </span>
        </div>
      </header>
    );
  }

  return (
    <header className="pointer-events-none fixed inset-x-0 top-4 z-40 flex justify-center px-3 sm:top-6 sm:px-4">
      <motion.div
        layout
        transition={{ type: "spring", stiffness: 360, damping: 32 }}
        className="pointer-events-auto flex max-w-full items-center gap-x-3 bg-ink/85 px-3 py-2 text-paper backdrop-blur-md sm:gap-x-4 sm:px-5 sm:py-2.5"
        style={{ color: "#F4F1EC", borderRadius: 999 }}
      >
        {/* Brand zone */}
        <Link
          href={withChain("/", chain)}
          aria-label={onField ? "Ligis · leave the field" : "Ligis · home"}
          className="flex items-center gap-x-2 font-mono text-[11px] uppercase tracking-[0.18em] text-paper transition-colors hover:text-terra-soft"
        >
          Ligis
        </Link>

        {/* Single hairline divider between brand zone and nav zone */}
        <span
          className="hidden h-3 w-px bg-paper-deep/30 sm:inline-block"
          aria-hidden
        />

        {/* Nav links — lg+ only. The mobile drawer carries them below.
            On the field, Gate is omitted so Ligis (leave) and Field
            (you-are-here) are the only destinations. */}
        <nav className="hidden items-center gap-x-3 lg:flex">
          {navItems.map((n) => {
            const isActive = navActive(pathname, n.href);
            return (
              <Link
                key={n.href}
                href={compact ? n.href : withChain(n.href, chain)}
                onClick={() => followNav(n.href)}
                title={n.description}
                aria-label={n.description}
                className={`font-mono text-[11px] uppercase tracking-[0.18em] transition-colors relative ${
                  isActive
                    ? "text-paper"
                    : "text-paper-deep/80 hover:text-paper"
                }`}
              >
                {n.label}
                {isActive ? (
                  <span
                    className="absolute -bottom-1 left-0 right-0 h-px bg-terra"
                    aria-hidden
                  />
                ) : null}
              </Link>
            );
          })}
        </nav>

        {/* Right cluster: chain selector + wallet chip — ml-auto pushes it.
            Both children carry their own sm+ visibility wrapper so the mobile
            drawer (rendered separately below) owns them at <sm. */}
        {!compact ? (
          <div className="ml-auto flex items-center gap-x-3 sm:gap-x-4">
            <div className="hidden sm:block">
              <ChainSelector />
            </div>
            <div className="hidden sm:flex items-center">
              <UnifiedWalletChip />
            </div>
          </div>
        ) : null}

        {/* Hamburger — <lg only. At lg+ the nav links carry primary nav. */}
        <button
          type="button"
          onClick={() => setNavOpen((v) => !v)}
          aria-label={navOpen ? "Close menu" : "Open menu"}
          aria-expanded={navOpen}
          className={`-my-2 -mr-2 flex h-11 w-11 items-center justify-center text-paper-deep/80 transition-colors hover:text-paper ${compact ? "ml-auto" : "lg:hidden"}`}
        >
          <MenuIcon open={navOpen} />
        </button>
      </motion.div>

      {/* Backdrop — dims the page behind the drawer and closes on click. */}
      <AnimatePresence>
        {navOpen ? (
          <motion.div
            initial={reducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reducedMotion ? undefined : { opacity: 0 }}
            transition={{ duration: 0.16 }}
            className={`pointer-events-auto fixed inset-0 top-0 z-30 bg-ink/30 ${compact ? "" : "lg:hidden"}`}
            onClick={closeDrawer}
            aria-hidden
          />
        ) : null}
      </AnimatePresence>

      {/* Mobile dropdown — chain + nav + chip */}
      <AnimatePresence>
        {navOpen ? (
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: 0.16 }}
            className={`pointer-events-auto absolute left-3 right-3 top-14 z-40 bg-ink/92 px-5 py-4 text-paper backdrop-blur-md ${
              compact
                ? "sm:left-1/2 sm:right-auto sm:-ml-48 sm:w-[24rem]"
                : "lg:hidden"
            }`}
            style={{ borderRadius: 16 }}
          >
            <div className="mb-4">
              <ChainSelector />
            </div>
            <ul className="flex flex-col gap-y-3">
              {navItems.map((n) => {
                const isActive = navActive(pathname, n.href);
                return (
                  <li key={n.href}>
                    <Link
                      href={compact ? n.href : withChain(n.href, chain)}
                      onClick={() => followNav(n.href)}
                      title={n.description}
                      aria-label={n.description}
                      className={`flex min-h-11 items-center font-mono text-xs uppercase tracking-[0.18em] transition-colors ${
                        isActive
                          ? "text-paper"
                          : "text-paper-deep hover:text-paper"
                      }`}
                    >
                      {n.label}
                    </Link>
                  </li>
                );
              })}
              {onField ? null : (
                <li>
                  <button
                    type="button"
                    aria-label="More pages — open command palette"
                    onClick={() => {
                      closeDrawer();
                      openCommandPalette();
                    }}
                    className="flex min-h-11 items-center font-mono text-xs uppercase tracking-[0.18em] text-paper-deep transition-colors hover:text-paper"
                  >
                    More
                  </button>
                </li>
              )}
              <li>
                <UnifiedWalletChip />
              </li>
            </ul>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {onField || compact ? null : (
        <button
          type="button"
          aria-label="Open command palette"
          onClick={openCommandPalette}
          className="pointer-events-auto fixed bottom-4 right-4 hidden font-mono text-[11px] uppercase tracking-[0.16em] text-ink-quiet transition-colors hover:text-ink sm:block"
        >
          ⌘K · /
        </button>
      )}
    </header>
  );
}
