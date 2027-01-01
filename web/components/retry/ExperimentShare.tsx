import { CopyButton } from "@/components/CopyButton";

/** The first share surface: a compact textual result, not a metric. */
export function ExperimentShare({
  result,
  detail,
}: {
  result: string;
  detail: string;
}) {
  return (
    <section
      aria-labelledby="experiment-share-title"
      className="mt-8 border border-ink bg-paper p-5"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 border-b border-dashed border-rule pb-3">
        <h2
          id="experiment-share-title"
          className="font-mono text-[11px] uppercase tracking-[0.16em] text-ink-quiet"
        >
          Result ticket
        </h2>
        <CopyButton
          value={`${result} ${detail} Fixture replay — no money moves. https://ligis.vercel.app/parano1d`}
          label="copy result"
        />
      </div>
      <p className="mt-4 font-serif text-2xl italic leading-snug text-ink">
        {result}
      </p>
      <p className="mt-2 font-mono text-xs uppercase leading-relaxed tracking-[0.12em] text-ink-soft">
        {detail}
      </p>
    </section>
  );
}
