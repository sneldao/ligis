# BEYONDQUANTUM — Parano1d Global Hackathon entry plan

> **Status:** registered and **Accepted** on 2026-12-24 23:44 UTC; build window open.
> **Public entry:** <https://hackathon.parano1d.org/projects/ligis-becc7b17>
> **Registration evidence:** [`parano1d-evidence/registration.json`](parano1d-evidence/registration.json)
> **Primary track:** Finance & Payments.
> **Official site:** <https://hackathon.parano1d.org/>
> **Rules:** <https://hackathon.parano1d.org/rules> · version 1.4, updated 2026-12-14.
> **Registration deadline:** 2026-12-31 23:59 UTC — closed.
> **Build/submission window:** 2027-01-01 through 2027-01-14 23:59 UTC — active.

Registration working materials:

- application copy: [`parano1d-application-draft.md`](parano1d-application-draft.md);
- operational/spike notes: [`agent-notes/parano1d.md`](agent-notes/parano1d.md);
- three-minute demo storyboard/evidence plan: [`parano1d-demo-storyboard.md`](parano1d-demo-storyboard.md);
- registration cover: [`../assets/parano1d/cover.png`](../assets/parano1d/cover.png);
- registration logo: [`../assets/parano1d/logo.png`](../assets/parano1d/logo.png);
- field/competition plan: [`parano1d-field-plan.md`](parano1d-field-plan.md).

## Decision

Enter **Ligis** as a Finance & Payments product, not as a generic developer
tool and not as a port of an existing chain adapter.

The submission thesis is:

> **Evidence decides whether a payment may happen; Parano1d decides it can
> never exceed the mandate.**

Ligis already answers whether a payment is still justified by the underlying
order: supplier destination, price tolerance, duplicate invoice, unresolved
retry and mandate. Parano1d adds a second, independent enforcement layer:
the funded contract itself bounds what the agent can spend and preserves the
business recovery path even if the agent, backend or model misbehaves.

This is the difference between a cosmetic chain integration and a substantive
one. Do not submit “Ligis, now with NOID payments.” Submit a working
defense-in-depth payment-control loop.

## Why Parano1d fits Ligis

Parano1d's contract system is deliberately bounded: ABI 3 contracts have two
persistent counters, sixteen integer instructions, no loops, no cross-contract
calls, no external data reads and no automatic timers. Rich oracle, auction,
prediction-market or EVM-style state machines do not port faithfully.

Its native templates are instead aimed at enforceable spending rights:

- payment with refund;
- timelocked vault;
- allowance wallet;
- period-budget wallet;
- recurring payment;
- gradual unlock / vesting.

The allowance and period-budget templates are direct structural matches for
Ligis mandates. Ligis remains the evidence and order-binding layer; Parano1d
becomes the hard monetary boundary and receipt layer.

Reference docs:

- <https://docs.parano1d.org/concepts/proof-native-contracts>
- <https://docs.parano1d.org/contracts/templates>
- <https://docs.parano1d.org/contracts/api>
- <https://github.com/ignotusnemo/parano1d-sdk>

## Competitive position

**One invoice, two attempts.** A valid payee and enough budget for two payments do not make the second payment justified. Show a fresh copy of the same invoice arriving while the first outcome is unknown, then reconcile. A same-key transport replay is a different problem.

[The field plan](parano1d-field-plan.md) covers the December snapshot, partner discovery and community voting. Leash and Governed Agent Treasury are direct Finance rivals. Mandate, Aegis Agent SDK and ProofGuard are adjacent Tools entries, not Finance rivals. A spending cap or invoice check alone is not unique. Show how the decision changes when the evidence changes and what the contract can still enforce without Ligis.

## Community traction synthesis — January 1 scan

A nonexclusive keyword scan of the 155 public catalogue cards found a crowded
proof/receipt/verification field: about 53 cards used proof, receipt,
verification, evidence or audit vocabulary, including roughly 15 of 37 Finance
entries. Direct agent/AI language was much less common. The ecosystem's center
of gravity is not “AI payments” as an abstract category; it is bounded
authority, portable receipts, human-scale payment stories, selective disclosure,
offline/degraded verification and adversarial demonstrations.

That changes the community-facing translation, not the product thesis:

> **Payment memory for agents, backed by a hard chain boundary.**
>
> **One invoice. One payment. Evidence anyone can check.**

The wedge against cap/allowance competitors is:

> **A budget bounds the loss. Ligis decides whether the invoice is still owed.**

The primitives to make visible are:

1. **Payment memory** — the durable obligation-scoped record of every payment
   attempt, especially the attempt whose confirmation never arrived.
2. **Evidence lock** — supplier, destination, amount, order/invoice references,
   mandate terms and evidence hashes bound before money moves.
3. **Hard boundary** — Parano1d independently enforces the monetary ceiling,
   recipient restriction where configured and recovery path.
4. **Verifiable evidence pack** — a portable bundle joining decision evidence,
   contract terms, call/funding artifacts and receipt verification notes.
5. **Truth ladder** — label each artifact `chain-verified`,
   `hash-consistent`, `operator-attested`, `unverified` or `unknown`; never use
   “proof” as a blanket adjective.
6. **Recovery switch** — the business keeps a visible exit from unused mandate
   funds; the agent receives a bounded right, not the wallet.
7. **Selective auditor view** — share the evidence for one invoice/order
   without exposing unrelated finances.

The preferred modality is participatory: **“Can you pay INV-42 twice?”** Let a
visitor choose the duplicate retry, changed destination, inflated amount,
concurrent-agent and bypass attacks, then inspect the evidence. This uses the
existing scenario system as the top of funnel instead of hiding it behind
procurement jargon. The chain receipt should be framed as proof that a transfer
or call happened; Ligis decision evidence explains why it was justified and
what was unknown. Do not compete with receipt explorers — give them artifacts
they can independently verify.

External ecosystem research reinforces the same shape. x402 values one-line,
open, composable payment surfaces while leaving budget/session policy outside
the core scope. AP2 normalizes mandate/audit vocabulary. Enterprise
agent-payment systems treat deterministic idempotency, attribution and budgets
as table stakes. Zcash-style selective disclosure values precise statements
about what is guaranteed, unverified or unknown. Offline-payment systems treat
missing confirmation as a first-class state rather than a silent success or
failure. Ligis should borrow those modalities without expanding scope into a
general x402/AP2 implementation, offline settlement system, explorer or wallet.

## Smallest credible build

Follow the repository rule for event-specific work: put the integration in a
new adapter/example package and its operational notes in `docs/agent-notes/`;
do not widen `packages/core` for a hackathon-only surface.

Proposed vertical slice:

1. **Parano1d adapter package** — probably `packages/adapter-parano1d/` or
   `examples/parano1d/` depending on how reusable the client boundary becomes.
   Responsibilities: node/RPC config, object creation, funding, call preview,
   receipt export/verification and typed errors.
2. **Mandate-to-contract mapping** — a Ligis mandate or approved order maps to
   one allowance or period-budget object. The business-controlled recovery key
   remains separate from the agent spending authority.
3. **Gate-before-chain path** — Ligis evaluates supplier destination, amount,
   duplicates, retry state and mandate before any chain call.
4. **Chain-only bypass rehearsal** — a deliberate hostile/buggy agent path
   attempts an over-budget payment without Ligis approval; the contract rejects
   or constrains it. This is the central proof.
5. **Receipt trail / evidence pack** — decision evidence, opening hex, funding
   transaction, call preview, submitted call, rejection/recovery and exported
   object receipt rendered in one judge-readable surface, with exact truth
   labels and independent verification instructions.
6. **Public challenge surface** — a narrow `/parano1d` page that asks “Can you
   pay INV-42 twice?”, reuses the existing incident engine for the Ligis-side
   attacks, and then shows the chain-side mandate boundary. Prefer this over a
   broad dashboard. A one-command CLI remains useful for judges, but the
   community artifact should be playable without a wallet.

## Four-act judge demo

1. **Valid invoice, one submission** — correct supplier, amount inside
   tolerance, no duplicate, no outstanding attempt: Ligis returns GO; the agent
   submits one Parano1d call. A missing or delayed acknowledgement is not a
   failure: the commitment is retained and the outcome is reconciled, never
   retried blind.
2. **Same invoice, fresh arrival** — a second copy of the same invoice
   arrives while the first outcome is unknown: Ligis returns STOP with no
   second submission, the original is reconciled to its receipt, and a later
   retry returns the distinct already-paid STOP.
3. **Bypass attempt** — the agent skips Ligis and requests more than the
   mandate allows: the contract remains the hard boundary. Show where
   enforcement actually occurred — local preview refusal, submission or
   confirmed outcome — and say plainly that an in-limit unauthorized payment
   can still get through without Ligis.
4. **Recovery** — the business recovery authority closes or recovers the
   unused mandate balance. Include only if actually demonstrated, with the
   real operator named and no custody overclaim.

The demo should explicitly label what is enforced by Ligis, what is enforced by
Parano1d, and what remains operational trust (for example, who controls the
attestor, executor, node or recovery key).

## Registration and submission requirements

Registration requires a public project page, wallet control, product/team
sections, contact email, cover artwork (1600×900) and logo (512×512). Connecting
GitHub by December 31 is required for automatic acceptance. Ideas can be
registered before the code exists.

Final submission by January 14 requires:

- a working product;
- a real project website or working live product;
- the connected GitHub profile;
- the team's own X link;
- a public GitHub repository with source and setup instructions;
- a product demo of up to three minutes;
- an explanation of the Parano1d integration and what was built during the
  build period.

Existing projects are allowed, but substantive work delivered during the build
period is what judging considers. Pre-existing Ligis code, docs, credentials,
EVM/Casper adapters and procurement logic must be disclosed as existing work.
The Parano1d adapter, mandate-contract integration, receipts surface and demo
must be clearly dated as January work.

The operational pre-submission state is tracked in
[parano1d-submission-checklist.md](parano1d-submission-checklist.md), and the
starting disclosure draft is
[parano1d-preexisting-work-disclosure.md](parano1d-preexisting-work-disclosure.md).
Rules v1.4 confirm that the same project form is edited during January 1–14;
after **Submit project** is first chosen, later saved edits update the same
Submitted entry until the deadline.

## Timing discipline

The December preparation freeze ended when the build window opened. January
1–14 implementation is now explicitly in scope:

- implement the adapter and vertical slice;
- build the public `/parano1d` challenge/evidence surface first, using clearly
  labelled fixtures where no chain artifact exists yet;
- collect transaction/receipt evidence;
- deploy the public demo surface;
- record the ≤3 minute demo;
- submit through the same project page.

Funding and mainnet spend remain separately gated: no NOID purchase, wallet
funding, contract funding call or live spend without explicit user approval of
the route, amount, fee cap and custody model.

## Feasibility spike questions

Keep this spike small and disposable. Answer these before committing the build
plan inside the January window:

1. Can we run or reach a Parano1d node with contract runtime available, and
   what network/chain identity does it report?
2. What does contract creation, funding and calling cost in NOID and time?
3. Which authority model is appropriate for a business treasury demo without
   pretending a server custodial key is user self-custody?
4. Can a browser demo create/fund/call objects directly, or should the demo use
   a clearly labelled operator node?
5. Can receipts be exported and independently verified without the originating
   wallet/node?
6. How should order IDs, mandate IDs or evidence hashes be represented when the
   contract system has little arbitrary data capacity?
7. Does allowance or period-budget better match the procurement mandate shape?

Initial answers from the December 25 remote probe:

- **Q1: yes.** A disposable Daytona mainnet node became contract-active in
  about 70 seconds through snapshot sync. It reported mainnet height 426115,
  ABI 3, runtime available and active at the next block.
- **Q2:** contract term creation is free/local. Exact funding and call costs
  still require the real transaction shape, but simple format-level fee probes
  were about 0.009–0.0122 NOID at the observed low State occupancy.
- **Q4: use a clearly labelled operator node as the baseline.** The hackathon
  browser wallet has generic signing machinery, but its public contract flow is
  hard-coded around voting vaults; arbitrary Ligis mandate calls remain
  unproven.
- **Q7: period budget remains the default product fit** for a mandate;
  allowance is the simpler one-order fallback.

The other questions remain open because they require authority/custody design,
funded transactions or browser-wallet investigation. Full measurements are in
[`agent-notes/parano1d.md`](agent-notes/parano1d.md).

## Working implementation decisions — carried into January

These began as December planning decisions. They remain constraints unless a
January test falsifies them:

- **Contract shape:** start with `period_budget_wallet`; keep
  `allowance_wallet` as the simpler fallback for one fixed supplier/order.
- **Network order:** do not treat Noidium's access-gated test network as the
  primary contract-development assumption. A narrow access request covering
  test coins, raw relay, any undocumented contract surface and isolated
  proof-bank/testbed artifacts was sent on 2026-12-25; the response is
  pending. The official isolated test profile is promising but not yet
  practical because no public matching proof-bank download was found. Use a
  short-lived Daytona mainnet node for real-network evidence only after
  funding is explicitly approved.
- **Authority model:** do not present different indexes in one master wallet as
  custody separation. The minimum honest demo must label a single operator
  wallet as such. The stronger demo uses independent spending and recovery
  secrets, with browser/noncustodial recovery only after arbitrary contract
  signing is proven or documented.
- **Funding:** no NOID purchase or mainnet spend has been approved or made.
  Request test-network access first; use SafeTrade or another source only after
  explicit user approval of amount, cost, exchange/withdrawal risk and custody.
- **Build-window start:** the December implementation freeze ended on
  2027-01-01. Begin with unfunded local/public-surface work while access and
  funding approval are resolved; keep every fixture clearly labelled.

## Explicitly out of scope

- Porting all existing Ligis chains or showcases.
- Building a general Parano1d wallet, explorer, receipt lens or SDK product.
- Building offline payment settlement; offline/degraded evidence verification
  is enough for this entry.
- Implementing broad AP2 or x402 compliance before the core Parano1d evidence
  path works; use their vocabulary only where it clarifies the adapter.
- Claiming invoice semantics, supplier identity or external evidence are
  enforced by consensus when they are not.
- Token launches, NFT add-ons, prediction markets or payment-volume gimmicks.
- Production custody of customer recovery keys.
- Treating a model verdict as payment authority.
- Entering Cognivern or a second overlapping agent-payment product with the
  same build work.

## Evidence to collect during the build

- exact opening hex / contract terms used in the demo;
- funding transaction and confirmed inclusion evidence;
- the eventual payment/call receipt for the valid attempt — proof of
  settlement, not proof at GO;
- the attempt trace: correlation ids, request state/time and retained
  commitment, proving one submission while the first outcome was unresolved;
- unresolved-attempt STOP evidence with no second submission;
- reconciliation of the original to its receipt, then a separate
  already-paid STOP;
- bypass-attempt outcome evidence with the enforcement point named;
- recovery transaction and exported receipt, if performed;
- independent receipt verification command;
- timestamps proving what was built January 1–14;
- setup instructions sufficient for a judge to reproduce the flow.

## Open operational questions

- Whether Noidium's public test network supports ABI 3 contracts and node/P2P
  access; its addresses are available only on request. If it does not, choose
  an explicitly approved route for a small mainnet NOID demo balance. Network
  access is no longer a blocker after the Daytona probe.
- Whether the public web demo can integrate the hackathon/native wallet in a
  noncustodial way, or whether a clearly labelled operator treasury is more
  honest for the first slice.
- Which X/account identity should represent the team.
- Whether the public submission name remains “Ligis” or uses a subtitle such as
  “Ligis: evidence-bound agent payments on Parano1d.”
