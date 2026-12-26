# Ligis at BEYONDQUANTUM: one invoice, one payment

> December 25, 2026. Pre-build strategy, not a ranking or a claim of traction.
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

## Proof a stranger can check

**Today:** from a checkout with dependencies installed, run
`node --import tsx --test packages/procurement/test/procurement.test.ts`.
Inspect [the existing fixture cases](../packages/procurement/test/procurement.test.ts)
for a paid invoice, an ambiguous transfer, and concurrent requests. No live
rail, customer or Parano1d transaction is involved. The public stateless gate
does not store invoice history.

**January target:** give a reviewer a read-only path from one order and invoice
to the attempt log, exact funded instance and raw receipts. No wallet, purchase
or hosted signing required to inspect evidence. Independent verification must
name its prerequisites and distinguish an operator's log from a chain fact.

| Question                           | Evidence needed to pass                                                                                                                                                                                         |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Was the first payment authorized?  | Order, decision, reviewed terms, authority roles, call ID, actual fee and funding inclusion. GO alone is not settlement.                                                                                        |
| Is a second payment safe?          | Keep the same invoice and change the request ID. While unresolved, retain the commitment and show STOP with no second submission. If the original settles, show the receipt and a separate paid-duplicate STOP. |
| What if the original failed?       | Only decisive failure releases the commitment. Recheck the order and link any replacement to its predecessor. Use the existing labelled fixture if this branch cannot be shown on the network.                  |
| What if the agent skips Ligis?     | Record the exact over-limit outcome and where it occurred. A preview error is not a confirmed chain rejection. An in-limit unauthorized payment may still be possible outside Ligis.                            |
| Can someone else check the result? | A second operator verifies the exported receipt without the originating UI. Show who can recover the remainder, when, and the real close outcome if performed.                                                  |

## Community and delivery calendar

| When      | Owner and action                                                                                                                                                                            | Evidence to record                                                                                                                   |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Dec 25–31 | Product: align public copy, invite three platform teams to critique the retry case, ask builders how they reconcile uncertainty. No integration work.                                       | Approved post URL, substantive questions, objections and requests to reproduce. Keep private responses out of this repo.             |
| Jan 1–2   | Engineering: confirm supported ABI 3 test access or matching isolated environment. If neither works, request a specific mainnet route, amount, fee cap and custody approval before funding. | Network, authority model, costs and fallback decision. Without approval keep tests isolated and label gaps.                          |
| Jan 3–6   | Engineering: capture one real funded instance, payment and exported receipt on the chosen network.                                                                                          | Reproduction instructions and independent verification output; report blockers rather than simulated success.                        |
| Jan 7–11  | Product + engineering: demonstrate the retry and bypass separately, then invite an independent builder to reproduce the path.                                                               | Record where they got stuck, time to first verified receipt and fixes. Target: at least one independent reproduction before filming. |
| Jan 12–14 | Product: freeze evidence, record the short film, check all four public links signed out, submit by Jan 14 23:59 UTC.                                                                        | Submission timestamp, final links, disclosure and commit IDs.                                                                        |
| Jan 15–21 | Community: share the verification path, answer questions and link to official voting instructions.                                                                                          | Log UTC, confirmed support and track position when observable; distinguish pending from confirmed. Never present interest as votes.  |
| Jan 22–29 | Engineering: keep the judged version and artifacts accessible.                                                                                                                              | Check links and answer reproducibility questions without rewriting the judged record.                                                |

One optional project update per 24 hours, at most 280 characters. Get approval
before posting or contacting anyone. No vote swaps, incentives or promises of
risk-free locks. Participants use their own wallets and the official recovery
flow. Never ask for wallet secrets.

### First community update

[Published](https://hackathon.parano1d.org/projects/ligis-becc7b17?tab=updates) December 26, 2026 at 00:34 UTC. This is a project update, not a submission.

> Your agent submits a payment. The request times out. There's enough budget to pay again. Would you? Ligis blocks a second payout while the first is unresolved. In January we'll test that workflow on Parano1d. What evidence would you need to retry?

Follow with a real artifact, not a countdown: first verified receipt, then
the blocked second attempt, then the direct-call result. Give each one a
single question and a link to the underlying evidence. Drop any unproved claim.

## Partner discovery, not a partner announcement

Three possible technology partners, researched December 25. None contacted or
confirmed. Ask for a 15-minute walkthrough using a synthetic invoice, not real
financial records, credentials, a wallet or a purchase.

| Team and public route                          | Why ask them                                                                                                                                                                                                                                                           | Specific opening question                                                                                                            |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| [Routable](https://www.routable.com/partners/) | Their [failure guide](https://developers.routable.com/docs/handling-failed-payments) distinguishes creation failure from in-flight failure. [Keys](https://developers.routable.com/docs/idempotency-keys) protect repeat requests for 24 hours on supported endpoints. | When an ERP creates a fresh payable for the same invoice after a timeout, what lets an operator safely link it to the first attempt? |
| [Vic.ai](https://www.vic.ai/partner-request)   | [Vic](https://www.vic.ai/why-vic-ai) matches POs, flags duplicates and schedules payments.                                                                                                                                                                             | If an already approved invoice resurfaces while payment status is uncertain, what does the reviewer need beyond a duplicate flag?    |
| [Light](https://light.inc/partners)            | Its [bill payment flow](https://light.inc/products/bill-payments) spans invoice checks, approvals, payment and reconciliation.                                                                                                                                         | Which event lets you distinguish a delayed bank acknowledgement from a failed payout when someone asks to pay again?                 |

### December 26: first conversations (unsent)

These are conversation openers, not fields to paste into an application. No details submitted. Prefer an introduction to the team that owns exceptions. Ask for a 15-minute walkthrough, not a sales demo.

1. **Routable / payout integrations first.** Their [payout guide](https://www.routable.com/resources/mass-payout-api-integration-guide/) already covers idempotent retries. The [partner form](https://www.routable.com/partners/#become-a-partner) needs a phone number, company and partner type as well as contact details; confirm whether Alliance Partner ISV fits before applying.

   > Your guide explains how to retry a request with the same key. We're studying the next shift: a supplier calls, the first response is missing, and someone creates a fresh request for the same invoice. What do they see before they release it? Could we walk through one synthetic example with your payout integrations team?

2. **Light / procure-to-pay product.** Their [duplicate rule](https://light.inc/help/ai-features/ai-data-cleaning) links vendor and document number, and [Released includes Payment pending](https://light.inc/help/accounts-payable/scheduling-payments). The [partner portal](https://lightpartners.io/signup) starts with work email and may require a new firm application. Don't create an account for discovery.

   > Your guide distinguishes releasing a payment from settling it. A supplier calls about a pending bill and another agent offers to pay it. Which event settles that question for your operator? Could we compare notes on one fictional bill and the evidence needed before a retry?

3. **Vic.ai / VicPay product, as a check on demand.** [VicPay and Increase](https://www.vic.ai/news/vic-ai-partners-with-increase-to-power-vicpay) already describe duplicate-attempt safeguards and backup polling. The [partner form](https://www.vic.ai/partner-request) requires role, company, country, contact details, partner type and timeframe. Technology and an unconfirmed project are available choices, not commitments.

   > You already reconcile payments with backup polling. When an ERP and the payment provider disagree, does an operator ever have to decide whether to release a replacement? We're testing that handoff at Ligis and would value 15 minutes with the person who handles it, even if the answer is that your system already resolves it.

**15-minute interview:** first 5 minutes, ask about the last exception without showing Ligis or requesting private data. Next 5, use fictional INV-42, $1,200 and enough budget for two. Ask what they do while status is unknown, on confirmed payment, and on confirmed failure. Last 5, ask who can authorize a replacement, which IDs survive an ERP re-entry and whether they'd try a synthetic example. Record objections privately. If the platform handles all three branches automatically, do not pitch another duplicate detector.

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

## January decision desk — design only — December 26, 2026

Keep the original invoice, order and attempt trail together. Show provider status, commitment and number of submissions before any action. A status check is read-only. Pending keeps retry blocked; paid closes the obligation; only a confirmed failure offers fresh review. Keep policy authorization, actual submission, confirmed settlement and independently verified receipt separate. Label operator, network and evidence source. Test with a first-time reviewer on mobile and reduced motion without requiring a wallet.
