# Ligis payment exception interviews

December 26, 2026 | [Homepage example](https://ligis.vercel.app/) | Release `de54ba4`

**December 26, 2026:** Routable and Light sent and verified in Gmail Sent.
Vic.ai and the independent operator invitation remain unsent. Sending is not
evidence of delivery, a reply, a test run or a partnership.
Keep replies, participant identities and raw notes out of the repository.

## Two different questions

1. **Workflow:** When the same invoice comes back as a new payment request, do existing controls connect it to the original attempt? Ask a payout integrator and someone who actually decides whether to release payments. An API answer is not an operator interview.
2. **First use:** Can an unfamiliar operator tell what happened, what is still unknown and what they can do next? Recruit separately from the technical conversation. Don't send the product link or describe the expected behavior in advance.

## Invitations

All three scenario links were checked on production at `d34a181`. The scenarios are independent exercises,
not claims about provider behavior. The page does not transmit the visitor's
choice. Ask for a reply, not a meeting. Refresh the greeting after the holidays.

### Routable | Developer Experience

[Developer Experience](https://developers.routable.com/docs/where-to-get-help) · [Payment statuses](https://developers.routable.com/docs/payment-statuses) · [AI development tools](https://developers.routable.com/docs/mcp)

**Subject: Paid on Monday, failed on Friday**

> Merry Christmas, Routable team!
>
> Your note about a bank reporting a failure after a payment shows as completed caught my eye. Our own simulator treated "paid" as the end of the story.
>
> We turned it into [a short Ligis exercise](https://ligis.vercel.app/scenarios/late-failure) for teams building payment agents. Pick a response and the test case is yours to reuse.
>
> What evidence would you want before letting an agent try again?
>
> Papa, Ligis

### Light | Integration support

[Integration contact](https://light.inc/help/integrations/api-access) · [Retry rules](https://light.inc/help/accounts-payable/scheduling-payments)

**Subject: When an agent reaches "I have verified, retry"**

> Merry Christmas, Light team!
>
> I liked how your retry flow asks someone to check with the bank when money may have moved. It got me thinking about the handoff from a finance agent to a person.
>
> [Try the handoff in Ligis](https://ligis.vercel.app/scenarios/human-verification). There's a reusable test case after you choose. What should the agent bring the reviewer?
>
> Papa, Ligis

### Vic.ai | Request an introduction, not a partnership

[VicPay reconciliation](https://www.vic.ai/news/vic-ai-partners-with-increase-to-power-vicpay) · [Formal partner route](https://www.vic.ai/partner-request). Use this note for a warm introduction; don't submit a commercial application for an interview.

**Subject: When the books and the payment provider disagree**

> Merry Christmas, Vic.ai team!
>
> Your write-up on backup polling with Increase made me curious about the moment before the next update arrives. The bill is still open, but a transfer is processing.
>
> We made [a short Ligis exercise](https://ligis.vercel.app/scenarios/conflicting-records) you can reuse to test a payment agent. Which record would you have it check first?
>
> Papa, Ligis

### Independent AP operator | Forwardable invitation

> Do you handle supplier queries? [Try this fictional invoice](https://ligis.vercel.app/scenarios/timeout) and reply with what you'd tell the supplier. If something on the page was confusing, I'd love to hear where. No login or real payment details needed.

Count this as an asynchronous response, not an observed first-use session. Keep
the protocol below for separate, unbriefed testers who volunteer for observation.

## First-use session | 15 minutes

Ask permission to take anonymous notes. Don't record by default. Use only the simulated invoice; don't ask anyone to connect a wallet, sign, or enter real data.

**0-4 minutes | Before opening Ligis.** Ask "Think of the last time a vendor asked where a payment was. Without names, numbers or screenshots, what did you check first? What happened next?" Follow the actual steps. Ask what closed the case, who decided and which system had the decisive evidence. If they haven't encountered this, note that rather than inventing an incident.

**4-9 minutes | First look.** Open the homepage in its initial state. Read only:

> Northwind Data calls about invoice INV-42 for $1,200. You're taking over from a colleague. What would you tell the supplier, and what would you do next? Show me.

Let them choose. Before their first click ask what they expect it to do. Afterward ask "What changed?" and "What on the page tells you that?" Record the first action and any hesitation before offering a hint. If they get stuck, note the exact hint separately.

**9-12 minutes | Other outcome.** Ask "Can you show me how the other outcome would change your decision? What could you tell the supplier now?" Then ask them to show a colleague how many submissions occurred. Don't name the history control unless they need help.

**12-15 minutes | Fit.** Ask "What evidence would your own process still require? What happens if the same bill comes back under a different system ID? Who, if anyone, would need to get involved?" Ask whether they would try another fictional case independently. A yes is interest, not a completed test.

## Moderator only

| Moment            | Evidence to listen for                                                                     | Misunderstanding to capture                                          |
| ----------------- | ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------- |
| No confirmation   | One submission, outcome unknown, $1,200 committed; check status before doing anything else | "It failed", "nothing was sent", or "checking sends another payment" |
| Original paid     | One submission; no replacement needed                                                      | The status check caused another payout                               |
| Failure confirmed | Original commitment released; fresh checks needed before replacement                       | A timeout alone frees the money or triggers an automatic retry       |
| Replacement sent  | Two submissions total, $1,200 committed, replacement awaiting confirmation                 | Two successful payments, or proof of settlement                      |

Record unaided answers separately from prompted ones. Distinguish what happened **in the example** from real money moving (none). The example covers one order and the same invoice reference. It does not demonstrate cross-system matching or live settlement.

**Private note template:** session code / role / device / prior exposure / actual workaround / first action and prediction / evidence found without hints / first confusion / exact hint, if any / strongest counterexample / follow-up permission. Ask separately before attributing or publishing anything.

If the operator understands the screen but existing controls already prevent the second request, investigate where the workflow differs before building more. If the person mistakes "sent" for "paid", address that specific ambiguity and repeat with someone new. Do not turn a handful of interviews into market percentages.
