# Hyper Elements Template Challenge — opportunity note

> **Status:** assessed, not entered.
> **Deadline:** November 29, 2026, 23:59 UTC.
> **Official announcement:** <https://github.com/hyper-elements/hyper-elements/discussions/209>
> **FAQ:** <https://unlayer.notion.site/Hyper-Elements-Template-Challenge-FAQ-4170ceb4c8e180ddb512d69e3792585d>
> **Submission:** GitHub Discussion in `Challenge Submissions` on `hyper-elements/hyper-elements`.
> **Decision rule:** this note is evidence for a go/no-go decision, not approval to build.

## Opportunity

Hyper Elements is running a small template challenge: five $100 prizes, winning templates added to the official gallery. A valid entry needs a public repository, a clear README with a screenshot/GIF/video, an explanation of how Hyper Elements is used, reproduction instructions, and a submission discussion. Live deployment is optional; entries can be updated until the deadline.

Judging is originality, design quality, practical value, effective use of Hyper Elements, and execution. Complexity is not the goal. When assessed on November 28, the field was already crowded with generic “one data file → email + page + PDF + image” kits, invoices, reports, receipts, event passes, and AI-generated multi-format bundles. A generic receipt kit would not be differentiated.

## Why Ligis fits

Ligis already has the artifact this challenge rewards: a decision receipt that means something. The product is evidence-based payment control, not payment movement. A pre-payment receipt is therefore not a marketing extra; it is the portable evidence surface of the product.

The reusable concept is:

> **Pre-Payment Trust Receipt** — one typed payment-control decision becomes the artifact a payer, auditor, or agent operator can inspect before money moves.

This is aligned with `docs/positioning.md`: Ligis decides whether a payment is still justified by what the business authorized; the rail remains responsible for moving money. The template should present evidence and constraints, never imply that a receipt itself enforces settlement or proves legal truth.

Useful existing material:

- `packages/core/src/trust.ts` — `TrustReceipt`, signals, verdicts, measured cost comparison, manifest hash, expiry.
- `web/components/TrustReceipt.tsx` — current presentational receipt.
- `web/test/decision-receipt.test.ts` — decision-to-signal mapping, including `SKIPPED → unknown`.
- `docs/positioning.md` — the claims boundary.
- `docs/proofs.md` — what may be cited as live evidence.

## Template thesis

Do not lead with “four output formats.” Lead with **decision evidence under guardrails**.

Natural outputs, in priority order:

1. **Page** — public verification/audit view of one decision.
2. **Email** — the payer or operator notification carrying the same verdict and evidence.
3. **Document** — printable audit copy, only if it remains readable.
4. **Canvas** — compact share/card image, only if it does not over-simplify the decision.

A smaller, excellent Page + Email entry is better than four rushed outputs.

## Guardrails the template should enforce

These are the differentiator. They should be encoded through Hyper Elements `template()` fields, validation, themes, and CLI checks rather than described only in prose:

- A `GO` design may not render when any signal is `stop`.
- `unknown` or skipped signals must remain visible as unknown; they must not be styled as passed.
- An expired receipt must never render as currently valid; either refuse it or render an explicit expired state.
- `manifestHash` must be present and shaped like the hash produced by `hashManifest`.
- Cost savings may render only when a measured per-check cost exists; absence is unknown, never zero.
- No fabricated anchored URI, storage transaction, credential, issuer, or settlement state.
- STOP copy must name the stopping signal class without inventing a richer explanation.
- The receipt must not claim that the payment happened; it records the pre-payment decision.

Use fixtures for at least: a valid GO, a STOP, an expired decision, a decision with an unknown/skipped signal, and an unmeasured-cost decision.

## Packaging guidance

Prefer a small dedicated public repository over asking judges to understand the full Ligis monorepo. It may copy or import the narrow receipt schema and link back here as the source project. If the work happens inside this repository, keep it isolated as an example/template package and do not add Hyper Elements as a dependency of the production web app merely for the challenge.

The README is part of the artifact. Put the strongest render near the top, make reproduction work in a few commands, include the exact Hyper Elements usage, and commit example outputs so a judge does not need API keys, chain RPC access, or live credentials.

## Competitive posture

The credible angle is not crypto decoration. It is practical agent-payment infrastructure:

- rail-agnostic authorization evidence;
- GO/STOP semantics that cannot be visually upgraded;
- measured cost only when measured;
- expiry and unknown states treated as first-class safety states;
- an artifact an auditor can independently inspect.

Avoid x402, chain, credential-registry, and hackathon jargon in the first screen. The first screen should be understandable as: “an agent was about to pay; this receipt shows whether the evidence allowed it.”

## Go/no-go gate

Enter only if all are true:

1. A first Hyper Elements render is working within about two hours of starting.
2. The validation/refusal states are central, not an afterthought.
3. The visual result is calm, legible, and consistent with Ligis's evidence-first product voice.
4. The final README can honestly explain the schema and reproduction without live services.
5. The entry can be submitted before the deadline and improved afterward if time remains.

If the result becomes a generic payment receipt or a chain-credential showcase, stop. That is not sufficiently differentiated and does not serve the Ligis product story.
