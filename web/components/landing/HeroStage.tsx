import Link from "next/link";
import { HeroWire } from "@/components/landing/HeroWire";
import { invoiceExample } from "@/lib/invoice-example";

export async function HeroStage() {
  const example = await invoiceExample().catch((err) => {
    console.error("invoice example replay failed", err);
    return null;
  });
  return (
    <section
      id="invoice-example"
      data-mode="incident"
      className="night-grid relative overflow-hidden"
      aria-labelledby="hero-title"
    >
      {example ? (
        <HeroWire example={example} />
      ) : (
        <div className="mx-auto max-w-6xl px-5 pt-24 pb-12 sm:px-8 sm:pt-32">
          <h1
            id="hero-title"
            className="font-sans text-4xl font-medium leading-[1.02] tracking-tight text-fog sm:text-6xl"
          >
            Should your agent pay twice?
          </h1>
          <p className="mt-6 font-mono text-[11px] uppercase tracking-[0.16em] text-fog-quiet">
            Example unavailable.{" "}
            <Link
              href="/proofs#procurement"
              className="underline decoration-rule decoration-1 underline-offset-4 hover:text-fog hover:decoration-terra"
            >
              Read the controller tests
            </Link>
          </p>
        </div>
      )}
    </section>
  );
}
