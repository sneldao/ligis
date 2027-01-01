import Link from "next/link";
import { LandingGate } from "@/components/LandingGate";
import { HeroStage } from "@/components/landing/HeroStage";
import { capabilities } from "@/lib/chain";
import { isCasperChain } from "@/lib/chain-router";
import { getChain } from "@/lib/network";
import { SITE_DESCRIPTION } from "@/lib/site";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const chain = getChain(params);
  const paymentHref = params.chain
    ? `/gate?mode=payment&chain=${chain.id}`
    : "/gate?mode=payment";
  const capOptions = capabilities.map((c) => ({ id: c.id, label: c.label }));
  const isCasper = isCasperChain(chain);
  const sampleSubject = isCasper
    ? "account-hash-c76927ed08eb9a3a2cca7ee0b730fb4cefa22551d3e5914e4d44d693762a8326"
    : "0xd21a4c7ab1a52a2Ab48A6f0271984d5c3D4027Ec";

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "WebApplication",
            name: "Ligis",
            description: SITE_DESCRIPTION,
            applicationCategory: "DeveloperApplication",
            operatingSystem: "Web",
            offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
            creator: { "@type": "Organization", name: "sneldao" },
          }),
        }}
      />
      <main>
        <HeroStage />
        <LandingGate
          key={chain.id}
          capabilities={capOptions}
          defaultSubject={sampleSubject}
          chainId={params.chain ? chain.id : undefined}
          paymentHref={paymentHref}
        />
      </main>

      <footer className="mx-auto flex max-w-5xl flex-col gap-3 border-t border-rule px-5 pt-4 pb-16 text-xs text-ink-quiet sm:flex-row sm:items-baseline sm:justify-between sm:px-8 sm:pb-28">
        <Link
          href="/parano1d"
          className="font-mono text-[11px] uppercase tracking-[0.14em] underline decoration-terra decoration-2 underline-offset-4 hover:text-ink"
        >
          INV-42 challenge
        </Link>
        <Link
          href="/scenarios"
          className="font-mono text-[11px] uppercase tracking-[0.14em] underline decoration-rule decoration-1 underline-offset-4 hover:text-ink hover:decoration-terra"
        >
          Payment scenarios
        </Link>
        <Link
          href="/journal"
          className="font-mono text-[11px] uppercase tracking-[0.14em] underline decoration-rule decoration-1 underline-offset-4 hover:text-ink hover:decoration-terra"
        >
          Journal
        </Link>
        <Link
          href="/proofs"
          className="font-mono text-[11px] uppercase tracking-[0.14em] underline decoration-rule decoration-1 underline-offset-4 hover:text-ink hover:decoration-terra"
        >
          Evidence
        </Link>
        <Link
          id="field"
          href={`/field?chain=${chain.id}&view=list`}
          className="font-mono text-[11px] uppercase tracking-[0.14em] underline decoration-rule decoration-1 underline-offset-4 hover:text-ink hover:decoration-terra"
        >
          Payee directory
        </Link>
        <Link
          href="https://github.com/sneldao/ligis"
          className="font-mono text-[11px] uppercase tracking-[0.14em] underline decoration-rule decoration-1 underline-offset-4 hover:text-ink hover:decoration-terra"
        >
          GitHub
        </Link>
      </footer>
    </>
  );
}
