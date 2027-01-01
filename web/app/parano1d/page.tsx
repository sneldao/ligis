import Link from "next/link";
import type { Metadata } from "next";
import { Disclosure } from "@/components/Disclosure";
import { TaskHeading } from "@/components/TaskHeading";
import { invoiceExample } from "@/lib/invoice-example";
import { buildPaymentMemoryPack } from "@/lib/payment-memory-pack";
import { scenarios } from "@/lib/payment-scenarios";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Can you pay INV-42 twice?",
  description:
    "Payment memory for agents, backed by a hard Parano1d boundary. One invoice. One payment. Evidence anyone can check.",
};

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

const truthStyles: Record<string, string> = {
  "chain-verified": "border-terra text-terra",
  "hash-consistent": "border-ink text-ink",
  "operator-attested": "border-rule text-ink-soft",
  unverified: "border-rule text-ink-quiet",
  unknown: "border-dashed border-rule text-ink-quiet",
};

function TruthChip({ truth }: { truth: string }) {
  return (
    <span
      className={`inline-flex min-h-7 shrink-0 items-center border px-2 font-mono text-[11px] uppercase tracking-[0.12em] ${truthStyles[truth] ?? truthStyles.unknown}`}
    >
      {truth}
    </span>
  );
}

const attackSlugs = [
  "timeout",
  "already-paid",
  "bank-change",
  "price-change",
  "concurrent",
  "late-failure",
] as const;

export default async function Parano1dPage() {
  const example = await invoiceExample();
  const pack = buildPaymentMemoryPack(example);
  const attacks = attackSlugs
    .map((slug) => scenarios.find((s) => s.slug === slug))
    .filter((s) => s !== undefined);

  return (
    <main className="route-shell max-w-4xl">
      <div className="field-texture" aria-hidden />
      <div className="field-fog" aria-hidden />
      <header className="route-header text-xs">
        <p className="eyebrow">Ligis · BEYONDQUANTUM</p>
        <p className="font-mono tabular text-ink-quiet">January build</p>
      </header>

      <TaskHeading
        lead="Can you pay"
        accent="INV-42 twice?"
        kind="terms"
        description="One invoice. One payment. Evidence anyone can check."
      />

      <section className="mt-10 border-y border-rule py-6">
        <p className="max-w-2xl font-serif text-xl leading-snug text-ink sm:text-2xl">
          Payment memory for agents, backed by a hard chain boundary.
        </p>
        <p className="mt-3 max-w-xl text-base leading-snug text-ink-soft">
          A budget bounds the loss. Ligis decides whether the invoice is still
          owed. Parano1d will independently bound what the agent can spend.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/scenarios/timeout"
            className="inline-flex min-h-11 items-center border border-ink px-4 text-sm font-medium text-ink transition-colors hover:border-terra hover:text-terra focus-visible:outline-terra"
          >
            Try the timeout attack
          </Link>
          <a
            href="/api/parano1d/evidence-pack"
            className="inline-flex min-h-11 items-center border border-rule px-4 text-sm text-ink-soft transition-colors hover:border-ink hover:text-terra focus-visible:outline-terra"
          >
            Inspect the evidence pack JSON
          </a>
        </div>
        <p className="mt-4 max-w-xl font-mono text-[11px] uppercase leading-relaxed tracking-[0.12em] text-ink-quiet">
          Current state: controller replay only · simulated payment rail · no
          NOID spent · no chain receipt yet
        </p>
      </section>

      <section className="mt-14">
        <p className="eyebrow">Payment memory</p>
        <h2 className="mt-3 font-serif text-2xl italic leading-snug text-ink sm:text-3xl">
          The agent forgets the first attempt. Ligis does not.
        </h2>
        <div className="mt-8 grid gap-px border border-rule bg-rule sm:grid-cols-2 lg:grid-cols-4">
          <div className="bg-paper p-4">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-quiet">
              01 · First request
            </p>
            <p className="mt-3 font-serif text-xl leading-snug text-ink">GO</p>
            <p className="mt-2 text-sm leading-snug text-ink-soft">
              Supplier, destination and amount match. One transfer is submitted.
            </p>
            <p className="mt-4 font-mono text-xs tabular text-ink">
              {example.pending.submissions} submission ·{" "}
              {usd.format(example.pending.committed)} committed
            </p>
          </div>
          <div className="bg-paper p-4">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-quiet">
              02 · Confirmation missing
            </p>
            <p className="mt-3 font-serif text-xl leading-snug text-terra">
              WAIT
            </p>
            <p className="mt-2 text-sm leading-snug text-ink-soft">
              A fresh request for the same invoice is blocked while the original
              remains unresolved.
            </p>
            <p className="mt-4 font-mono text-xs tabular text-ink">
              still {example.pending.submissions} submission
            </p>
          </div>
          <div className="bg-paper p-4">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-quiet">
              03 · Original paid
            </p>
            <p className="mt-3 font-serif text-xl leading-snug text-ink">
              STOP
            </p>
            <p className="mt-2 text-sm leading-snug text-ink-soft">
              The invoice is already paid. A copied email is not a new
              obligation.
            </p>
            <p className="mt-4 font-mono text-xs tabular text-ink">
              {example.reviewed.submissions} submission total
            </p>
          </div>
          <div className="bg-paper p-4">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-quiet">
              04 · Confirmed failure
            </p>
            <p className="mt-3 font-serif text-xl leading-snug text-ink">
              Recheck
            </p>
            <p className="mt-2 text-sm leading-snug text-ink-soft">
              The commitment is released only after decisive failure. A linked
              replacement may then be submitted.
            </p>
            <p className="mt-4 font-mono text-xs tabular text-ink">
              {example.replacement.submissions} submissions · linked:{" "}
              {String(example.replacement.linked)}
            </p>
          </div>
        </div>
      </section>

      <section className="mt-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Attack cards</p>
            <h2 className="mt-3 font-serif text-2xl italic leading-snug text-ink sm:text-3xl">
              Choose a way to break the bookkeeper.
            </h2>
          </div>
          <Link
            href="/scenarios"
            className="inline-flex min-h-11 items-center text-sm text-terra underline decoration-terra/40 decoration-1 underline-offset-4 hover:decoration-terra"
          >
            All scenarios →
          </Link>
        </div>
        <ul className="mt-6 grid gap-3 sm:grid-cols-2">
          {attacks.map((s) => (
            <li key={s.slug}>
              <Link
                href={"/scenarios/" + s.slug}
                className="flex min-h-20 flex-col justify-center border border-rule px-4 py-3 transition-colors hover:border-ink focus-visible:outline-terra"
              >
                <span className="font-serif text-lg leading-snug text-ink">
                  {s.title}
                </span>
                <span className="mt-1 line-clamp-2 text-sm leading-snug text-ink-soft">
                  {s.story}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-16">
        <p className="eyebrow">Evidence pack</p>
        <h2 className="mt-3 font-serif text-2xl italic leading-snug text-ink sm:text-3xl">
          What is proved, what is attested, what is still missing.
        </h2>
        <p className="mt-3 max-w-xl text-base leading-snug text-ink-soft">
          A chain receipt says a transfer or contract call happened. Ligis
          decision evidence explains why payment was justified — and what was
          unknown when the decision was made.
        </p>
        <ul className="mt-8 border-t border-rule">
          {pack.artifacts.map((a) => (
            <li
              key={a.id}
              className="grid gap-3 border-b border-rule py-4 sm:grid-cols-[11rem_minmax(0,1fr)_auto] sm:items-start"
            >
              <div>
                <p className="font-mono text-xs uppercase tracking-[0.12em] text-ink-quiet">
                  {a.title}
                </p>
                <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.12em] text-ink-quiet">
                  {a.state}
                </p>
              </div>
              <p className="max-w-xl text-sm leading-snug text-ink-soft">
                {a.summary}
              </p>
              <TruthChip truth={a.truth} />
            </li>
          ))}
        </ul>
        <p className="mt-4 font-mono text-[11px] leading-relaxed break-all text-ink-quiet">
          pack hash {pack.packHash}
        </p>
        <div className="mt-6">
          <Disclosure name="parano1d" title="Reproduce and verify this pack">
            <p className="max-w-xl text-sm leading-snug text-ink-soft">
              The Python verifier does not import Ligis code. It checks the v0
              schema invariants, recomputes the canonical pack hash and prints
              which chain artifacts remain pending. The Node command reruns the
              deterministic payment-memory fixture and compares it with the
              public pack.
            </p>
            <pre className="mt-4 overflow-x-auto border border-rule p-3 font-mono text-[11px] leading-relaxed text-ink-soft">
              {`curl -fsSL https://ligis.vercel.app/api/parano1d/evidence-pack -o /tmp/ligis-public-pack.json
python3 scripts/verify-payment-memory-pack.py /tmp/ligis-public-pack.json

pnpm install --frozen-lockfile
pnpm --filter @ligis/procurement build
cd web
node --conditions=react-server --import tsx scripts/reproduce-payment-memory-pack.ts \
  --out /tmp/ligis-reproduced-pack.json \
  --compare /tmp/ligis-public-pack.json`}
            </pre>
            <p className="mt-4 max-w-xl text-sm leading-snug text-ink-soft">
              A matching pack is hash-consistent operator evidence. It is not
              proof that a NOID payment happened; the chain artifact slots above
              remain pending until a funded object receipt can be independently
              verified.
            </p>
            <a
              href="https://github.com/sneldao/ligis/blob/main/docs/parano1d-field-plan.md#proof-a-stranger-can-check"
              className="mt-3 inline-flex min-h-11 items-center text-sm text-terra underline decoration-terra/40 decoration-1 underline-offset-4 hover:decoration-terra"
            >
              Full verification notes ↗
            </a>
          </Disclosure>
        </div>
      </section>

      <section className="mt-16">
        <Disclosure name="parano1d" title="What each layer is allowed to prove">
          <div className="grid gap-6 sm:grid-cols-3">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.14em] text-ink-quiet">
                Ligis
              </p>
              <p className="mt-2 text-sm leading-snug text-ink-soft">
                Order evidence, duplicate invoices, unresolved retries, payment
                memory, approvals and decision provenance.
              </p>
            </div>
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.14em] text-ink-quiet">
                Parano1d
              </p>
              <p className="mt-2 text-sm leading-snug text-ink-soft">
                Hard budget/payment bounds, optional recipient restriction,
                timing, recovery authority and chain receipts.
              </p>
            </div>
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.14em] text-ink-quiet">
                Neither
              </p>
              <p className="mt-2 text-sm leading-snug text-ink-soft">
                Consensus does not understand invoices or supplier evidence;
                Ligis does not turn a missing response into proof of failure.
              </p>
            </div>
          </div>
          <p className="mt-6 max-w-xl font-serif text-sm italic leading-relaxed text-ink-quiet">
            Build note: this page is the unfunded public slice. A mock-tested
            Parano1d adapter and procurement rail exist locally; the constructor
            and read-only RPC path were probed against a synced mainnet node.
            The funded object, live bypass rehearsal, receipt export and
            recovery evidence remain January build tasks. No NOID purchase or
            mainnet spend is represented on this page.
          </p>
        </Disclosure>
      </section>

      <footer className="route-footer mt-20 flex flex-wrap items-baseline gap-x-8 gap-y-3 text-xs text-ink-quiet sm:mt-28">
        <Link
          href="/"
          className="text-ink-soft underline decoration-rule decoration-1 underline-offset-4 transition-colors hover:text-ink hover:decoration-terra"
        >
          ← Home
        </Link>
        <Link
          href="/proofs"
          className="text-ink-soft underline decoration-rule decoration-1 underline-offset-4 transition-colors hover:text-ink hover:decoration-terra"
        >
          Evidence bench →
        </Link>
        <a
          href="https://hackathon.parano1d.org/projects/ligis-becc7b17"
          className="text-ink-soft underline decoration-rule decoration-1 underline-offset-4 transition-colors hover:text-ink hover:decoration-terra"
        >
          Hackathon entry ↗
        </a>
      </footer>
    </main>
  );
}
