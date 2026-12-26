import { getAddress, type Address } from "viem";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AddressDisplay } from "@/components/AddressDisplay";
import { AgentHero } from "@/components/catalog/AgentHero";
import { ChainBadge } from "@/components/ChainBadge";
import { Disclosure } from "@/components/Disclosure";
import { Rule } from "@/components/Rule";
import { ShareRow } from "@/components/ShareRow";
import { Snippet } from "@/components/Snippet";
import { capabilities } from "@/lib/chain";
import {
  readAgentSnapshot,
  readCapabilityHistory,
  isCasperChain,
} from "@/lib/chain-router";
import { envioConfigured } from "@/lib/envio";
import { readErc8004Profile, ERC8004_EXPLORER } from "@/lib/erc8004";
import { getChain, isPasskeyIssuer, type ChainNetwork } from "@/lib/network";
import { isCasperAddress } from "@/lib/chain-casper";
import { monthYear, truncateAddress, truncateHash } from "@/lib/format";
import { PERMISSION_LABELS } from "@/lib/capabilities-client";
import { SITE_URL } from "@/lib/site";

type Params = { address: string };
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export const dynamic = "force-dynamic";

function normalizeForChain(raw: string, chain: ChainNetwork): string | null {
  if (isCasperChain(chain)) {
    return isCasperAddress(raw) ? raw : null;
  }
  if (!/^0x[0-9a-fA-F]{40}$/.test(raw)) return null;
  try {
    return getAddress(raw) as Address;
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<Params>;
  searchParams: SearchParams;
}) {
  const { address } = await params;
  const chain = getChain(await searchParams);
  const normal = normalizeForChain(address, chain);
  if (!normal) return { title: "Unknown address — Ligis" };
  return {
    title: `Agent ${truncateAddress(normal)} — Ligis`,
    description: `Identity, credentials, and evidence for agent ${normal} on ${chain.name}.`,
  };
}

export default async function AgentPage({
  params,
  searchParams,
}: {
  params: Promise<Params>;
  searchParams: SearchParams;
}) {
  const { address: raw } = await params;
  const chain = getChain(await searchParams);
  const address = normalizeForChain(raw, chain);
  if (!address) notFound();

  const isCasper = isCasperChain(chain);

  const snap = await readAgentSnapshot(chain, address);
  const heldCount = snap.held.length;
  const erc8004 =
    chain.id === "monad-testnet" && !isCasper
      ? await readErc8004Profile(address as Address).catch(() => null)
      : null;

  const capMap = new Map(capabilities.map((c) => [c.hash.toLowerCase(), c.id]));
  const history = snap.exists
    ? await readCapabilityHistory(chain, address)
    : [];
  const historyViaEnvio = chain.id === "monad-testnet" && envioConfigured();
  const chainQs = `?chain=${chain.id}`;

  return (
    <>
      <AgentHero
        address={address}
        heldCount={heldCount}
        fieldHref={`/field?view=list&chain=${chain.id}`}
      />

      <main className="route-shell max-w-5xl pb-16 sm:pb-24">
        <header className="route-header text-xs">
          <p className="eyebrow">Ligis · Payee profile</p>
          <ChainBadge chain={chain} />
        </header>

        <section className="mt-10 sm:mt-12">
          <h1 className="display text-4xl text-ink sm:text-[5rem]">
            {truncateAddress(address, 6, 4)}
          </h1>
          <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.14em] text-ink-quiet">
            {snap.exists ? "Registered agent" : "No agent record found"} ·{" "}
            {heldCount} {heldCount === 1 ? "permission" : "permissions"}
          </p>
          <div className="mt-6">
            <Link
              href={`/gate${chainQs}&subject=${encodeURIComponent(address)}`}
              className="inline-flex min-h-12 items-center justify-center bg-ink px-6 font-sans text-base font-medium text-paper transition-colors hover:bg-terra"
            >
              Check permission →
            </Link>
          </div>
        </section>

        <div className="mt-10">
          <Disclosure name="profile" title="Wallet details">
            <AddressDisplay
              address={address}
              variant="block"
              explorerHref={`${chain.explorerUrl}/${isCasper ? "account" : "address"}/${address}`}
            />
            <div className="mt-6 grid grid-cols-2 gap-x-6 gap-y-6 text-sm sm:grid-cols-4 sm:gap-x-10">
              <Fact label="status">{snap.exists ? "active" : "no agent"}</Fact>
              <Fact label="token">
                {snap.exists ? `#${snap.tokenId.toString()}` : "—"}
              </Fact>
              <Fact label="controller">
                {snap.controller ? (
                  <AddressDisplay
                    address={snap.controller}
                    copy={false}
                    head={5}
                    tail={3}
                    explorerHref={`${chain.explorerUrl}/${isCasper ? "account" : "address"}/${snap.controller}`}
                  />
                ) : (
                  "—"
                )}
              </Fact>
              <Fact label="credentials held">
                <span className="font-mono tabular text-ink">{heldCount}</span>
              </Fact>
            </div>
          </Disclosure>
        </div>

        <section className="mt-10">
          <header className="flex items-baseline justify-between">
            <p className="eyebrow">Permissions</p>
          </header>
          <div className="mt-6">
            <div className="hidden grid-cols-[1fr_auto_auto] items-baseline gap-x-8 py-3 text-[11px] uppercase tracking-[0.16em] text-ink-quiet sm:grid">
              <span>permission</span>
              <span>issuer</span>
              <span className="w-28 text-right">expires</span>
            </div>
            <Rule />
            {snap.held.length === 0 ? (
              <div className="py-12">
                <p className="font-serif text-base italic text-ink-quiet">
                  No permissions found in this registry scan.
                </p>
              </div>
            ) : (
              snap.held.map(({ capability, view }) => (
                <div key={capability.id}>
                  <div className="grid grid-cols-1 gap-y-1 py-5 text-sm sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-baseline sm:gap-x-8">
                    <div className="space-y-1">
                      <span className="font-serif text-base text-ink">
                        {PERMISSION_LABELS[capability.id] ?? capability.label}
                      </span>
                      <p className="break-all font-mono text-[11px] tabular text-ink-quiet">
                        {capability.id}
                      </p>
                    </div>
                    <span className="col-span-1 font-mono tabular text-ink-soft">
                      <span className="mr-2 text-[11px] uppercase tracking-[0.14em] text-ink-quiet sm:hidden">
                        issuer
                      </span>
                      {isPasskeyIssuer(view.issuer, chain.id) ? (
                        <>
                          <span className="text-ink">passkey</span>
                          <span className="text-ink-quiet">
                            {" "}
                            · p256 · 0x0100
                          </span>
                        </>
                      ) : (
                        truncateAddress(view.issuer, 5, 3)
                      )}
                    </span>
                    <span className="font-mono tabular text-ink-soft sm:w-28 sm:text-right">
                      <span className="mr-2 text-[11px] uppercase tracking-[0.14em] text-ink-quiet sm:hidden">
                        Expiry
                      </span>
                      {view.expiresAt === 0n
                        ? "no expiry"
                        : view.expiresAt < BigInt(Math.floor(Date.now() / 1000))
                          ? "expired"
                          : monthYear(view.expiresAt)}
                    </span>
                  </div>
                  <Rule tone="soft" />
                </div>
              ))
            )}
          </div>
        </section>

        {snap.exists ? (
          <div className="mt-10">
            <Disclosure
              name="profile"
              title={`Permission history (${history.length})`}
            >
              <p className="mb-4 font-mono text-xs tabular text-ink-quiet">
                {historyViaEnvio
                  ? "Envio HyperIndex"
                  : "AgentCapabilityChanged"}
              </p>
              {history.length > 0 ? (
                <div className="mt-6">
                  <div className="hidden grid-cols-[1fr_auto_auto_auto] items-baseline gap-x-8 py-3 text-[11px] uppercase tracking-[0.16em] text-ink-quiet sm:grid">
                    <span>capability</span>
                    <span className="w-20">status</span>
                    <span className="w-20 text-right">block</span>
                    <span className="w-32 text-right">tx</span>
                  </div>
                  <Rule />
                  {history.slice(0, 20).map((h, i) => {
                    const capName =
                      capMap.get(h.capabilityHash.toLowerCase()) ??
                      truncateHash(h.capabilityHash, 8, 6);
                    return (
                      <div key={`${h.txHash}-${h.logIndex}-${i}`}>
                        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 py-4 text-sm sm:grid-cols-[1fr_auto_auto_auto] sm:gap-x-8">
                          <span className="break-all font-mono tabular text-ink">
                            {capName}
                          </span>
                          <span
                            className={`w-20 text-right font-mono text-[11px] uppercase tracking-[0.16em] sm:text-left ${h.capable ? "text-good" : "text-loss"}`}
                          >
                            {h.capable ? "gained" : "lost"}
                          </span>
                          <span className="col-span-2 font-mono tabular text-ink-soft sm:col-span-1 sm:w-20 sm:text-right">
                            <span className="mr-2 text-[11px] uppercase tracking-[0.14em] text-ink-quiet sm:hidden">
                              block
                            </span>
                            {h.blockNumber.toString()}
                          </span>
                          <span className="col-span-2 font-mono tabular text-ink-soft sm:col-span-1 sm:w-32 sm:text-right">
                            <span className="mr-2 text-[11px] uppercase tracking-[0.14em] text-ink-quiet sm:hidden">
                              tx
                            </span>
                            <a
                              href={`${chain.explorerUrl}/tx/${h.txHash}`}
                              target="_blank"
                              rel="noreferrer"
                              className="underline decoration-rule decoration-1 underline-offset-4 transition-colors hover:text-ink hover:decoration-terra"
                            >
                              {truncateHash(h.txHash, 8, 6)}
                            </a>
                          </span>
                        </div>
                        <Rule tone="soft" />
                      </div>
                    );
                  })}
                  {history.length > 20 ? (
                    <p className="py-4 text-center font-serif text-xs italic text-ink-quiet">
                      Showing 20 of {history.length} events.
                    </p>
                  ) : null}
                </div>
              ) : (
                <div className="mt-6 max-w-xl">
                  <p className="font-serif text-base italic text-ink-quiet">
                    No capability changes recorded yet.
                  </p>
                  <p className="mt-3 font-serif text-sm leading-relaxed text-ink-soft">
                    {historyViaEnvio
                      ? "Envio is indexing this chain from deploy — new issue and revoke events will appear here once they land."
                      : "Run the Steward loop or issue credentials via the CLI to populate this history."}
                  </p>
                  <Link
                    href={`/steward${chainQs}`}
                    className="mt-5 inline-block text-sm text-terra underline decoration-terra/40 decoration-1 underline-offset-4 transition-colors hover:decoration-terra"
                  >
                    Open the steward →
                  </Link>
                </div>
              )}
            </Disclosure>
          </div>
        ) : null}

        {erc8004 ? (
          <Disclosure name="profile" title="ERC-8004 identity">
            <p className="mb-4 font-mono text-xs tabular text-ink-quiet">
              trustless agents registry
            </p>
            <div className="mt-6 grid grid-cols-2 gap-x-6 gap-y-6 text-sm sm:grid-cols-4 sm:gap-x-10">
              <Fact label="agentId">
                <span className="font-mono tabular">
                  #{erc8004.agentId.toString()}
                </span>
              </Fact>
              <Fact label="role">
                {erc8004.isLigisSteward ? "ligis steward" : "gated agent"}
              </Fact>
              <Fact label="gate feedback">
                <span className="font-mono tabular">
                  {erc8004.feedbackCount.toString()}
                </span>
              </Fact>
              <Fact label="score">
                <span className="font-mono tabular">
                  {erc8004.feedbackCount > 0n
                    ? `${erc8004.summaryValue.toString()}`
                    : "—"}
                </span>
              </Fact>
            </div>
            <p className="mt-6 max-w-prose font-serif text-sm leading-relaxed text-ink-soft">
              This wallet is bound to an ERC-8004 identity on Monad&rsquo;s
              singleton IdentityRegistry. Every Ligis gate decision about it is
              written to the standard ReputationRegistry as{" "}
              <span className="font-mono text-ink">ligis.gate</span> feedback —
              readable by any agent, indexer, or contract on the network.
            </p>
            {erc8004.feedback.length > 0 ? (
              <div className="mt-8">
                <div className="hidden grid-cols-[1fr_auto_auto] items-baseline gap-x-8 py-3 text-[11px] uppercase tracking-[0.16em] text-ink-quiet sm:grid">
                  <span>capability</span>
                  <span className="w-20">verdict</span>
                  <span className="w-28 text-right">score</span>
                </div>
                <Rule />
                {erc8004.feedback.map((f) => (
                  <div key={`${f.client}-${f.index}`}>
                    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 py-4 text-sm sm:grid-cols-[1fr_auto_auto] sm:gap-x-8">
                      <span className="font-mono tabular text-ink">
                        {f.tag2 || f.tag1}
                      </span>
                      <span
                        className={`w-20 text-right font-mono text-[11px] uppercase tracking-[0.16em] sm:text-left ${f.value > 0n ? "text-good" : "text-loss"}`}
                      >
                        {f.revoked ? "revoked" : f.value > 0n ? "go" : "stop"}
                      </span>
                      <span className="w-28 text-right font-mono tabular text-ink-soft">
                        {f.value.toString()}
                        {f.valueDecimals > 0 ? `e-${f.valueDecimals}` : ""}
                      </span>
                    </div>
                    <Rule tone="soft" />
                  </div>
                ))}
              </div>
            ) : null}
            <div className="mt-6 flex flex-wrap items-baseline gap-x-8 gap-y-3 text-sm">
              {erc8004.agentURI ? (
                <a
                  href={erc8004.agentURI}
                  target="_blank"
                  rel="noreferrer"
                  className="text-terra underline decoration-terra/40 decoration-1 underline-offset-4 transition-colors hover:decoration-terra"
                >
                  Registration file ↗
                </a>
              ) : null}
              <a
                href={ERC8004_EXPLORER.identity}
                target="_blank"
                rel="noreferrer"
                className="text-ink-soft underline decoration-rule decoration-1 underline-offset-4 transition-colors hover:text-ink hover:decoration-terra"
              >
                IdentityRegistry ↗
              </a>
              <a
                href={ERC8004_EXPLORER.reputation}
                target="_blank"
                rel="noreferrer"
                className="text-ink-soft underline decoration-rule decoration-1 underline-offset-4 transition-colors hover:text-ink hover:decoration-terra"
              >
                ReputationRegistry ↗
              </a>
            </div>
          </Disclosure>
        ) : null}

        {!snap.exists ? (
          <Disclosure name="profile" title="Register an agent">
            <p className="mt-6 font-serif text-lg leading-relaxed text-ink">
              Run the Trust Steward against this wallet and it will mint its own
              agent token, then issue the credentials its reasoning calls for.
            </p>
            <div className="mt-6 flex flex-wrap items-baseline gap-x-8 gap-y-3 text-sm">
              <Link
                href={`/steward${chainQs}`}
                className="text-terra underline decoration-terra/40 decoration-1 underline-offset-4 transition-colors hover:decoration-terra"
              >
                Watch the steward →
              </Link>
              <a
                href="https://github.com/sneldao/ligis#trust-steward-agent"
                target="_blank"
                rel="noreferrer"
                className="text-ink-soft underline decoration-rule decoration-1 underline-offset-4 transition-colors hover:text-ink hover:decoration-terra"
              >
                Read the setup ↗
              </a>
            </div>

            <pre className="mt-4 overflow-x-auto bg-paper-deep px-5 py-4 font-mono text-[13px] leading-relaxed tabular text-ink">
              {`PRIVATE_KEY=0x... ligis agent run \\\n  --goal "operate on Pharos as a portable agent"`}
            </pre>
          </Disclosure>
        ) : null}

        <ShareSection
          address={address}
          heldCount={heldCount}
          firstCapability={
            snap.held[0]?.capability.id ?? capabilities[0]?.id ?? "kyc.basic"
          }
          chainId={chain.id}
        />

        <footer className="route-footer mt-16 text-xs sm:mt-24">
          <a
            href="/"
            className="text-ink-soft underline decoration-rule decoration-1 underline-offset-4 transition-colors hover:text-ink hover:decoration-terra"
          >
            ← Home
          </a>
          <a
            href={`${chain.explorerUrl}/${isCasper ? "account" : "address"}/${address}`}
            target="_blank"
            rel="noreferrer"
            className="text-ink-soft underline decoration-rule decoration-1 underline-offset-4 transition-colors hover:text-ink hover:decoration-terra"
          >
            On{" "}
            {isCasper
              ? "cspr.live"
              : chain.id === "monad-testnet"
                ? "MonadScan"
                : "PharosScan"}{" "}
            ↗
          </a>
        </footer>
      </main>
    </>
  );
}

function ShareSection({
  address,
  heldCount,
  firstCapability,
  chainId,
}: {
  address: string;
  heldCount: number;
  firstCapability: string;
  chainId: string;
}) {
  const url = `${SITE_URL}/agent/${address}?chain=${chainId}`;
  const heldLine =
    heldCount > 0
      ? `${heldCount} recorded ${heldCount === 1 ? "permission" : "permissions"}`
      : "wallet profile";
  const text = `${truncateAddress(address)} · ${heldLine} on Ligis.`;

  const iframeCode = `<iframe
  src="${SITE_URL}/embed/verify?subject=${address}&capability=${firstCapability}&chain=${chainId}"
  width="520" height="120"
  style="border: 0; background: transparent;"
  loading="lazy"
  title="Ligis verification badge">
</iframe>`;

  return (
    <div className="mt-10">
      <Disclosure name="profile" title="Share this profile">
        <p className="max-w-prose font-serif text-base leading-relaxed text-ink-soft">
          Posting the link renders an opengraph card with the agent&rsquo;s
          generated portrait and credential count.
        </p>
        <div className="mt-6">
          <ShareRow url={url} text={text} agentAddress={address} />
        </div>
      </Disclosure>
      <Disclosure name="profile" title="Embed a badge">
        <p className="max-w-prose font-serif text-base leading-relaxed text-ink-soft">
          An iframe badge — no JavaScript — for{" "}
          <span className="font-mono text-ink">{firstCapability}</span>.
        </p>
        <div className="mt-6">
          <Snippet code={iframeCode} lang="html" />
        </div>
      </Disclosure>
    </div>
  );
}

function Fact({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <p className="eyebrow">{label}</p>
      <Rule tone="soft" />
      <div className="pt-1 text-sm text-ink">{children}</div>
    </div>
  );
}
