# Ligis at BEYONDQUANTUM: one invoice, one payment

> December 25, 2026; updated January 1, 2027 when the build window opened.
> Not a ranking or a claim of traction.
> [Entry](https://hackathon.parano1d.org/projects/ligis-becc7b17) ·
> [Build plan](parano1d-beyondquantum.md) · [Film](parano1d-demo-storyboard.md) ·
> [Submission checklist](parano1d-submission-checklist.md)

**Your agent has permission to spend. Should it pay this invoice again?**

Start with an accounts-payable platform whose agent loses the response to a
payout. The supplier and amount are right. The budget could cover both
payments. The operator needs to know what happened to the first one before
authorizing another. A timeout alone answers nothing.

## What would put us in contention?

There are two decisions, in this order. Under the [v1.4 rules](https://hackathon.parano1d.org/rules),
only eligible, finally submitted entries with valid support can advance.
On January 15–21 the top three per track by **confirmed NOID locked**, not
likes, voter count or GitHub stars, become finalists. Each lock requires at
least 1 NOID. January 22–28 judging determines the prize order based on
functionality, implementation quality, substantive integration, usefulness,
originality and UX. Results: January 29. Dates are UTC.

December 25 [catalogue](https://hackathon.parano1d.org/projects) snapshot:
76 public records, 70 Accepted. Finance & Payments: 18 records, 17 Accepted,
including two BenchKeep listings. Count distinct slugs, not teams. Of those
17, 10 described themselves as ideas, three prototypes, two MVPs and two live
products (including Ligis). Four supplied both a site and repository URL;
none had a final submission. These are registration fields, not verified
products. Accepted means GitHub connected, not endorsement. To refresh, page
through `/api/projects?page=N` to `total`, check unique slugs, then inspect
`/api/projects/{slug}` for each accepted finance record. Recheck after the
January 1 eligibility review; do not extrapolate a vote threshold from this.

| Public comparison                                                                                               | What the entry describes                                          | What we must show instead of claiming uniqueness                                                   |
| --------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| [Leash](https://hackathon.parano1d.org/projects/leash-78db6b6f)                                                 | Period budgets, separate recovery, idempotency and reconciliation | The same invoice arriving as a **new** request, not just a replay of the same key                  |
| [Governed Agent Treasury](https://hackathon.parano1d.org/projects/governed-agent-treasury-on-parano1d-d6986f61) | PO overruns, duplicates, payee changes, budgets and receipts      | Follow one obligation from ambiguous execution to a justified decision; show what would reverse it |
| [Blackout Bank](https://hackathon.parano1d.org/projects/blackout-bank---pay-noid-with-zero-internet-289ab82f)   | A two-phone, airplane-mode test                                   | Ask a question a viewer can answer before the reveal: would you press Pay again?                   |

These are team claims. Outside the event, [NOID AI Wallet](https://github.com/00Para/noid-ai-wallet)
already describes a contract cap plus host policy, and [Ramp](https://ramp.com/blog/bill-pay-guides)
describes PO matching and duplicate detection. Test the combination; do not
pitch any of these features as a first.

## What the January 1 ecosystem scan changed

A nonexclusive scan of all 155 catalogue cards found proof/receipt/verification
language everywhere — about 53 cards overall and roughly 15 of 37 in Finance —
while direct agent/AI language was much less common. The community is already
crowded with caps, allowances, receipts, proofs, privacy, offline operation and
key-recovery projects. “We have receipts” is not a wedge.

The valued modalities are clearer:

- **bounded authority** — agents get a narrow right, not the whole wallet;
- **portable verification** — receipts and evidence should survive pruning,
  UI failure and operator absence;
- **human-scale stories** — freelancers, merchants, families, clinics, shops
  and small treasuries, not abstract platform infrastructure;
- **selective disclosure** — show exactly what an auditor needs for one
  payment, not the whole business;
- **offline/degraded truth** — missing confirmation is a first-class state;
- **adversarial play** — let people try to break the claim.

Ligis's community translation is therefore **payment memory**, not “agentic
procurement infrastructure.” Use:

> **One invoice. One payment. Evidence anyone can check.**

and, when comparing with budget/cap products:

> **A budget bounds the loss. Ligis decides whether the invoice is still owed.**

A chain receipt says a transfer or contract call happened. Ligis decision
evidence explains why it was justified and what was unknown. Every artifact
must carry a truth label: `chain-verified`, `hash-consistent`,
`operator-attested`, `unverified` or `unknown`.

The community surface should be a playable challenge — **“Can you pay INV-42
twice?”** — not a dashboard tour. Reuse the existing incident engine, then add
the Parano1d boundary and evidence pack when chain artifacts exist. Do not build
a general explorer, offline settlement, broad x402/AP2 compliance or a second
receipt lens to chase adjacent projects.

## Proof a stranger can check

**Today:** the public evidence pack can be checked without Ligis code, a
wallet or a purchase. The verifier is dependency-free Python; it checks the v0
schema invariants, recomputes the canonical SHA-256 pack hash, validates the
truth labels/states and prints which Parano1d chain artifacts remain pending:

```sh
curl -fsSL https://ligis.vercel.app/api/parano1d/evidence-pack \
  -o /tmp/ligis-public-pack.json
python3 scripts/verify-payment-memory-pack.py /tmp/ligis-public-pack.json
```

A passing result means the published bundle is internally hash-consistent. It
does **not** prove that a NOID payment happened. The current pack is expected
to report `fixture-only-no-chain-artifacts` and four pending/unknown chain
slots: opening, receipt, bypass and recovery.

For schema v0, `packHash` is the SHA-256 of the UTF-8 canonical JSON body with
`packHash` removed: object keys are sorted recursively in UTF-16 code-unit
order, array order is preserved, and no whitespace is emitted. The current
fixture uses integer JSON numbers only; the verifier rejects non-integer
numbers rather than guessing JavaScript/Python number-format equivalence.

To reproduce the operator evidence independently from a checkout:

```sh
pnpm install --frozen-lockfile
pnpm --filter @ligis/procurement build
cd web
node --conditions=react-server --import tsx scripts/reproduce-payment-memory-pack.ts \
  --out /tmp/ligis-reproduced-pack.json \
  --compare /tmp/ligis-public-pack.json
python3 ../scripts/verify-payment-memory-pack.py /tmp/ligis-reproduced-pack.json
```

The rerun should produce the same deterministic pack hash and `comparison:
match`. Root conveniences are `pnpm verify:parano1d-pack` (defaults to the
public URL) and `pnpm reproduce:parano1d-pack` (builds the controller package,
regenerates the pack and writes `${TMPDIR:-/tmp}/ligis-payment-memory-pack.json`).
For controller behavior, inspect [the existing fixture cases](../packages/procurement/test/procurement.test.ts)
for a paid invoice, an ambiguous transfer, and concurrent requests. The adapter
tests cover exact u64 transport, bech32m validation, preview-bound submission
artifacts and the mock executor integration: one reviewed contract call, no
duplicate retry, then receipt-driven settlement. No live rail, customer or
Parano1d transaction is involved. The public stateless gate does not store
invoice history.

**January target:** give a reviewer a read-only path from one order and invoice
to the attempt log, exact funded instance and raw receipts. No wallet, purchase
or hosted signing required to inspect evidence. Independent verification must
name its prerequisites and distinguish an operator's log from a chain fact. The
scripted runner is `scripts/parano1d-rehearsal.ts`; it is prepared for test
access but has not spent or submitted anything. Object calls are exact-review
artifacts. Funding artifacts are stop-retry memory only and are explicitly
`reviewExact: false` because the upstream funding API does not expose a
previewable transaction id.

| Question                           | Evidence needed to pass                                                                                                                                                                                         |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Was the first payment authorized?  | Order, decision, reviewed terms, authority roles, call ID, actual fee and funding inclusion. GO alone is not settlement.                                                                                        |
| Is a second payment safe?          | Keep the same invoice and change the request ID. While unresolved, retain the commitment and show STOP with no second submission. If the original settles, show the receipt and a separate paid-duplicate STOP. |
| What if the original failed?       | Only decisive failure releases the commitment. Recheck the order and link any replacement to its predecessor. Use the existing labelled fixture if this branch cannot be shown on the network.                  |
| What if the agent skips Ligis?     | Record the exact over-limit outcome and where it occurred. A preview error is not a confirmed chain rejection. An in-limit unauthorized payment may still be possible outside Ligis.                            |
| Can someone else check the result? | A second operator verifies the exported receipt without the originating UI. Show who can recover the remainder, when, and the real close outcome if performed.                                                  |

## Test-access follow-up — sent

Sent January 1, 2027 at 14:51 UTC through Gmail to `dev@parano1d.org` with
`support@noidium.com` in cc, using the subject and body below. It was sent as
a new message rather than a reply; a subsequent Gmail search found the earlier
threads `Which test environment supports a Parano1d contract receipt?`
(December 26) and `BEYONDQUANTUM: ABI 3 test access and contract lifecycle
surface` (December 25). Do not send another copy to either recipient unless
they ask or a further follow-up is explicitly approved.

**Subject:** Follow-up: ABI 3 test access for Ligis

```text
Hi BEYONDQUANTUM / Noidium team,

Following up on our December test-access request for Ligis.

We now have the unfunded payment-memory slice public and a scripted rehearsal
runner ready, but we still cannot produce the decisive funded-object evidence
without a supported ABI 3 environment:

https://ligis.vercel.app/parano1d
https://hackathon.parano1d.org/projects/ligis-becc7b17

Could you confirm the intended external-builder route for these steps?

1. Create and fund a period-budget or allowance object with test coins.
2. Make an ABI 3 object call.
3. Export and independently verify the object receipt.

The public test network appears to use testnet-api.noidium.com and
testnet-docs.noidium.com, but both redirect to Cloudflare Access for us. If
those are the right hosts, could you enable access or advise the correct
sign-in route? If they do not expose the ABI 3 object lifecycle, is there a
supported isolated proof bank/testbed or another recommended route?

We do not need production funding and will keep any non-public endpoint or
credential private.

Thanks,
Papa / Ligis
```

## Community and delivery calendar

| When      | Owner and action                                                                                                                                                                                                                                                                          | Evidence to record                                                                                                                   |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Dec 25–31 | Product: align public copy, invite three platform teams to critique the retry case, ask builders how they reconcile uncertainty. No integration work.                                                                                                                                     | Approved post URL, substantive questions, objections and requests to reproduce. Keep private responses out of this repo.             |
| Jan 1–2   | Engineering: build the unfunded `/parano1d` payment-memory challenge and evidence-pack schema; in parallel confirm supported ABI 3 test access or matching isolated environment. If neither works, request a specific mainnet route, amount, fee cap and custody approval before funding. | Network, authority model, costs and fallback decision. Without approval keep tests isolated and label gaps.                          |
| Jan 3–6   | Engineering: capture one real funded instance, payment and exported receipt on the chosen network.                                                                                                                                                                                        | Reproduction instructions and independent verification output; report blockers rather than simulated success.                        |
| Jan 7–11  | Product + engineering: demonstrate the retry and bypass separately, then invite an independent builder to reproduce the path.                                                                                                                                                             | Record where they got stuck, time to first verified receipt and fixes. Target: at least one independent reproduction before filming. |
| Jan 12–14 | Product: freeze evidence, record the short film, check all four public links signed out, submit by Jan 14 23:59 UTC.                                                                                                                                                                      | Submission timestamp, final links, disclosure and commit IDs.                                                                        |
| Jan 15–21 | Community: share the verification path, answer questions and link to official voting instructions.                                                                                                                                                                                        | Log UTC, confirmed support and track position when observable; distinguish pending from confirmed. Never present interest as votes.  |
| Jan 22–29 | Engineering: keep the judged version and artifacts accessible.                                                                                                                                                                                                                            | Check links and answer reproducibility questions without rewriting the judged record.                                                |

One optional project update per 24 hours, at most 280 characters. Get approval
before posting or contacting anyone. No vote swaps, incentives or promises of
risk-free locks. Participants use their own wallets and the official recovery
flow. Never ask for wallet secrets.

### First community update

[Published](https://hackathon.parano1d.org/projects/ligis-becc7b17?tab=updates) December 26, 2026 at 00:34 UTC. This is a project update, not a submission.

> Your agent submits a payment. The request times out. There's enough budget to pay again. Would you? Ligis blocks a second payout while the first is unresolved. In January we'll test that workflow on Parano1d. What evidence would you need to retry?

### Second community update

Published December 27, 2026 at 02:01 UTC.

> Our simulator ignored a failure notice after a payment was marked paid. So we made a case you can try: the bank calls four days later. What would you tell the supplier? https://ligis.vercel.app/scenarios/late-failure

Follow with a real artifact, not a countdown: first the playable payment-memory
challenge, then the first verified receipt, then the blocked second attempt,
then the direct-call result. Give each one a single question and a link to the
underlying evidence. Drop any unproved claim.

### Third community update

[Published](https://hackathon.parano1d.org/projects/ligis-becc7b17?tab=updates) January 1, 2027 at 15:33 UTC (254 characters).

> Can you pay INV-42 twice? Ligis now has a playable payment-memory challenge: submit once, try to retry while the outcome is unresolved, then inspect what the evidence pack attests and what remains unknown. No NOID spent. https://ligis.vercel.app/parano1d

## Partner discovery, not a partner announcement

Three possible technology partners, researched December 25. None contacted or
confirmed. Offer one relevant synthetic exercise they can reuse without a
meeting, real financial records, credentials, a wallet or a purchase.

| Team and public route                          | Why ask them                                                                                                                                                                                                                                                           | Specific opening question                                                                                                            |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| [Routable](https://www.routable.com/partners/) | Their [failure guide](https://developers.routable.com/docs/handling-failed-payments) distinguishes creation failure from in-flight failure. [Keys](https://developers.routable.com/docs/idempotency-keys) protect repeat requests for 24 hours on supported endpoints. | When an ERP creates a fresh payable for the same invoice after a timeout, what lets an operator safely link it to the first attempt? |
| [Vic.ai](https://www.vic.ai/partner-request)   | [Vic](https://www.vic.ai/why-vic-ai) matches POs, flags duplicates and schedules payments.                                                                                                                                                                             | If an already approved invoice resurfaces while payment status is uncertain, what does the reviewer need beyond a duplicate flag?    |
| [Light](https://light.inc/partners)            | Its [bill payment flow](https://light.inc/products/bill-payments) spans invoice checks, approvals, payment and reconciliation.                                                                                                                                         | Which event lets you distinguish a delayed bank acknowledgement from a failed payout when someone asks to pay again?                 |

### December 26: first conversations (unsent)

Share a [payment scenario](https://ligis.vercel.app/scenarios) instead of
requesting an interview. Verify each link on production first. No details submitted.

1. **Routable / payout integrations first.** Their [payout guide](https://www.routable.com/resources/mass-payout-api-integration-guide/) already covers idempotent retries. The [partner form](https://www.routable.com/partners/#become-a-partner) needs a phone number, company and partner type as well as contact details; confirm whether Alliance Partner ISV fits before applying.

   Their [status guide](https://developers.routable.com/docs/payment-statuses) notes that a bank can report a failure after completion. Offer `/scenarios/late-failure` to Developer Experience. Ask what evidence should precede another attempt.

2. **Light / procure-to-pay product.** Their [duplicate rule](https://light.inc/help/ai-features/ai-data-cleaning) links vendor and document number, and [Released includes Payment pending](https://light.inc/help/accounts-payable/scheduling-payments). The [partner portal](https://lightpartners.io/signup) starts with work email and may require a new firm application. Don't create an account for discovery.

   Offer `/scenarios/human-verification` based on the bank verification step in their retry flow. Ask what the agent should bring the reviewer.

3. **Vic.ai / VicPay product, as a check on demand.** [VicPay and Increase](https://www.vic.ai/news/vic-ai-partners-with-increase-to-power-vicpay) already describe duplicate-attempt safeguards and backup polling. The [partner form](https://www.vic.ai/partner-request) requires role, company, country, contact details, partner type and timeframe. Technology and an unconfirmed project are available choices, not commitments.

   Offer `/scenarios/conflicting-records` through an introduction. Ask what the agent should check while updates are outstanding.

**Follow-up:** record objections privately. If the platform handles all three branches automatically, do not pitch another duplicate detector. A choice on the page is not collected; only count feedback actually received.

**Scope to test:** [the executor](../packages/procurement/src/executor.ts) loads attempts for one order; [the controller](../packages/procurement/src/controller.ts) compares exact invoice references. A fresh request for the same order and reference is not a renumbered invoice on a new order. Do not promise cross-system matching or exactly-once settlement.

**Decision target, not traction:** three invitations after approval, two
workflow conversations and one willing independent tester. Count completed
conversations separately from replies, and verified runs separately from
interest. No production customers, volumes or vote commitments are claimed.

## Product walkthrough — December 26, 2026

Observed on [production](https://ligis.vercel.app/) after `f606c8d` at 1450 x 736 and emulated 390 x 844. This is an expert walkthrough, not customer research. Keep the paper evidence pages, dark incident view and clear typography. Fix the decision path first.

1. **Scope the verdict.** [Gate](https://ligis.vercel.app/gate) says GO means “safe to pay”. Selecting the verified-agent sample returned GO with only a wallet and permission. The landing form checks credentials too; amount, purpose and mandate are separate inputs on the full gate. Say “Credential verified. Invoice and previous payments not checked.” Distinguish permission, payment authorization and settlement.
2. **Make the incident the primary task.** The [retry link](https://ligis.vercel.app/proofs#procurement) leads to prose, a shell command and source. The other path switches to USDC and paid API examples. In January, let a reviewer follow one clearly labelled example without a wallet or terminal. Keep the original request, commitment and submission count visible. While unresolved, show “Retry blocked” and offer “Check original payment”. Confirmed paid stays blocked; only confirmed failure allows a fresh review. Put the source below the outcome. Never show a fixture as live settlement.
3. **Preserve the comparison.** With reduced motion the sample stays at GO; normally it cycles to unrelated payments. Keep the first authorization and blocked retry together, including reason and invoice reference. At phone width the three hero links measured 16 CSS pixels tall. Give the primary action a 44-pixel target and move registry navigation below it.

**Usability check:** hand the page to an unfamiliar AP operator. Without hints, can they tell what was authorized, whether money moved, and what action is safe next? Ask them to point to the evidence. Record the first point of confusion, not just whether they clicked.

## January decision desk — implementation target

Keep the original invoice, order and attempt trail together. Show provider
status, commitment and number of submissions before any action. A status check
is read-only. Pending keeps retry blocked; paid closes the obligation; only a
confirmed failure offers fresh review. Keep policy authorization, actual
submission, confirmed settlement and independently verified receipt separate.
Label operator, network and evidence source. Test with a first-time reviewer on
mobile and reduced motion without requiring a wallet.

For the first public slice, express this as the `/parano1d` challenge:

1. lead with **Can you pay INV-42 twice?**;
2. show the fixture state as **HELD — original attempt unresolved**, not a
   generic STOP or internal controller state;
3. keep `submissions`, `committed` and the original transfer state visible;
4. keep raw controller detail and the evidence file one level deeper than the
   proof slip;
5. label the current Ligis-only replay as `hash-consistent` /
   `operator-attested` fixture evidence, never chain-verified;
6. reserve a visible slot for the future Parano1d evidence pack: opening terms,
   funding artifact, call/receipt, bypass outcome and recovery state;
7. keep the broader incident-scenario cabinet out of the first screen until
   the core experiment is understood.

### January 1–2: playable retry desk and proof-slip correction

The `/parano1d` hero is now a controller-backed tactile retry desk rather than
a static explanation. The visitor sends the first INV-42 payment, loses the
confirmation, pulls or presses the second copy, sees it held before submission,
then resolves the original through the paid or failed fixture branch. The desk
keeps submissions, commitment, attempt state and the controlling check
visible. The result ticket is textual and explicitly says the replay is a
fixture with no money movement.

The Claude-critique correction is also implemented: the first payment action is
visible on the first desktop/mobile screen, competing chain/product chrome is
removed from `/parano1d`, the second copy carries truthful intake provenance
(`API · 09:00` versus `Resent by email · 09:14`), public stamps use human
`HELD`/`NOT CONFIRMED` language, and the first proof surface is a compact
`Why held` slip. Full controller ids, evidence hashes and all 11 checks remain
available one level deeper. No rail request id is invented for the held copy;
invoice matching remains exact-string matching.

Validation is remote, not local to the constrained Mac: production Next.js
build/typecheck, the full web suite (210 tests: 207 passed, 3 skipped, 0
failed), procurement tests (40 passed), `lint-design` (264 files), SSR route
smoke (11 routes), independent Python evidence-pack verification, keyboard
operation, reduced-motion operation, 390px overflow, pointer-drag activation,
mobile/desktop first-action visibility, visible programmatic focus and browser
console cleanliness (14/14 Playwright checks).

The public evidence pack remains schema `ligis.payment-memory-evidence/v0`.
Its deterministic content hash is now
`911a47d4bf1c5bee643cfb22b7e576b47cd6f51efa5052504336747b54ce832a`; it changed
from the pre-correction public hash because intake provenance and the
exact-`invoiceRef` matching limitation became explicit evidence. The truth
counts and chain status did not change: six operator-attested artifacts, four
unknown chain artifacts, and opening/receipt/bypass/recovery still pending.
The next product decision is funded proof access, not a broader dashboard.
