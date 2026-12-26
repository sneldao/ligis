import { Suspense } from "react";
import Link from "next/link";
import { ShareLinkCounter } from "@/components/ShareLinkCounter";
import { GateDecision } from "@/components/GateDecision";
import {
  CHAINS,
  ZCASH_TESTNET,
  getChain,
  isPasskeyIssuer,
  type ChainNetwork,
} from "@/lib/network";
import { capabilities } from "@/lib/chain";
import { isCasperChain } from "@/lib/chain-router";
import { verifySubject } from "@/lib/verify";
import { resolveSubject, type ChainVerdict } from "@/lib/resolve";
import { DEMO_GATE_SAMPLES } from "@/lib/demo-subjects";
import { Disclosure } from "@/components/Disclosure";
import { GateVerdict } from "@/components/GateVerdict";
import { GateStates } from "@/components/GateStates";
import { GateFormShell } from "@/components/GateFormShell";
import { ChainSwitchHint } from "@/components/ChainSwitchHint";
import { JevTelemetry } from "@/components/JevTelemetry";
import { CopyButton } from "@/components/CopyButton";
import { SituationCast } from "@/components/SituationCast";
import { SITE_URL } from "@/lib/site";
import { getSituation, SITUATIONS } from "@/lib/situations";
import { chainSwitchHref } from "@/lib/subject-format";

import { parsePaymentAmount } from "@/lib/payment-asset";
export const dynamic = "force-dynamic";

type SearchParams = Promise<{
  subject?: string;
  capability?: string;
  chain?: string;
  situation?: string;
  amountUsd?: string;
  purpose?: string;
  mandatePayees?: string;
  mandateMaxUsd?: string;
  mandateExpectedUsd?: string;
  tokenSymbol?: string;
  chainId?: string;
  amountBaseUnits?: string;
  mode?: string;
}>;

export const metadata = {
  title: "The Gate",
  description:
    "Verify a wallet permission or check a proposed payment against the terms you supply. Neither check sends money.",
  robots: { index: true, follow: true },
};

function gateParams(
  chain: ChainNetwork | null,
  subject: string,
  capability: string,
  situation?: string,
  amountUsd?: number,
  purpose?: string,
  mandate?: { payees?: string; maxUsd?: string; expectedUsd?: string },
): string {
  const params = new URLSearchParams();
  if (chain) params.set("chain", chain.id);
  params.set("subject", subject);
  params.set("capability", capability);
  if (situation) params.set("situation", situation);
  if (amountUsd !== undefined) params.set("amountUsd", String(amountUsd));
  if (purpose) params.set("purpose", purpose);
  if (mandate?.payees) params.set("mandatePayees", mandate.payees);
  if (mandate?.maxUsd) params.set("mandateMaxUsd", mandate.maxUsd);
  if (mandate?.expectedUsd)
    params.set("mandateExpectedUsd", mandate.expectedUsd);
  return params.toString();
}

function verifyHref(
  chain: ChainNetwork | null,
  subject: string,
  capability: string,
  situation?: string,
): string {
  return `/gate?${gateParams(chain, subject, capability, situation)}`;
}

export default async function VerifyPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  // Unscoped (`?chain=` absent) is the product default: resolve the subject
  // across every registry it could live on. An explicit ?chain= gives a
  // scoped, single-registry read for demos and debugging.
  const scoped = params.chain !== undefined;
  const chain = getChain(params);
  const situation = getSituation(params.situation);
  const demoSubjects = scoped
    ? (DEMO_GATE_SAMPLES[chain.id] ?? []).map((s) => ({ ...s, tag: "" }))
    : // Monad first — richest provenance; matches candidate order in resolve.
      [...CHAINS, ZCASH_TESTNET]
        .sort((a) => (a.id === "monad-testnet" ? -1 : 0))
        .flatMap((c) =>
          (DEMO_GATE_SAMPLES[c.id] ?? []).map((s) => ({
            ...s,
            tag: ` · ${c.shortName}`,
          })),
        );
  const casper = scoped && isCasperChain(chain);

  const rawCap = params.capability ?? situation?.capability ?? undefined;
  const rawSubject = params.subject;
  const defaultSample = demoSubjects[0];
  const defaultSubject = defaultSample?.subject ?? "";
  const defaultCapability =
    rawCap ?? situation?.capability ?? defaultSample?.capability ?? "kyc.basic";

  const subjectForVerdict =
    rawSubject ?? (situation ? defaultSubject : undefined);
  const capForVerdict = rawCap ?? (situation ? defaultCapability : undefined);
  const showVerdict = Boolean(subjectForVerdict && capForVerdict);

  // Decision mode: when amountUsd and purpose are provided, run the full
  // pre-payment decision (decide()) via the client-side GateDecision component.
  // Mandate (contracted terms) is optional: a blank allowlist sends no
  // payees, so right-payee stays SKIPPED ("no contracted payee") rather than
  // comparing the payee with itself. Tick the box to state the contract.
  const decisionAmountUsd =
    params.amountUsd !== undefined ? Number(params.amountUsd) : undefined;
  const decisionPurpose = params.purpose ?? undefined;
  // Optional explicit token leg (e.g. tokenSymbol=ZEC&amountBaseUnits=25000000).
  // Only forwarded when it parses; the API re-validates either way.
  const decisionPayment =
    params.tokenSymbol && decisionAmountUsd !== undefined
      ? parsePaymentAmount(
          {
            tokenSymbol: params.tokenSymbol,
            chainId: params.chainId,
            amountBaseUnits: params.amountBaseUnits,
          },
          decisionAmountUsd,
        )
      : undefined;
  const mandatePayeesRaw = params.mandatePayees?.trim() || undefined;
  const decisionMandate = {
    payees: mandatePayeesRaw
      ?.split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    maxUsd: params.mandateMaxUsd?.trim()
      ? Number(params.mandateMaxUsd)
      : undefined,
    expectedUsd: params.mandateExpectedUsd?.trim()
      ? Number(params.mandateExpectedUsd)
      : undefined,
  };
  const hasMandate =
    Boolean(mandatePayeesRaw) ||
    (decisionMandate.maxUsd !== undefined &&
      Number.isFinite(decisionMandate.maxUsd)) ||
    (decisionMandate.expectedUsd !== undefined &&
      Number.isFinite(decisionMandate.expectedUsd));
  const paymentMode =
    params.mode === "payment" ||
    params.amountUsd !== undefined ||
    params.purpose !== undefined;
  // An explicit payment request must not degrade into a green credential:
  // show the full decision only when every field it needs is valid.
  const showDecision = Boolean(
    subjectForVerdict &&
    capForVerdict &&
    decisionAmountUsd !== undefined &&
    Number.isFinite(decisionAmountUsd) &&
    decisionAmountUsd > 0 &&
    decisionPurpose?.trim(),
  );

  // Invalid optional terms or an unparsed token asset must not silently
  // drop into a credential view — the request gets an explicit alert.
  const invalidTerms =
    typeof decisionPayment === "string" ||
    [decisionMandate.maxUsd, decisionMandate.expectedUsd].some(
      (value) => value !== undefined && (!Number.isFinite(value) || value <= 0),
    );

  const shareUrl =
    showVerdict && subjectForVerdict && capForVerdict
      ? `${SITE_URL}/gate?${gateParams(
          scoped ? chain : null,
          subjectForVerdict,
          capForVerdict,
          situation?.id,
          showDecision ? decisionAmountUsd : undefined,
          showDecision ? decisionPurpose : undefined,
          showDecision && hasMandate
            ? {
                payees: mandatePayeesRaw,
                maxUsd: params.mandateMaxUsd,
                expectedUsd: params.mandateExpectedUsd,
              }
            : undefined,
        )}${
          showDecision && decisionPayment && typeof decisionPayment !== "string"
            ? `&tokenSymbol=${encodeURIComponent(decisionPayment.tokenSymbol)}&chainId=${encodeURIComponent(decisionPayment.chainId)}&amountBaseUnits=${encodeURIComponent(decisionPayment.amountBaseUnits)}`
            : ""
        }`
      : null;

  const verdictBlock =
    invalidTerms && subjectForVerdict && capForVerdict && paymentMode ? (
      <div>
        <p role="alert" className="font-serif text-base text-loss">
          Check the payment terms and currency. No payment was approved.
        </p>
      </div>
    ) : showVerdict &&
      subjectForVerdict &&
      capForVerdict &&
      (!paymentMode || showDecision) ? (
      <div>
        {showDecision ? (
          <GateDecision
            shareInline={false}
            payee={subjectForVerdict}
            amountUsd={decisionAmountUsd!}
            payment={
              decisionPayment && typeof decisionPayment !== "string"
                ? decisionPayment
                : undefined
            }
            purpose={decisionPurpose!}
            capability={capForVerdict}
            situation={situation?.id}
            mandate={
              hasMandate
                ? {
                    payees: decisionMandate.payees,
                    maxUsd:
                      decisionMandate.maxUsd !== undefined &&
                      Number.isFinite(decisionMandate.maxUsd)
                        ? decisionMandate.maxUsd
                        : undefined,
                    expectedUsd:
                      decisionMandate.expectedUsd !== undefined &&
                      Number.isFinite(decisionMandate.expectedUsd)
                        ? decisionMandate.expectedUsd
                        : undefined,
                  }
                : undefined
            }
          />
        ) : (
          <Suspense
            fallback={
              <p className="font-serif text-lg italic text-ink-quiet">
                Reading registry…
              </p>
            }
          >
            {scoped ? (
              <Result
                chain={chain}
                subject={subjectForVerdict}
                capability={capForVerdict}
              />
            ) : (
              <Resolved
                subject={subjectForVerdict}
                capability={capForVerdict}
              />
            )}
          </Suspense>
        )}
        {shareUrl ? (
          <div className="mt-9">
            <Disclosure title="Share this check">
              <div className="flex flex-wrap items-baseline gap-4">
                <code
                  tabIndex={0}
                  aria-label="Share URL"
                  className="block min-w-0 flex-1 basis-72 break-all whitespace-pre-wrap bg-paper-deep px-5 py-4 font-mono text-[12px] leading-relaxed tabular text-ink"
                >
                  {shareUrl}
                </code>
                <CopyButton
                  value={shareUrl}
                  label="copy"
                  className="shrink-0"
                />
              </div>
              <p className="mt-3 max-w-xl font-serif text-sm italic leading-relaxed text-ink-quiet">
                Anyone with this link can see the details and rerun the check.
              </p>
            </Disclosure>
          </div>
        ) : null}
      </div>
    ) : null;

  const settlementReceipt =
    !scoped || chain.id === "monad-testnet" ? (
      <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-quiet">
        settlement receipt ·{" "}
        <a
          href="https://testnet.monadscan.com/tx/0x5c434cce1b5df140ce13707f23717000af850e08254a8e62aacff85e54c19b65"
          target="_blank"
          rel="noreferrer"
          className="text-ink-soft underline decoration-rule decoration-1 underline-offset-4 hover:text-ink hover:decoration-terra"
        >
          x402 facilitator tx 0x5c43··9b65
        </a>
      </p>
    ) : undefined;

  return (
    <main className="route-shell max-w-3xl">
      <div className="field-texture" aria-hidden />
      <div className="field-fog" aria-hidden />
      <Suspense>
        <ShareLinkCounter bucket="share:gate" />
      </Suspense>
      <header className="route-header text-xs">
        <p className="eyebrow">Ligis · Gate</p>
        {scoped ? (
          <a
            href={paymentMode ? "/gate?mode=payment" : "/gate"}
            className="text-sm text-ink-soft underline underline-offset-4"
          >
            {chain.name} · Clear filter
          </a>
        ) : null}
      </header>

      <GateFormShell
        chainId={scoped ? chain.id : undefined}
        situationId={situation?.id}
        startInPaymentMode={paymentMode}
        defaultSubject={rawSubject ?? defaultSubject}
        defaultCapability={defaultCapability}
        defaultAmountUsd={params.amountUsd}
        defaultPurpose={params.purpose}
        defaultMandate={
          params.mandatePayees ||
          params.mandateMaxUsd ||
          params.mandateExpectedUsd
            ? {
                payees: params.mandatePayees,
                maxUsd: params.mandateMaxUsd,
                expectedUsd: params.mandateExpectedUsd,
              }
            : undefined
        }
        capabilityOptions={capabilities}
        samples={demoSubjects.map(({ subject, capability, label, tag }) => ({
          subject,
          capability,
          label: label + tag,
        }))}
        situationLabel={situation?.moment}
      >
        {verdictBlock}
      </GateFormShell>

      <Disclosure name="gate-tools" title="Gate examples">
        <Link
          href="/scenarios"
          className="mb-4 inline-flex min-h-11 items-center text-ink underline decoration-terra underline-offset-4"
        >
          Try the payment scenarios →
        </Link>
        {!situation ? (
          <SituationCast chainId={scoped ? chain.id : undefined} />
        ) : (
          <ul
            id="situations"
            className="flex flex-wrap gap-x-5 gap-y-2 font-mono text-[11px] uppercase tracking-[0.12em]"
          >
            {SITUATIONS.map((s) => (
              <li key={s.id}>
                {s.id === situation.id ? (
                  <span className="text-ink">{s.role}</span>
                ) : (
                  <a
                    href={`/gate?${scoped ? `chain=${chain.id}&` : ""}situation=${s.id}&capability=${s.capability}`}
                    className="text-ink-quiet underline decoration-rule decoration-1 underline-offset-4 hover:text-ink hover:decoration-terra"
                  >
                    {s.role}
                  </a>
                )}
              </li>
            ))}
          </ul>
        )}
      </Disclosure>

      <Disclosure name="gate-tools" title="For developers" id="developers">
        <pre
          tabIndex={0}
          aria-label="Example request"
          className="overflow-x-auto bg-paper-deep px-5 py-4 font-mono text-[12px] leading-relaxed tabular text-ink"
        >
          {scoped
            ? `GET /gate?chain=${chain.id}&subject=${casper ? "account-hash-..." : "0x..."}&capability=${capForVerdict ?? "kyc.basic"}`
            : `GET /gate?subject=0x...&capability=${capForVerdict ?? "kyc.basic"}`}
        </pre>
        <div className="mt-4">
          <Disclosure title="API access example">
            <p className="mb-4 font-serif text-sm italic text-ink-quiet">
              Separate example · not this payment
            </p>
            <GateStates receipt={settlementReceipt} />
          </Disclosure>
          {process.env.NEXT_PUBLIC_LIGIS_GATE_URL ? (
            <Disclosure title="Intent activity">
              <JevTelemetry />
            </Disclosure>
          ) : null}
          <p className="mt-4 max-w-prose font-serif text-xs italic leading-relaxed text-ink-quiet">
            Privacy: aggregate counters of which branches ran; no payee, amount,
            or IP is logged.
          </p>
        </div>
      </Disclosure>

      <footer className="route-footer mt-16 text-xs text-ink-quiet">
        <a
          href="/"
          className="text-ink-soft underline decoration-rule decoration-1 underline-offset-4 hover:text-ink hover:decoration-terra"
        >
          Home
        </a>
        <a
          href="/proofs"
          className="text-ink-soft underline decoration-rule decoration-1 underline-offset-4 hover:text-ink hover:decoration-terra"
        >
          Evidence
        </a>
        {scoped ? (
          <a
            href={chain.explorerUrl}
            target="_blank"
            rel="noreferrer"
            className="text-ink-soft underline decoration-rule decoration-1 underline-offset-4 hover:text-ink hover:decoration-terra"
          >
            {casper ? "cspr.live" : "explorer"} ↗
          </a>
        ) : null}
      </footer>
    </main>
  );
}

async function Result({
  chain,
  subject,
  capability,
}: {
  chain: ChainNetwork;
  subject: string;
  capability: string;
}) {
  const outcome = await verifySubject(chain, subject, capability);

  if (!outcome.ok) {
    const href = outcome.mismatch
      ? chainSwitchHref({
          path: "/gate",
          chainId: outcome.mismatch.suggestedChainId,
          subject,
          capability,
        })
      : null;
    return (
      <div className="space-y-3">
        <p role="alert" className="font-serif text-base text-loss">
          {outcome.error}
        </p>
        {outcome.mismatch && href ? (
          <ChainSwitchHint mismatch={outcome.mismatch} href={href} />
        ) : null}
      </div>
    );
  }

  const passkeyIssuer = isPasskeyIssuer(outcome.issuer, chain.id);
  const selfIssued = outcome.selfIssued ?? false;

  return (
    <GateVerdict
      verdict={{
        capable: outcome.capable,
        subject: outcome.subject,
        capabilityId: outcome.capabilityId,
        issuer: outcome.issuer,
        expiresAt: outcome.expiresAt,
        revoked: outcome.revoked,
      }}
      explorerUrl={chain.explorerUrl}
      source={`${chain.name} state`}
      issuerNote={
        selfIssued ? (
          <p className="text-loss">
            Self-issued credential (issuer === subject). Not trustworthy.
          </p>
        ) : passkeyIssuer ? (
          <>
            The issuer is a passkey, not a server key — the WebAuthn assertion
            was verified on-chain by Monad&rsquo;s P256 precompile at{" "}
            <span className="font-mono not-italic">0x0100</span>.{" "}
            <Link
              href="/passkey"
              className="not-italic underline decoration-rule decoration-1 underline-offset-4 hover:text-ink hover:decoration-terra"
            >
              run the ceremony
            </Link>
          </>
        ) : undefined
      }
    />
  );
}

/** Per-chain evidence line for a resolved (unscoped) read. */
function ProvenanceRow({
  verdict,
  subject,
  capability,
}: {
  verdict: ChainVerdict;
  subject: string;
  capability: string;
}) {
  const { chain, outcome } = verdict;
  const state = !outcome.ok ? (
    <span className="text-ink-quiet">read unreachable</span>
  ) : outcome.capable ? (
    <span className="text-good">
      vouched
      {isPasskeyIssuer(outcome.issuer, chain.id) ? " · passkey" : ""}
    </span>
  ) : outcome.revoked ? (
    <span className="text-loss">revoked</span>
  ) : (
    <span className="text-ink-quiet">no credential</span>
  );

  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-t border-rule-soft py-2.5 font-mono text-[11px] uppercase tracking-[0.14em] first:border-t-0">
      <span className="text-ink-soft">{chain.name.toLowerCase()}</span>
      <span className="flex items-baseline gap-4">
        {state}
        <a
          href={verifyHref(chain, subject, capability)}
          className="text-ink-quiet underline decoration-rule decoration-1 underline-offset-4 hover:text-ink hover:decoration-terra"
        >
          scoped read →
        </a>
      </span>
    </div>
  );
}

/**
 * Chain-agnostic read: the subject resolves across every registry it could
 * live on; the verdict features the vouching chain and the provenance rows
 * show what each registry said.
 */
async function Resolved({
  subject,
  capability,
}: {
  subject: string;
  capability: string;
}) {
  const res = await resolveSubject(subject, capability);

  if (!res.ok) {
    return (
      <p role="alert" className="font-serif text-base text-loss">
        {res.error}
      </p>
    );
  }

  const { primary } = res;
  const outcome = primary.outcome;
  if (!outcome.ok) return null; // resolveSubject only sets primary from ok reads
  const passkeyIssuer = isPasskeyIssuer(outcome.issuer, primary.chain.id);
  const selfIssued = res.selfIssued ?? false;

  return (
    <div className="space-y-8">
      <GateVerdict
        verdict={{
          capable: res.capable,
          subject: outcome.subject,
          capabilityId: outcome.capabilityId,
          issuer: outcome.issuer,
          expiresAt: outcome.expiresAt,
          revoked: outcome.revoked,
        }}
        explorerUrl={primary.chain.explorerUrl}
        source={`${primary.chain.name} state`}
        issuerNote={
          selfIssued ? (
            <p className="text-loss">
              Self-issued credential (issuer === subject). Not trustworthy.
            </p>
          ) : passkeyIssuer ? (
            <>
              The issuer is a passkey, not a server key — the WebAuthn assertion
              was verified on-chain by Monad&rsquo;s P256 precompile at{" "}
              <span className="font-mono not-italic">0x0100</span>.{" "}
              <Link
                href="/passkey"
                className="not-italic underline decoration-rule decoration-1 underline-offset-4 hover:text-ink hover:decoration-terra"
              >
                run the ceremony
              </Link>
            </>
          ) : undefined
        }
      />
      {res.verdicts.length > 1 ? (
        <Disclosure title={`Registry details (${res.verdicts.length})`}>
          <div className="border-t border-rule-soft">
            {res.verdicts.map((v) => (
              <ProvenanceRow
                key={v.chain.id}
                verdict={v}
                subject={res.subject}
                capability={res.capabilityId}
              />
            ))}
          </div>
        </Disclosure>
      ) : null}
    </div>
  );
}
