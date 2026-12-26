export function JournalArt() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 440 290"
      className="mx-auto w-full max-w-md"
      fill="none"
      stroke="var(--color-ink)"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {/* offset hand hatching under the desk */}
      <path
        d="M84 252 L356 252 M96 260 L344 260"
        stroke="var(--color-rule)"
        strokeWidth="2"
      />
      {/* stamped receipt peeking from below */}
      <g transform="rotate(-4 220 236)">
        <rect
          x="150"
          y="196"
          width="140"
          height="86"
          rx="4"
          fill="var(--color-paper)"
        />
        <path d="M150 214 H290" strokeWidth="2" />
        <text
          x="164"
          y="240"
          stroke="none"
          fill="var(--color-ink-quiet)"
          fontFamily="var(--font-mono, monospace)"
          fontSize="17"
          letterSpacing="2"
        >
          INV-42
        </text>
        <path d="M164 252 H240 M164 264 H228" strokeWidth="2" opacity="0.4" />
        <circle
          cx="268"
          cy="252"
          r="14"
          stroke="var(--color-terra)"
          strokeWidth="2.5"
          strokeDasharray="3 4"
        />
      </g>
      {/* Monday sheet, sage-blue, tilted back */}
      <g transform="rotate(-8 142 148)">
        <rect
          x="66"
          y="58"
          width="152"
          height="178"
          rx="6"
          fill="var(--color-sky-soft)"
        />
        <path d="M66 92 H218" strokeWidth="2" />
        {/* punched holes + ink rings */}
        <circle cx="96" cy="58" r="5" fill="var(--color-paper)" />
        <circle cx="142" cy="58" r="5" fill="var(--color-paper)" />
        <circle cx="188" cy="58" r="5" fill="var(--color-paper)" />
        <path d="M96 58 q-4 -22 8 -22 q12 0 8 22 M142 58 q-4 -22 8 -22 q12 0 8 22 M188 58 q-4 -22 8 -22 q12 0 8 22" />
        <text
          x="86"
          y="82"
          stroke="none"
          fill="var(--color-ink)"
          fontFamily="var(--font-mono, monospace)"
          fontSize="20"
          letterSpacing="4"
        >
          MON
        </text>
        {/* ledger lines */}
        <path
          d="M82 112 H196 M82 128 H180 M82 144 H200 M82 160 H176"
          strokeWidth="2.5"
          opacity="0.45"
        />
        {/* big ink check */}
        <path d="M104 196 L132 224 L182 168" strokeWidth="6" />
      </g>
      {/* Friday sheet, cream paper, tilted forward over Monday */}
      <g transform="rotate(7 292 152)">
        <rect
          x="222"
          y="62"
          width="152"
          height="178"
          rx="6"
          fill="var(--color-paper)"
        />
        <path d="M222 96 H374" strokeWidth="2" />
        <circle cx="252" cy="62" r="5" fill="var(--color-paper)" />
        <circle cx="298" cy="62" r="5" fill="var(--color-paper)" />
        <circle cx="344" cy="62" r="5" fill="var(--color-paper)" />
        <path d="M252 62 q-4 -22 8 -22 q12 0 8 22 M298 62 q-4 -22 8 -22 q12 0 8 22 M344 62 q-4 -22 8 -22 q12 0 8 22" />
        <text
          x="250"
          y="86"
          stroke="none"
          fill="var(--color-ink)"
          fontFamily="var(--font-mono, monospace)"
          fontSize="20"
          letterSpacing="4"
        >
          FRI
        </text>
        <path
          d="M238 116 H352 M238 132 H336 M238 148 H356 M238 164 H330"
          strokeWidth="2.5"
          opacity="0.45"
        />
        {/* terracotta question mark + motion strokes */}
        <path
          d="M288 192 q0 -14 14 -14 q14 0 14 13 q0 9 -9 13 q-5 3 -5 10"
          stroke="var(--color-terra)"
          strokeWidth="5"
        />
        <circle
          cx="302"
          cy="228"
          r="2.5"
          fill="var(--color-terra)"
          stroke="none"
        />
        <path
          d="M348 196 l14 -8 M352 210 h16 M348 224 l14 8"
          stroke="var(--color-terra)"
          strokeWidth="3.5"
        />
      </g>
    </svg>
  );
}
