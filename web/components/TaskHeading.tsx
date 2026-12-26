import { Spot } from "@/components/Spot";

export function TaskHeading({
  lead,
  accent,
  kind,
  description,
}: {
  lead: string;
  accent: string;
  kind: "payee" | "code" | "terms";
  description: string;
}) {
  return (
    <div className="mt-6 flex items-center justify-between gap-3 sm:mt-9 sm:gap-8">
      <div className="min-w-0">
        <h1 className="text-balance font-sans text-3xl font-medium min-[390px]:text-4xl leading-[1.05] tracking-tight text-ink sm:text-5xl">
          {lead} <em className="font-serif font-normal text-terra">{accent}</em>
        </h1>
        <p className="mt-3 max-w-md text-base leading-snug text-ink-soft">
          {description}
        </p>
      </div>
      <Spot
        key={kind}
        kind={kind}
        className="verdict-settle w-20 shrink-0 sm:w-36"
      />
    </div>
  );
}
