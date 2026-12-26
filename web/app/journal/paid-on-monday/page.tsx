import Link from "next/link";
import { JournalArt } from "../JournalArt";

export const metadata = {
  title: "Paid on Monday. Failed on Friday.",
  description:
    "The books say paid. Four days later the bank reports a failure. What would you tell the supplier?",
  alternates: { canonical: "/journal/paid-on-monday" },
  openGraph: {
    type: "article",
    title: "Paid on Monday. Failed on Friday.",
    description:
      "The books say paid. Four days later the bank reports a failure. What would you tell the supplier?",
    url: "/journal/paid-on-monday",
  },
};

const SHA = "d34a181a0e604eca3424570e4a890922e7a88dad";

const ext =
  "text-ink-soft underline decoration-rule decoration-1 underline-offset-4 transition-colors hover:text-ink hover:decoration-terra";

export default function PaidOnMondayPage() {
  return (
    <main className="route-shell max-w-5xl">
      <div className="field-texture" aria-hidden />
      <div className="field-fog" aria-hidden />
      <header className="route-header text-xs">
        <Link href="/journal" className="eyebrow hover:text-terra">
          Ligis · Journal
        </Link>
        <span className="eyebrow">No. 01 · December 2026</span>
      </header>

      <div className="mt-8 grid items-center gap-8 md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] md:gap-8">
        <h1 className="text-balance font-sans text-4xl font-medium leading-[1.05] tracking-tight text-ink min-[390px]:text-5xl sm:text-6xl">
          Paid on Monday.{" "}
          <em className="font-serif font-normal text-terra">
            Failed on Friday.
          </em>
        </h1>
        <JournalArt />
      </div>

      <article className="mx-auto mt-12 max-w-2xl space-y-6 text-lg leading-relaxed text-ink sm:mt-16 sm:text-xl">
        <p>
          On Friday morning, a supplier calls about a $1,200 invoice. Your books
          say paid. The bank has just reported a failure. There&rsquo;s enough
          money to pay again.
        </p>
        <p>What would you tell the supplier?</p>
        <p>
          <Link href="/scenarios/late-failure" className={ext}>
            Make the call before reading on.
          </Link>{" "}
          The invoice is fictional. No sign-up, wallet or money involved.
        </p>

        <h2 className="pt-8 font-serif text-3xl italic leading-tight text-ink">
          The event our simulator couldn&rsquo;t hear
        </h2>
        <p>
          We tried two versions of the same transfer in Ligis. In each run we
          started with a fresh simulated $5,000 balance, submitted invoice
          INV-42 once and observed the balance drop to $3,800. We changed just
          one thing: whether the transfer had already been marked paid when the
          failure arrived.
        </p>

        <figure className="border-y border-rule">
          <figcaption className="eyebrow border-b border-rule py-3">
            Simulated balance after the failure notice
          </figcaption>
          {[
            ["Before the transfer was marked paid", "CANCELLED", "$5,000"],
            ["After the transfer was marked paid", "PAID", "$3,800"],
          ].map(([timing, status, balance]) => (
            <div
              key={status}
              className="grid grid-cols-2 items-baseline gap-y-2 border-b border-rule py-5 sm:grid-cols-[minmax(0,1fr)_6rem_5rem] sm:gap-x-5"
            >
              <p className="col-span-2 font-serif text-lg sm:col-span-1">
                {timing}
              </p>
              <p className="font-mono text-sm text-ink-soft">{status}</p>
              <p className="text-right font-mono text-sm tabular text-ink">
                {balance}
              </p>
            </div>
          ))}
          <p className="py-3 font-serif text-base italic text-ink-soft">
            Only the first run restored the $1,200. The second ignored the
            failure notice.
          </p>
        </figure>

        <p>
          That second result tells us something about our software, not where a
          bank sent the money. Our{" "}
          <a
            href={`https://github.com/sneldao/ligis/blob/${SHA}/packages/procurement/src/rail.ts#L172-L187`}
            target="_blank"
            rel="noreferrer"
            className={ext}
          >
            simulator ↗
          </a>{" "}
          treats PAID as final. It can&rsquo;t tell us what to do on Friday.
        </p>
        <p>
          <a
            href="https://developers.routable.com/docs/payment-statuses"
            target="_blank"
            rel="noreferrer"
            className={ext}
          >
            Routable ↗
          </a>{" "}
          describes rare cases where a bank reports an account error after an
          item reaches completed. Its status history records when each change
          occurred.{" "}
          <a
            href="https://docs.stripe.com/api/payouts/object"
            target="_blank"
            rel="noreferrer"
            className={ext}
          >
            Stripe ↗
          </a>{" "}
          also documents payouts that initially appear paid and later become
          failed. These are different products. Neither example tells us how
          often this happens, or that either provider would send a duplicate.
        </p>

        <h2 className="pt-8 font-serif text-3xl italic leading-tight text-ink">
          Three questions for Friday
        </h2>
        <p>
          <strong className="font-medium text-ink">
            Which transfer failed?
          </strong>{" "}
          Match the notice to the original transfer, not just the amount. Two
          payments to the same supplier can both be $1,200. Keep Monday&rsquo;s
          record and Friday&rsquo;s notice together.
        </p>
        <p>
          <strong className="font-medium text-ink">
            Did the money come back?
          </strong>{" "}
          Ask for a posted return linked to that transfer, or an equivalent
          confirmation from the provider. A person clicking
          &ldquo;reviewed&rdquo; is evidence of a review. It doesn&rsquo;t tell
          us where the money is.
        </p>
        <p>
          <strong className="font-medium text-ink">
            Is the invoice still due?
          </strong>{" "}
          Even a matched return doesn&rsquo;t settle this. Perhaps a colleague
          paid by another route. Reconcile the books, then recheck the amount,
          destination and approval before considering a replacement.
        </p>

        <p>Here&rsquo;s what I&rsquo;d tell the supplier:</p>
        <blockquote className="border-l-2 border-terra pl-5 font-serif text-xl italic leading-relaxed text-terra sm:text-2xl">
          We received a failure notice about Monday&rsquo;s transfer.
          We&rsquo;re checking it against the bank record before sending
          anything again. I&rsquo;ll update you by 3 pm today, even if
          we&rsquo;re still waiting.
        </blockquote>
        <p>
          That&rsquo;s a commitment an agent can hand to a person without
          promising another payment.
        </p>

        <details className="group border-y border-rule">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 font-sans text-base font-medium text-ink marker:hidden transition-colors hover:text-terra focus-visible:outline-terra motion-reduce:transition-none">
            A test you can borrow
            <span
              aria-hidden
              className="font-mono text-lg leading-none text-ink-quiet transition-transform group-open:rotate-45 motion-reduce:transition-none"
            >
              +
            </span>
          </summary>
          <div className="space-y-6 pb-6">
            <p>
              Keep the failure notice and the reviewer&rsquo;s sign-off fixed.
              Change only the return evidence. Then change only the invoice
              record. Does your agent know when to investigate, when to
              reconcile and when to review the terms again?
            </p>
            <p>
              Our{" "}
              <a
                href={`https://github.com/sneldao/ligis/blob/${SHA}/web/test/payment-scenarios.test.ts#L49-L83`}
                target="_blank"
                rel="noreferrer"
                className={ext}
              >
                policy tests ↗
              </a>{" "}
              model those decisions separately from the transfer simulator. They
              do not read a bank feed, reopen a paid invoice or authorize a
              replacement. After choosing an answer in the exercise, open{" "}
              <strong className="font-medium">Reuse this test</strong> for the
              JSON case.
            </p>
          </div>
        </details>

        <p>
          What record would change your mind on Friday? A field name or
          fictional example is enough. Please leave out customer and account
          details.
        </p>
      </article>

      <footer className="route-footer mt-20 flex flex-wrap items-baseline gap-x-8 gap-y-3 text-xs text-ink-quiet sm:mt-32">
        <Link
          href="/journal"
          className="text-ink-soft underline decoration-rule decoration-1 underline-offset-4 transition-colors hover:text-ink hover:decoration-terra"
        >
          ← Journal
        </Link>
        <Link
          href="/scenarios"
          className="text-ink-soft underline decoration-rule decoration-1 underline-offset-4 transition-colors hover:text-ink hover:decoration-terra"
        >
          Payment scenarios →
        </Link>
      </footer>
    </main>
  );
}
