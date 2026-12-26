import Link from "next/link";
import { notFound } from "next/navigation";
import { replayScenario, scenarios } from "@/lib/payment-scenarios";
import { ScenarioPlay } from "@/components/ScenarioPlay";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return scenarios.map(({ slug }) => ({ slug }));
}

async function lookup({ params }: Props) {
  const { slug } = await params;
  const entry = scenarios.find((s) => s.slug === slug);
  if (!entry) notFound();
  return entry;
}

export async function generateMetadata(props: Props) {
  const s = await lookup(props);
  const title = s.title + " | Payment scenarios";
  return {
    title,
    description: s.story,
    openGraph: {
      title,
      description: s.story,
      url: "/scenarios/" + s.slug,
    },
    twitter: { title, description: s.story },
  };
}

export default async function ScenarioPage(props: Props) {
  const s = await lookup(props);
  const index = scenarios.indexOf(s);
  const next = scenarios[(index + 1) % scenarios.length]!;
  const replay = await replayScenario(s);
  return (
    <main className="route-shell max-w-4xl">
      <div className="field-texture" aria-hidden />
      <div className="field-fog" aria-hidden />
      <header className="route-header text-xs">
        <Link
          href="/scenarios"
          className="eyebrow inline-flex min-h-11 items-center hover:text-terra"
        >
          Ligis · All scenarios
        </Link>
        <span className="font-mono tabular text-ink-quiet">
          {String(index + 1).padStart(2, "0")} /{" "}
          {String(scenarios.length).padStart(2, "0")}
        </span>
      </header>
      <ScenarioPlay
        key={s.slug}
        scenario={s}
        replay={replay}
        nextSlug={next.slug}
      />
    </main>
  );
}
