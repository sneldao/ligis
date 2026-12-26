import Link from "next/link";
import { Disclosure } from "@/components/Disclosure";
import { Snippet } from "@/components/Snippet";
import { TaskHeading } from "@/components/TaskHeading";
import { getChain } from "@/lib/network";

export const metadata = {
  title: "Developer guide",
  description:
    "Read a credential in your app. This does not approve a payment.",
};

const SNIPPET = `// Given a configured viem public client, registry address and ABI
const ok = await publicClient.readContract({
  address: credentialRegistry,
  abi: CREDENTIAL_REGISTRY_ABI,
  functionName: "isCapable",
  args: [subject, capabilityHash],
});

if (!ok) throw new Error("Permission not established.");`;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function ComposePage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const chain = getChain(await searchParams);
  const home = `/?chain=${chain.id}`;

  return (
    <main className="route-shell max-w-3xl">
      <div className="field-texture" aria-hidden />
      <div className="field-fog" aria-hidden />
      <header className="route-header text-xs text-ink-quiet">
        <p className="eyebrow">Ligis · Developer guide</p>
        <Link
          href={home}
          className="text-sm text-ink-soft underline decoration-rule decoration-1 underline-offset-4 hover:text-ink hover:decoration-terra"
        >
          ← Home
        </Link>
      </header>

      <TaskHeading
        lead="Check a"
        accent="permission."
        kind="code"
        description="Read a credential in your app. This does not approve a payment."
      />

      <div className="mt-9">
        <Disclosure title="View the viem example">
          <Snippet code={SNIPPET} />
        </Disclosure>
      </div>

      <div className="mt-8 flex flex-wrap items-baseline gap-x-8 gap-y-3 text-sm">
        <Link
          href={`/gate?chain=${chain.id}`}
          className="inline-flex min-h-12 items-center justify-center bg-ink px-6 font-sans text-base font-medium text-paper transition-colors hover:bg-terra"
        >
          Try a permission check →
        </Link>
        <Link
          href={`/embed?chain=${chain.id}`}
          className="inline-flex min-h-11 items-center text-sm text-ink underline decoration-rule underline-offset-4 hover:decoration-terra"
        >
          Embed a badge
        </Link>
        <Link
          href={`/capabilities?chain=${chain.id}`}
          className="inline-flex min-h-11 items-center text-sm text-ink-soft underline decoration-rule underline-offset-4 hover:text-ink hover:decoration-terra"
        >
          Permission IDs
        </Link>
        <a
          href="https://github.com/sneldao/ligis?tab=readme-ov-file#quickstart"
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-11 items-center text-sm text-ink-soft underline decoration-rule underline-offset-4 hover:text-ink hover:decoration-terra"
        >
          README quickstart ↗
        </a>
      </div>

      <footer className="route-footer mt-20 text-xs text-ink-quiet">
        <Link
          href={home}
          className="text-ink-soft underline decoration-rule decoration-1 underline-offset-4 hover:text-ink hover:decoration-terra"
        >
          ← Home
        </Link>
        <span className="font-mono tabular">{chain.name.toLowerCase()}</span>
      </footer>
    </main>
  );
}
