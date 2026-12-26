/**
 * Hand-drawn spot illustrations — ink outline, flat fill, same paper-cutout
 * family as the hero envelope. Original geometry, no icon library.
 */
export function Spot({
  kind,
  className = "w-16 shrink-0 sm:w-24",
}: {
  kind: "payee" | "terms" | "code";
  className?: string;
}) {
  const ink = {
    stroke: "var(--color-ink)",
    strokeWidth: 2.5,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  return (
    <svg
      viewBox="0 0 100 76"
      aria-hidden
      className={className}
      role="presentation"
    >
      {kind === "payee" ? (
        <g transform="rotate(-7 40 38)">
          {/* ID card */}
          <rect
            x={10}
            y={16}
            width={58}
            height={40}
            fill="var(--color-paper)"
            {...ink}
          />
          <circle cx={26} cy={32} r={7} fill="var(--color-signal)" {...ink} />
          <path
            d="M15 51 Q21 40 27 41 T39 51"
            fill="var(--color-sky-soft)"
            {...ink}
          />
          <line x1={46} y1={26} x2={62} y2={26} {...ink} />
          <line x1={46} y1={34} x2={60} y2={34} {...ink} />
          <line x1={46} y1={42} x2={56} y2={42} {...ink} />
          {/* magnifier */}
          <circle
            cx={72}
            cy={50}
            r={13}
            fill="var(--color-terra-soft)"
            {...ink}
          />
          <line x1={80} y1={59} x2={92} y2={70} {...ink} strokeWidth={4} />
        </g>
      ) : kind === "terms" ? (
        <g transform="rotate(5 50 36)">
          {/* receipt with torn bottom */}
          <path
            d="M28 6 H72 V62 L66 58 L60 64 L54 58 L48 64 L42 58 L36 64 L28 58 Z"
            fill="var(--color-paper)"
            {...ink}
          />
          <line x1={36} y1={18} x2={64} y2={18} {...ink} />
          <line x1={36} y1={27} x2={58} y2={27} {...ink} />
          <line x1={36} y1={36} x2={64} y2={36} {...ink} />
          <path d="M36 47 L42 53 L54 42" fill="none" {...ink} strokeWidth={3} />
          {/* pencil */}
          <g transform="rotate(38 74 30)">
            <rect
              x={68}
              y={8}
              width={9}
              height={34}
              fill="var(--color-terra)"
              {...ink}
            />
            <path
              d="M68 42 L72.5 52 L77 42 Z"
              fill="var(--color-ink)"
              {...ink}
            />
          </g>
        </g>
      ) : (
        <g transform="rotate(-5 50 38)">
          {/* browser window */}
          <rect
            x={14}
            y={14}
            width={72}
            height={48}
            fill="var(--color-signal)"
            {...ink}
          />
          <line x1={14} y1={26} x2={86} y2={26} {...ink} />
          <circle cx={21} cy={20} r={1.8} fill="var(--color-paper)" />
          <circle cx={28} cy={20} r={1.8} fill="var(--color-paper)" />
          <circle cx={35} cy={20} r={1.8} fill="var(--color-paper)" />
          {/* </> */}
          <path
            d="M38 36 L28 44 L38 52"
            fill="none"
            stroke="var(--color-paper)"
            strokeWidth={4}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M62 36 L72 44 L62 52"
            fill="none"
            stroke="var(--color-paper)"
            strokeWidth={4}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      )}
    </svg>
  );
}
