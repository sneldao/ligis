import { useId } from "react";
import styles from "./InvoiceArt.module.css";

type Step = "pending" | "paid" | "failed" | "replacement";

const STAMP: Record<Step, { label: string; fill: string }> = {
  pending: { label: "RETRY HELD", fill: "var(--color-terra)" },
  paid: { label: "PAID", fill: "var(--color-sage)" },
  failed: { label: "FAILED", fill: "var(--color-revoke)" },
  replacement: { label: "SENT", fill: "var(--color-sky)" },
};

function StampIcon({ step }: { step: Step }) {
  const common = {
    fill: "none",
    stroke: "var(--color-ink)",
    strokeWidth: 4,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  switch (step) {
    case "pending":
      return (
        <g className={styles.hands}>
          <line x1="393" y1="225" x2="393" y2="206" {...common} />
          <line x1="393" y1="225" x2="407" y2="225" {...common} />
        </g>
      );
    case "paid":
      return (
        <path d="M376 226 L388 239 L412 212" {...common} strokeWidth={6} />
      );
    case "failed":
      return (
        <g {...common} strokeWidth={6}>
          <line x1="380" y1="212" x2="406" y2="238" />
          <line x1="406" y1="212" x2="380" y2="238" />
        </g>
      );
    case "replacement":
      return (
        <path
          d="M376 240 L414 207 L397 246 L389 233 Z"
          fill="var(--color-ink)"
          stroke="var(--color-ink)"
          strokeWidth={2}
          strokeLinejoin="round"
        />
      );
  }
}

/**
 * The hero illustration: a letterpress invoice in an open blue envelope.
 * Handmade flat vector art — ink outlines, paper fills, one rubber stamp
 * that answers the simulation step.
 */
export function InvoiceArt({
  step,
  amount,
  supplier,
  invoice,
}: {
  step: Step;
  amount: string;
  supplier: string;
  invoice: string;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const dots = `url(#dots-${uid})`;
  const hatch = `url(#hatch-${uid})`;
  const stamp = STAMP[step];
  return (
    <svg
      viewBox="0 0 520 404"
      aria-hidden
      className="block h-auto w-full"
      role="presentation"
    >
      <defs>
        <pattern
          id={`dots-${uid}`}
          width={5}
          height={5}
          patternUnits="userSpaceOnUse"
        >
          <circle cx={1.2} cy={1.2} r={1.05} fill="var(--color-ink)" />
        </pattern>
        <pattern
          id={`hatch-${uid}`}
          width={6}
          height={6}
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M-1 1L1 -1 M0 6L6 0M5 7L7 5"
            stroke="var(--color-ink)"
            strokeWidth={1}
          />
        </pattern>
      </defs>

      {/* sparkles + impact strokes */}
      <g fill="var(--color-terra-soft)">
        <path d="M55 118 L58 128 L68 131 L58 134 L55 144 L52 134 L42 131 L52 128 Z" />
        <path d="M458 70 L460.5 79 L469.5 81.5 L460.5 84 L458 93 L455.5 84 L446.5 81.5 L455.5 79 Z" />
      </g>
      <g
        stroke="var(--color-fog-quiet)"
        strokeWidth={2.5}
        strokeLinecap="round"
      >
        <line x1="498" y1="140" x2="512" y2="130" />
        <line x1="504" y1="158" x2="518" y2="154" />
        <line x1="20" y1="196" x2="8" y2="202" />
        <line x1="26" y1="176" x2="12" y2="172" />
      </g>

      <g transform="rotate(4 270 240)">
        {/* envelope back */}
        <path
          d="M69 176L241 42Q254 32 269 42L452 176V354H69Z"
          fill="var(--color-sky-soft)"
          stroke="var(--color-night)"
          strokeWidth={3}
        />
        <path
          d="M69 176L241 42Q254 32 269 42L452 176L254 325Z"
          fill={dots}
          opacity=".52"
        />

        {/* printed invoice, tilted out of the envelope */}
        <g transform="rotate(-11 258 185)">
          <path
            d="M120 29H355L392 66V333H120Z"
            fill="var(--color-paper)"
            stroke="var(--color-ink)"
            strokeWidth={2}
          />
          <path
            d="M355 29V66H392"
            fill="var(--color-terra-soft)"
            stroke="var(--color-ink)"
            strokeWidth={2}
          />
          {/* terracotta sail mark */}
          <g transform="translate(140 56)">
            <path
              d="M0 12 Q10 -6 20 12 Z"
              fill="var(--color-terra)"
              stroke="var(--color-ink)"
              strokeWidth={1.5}
            />
            <path
              d="M13 12 Q23 -3 33 12 Z"
              fill="var(--color-terra-soft)"
              stroke="var(--color-ink)"
              strokeWidth={1.5}
            />
            <path
              d="M26 12 Q34 1 42 12 Z"
              fill="var(--color-terra)"
              stroke="var(--color-ink)"
              strokeWidth={1.5}
            />
            <line
              x1={-4}
              y1={15}
              x2={46}
              y2={15}
              stroke="var(--color-ink)"
              strokeWidth={1.5}
            />
          </g>
          <text
            x={140}
            y={85}
            fontFamily="var(--font-mono, monospace)"
            fontSize={13}
            letterSpacing={3}
            fill="var(--color-ink-quiet)"
          >
            INVOICE
          </text>
          <text
            x={372}
            y={85}
            textAnchor="end"
            fontFamily="var(--font-mono, monospace)"
            fontSize={13}
            letterSpacing={1}
            fill="var(--color-ink-quiet)"
          >
            {invoice}
          </text>
          <text
            x={140}
            y={114}
            fontFamily="var(--font-serif, Georgia, serif)"
            fontSize={24}
            fill="var(--color-ink)"
          >
            {supplier}
          </text>
          <text
            x={140}
            y={167}
            fontFamily="var(--font-sans, system-ui)"
            fontSize={46}
            fontWeight={600}
            fill="var(--color-ink)"
          >
            {amount}
          </text>
          <line
            x1={140}
            y1={186}
            x2={372}
            y2={186}
            stroke="var(--color-ink)"
            strokeWidth={1}
          />
          <line
            x1={140}
            y1={204}
            x2={330}
            y2={204}
            stroke="var(--color-ink-quiet)"
            strokeWidth={4}
            strokeLinecap="round"
            opacity={0.55}
          />
          <line
            x1={140}
            y1={220}
            x2={372}
            y2={220}
            stroke="var(--color-ink-quiet)"
            strokeWidth={4}
            strokeLinecap="round"
            opacity={0.55}
          />
          <line
            x1={140}
            y1={236}
            x2={284}
            y2={236}
            stroke="var(--color-ink-quiet)"
            strokeWidth={4}
            strokeLinecap="round"
            opacity={0.55}
          />
        </g>

        {/* envelope front pocket */}
        <path
          d="M69 176L267 297L452 176V354H69Z"
          fill="var(--color-signal)"
          stroke="var(--color-ink)"
          strokeWidth={2}
        />
        <path d="M452 176V354L280 289Z" fill={hatch} opacity=".52" />
        <path
          d="M69 354L237 253Q259 239 281 253L452 354Z"
          fill="var(--color-signal)"
          stroke="var(--color-ink)"
          strokeWidth={2}
        />

        {/* mailing label + postmark */}
        <g transform="rotate(-4 160 310)">
          <rect
            x={104}
            y={292}
            width={118}
            height={34}
            fill="var(--color-paper)"
            stroke="var(--color-ink)"
            strokeWidth={1.5}
            strokeDasharray="4 3"
          />
          <line
            x1={114}
            y1={303}
            x2={196}
            y2={303}
            stroke="var(--color-ink)"
            strokeWidth={2}
          />
          <line
            x1={114}
            y1={311}
            x2={178}
            y2={311}
            stroke="var(--color-ink)"
            strokeWidth={2}
          />
          <g stroke="var(--color-ink)" strokeWidth={1.5}>
            <line x1={206} y1={299} x2={206} y2={319} />
            <line x1={209} y1={299} x2={209} y2={319} />
            <line x1={213} y1={299} x2={213} y2={319} />
            <line x1={216} y1={299} x2={216} y2={319} />
          </g>
        </g>
        <g
          fill="none"
          stroke="var(--color-ink)"
          strokeWidth={1.8}
          opacity={0.75}
        >
          <path d="M312 318 q6 -7 12 0 t12 0 t12 0 t12 0" />
          <path d="M312 328 q6 -7 12 0 t12 0 t12 0 t12 0" />
          <path d="M312 338 q6 -7 12 0 t12 0 t12 0 t12 0" />
        </g>
      </g>

      {/* state stamp — silhouette first, colour second */}
      <g key={step} className={styles.imprint}>
        <circle
          cx={393}
          cy={225}
          r={61}
          fill="var(--color-paper)"
          stroke="var(--color-ink)"
          strokeWidth={3}
        />
        <circle
          cx={393}
          cy={225}
          r={52}
          fill="none"
          stroke="var(--color-ink)"
          strokeWidth={1.5}
        />
        {Array.from({ length: 12 }, (_, i) => (
          <line
            key={i}
            x1={393}
            x2={393}
            y1={175}
            y2={i % 3 === 0 ? 182 : 178}
            transform={`rotate(${i * 30} 393 225)`}
            stroke="var(--color-ink)"
            strokeWidth={1.5}
          />
        ))}
        <g transform="translate(393 225) scale(1.42) translate(-393 -225)">
          <StampIcon step={step} />
        </g>
        <g transform="rotate(-10 355 317)">
          <rect
            x={292}
            y={300}
            width={126}
            height={34}
            fill="var(--color-paper)"
            stroke="var(--color-ink)"
            strokeWidth={2.5}
          />
          <rect
            x={296}
            y={304}
            width={118}
            height={26}
            fill="none"
            stroke="var(--color-ink)"
            strokeWidth={1}
          />
          <text
            x={355}
            y={322}
            textAnchor="middle"
            fontFamily="var(--font-sans, system-ui)"
            fontSize={17}
            fontWeight={700}
            letterSpacing={1.3}
            fill={stamp.fill}
          >
            {stamp.label}
          </text>
        </g>
      </g>
    </svg>
  );
}
