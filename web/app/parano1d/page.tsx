import Link from "next/link";
import type { Metadata } from "next";
import { Disclosure } from "@/components/Disclosure";
import { RetryExperiment } from "@/components/retry/RetryExperiment";
import { retryExperimentData } from "@/lib/invoice-example";
import { buildPaymentMemoryPack } from "@/lib/payment-memory-pack";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Can you pay INV-42 twice?",
  description:
    "Payment memory for agents, with the funded Parano1d boundary still to be proved. One invoice. One payment. Evidence anyone can check.",
};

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

export default async function Parano1dPage() {
  const { example, trace } = await retryExperimentData();
  const pack = buildPaymentMemoryPack(example);

  return (
    <main className="route-shell max-w-5xl">
      <div className="field-texture" aria-hidden />
      <div className="field-fog" aria-hidden />
      <header className="route-header text-xs">
        <p className="eyebrow">Ligis · BEYONDQUANTUM</p>
        <p className="font-mono uppercase tracking-[0.12em] text-ink-quiet">
          fixture replay
        </p>
      </header>

      <div className="mt-5 max-w-3xl sm:mt-7">
        <h1 className="text-balance font-sans text-3xl font-medium leading-[1.05] tracking-tight text-ink min-[390px]:text-4xl sm:text-5xl">
          Your budget covers it.{" "}
          <em className="font-serif font-normal text-terra">
            Do you still owe it?
          </em>
        </h1>
        <p className="mt-3 font-mono text-xs uppercase tracking-[0.12em] text-ink">
          INV-42 · Northwind Data · $1,200 · PO-104
        </p>
        <p className="mt-3 max-w-2xl font-mono text-[11px] uppercase leading-relaxed tracking-[0.12em] text-ink-quiet">
          Payment-memory fixture: working · funded Parano1d boundary: still to
          be proved · simulated rail · no money moves
        </p>
      </div>

      <RetryExperiment trace={trace} packHash={pack.packHash} />

      <section className="mt-16">
        <p className="eyebrow">Evidence file</p>
        <h2 className="mt-3 font-serif text-2xl italic leading-snug text-ink sm:text-3xl">
          Check the proof without trusting this page.
        </h2>
        <dl className="mt-6 max-w-2xl border-y border-rule py-4">
          <div className="grid gap-2 py-2 sm:grid-cols-[10rem_minmax(0,1fr)]">
            <dt className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-quiet">
              Ligis decided
            </dt>
            <dd className="text-sm leading-snug text-ink">
              controller fixture tested
            </dd>
          </div>
          <div className="grid gap-2 py-2 sm:grid-cols-[10rem_minmax(0,1fr)]">
            <dt className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-quiet">
              Operator evidence
            </dt>
            <dd className="text-sm leading-snug text-ink">
              reproducible and hash-consistent
            </dd>
          </div>
          <div className="grid gap-2 py-2 sm:grid-cols-[10rem_minmax(0,1fr)]">
            <dt className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-quiet">
              Chain execution
            </dt>
            <dd className="text-sm leading-snug text-ink">
              not yet proved — no funded receipt is present
            </dd>
          </div>
        </dl>
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2">
          <a
            href="/api/parano1d/evidence-pack"
            className="inline-flex min-h-11 items-center text-sm text-terra underline decoration-terra/40 decoration-1 underline-offset-4 hover:decoration-terra"
          >
            Download evidence file
          </a>
          <p className="font-mono text-[11px] leading-relaxed break-all text-ink-quiet">
            pack hash {pack.packHash}
          </p>
        </div>
        <div className="mt-6">
          <Disclosure name="parano1d" title="Inspect artifact inventory">
            <ul className="border-t border-rule">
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
          </Disclosure>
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
node --conditions=react-server --import tsx scripts/reproduce-payment-memory-pack.ts \\
  --out /tmp/ligis-reproduced-pack.json \\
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
