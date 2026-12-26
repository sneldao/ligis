"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import credentialsRef from "../../assets/credentials.example.json";
import {
  isAddressLike,
  toChecksumAddress,
  truncateAddress,
} from "@/lib/format";
import { readRecents, type RecentAgent } from "@/lib/recent-agents";
import { useBodyScrollLock } from "@/lib/use-body-scroll-lock";
import { OPEN_PALETTE_EVENT } from "@/lib/command-palette";

type Command = {
  id: string;
  label: string;
  hint: string;
  href: string;
  group?: "recent" | "match" | "nav";
};

const CAP_HASH_RE = /^0x[0-9a-fA-F]{64}$/;

const REFERENCE_CAPS = credentialsRef.capabilities.map((c) => ({
  id: c.id,
  hash: c.hash.toLowerCase(),
  label: c.label,
}));

const STATIC: Command[] = [
  { id: "gate", label: "Check payee", hint: "gate a payment", href: "/gate" },
  {
    id: "arena",
    label: "Arena",
    hint: "watch a prompt-injection attack get stopped",
    href: "/arena",
  },
  {
    id: "zcash",
    label: "Zcash",
    hint: "shielded payment + private credential proof, guided",
    href: "/zcash",
  },
  {
    id: "genlayer",
    label: "Escrow",
    hint: "GenLayer JobEscrow · Agent Tank",
    href: "/genlayer",
  },
  {
    id: "field",
    label: "Payee directory",
    hint: "field · live registry",
    href: "/field?view=list",
  },
  {
    id: "payment-scenarios",
    label: "Payment scenarios",
    hint: "test payment exceptions and retries",
    href: "/scenarios",
  },
  {
    id: "journal",
    label: "Journal",
    hint: "read illustrated payment field notes",
    href: "/journal",
  },
  {
    id: "invoice-example",
    label: "Invoice retry",
    hint: "check a duplicate payment",
    href: "/#invoice-example",
  },
  {
    id: "proofs",
    label: "Evidence",
    hint: "invoice tests, credentials and payment decisions",
    href: "/proofs",
  },
  {
    id: "personal-agents",
    label: "Personal Agents",
    hint: "trusted chores — live ParaBank gate playground",
    href: "/personal-agents",
  },
  { id: "home", label: "Home", hint: "/", href: "/" },
  {
    id: "capabilities",
    label: "Capabilities",
    hint: "/capabilities",
    href: "/capabilities",
  },
  {
    id: "issuers",
    label: "Credential issuers",
    hint: "/issuers · who signed the credentials",
    href: "/issuers",
  },
  { id: "steward", label: "Steward", hint: "/steward", href: "/steward" },
  {
    id: "vouch",
    label: "Manage credentials",
    hint: "/vouch · the issuer desk",
    href: "/vouch",
  },
  {
    id: "passkey",
    label: "Passkey",
    hint: "/passkey · Monad P256",
    href: "/passkey",
  },
  { id: "embed", label: "Embed", hint: "/embed", href: "/embed" },
  { id: "croo", label: "CROO Agent Store", hint: "/croo", href: "/croo" },
  {
    id: "compose",
    label: "Developer guide",
    hint: "/compose",
    href: "/compose",
  },
  {
    id: "design",
    label: "Design system",
    hint: "/styleguide",
    href: "/styleguide",
  },
  {
    id: "operator",
    label: "Operator",
    hint: "/operator · firewall desk",
    href: "/operator",
  },
  {
    id: "admin",
    label: "Counters",
    hint: "/admin/counters · privacy-light aggregate",
    href: "/admin/counters",
  },
];

export function CommandPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const [recents, setRecents] = useState<RecentAgent[]>([]);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const isCmd = (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k";
      const target = e.target as HTMLElement | null;
      const inField =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.isContentEditable;

      if (isCmd) {
        e.preventDefault();
        setOpen((o) => !o);
        return;
      }
      if (e.key === "/" && !open && !inField) {
        e.preventDefault();
        setOpen(true);
        return;
      }
      if (e.key === "Escape" && open) {
        e.preventDefault();
        setOpen(false);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  // Pointer access: the dock (and any other chrome) opens the palette via a
  // window event so touch users are not limited to ⌘K or /.
  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener(OPEN_PALETTE_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_PALETTE_EVENT, onOpen);
  }, []);

  useEffect(() => {
    if (open) {
      setQuery("");
      setCursor(0);
      setRecents(readRecents());
      const id = setTimeout(() => inputRef.current?.focus(), 20);
      return () => clearTimeout(id);
    }
  }, [open]);

  // Lock body scroll while the palette is open
  useBodyScrollLock(open);

  const options = useMemo<Command[]>(() => {
    const q = query.trim();
    const lower = q.toLowerCase();
    const navMatches: Command[] = STATIC.filter(
      (c) =>
        !q || c.label.toLowerCase().includes(lower) || c.hint.includes(lower),
    ).map((c) => ({ ...c, group: "nav" }));

    if (isAddressLike(q)) {
      try {
        const checksum = toChecksumAddress(q);
        return [
          {
            id: "agent-jump",
            label: `Agent ${truncateAddress(checksum, 6, 4)}`,
            hint: `/agent/${checksum}`,
            href: `/agent/${checksum}`,
            group: "match",
          },
          ...navMatches,
        ];
      } catch {}
    }

    if (CAP_HASH_RE.test(q)) {
      const hit = REFERENCE_CAPS.find((c) => c.hash === lower);
      if (hit) {
        return [
          {
            id: `cap-${hit.id}`,
            label: `Capability · ${hit.id}`,
            hint: hit.label.toLowerCase(),
            href: "/capabilities",
            group: "match",
          },
          ...navMatches,
        ];
      }
      return [
        {
          id: "cap-unknown",
          label: "Unknown capability hash",
          hint: "not in the reference set",
          href: "/capabilities",
          group: "match",
        },
        ...navMatches,
      ];
    }

    if (!q && recents.length > 0) {
      const recentCmds: Command[] = recents.map((r) => ({
        id: `recent-${r.address}`,
        label: `Recent · ${truncateAddress(r.address, 6, 4)}`,
        hint: `/agent/${r.address}`,
        href: `/agent/${r.address}`,
        group: "recent",
      }));
      return [...recentCmds, ...navMatches];
    }

    return navMatches;
  }, [query, recents]);

  useEffect(() => {
    if (cursor >= options.length) setCursor(Math.max(0, options.length - 1));
  }, [options.length, cursor]);

  function commit(cmd?: Command) {
    const next = cmd ?? options[cursor];
    if (!next) return;
    setOpen(false);
    router.push(next.href);
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-ink/30 px-4 pt-24 sm:pt-32"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setOpen(false);
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
    >
      <div className="w-full max-w-xl animate-fade-in bg-paper">
        <div className="border-b border-rule px-6 py-4">
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setCursor(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setCursor((c) => Math.min(options.length - 1, c + 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setCursor((c) => Math.max(0, c - 1));
              } else if (e.key === "Enter") {
                e.preventDefault();
                commit();
              }
            }}
            placeholder="search · paste an address · enter to jump"
            spellCheck={false}
            autoCorrect="off"
            autoCapitalize="off"
            className="w-full border-0 bg-transparent font-serif text-lg text-ink outline-none placeholder:text-ink-quiet placeholder:italic"
          />
        </div>
        <ul role="listbox" className="max-h-80 overflow-auto">
          {options.length === 0 ? (
            <li className="px-6 py-6 font-serif text-sm italic text-ink-quiet">
              No matches. Paste a wallet address to jump to its agent page.
            </li>
          ) : (
            options.map((c, i) => (
              <li key={c.id} role="option" aria-selected={i === cursor}>
                <button
                  type="button"
                  onMouseEnter={() => setCursor(i)}
                  onClick={() => commit(c)}
                  className={`flex w-full items-baseline justify-between px-6 py-3 text-left transition-colors ${
                    i === cursor
                      ? "bg-paper-deep text-ink"
                      : "text-ink-soft hover:text-ink"
                  }`}
                >
                  <span className="text-sm">{c.label}</span>
                  <span className="font-mono text-xs tabular text-ink-quiet">
                    {c.hint}
                  </span>
                </button>
              </li>
            ))
          )}
        </ul>
        <div className="flex items-baseline justify-between border-t border-rule px-6 py-3 text-[11px] uppercase tracking-[0.16em] text-ink-quiet">
          <span>↵ jump · ↑↓ move · esc dismiss</span>
          <span className="font-mono">⌘K · /</span>
        </div>
      </div>
    </div>
  );
}
