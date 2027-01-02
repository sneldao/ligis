"use client";

import { useState } from "react";
import { ChainBadge } from "@/components/ChainBadge";
import { GateStates } from "@/components/GateStates";
import { LiveDot } from "@/components/LiveDot";
import { Rule } from "@/components/Rule";
import { SituationCast } from "@/components/SituationCast";
import { AttemptLedger } from "@/components/retry/AttemptLedger";
import { DecisionCause } from "@/components/retry/DecisionCause";
import { ExperimentShare } from "@/components/retry/ExperimentShare";
import { PayableInvoice } from "@/components/retry/PayableInvoice";
import { RetryTab } from "@/components/retry/RetryTab";
import { PHAROS_ATLANTIC } from "@/lib/network";
import type { RetryTrace } from "@/lib/retry-trace";

/**
 * Interactive styleguide specimens — the delight primitives that page
 * authors must compose from, not reinvent.
 */
export function StyleguideInteractions({
  retryTrace,
}: {
  retryTrace: RetryTrace;
}) {
  const [synced, setSynced] = useState(false);
  const [retryPulled, setRetryPulled] = useState(false);
  const retryDecision = retryTrace.unresolved.retry.decision;
  const retryEntries = [
    {
      id: "original",
      label: "Original transfer submitted",
      state: "NOT CONFIRMED",
      tone: "progress" as const,
      detail: "confirmation missing · obligation still open",
    },
    {
      id: "retry",
      label: "Second copy evaluated",
      state: "HELD",
      tone: "loss" as const,
      detail: retryDecision.reason,
    },
  ];

  return (
    <div className="space-y-20">
      <section className="space-y-6">
        <header className="flex items-baseline justify-between">
          <p className="eyebrow">08 · GateStates</p>
          <span className="font-mono text-xs text-ink-quiet">
            401 · 402 · 200
          </span>
        </header>
        <Rule />
        <p className="max-w-prose font-serif text-sm leading-relaxed text-ink-soft">
          The x402 branch walk. Toggle only — colour and underline, never scale.
          Reuse on home and <code className="font-mono text-ink">/gate</code>;
          do not invent a second three-state control.
        </p>
        <GateStates />
      </section>

      <section className="space-y-6">
        <header className="flex items-baseline justify-between">
          <p className="eyebrow">09 · SituationCast</p>
          <span className="font-mono text-xs text-ink-quiet">
            accordion · Blind↔Gated · keys 1–5
          </span>
        </header>
        <Rule />
        <p className="max-w-prose font-serif text-sm leading-relaxed text-ink-soft">
          Moment casting. One row open. Inside: Blind↔Gated flip with ✓ GO / ✗
          STOP preview. Mode <code className="font-mono text-ink">link</code>{" "}
          deep-links to the gate;{" "}
          <code className="font-mono text-ink">sync</code> updates a live demo
          on the same page.
        </p>
        <SituationCast chainId={PHAROS_ATLANTIC.id} mode="link" />
      </section>

      <section className="space-y-6">
        <header className="flex items-baseline justify-between">
          <p className="eyebrow">10 · Payment memory desk</p>
          <span className="font-mono text-xs text-ink-quiet">
            paper · stamp · ledger · proof slip
          </span>
        </header>
        <Rule />
        <p className="max-w-prose font-serif text-sm leading-relaxed text-ink-soft">
          The retry desk makes payment memory physical without shadows or a
          browser-side payment engine.{" "}
          <code className="font-mono text-ink">PayableInvoice</code> is layered
          square paper; <code className="font-mono text-ink">RetryTab</code> is
          always a native button with optional bounded drag;{" "}
          <code className="font-mono text-ink">AttemptLedger</code> and{" "}
          <code className="font-mono text-ink">DecisionCause</code> render the
          controller replay. The full composition lives on /parano1d.
        </p>
        <div className="grid gap-10 lg:grid-cols-2">
          <div className="min-w-0">
            <RetryTab
              label={retryPulled ? "Copy held" : "Pay again"}
              disabled={retryPulled}
              onRetry={() => setRetryPulled(true)}
            >
              <PayableInvoice
                supplier={retryTrace.subject.supplier}
                orderId={retryTrace.subject.orderId}
                invoiceRef={retryTrace.subject.invoiceRef}
                amount={retryTrace.subject.amount}
                variant="duplicate"
                intake={retryTrace.unresolved.retry.intake}
                stamp={retryPulled ? "HELD" : undefined}
                stampTone="loss"
                stateNote="same PO-104 · same INV-42 · same destination"
              />
            </RetryTab>
            <ExperimentShare
              result="I tried to pay INV-42 twice. Ligis held the duplicate."
              detail="1 submission · $1,200 committed · invoice closed"
            />
          </div>
          <div className="min-w-0 space-y-8">
            <AttemptLedger
              entries={retryEntries}
              submissions={retryTrace.unresolved.totals.submissions}
              committed={retryTrace.unresolved.totals.committed}
            />
            <DecisionCause
              decision={retryDecision}
              focusCheckId="prior-attempt"
              context="The retry was evaluated before it could reach the rail."
              subject={retryTrace.subject}
              totals={retryTrace.unresolved.totals}
            />
          </div>
        </div>
      </section>

      <section className="space-y-6">
        <header className="flex items-baseline justify-between">
          <p className="eyebrow">11 · Live chrome</p>
          <span className="font-mono text-xs text-ink-quiet">
            LiveDot · ChainBadge · sync-flash
          </span>
        </header>
        <Rule />
        <div className="space-y-8">
          <div className="space-y-2">
            <p className="eyebrow">LiveDot</p>
            <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-quiet">
              <LiveDot className="mr-2" />
              registry reachable
            </p>
          </div>
          <div className="space-y-2">
            <p className="eyebrow">ChainBadge</p>
            <ChainBadge chain={PHAROS_ATLANTIC} live />
            <div className="mt-3">
              <ChainBadge chain={PHAROS_ATLANTIC} live={false} />
            </div>
          </div>
          <div className="space-y-2">
            <p className="eyebrow">sync-flash</p>
            <p className="font-serif text-sm leading-relaxed text-ink-soft">
              When one control updates another (moment → capability), flash
              briefly so the visitor sees the link.
            </p>
            <button
              type="button"
              onClick={() => {
                setSynced(true);
                window.setTimeout(() => setSynced(false), 900);
              }}
              className="mt-2 font-mono text-[11px] uppercase tracking-[0.14em] text-terra underline decoration-terra/40 underline-offset-4 hover:decoration-terra"
            >
              Trigger sync →
            </button>
            <p
              key={synced ? "on" : "off"}
              className={`mt-3 font-mono text-[11px] uppercase tracking-[0.12em] ${
                synced ? "sync-flash" : "text-ink-quiet"
              }`}
            >
              {synced ? (
                <>
                  <span className="text-terra">synced</span>
                  <span className="mx-2">·</span>
                </>
              ) : null}
              <code className="normal-case tracking-normal">kyc.basic</code>
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
