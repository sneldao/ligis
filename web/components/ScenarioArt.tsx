import type { Scenario } from "@/lib/payment-scenarios";

const ink = {
  stroke: "var(--color-ink)",
  strokeWidth: 3,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

const glyph: Record<string, string> = {
  "late-failure":
    "M16 -10 A19 19 0 1 1 -16 -10 L-16 1 M-16 -10 L-5 -9 M0 -10 V1 L8 7",
  "human-verification":
    "M-10 -8 a10 10 0 1 0 20 0 a10 10 0 1 0 -20 0 M-18 18 Q-17 5 0 5 T18 18",
  "conflicting-records":
    "M-18 -9 H18 L10 -17 M18 -9 L10 -1 M18 9 H-18 L-10 1 M-18 9 L-10 17",
  timeout: "M-12 -18 H12 L12 -11 L-12 11 V18 H12 V11 L-12 -11 Z",
  "already-paid": "M-18 -15 H8 V10 H-18 Z M-9 16 H16 V-8",
  "confirmed-failure": "M-13 -13 L13 13 M13 -13 L-13 13",
  "bank-change":
    "M-20 -6 L0 -18 L20 -6 Z M-14 0 V13 M0 0 V13 M14 0 V13 M-20 18 H20",
  concurrent: "M-18 -10 H0 L9 0 H20 M-18 10 H0 L9 0 M14 -6 L20 0 L14 6",
  "price-change": "M-18 14 L-4 0 L3 6 L18 -14 H6 M18 -14 V-2",
};

export function ScenarioArt({
  kind,
  slug,
  className,
}: {
  kind: Scenario["incident"]["kind"];
  slug: string;
  className: string;
}) {
  const policy = kind === "policy";
  return (
    <svg
      viewBox="0 0 240 168"
      role="presentation"
      aria-hidden
      className={className}
      fill="none"
    >
      {/* offset hatch shadow under the ledger */}
      <path
        d="M66 132 L188 132 M70 139 L182 139"
        stroke="var(--color-rule)"
        strokeWidth="2"
        strokeLinecap="round"
      />
      {/* tilted blue ledger sheet */}
      <g transform="rotate(-5 118 84)">
        <rect
          x="52"
          y="30"
          width="132"
          height="100"
          rx="4"
          fill="var(--color-sky-soft)"
          {...ink}
        />
        <path d="M52 46 H184" {...ink} strokeWidth="2" />
        <path
          d="M64 58 H128 M64 70 H112 M64 82 H140"
          stroke="var(--color-ink)"
          strokeWidth="2.5"
          strokeLinecap="round"
          opacity="0.55"
        />
      </g>
      {/* cream torn note, slightly counter-tilted */}
      <g transform="rotate(4 140 66)">
        <path
          d="M96 40 H176 L172 96 H92 L94 70 L96 40 Z"
          fill="var(--color-paper)"
          {...ink}
          strokeWidth="2.5"
        />
        <path
          d="M104 54 H164 M104 66 H152 M104 78 H158"
          stroke="var(--color-ink)"
          strokeWidth="2"
          strokeLinecap="round"
          opacity="0.45"
        />
      </g>
      {/* silver paperclip */}
      <path
        d="M62 34 q-6 -10 4 -12 q10 -2 10 8 l-2 26 q0 8 -7 8 q-7 0 -7 -8 l1 -16"
        stroke="var(--color-ink-quiet)"
        strokeWidth="3"
        strokeLinecap="round"
        fill="none"
      />
      {/* terracotta impact marks, variant per kind */}
      {policy ? (
        <path
          d="M38 74 l8 -10 M34 88 l12 -6 M46 96 l6 -8"
          stroke="var(--color-terra)"
          strokeWidth="3"
          strokeLinecap="round"
        />
      ) : (
        <path
          d="M36 60 h14 M32 72 h18 M40 84 h10"
          stroke="var(--color-terra)"
          strokeWidth="3"
          strokeLinecap="round"
        />
      )}
      {/* foreground circular seal with the incident glyph */}
      <g transform="translate(174 103)">
        <circle r="34" fill="var(--color-paper)" {...ink} strokeWidth="3.5" />
        <circle
          r="27"
          stroke="var(--color-terra)"
          strokeWidth="1.5"
          strokeDasharray="4 5"
        />
        <path d={glyph[slug] ?? glyph.timeout} {...ink} strokeWidth="3.2" />
      </g>
    </svg>
  );
}
