import Link from "next/link";
import { ChainBadge } from "@/components/ChainBadge";
import { Disclosure } from "@/components/Disclosure";
import { Snippet } from "@/components/Snippet";
import { TaskHeading } from "@/components/TaskHeading";
import { capabilities } from "@/lib/chain";
import { isCasperChain } from "@/lib/chain-router";
import { getChain } from "@/lib/network";
import { SITE_URL } from "@/lib/site";

const EXAMPLE_SUBJECT_EVM = "0xd21a4c7ab1a52a2Ab48A6f0271984d5c3D4027Ec";
const EXAMPLE_SUBJECT_CASPER =
  "account-hash-c76927ed08eb9a3a2cca7ee0b730fb4cefa22551d3e5914e4d44d693762a8326";
const EXAMPLE_CAP = capabilities[0]?.id ?? "kyc.basic";

export const metadata = {
  title: "Credential badge",
  description:
    "Show a wallet’s permission on your site. A badge is not payment approval.",
};

export const dynamic = "force-dynamic";

export default async function EmbedPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const chain = getChain(await searchParams);
  const EXAMPLE_SUBJECT = isCasperChain(chain)
    ? EXAMPLE_SUBJECT_CASPER
    : EXAMPLE_SUBJECT_EVM;
  const iframeCode = `<iframe
  src="${SITE_URL}/embed/verify?subject=${EXAMPLE_SUBJECT}&capability=${EXAMPLE_CAP}&chain=${chain.id}"
  width="520" height="120"
  style="border: 0; background: transparent;"
  loading="lazy"
  title="Ligis verification badge">
</iframe>`;

  const directLink = `${SITE_URL}/embed/verify?subject={SUBJECT}&capability={CAPABILITY}`;

  return (
    <main className="route-shell max-w-3xl">
      <div className="field-texture" aria-hidden />
      <div className="field-fog" aria-hidden />
      <header className="route-header text-xs">
        <p className="eyebrow">Ligis · Credential badge</p>
        <div className="flex items-baseline gap-6">
          <ChainBadge chain={chain} />
        </div>
      </header>

      <TaskHeading
        lead="Embed a"
        accent="badge."
        kind="code"
        description="Show a wallet’s permission on your site. A badge is not payment approval."
      />

      <div className="mt-8 overflow-hidden border-y border-rule-soft py-3 sm:max-w-[520px]">
        <iframe
          className="h-[120px] w-full max-w-[520px]"
          src={`/embed/verify?subject=${EXAMPLE_SUBJECT}&capability=${EXAMPLE_CAP}&chain=${chain.id}`}
          width="520"
          height="120"
          style={{ border: 0, background: "transparent" }}
          loading="lazy"
          title="Ligis verification badge preview"
        />
      </div>
      <p className="mt-3 max-w-prose font-serif text-sm italic leading-relaxed text-ink-quiet">
        Live for {EXAMPLE_SUBJECT.slice(0, 8)}··{EXAMPLE_SUBJECT.slice(-4)} ·{" "}
        {EXAMPLE_CAP}
      </p>

      <div className="mt-8">
        <Disclosure name="embed" title="Get iframe code">
          <p className="mb-5 font-serif text-sm leading-relaxed text-ink-soft">
            Recommended size is 520 × 120. Its transparent background works on
            any page.
          </p>
          <Snippet code={iframeCode} lang="html" />
        </Disclosure>
        <Disclosure name="embed" title="Use a direct link">
          <p className="mb-5 font-serif text-sm leading-relaxed text-ink-soft">
            Pass a subject and capability. The capability can be a
            human-readable id or 32-byte hash. The subject resolves across every
            live registry; add{" "}
            <span className="font-mono not-italic text-ink">&chain=</span> to
            scope the read to one.
          </p>
          <Snippet code={directLink} lang="url" />
        </Disclosure>
        <Disclosure name="embed" title="Permission IDs">
          <div className="flex flex-wrap gap-2">
            {capabilities.map((cap) => (
              <code
                key={cap.id}
                className="break-all bg-paper-deep px-2 py-1 font-mono text-xs tabular text-ink-soft"
              >
                {cap.id}
              </code>
            ))}
          </div>
        </Disclosure>
      </div>
      <footer className="route-footer mt-20 text-xs text-ink-quiet sm:mt-32">
        <Link
          href="/"
          className="text-ink-soft underline decoration-rule decoration-1 underline-offset-4 hover:text-ink hover:decoration-terra"
        >
          ← Home
        </Link>
        <span className="font-mono tabular">
          {chain.name.toLowerCase()}
          {chain.chainId
            ? ` · chain ${chain.chainId}`
            : ` · ${chain.chainName}`}
        </span>
      </footer>
    </main>
  );
}
