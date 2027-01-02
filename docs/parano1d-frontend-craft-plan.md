# Parano1d frontend craft plan — make the retry unforgettable

> **Status:** active design direction, distilled 2027-01-01 from the Manus
> Codrops review, validated against this repository, with Slice 1 implemented.
> **Source artifacts:** rendered-text extraction and concept board are in
> [`docs/parano1d-evidence/frontend-craft-review-2027-01-01/`](parano1d-evidence/frontend-craft-review-2027-01-01/).
> **Truth state:** this plan changes presentation and evidence access only. It
> does not create or imply a funded Parano1d artifact.
>
> **Implementation state:** Slice 1, the controller-backed retry desk, is
> implemented in `web/components/retry/` and integrated at `/parano1d`. The
> first corrective pass is also implemented: compressed first screen, intake
> provenance, human `HELD` vocabulary, a compact proof slip and reduced route
> chrome. The evidence-pack schema remains `ligis.payment-memory-evidence/v0`.
> Because intake provenance and the exact-`invoiceRef` matching limitation are
> now part of the fixture evidence, the deterministic content hash is
> `911a47d4bf1c5bee643cfb22b7e576b47cd6f51efa5052504336747b54ce832a` rather
> than the pre-correction public hash. The evidence suitcase and scoped-share
> slices remain future work.

## One-sentence direction

**A second copy of the same invoice physically refuses to become a second
payment.** The visitor pulls the duplicate, it snaps back, a `HELD` stamp lands,
and the persistent ledger proves that the controller rejected the retry before
another transfer was submitted.

The product line is:

> Agents don't just need to get paid. They need to remember what they already
> started.

This is not a quiz, a dashboard, or an animated architecture diagram. It is a
small adversarial experiment whose motion, evidence and shareable outcome all
come from real controller state.

## What was validated in the Manus plan

The strong parts are real and repo-compatible:

- The existing fixture already produces the central outcomes: first ambiguous
  transfer `GO`/in-flight, same-invoice retry `STOP` on `prior-attempt`, PAID
  branch duplicate `STOP` with one total submission, and FAILED branch linked
  replacement `GO` with two total submissions.
- `web/lib/invoice-example.ts` currently discards the individual `checks` from
  each `Decision`; Manus is correct that a trace adapter is needed before the
  UI can explain _why_ a retry was held.
- `HeroWire` is useful visual/typographic groundwork, but its primary action
  jumps from pending to paid and the memory ledger is hidden inside `Payment
history`; it must not be reused unchanged.
- `ScenarioPlay` has useful focus-return, live-announcement and clipboard
  fallback patterns, but its focused result heading currently uses
  `outline-none`; the new experiment must preserve a visible focus indicator.
- At review time, the production evidence pack verified as
  `98b22a792204a019ca88aa9ef2c9671604230d9bff3faa219679ca27a41219b0`, with six
  operator-attested artifacts and four unknown chain artifacts. That was
  reproducibility evidence, not funded-chain proof. The corrective slice keeps
  the same schema and truth counts but changes the deterministic content hash
  to `911a47d4bf1c5bee643cfb22b7e576b47cd6f51efa5052504336747b54ce832a` because
  intake provenance and the exact-match limitation are now explicit evidence.
- `framer-motion` and `@use-gesture/react` are already installed. GSAP, Lenis,
  a physics library, a paid morph plugin, and new WebGL are unnecessary.

Corrections needed before implementation:

- **No shadows.** `web/DESIGN.md` bans `box-shadow`/`drop-shadow` globally.
  Tactile depth must come from layered square paper, offset hairlines, hatch
  texture and rotation — not SaaS shadows. The concept board's blue underlay
  can be represented as a second sheet/edge rather than a shadow.
- **No Web Worker in slice 2 by default.** The public pack is small enough
  to hash directly. Browser verification can use the canonical serializer plus
  `crypto.subtle.digest` directly; a worker would be needless architecture.
- **Do not fork canonicalization.** Extract the canonical JSON rule into a
  small shared, dependency-free module. Keep `web/lib/payment-memory-pack.ts`
  and `scripts/verify-payment-memory-pack.py` behavior unchanged. The schema
  must remain stable; `packHash` is content-derived, so deliberate evidence
  content changes must be documented.
- **Do not copy Codrops code wholesale.** Codrops downloadable demos are MIT
  unless otherwise noted, but assets and specific demos must be checked before
  reuse. The right reuse is the interaction principle: bounded drag, physical
  continuity, meaningful sequence, native controls — not the demo stack.
- **Do not call bordered evidence regions cards/panels/widgets in component
  names.** Use repository-native names such as `PayableInvoice`,
  `AttemptLedger`, `DecisionCause`, `EvidenceSuitcase`, `ProofLadder`,
  `TruthStamp`, `ShareTicket`.
- **Every new primitive needs a `/styleguide` specimen first or in the same
  slice**, and `pnpm lint:design` must pass.
- **Next.js 16 rules apply.** Before editing app routes, read the relevant
  guide under `web/node_modules/next/dist/docs/`; do not rely on older Next
  conventions.

## Experience architecture

The hierarchy is deliberately narrow:

1. **The Second-Payment Trap** — the one unforgettable interaction.
2. **Evidence Suitcase** — inspect the reason and artifacts, verify the file,
   then share a scoped result.
3. **Try to Bypass the Cap** — a future adversarial boundary experiment, only
   interactive when funded artifacts exist.
4. **Recover the Remains** — a future owner-authorized demonstration, never a
   first CTA and never a simulated wallet pretending to move real funds.

Three playable experiments are enough. The other policy questions remain an
editorial cabinet, clearly separated as proposed policy rather than pretending
all nine scenarios are executable controller demos.

### `/` — one experiment, not a product directory

First screen:

```text
Payment memory · simulated experiment

Should your agent
pay twice?

The first transfer is missing. The invoice is not.
Pull its second copy to retry.

[Try to pay INV-42 twice →]
Working controller fixture · no money moves
```

The CTA goes to `/parano1d`. Beneath it, once inside the experiment:

```text
1 submission · $1,200 committed · Settlement unknown
```

The dark surface stays only as contrast around the paper object. No chain
selector, deployment table, architecture strip, generic feature grid, or
funded-chain seal in the first screen.

Below the hero, the explanation is three sentences:

1. An unpaid-looking invoice is not proof of a failed payment.
2. Payment memory holds the retry while the original transfer is unresolved.
3. Evidence outlives the animation: open the invoice, inspect the check,
   verify the file.

### `/parano1d` — one invoice, one persistent desk

The page becomes a desk with three durable regions:

- the invoice object;
- the attempt ledger;
- the evidence drawer/suitcase.

The sequence:

1. **Send the original transfer.** One request is submitted. The confirmation
   never arrives. The invoice remains pinned as sent/not confirmed; the
   commitment stays visible.
2. **Pull the second copy to retry.** A duplicate of the same invoice is
   tucked behind the first, with a dashed tab. The visitor can drag it a short
   bounded distance, but a real button always performs the same action.
3. **Commit the retry, not a payment.** At the threshold the duplicate snaps
   back. `HELD` lands. The ledger stays at one submission and `$1,200`
   committed. The proof slip says the original attempt is still unresolved.
4. **Check the original through two explicit fixture branches.**
   - `Run the paid replay`: original PAID; duplicate remains held/STOP; one
     total submission.
   - `Run the failed replay`: original definitively failed; commitment is
     released; one linked replacement may be submitted; two total submissions.
5. **Inspect the cause.** The visitor can select the rejected request and see
   the real controller check (`prior-attempt` or `duplicate-invoice`) and its
   detail/evidence.

Critical copy rules:

- The second copy is a fresh arrival/evaluation, not a submission. Do not
  print a rail request id for it: request/attempt ids exist only after a `GO`
  creates an attempt. Arrival ordinals, submitted-attempt count and commitment
  are separate facts.
- A missing confirmation is not failure.
- Do not auto-resolve `UNKNOWN` after a timer; that teaches the false lesson
  Ligis exists to prevent.
- The failed branch must distinguish the intermediate zero commitment after
  release from the replacement's new commitment.

### Adversarial controls

After the core retry works, expose a small **Try to change the request** drawer
with only two initially useful cases:

- change the payee/destination;
- raise the amount.

The comparison shows approved value, requested value, exact check and reason.
These are controller-fixture cases only. Do not add nine attack buttons. Do
not claim a case ran until the fixture covers it.

### Evidence Suitcase

The suitcase has three tangible tabs:

1. **Invoice** — supplier, order reference, amount, destination authorization
   scope.
2. **Decision** — original attempt, retry, reconciliation, check results and
   reason.
3. **Proofs** — artifact list, truth labels, hash, limitations, verification.

The proof ladder separates these questions:

- Does this file match the published bundle?
- What does the bundle prove about a funded transaction?

Current truthful answer:

```text
Hash matches. No chain receipt in this file yet.
Six artifacts are operator-attested. Four are unknown.
You can reproduce the controller fixture; you cannot yet verify a funded
Parano1d transaction from this pack.
```

Verifier requirements:

- verify the public sample and optional local JSON;
- compute canonical SHA-256 in the browser;
- report schema mismatch separately from hash mismatch;
- show expected/observed hashes for tampered files;
- do not treat a self-declared hash as authenticity;
- do not use green `PASS` as if it were chain verification.

### Scoped sharing and the result ticket

After an outcome, a perforated result ticket appears. It is not a scorecard.

Unresolved retry:

```text
One invoice. One transfer. One retry held.
The original is unresolved. Ligis stopped the second copy.
1 submission · $1,200 committed · settlement unknown
Fixture replay · no money moves.
```

Share text:

```text
I tried to pay INV-42 twice. The first transfer was unresolved, so Ligis held
the retry. Fixture replay: 1 submission, $1,200 committed, settlement still
unknown. Not a live payment.
```

Scopes:

- **Supplier** — invoice reference, amount, reason for hold, next action.
- **Finance** — order/invoice reference, approved amount, original/retry
  status, commitment and replacement relation.
- **Auditor** — decision references, artifact list, truth labels and
  limitations.

The projection must be allowlisted server-side. Excluded fields must not exist
in the generated JSON — no hidden properties, base64 blobs, blur, or fake
encryption. Keep `/api/parano1d/evidence-pack` canonical and stable; add a
separate scoped-share endpoint or export later.

### Scenario index/details

Keep the existing URLs. Make the three controller-backed experiments dominant:

- late failure;
- timeout;
- conflicting records.

Everything else moves below a clear divider as **Policy questions · proposed
rule only**. Detail pages follow:

```text
incident → invoice object → action → state and cause → evidence tray → next experiment
```

No repeated marketing hero and no mandatory two-choice quiz before the result.

## Motion and accessibility rules

The rule is: every motion must answer **what changed?**

Use:

- one bounded draggable object;
- direct tracking during the gesture;
- restrained 280–420ms return/stamp;
- one meaningful evidence highlight;
- optional replay icon morph only if its accessible label is stable.

Do not use:

- scroll hijacking;
- perpetual RAF;
- idle floating;
- cursor followers;
- infinite marquees;
- full-screen route wipes;
- confetti, cash-register sounds or celebratory payment effects;
- drag-to-pay or throw-to-confirm interactions.

Accessibility contract:

- the drag is optional; a native button always invokes `requestRetry`;
- `touch-action: pan-y`; pointer capture only during the bounded gesture;
- reduced motion commits the state immediately without pull choreography;
- the same state/cause/totals are visible without animation;
- `role="status"` announces concise state changes;
- the focused result heading has a visible focus indicator;
- no horizontal overflow at 390px;
- forced-colors and 200% zoom remain readable;
- sound is off by default and never essential.

## Implementation order

### Slice 1 — controller-backed retry desk

Build first. This is the hackathon-critical interaction.

Server/model work:

1. Add a typed fixture trace adapter around the existing fixture run. Preserve
   real `Decision.checks`, attempt ids, replacement linkage, submission counts
   and commitment totals. Do not copy controller logic into the browser.
2. Keep `invoiceExample()` and `buildPaymentMemoryPack()` outputs compatible;
   extend rather than replace them.
3. Define a presentation reducer whose outcomes come from the trace:
   `ready`, `original-unknown`, `retry-held`, `resolved-paid`,
   `resolved-failed`, `replacement-pending`, `done`.

Client components:

```text
RetryExperiment (client state machine)
  ├─ PayableInvoice
  │    └─ InvoiceArt / shared SVG semantics
  ├─ RetryTab (native button + optional pointer gesture)
  ├─ AttemptLedger
  ├─ DecisionCause
  └─ ExperimentShare (stub or minimal copy action until slice 3)
```

Integration:

- `/parano1d` uses the full desk.
- `/` uses a compact teaser that links into the same experiment.
- Add specimens for `PayableInvoice`, `AttemptLedger`, and `DecisionCause` to
  `/styleguide` in the same PR.

Acceptance tests:

1. first ambiguous transfer is one submitted `GO`/in-flight attempt;
2. same-invoice retry returns `STOP` on `prior-attempt` and submissions stay 1;
3. PAID reconciliation leaves duplicate `STOP` and total submissions 1;
4. FAILED reconciliation releases commitment and permits a linked replacement,
   total submissions 2;
5. repeated retry invocation cannot create another submission;
6. keyboard and pointer invocation reach the same state/cause;
7. reduced-motion mode exposes the same information and focus sequence;
8. a stranger can press/pull retry, see it held, explain why, and inspect one
   real check without opening a terminal.

### Slice 2 — Evidence Suitcase and proof ladder

Components:

```text
EvidenceSuitcase
  ├─ EvidenceTabs / ScopeTabs
  ├─ InvoiceSummary
  ├─ AttemptHistory
  ├─ ProofLadder
  │    └─ ArtifactRow
  │         └─ TruthStamp
  ├─ ReceiptVerifier
  └─ Disclosure
```

Build rules:

- keep `Disclosure` as native details where possible;
- use actual `EvidenceTruth` values and `truthLabels` verbatim;
- extract canonical JSON serialization into a shared pure module;
- use `crypto.subtle` in the browser; no worker for a small pack;
- keep the canonical endpoint and schema stable; treat the pack hash as
  content-derived and document any deliberate evidence-content change;
- add `/styleguide` specimens for `TruthStamp`, `ArtifactRow`, `ProofLadder`.

Acceptance tests:

- public fixture hash matches;
- one-field tamper produces an integrity mismatch;
- correct hash with wrong schema is reported separately;
- artifact counts are data-derived: six operator-attested, four unknown;
- the verifier says clearly that no funded receipt is present;
- artifact selection and keyboard tab order are sensible;
- the suitcase is usable under reduced motion and narrow screens.

### Slice 3 — scoped share, result ticket and metadata

Model sketch, to be narrowed to actual needs:

```ts
type ShareScope = "supplier" | "finance" | "auditor";

type ScopedEvidence = {
  schema: "ligis.evidence-share/v1";
  scenarioVersion: string;
  originalPackHash: string;
  scope: ShareScope;
  subject: { invoiceRef: string; amountUsd: number; currency: "USD" };
  decision: {
    phase: string;
    originalState: string;
    reason: string;
    submissions: number;
    committedUsd: number;
  };
  artifactRefs: Array<{ id: string; truth: EvidenceTruth }>;
  limitations: string[];
};
```

Build rules:

- generate projections server-side from fixed scenario/result versions;
- use stable sanitized slugs/query keys such as
  `/parano1d?branch=paid&view=result`;
- never let a query parameter mint `chainVerified=true` or a receipt;
- copy fallback shows selectable text when clipboard access fails;
- generated OG/share output uses the same totals as the visible result;
- forbidden fields are absent in JSON tests, not merely hidden visually.

Acceptance tests:

- supplier projection contains no internal budget, unrelated invoice or raw
  destination metadata;
- finance projection contains hold/replacement totals but no unrelated records;
- auditor projection links artifact identities and limitations;
- shared link renders a readable outcome without a gesture, animation, login or
  video;
- canonical pack hash and verifier endpoint remain unchanged.

## Funded-boundary gate

Do not build a fake bypass or recovery interface. The provider boundary is:

```text
FixtureTraceProvider   → controller replay, operator-attested labels, no funded receipt
UnavailableProvider    → pending ladder, no funded interaction
FundedChainProvider    → only after actual artifacts, validated receipt/source/network
```

Until funded evidence exists:

- no direct-bypass CTA pretending it ran;
- no green hard-chain icon;
- no fabricated owner balance or recovery receipt;
- proof ladder shows opening, receipt, bypass and recovery as pending/unknown.

## Codrops references worth adapting

Use these as principles, not dependencies:

1. [Playful Interaction for Draggable Elements](https://tympanus.net/codrops/2015/07/08/playful-interaction-for-draggable-elements/) —
   bounded drag, rotation/lag, spring return. Best match for the retry tab.
2. [Draggable Menu with Image Grid Previews](https://tympanus.net/codrops/2019/06/19/draggable-menu-with-image-grid-previews/) —
   scattered objects resolving into an orderly evidence stack.
3. [Image Dragging Effects](https://tympanus.net/codrops/2020/02/03/image-dragging-effects/) —
   outer object motion with meaningful inner reveal.
4. [On-Scroll SVG Mask Transitions](https://tympanus.net/codrops/?p=111094) —
   one restrained paper-strip reveal, never scroll hijacking.
5. Scrollaroids hub/demo — focal movement across a receipt, optional only; the
   original article mapping is faulty and must not be cited as verified.
6. [Sticky Grid Scroll](https://tympanus.net/codrops/?p=106424) —
   invoice → retry cause → evidence assembly as one object system; do not copy
   the long sticky lock.
7. [Gooey Search Interaction](https://tympanus.net/codrops/2024/11/18/how-to-create-a-gooey-search-interaction-with-framer-motion-and-react/) —
   low priority; a native evidence-scope button group is probably better.
8. Morphing Play/Pause — useful only for replay control state.
9. Sketch022 horizontal SVG transition — at most a short local invoice-to-
   evidence handoff; do not use as a global route transition.
10. Custom Slider with GSAP — borrow the scrubbable evidence timeline idea, but
    implement it as a native range input plus explicit stage buttons.

The governing constraint remains: **the tactile retry can be unusually
physical; everything else must be quieter than it.**

## Immediate next step

Implement Slice 1 as a small vertical PR:

- trace adapter + tests;
- `RetryExperiment` and its primitive specimens;
- `/parano1d` hero replacement;
- compact homepage teaser;
- no evidence-pack schema/hash change;
- no new dependencies;
- remote Daytona validation before push because local disk/dependency state is
  constrained.
