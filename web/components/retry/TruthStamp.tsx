import styles from "./RetryDesk.module.css";

const TONES = {
  ceremony: "border-terra text-terra",
  good: "border-good text-good",
  loss: "border-loss text-loss",
  progress: "border-progress text-progress",
  neutral: "border-ink-soft text-ink-soft",
} as const;

export type TruthStampTone = keyof typeof TONES;

export function TruthStamp({
  label,
  tone = "ceremony",
  className = "",
}: {
  label: string;
  tone?: TruthStampTone;
  className?: string;
}) {
  return (
    <span
      className={`${styles.stamp} inline-flex border-2 px-2.5 py-1 font-mono text-xs font-semibold uppercase tracking-[0.18em] ${TONES[tone]} ${className}`}
    >
      {label}
    </span>
  );
}
