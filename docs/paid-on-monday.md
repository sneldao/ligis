# Paid on Monday. Failed on Friday.

On Friday morning, a supplier calls about a $1,200 invoice. Your books say
paid. The bank has just reported a failure. There's enough money to pay again.

What would you tell the supplier?

[Make the call before reading on.](https://ligis.vercel.app/scenarios/late-failure)
The invoice is fictional. No sign-up, wallet or money involved.

## The event our simulator couldn't hear

We tried two versions of the same transfer in Ligis. In each run we started
with a fresh simulated $5,000 balance, submitted invoice INV-42 once and
observed the balance drop to $3,800. We changed just one thing: whether the
transfer had already been marked paid when the failure arrived.

- **Failure before payment:** the simulator recorded `CANCELLED` and restored
  the balance to $5,000.
- **Failure after payment:** the simulator still showed `PAID` and $3,800.
  It ignored the later event.

That second result tells us something about our software, not where a bank
sent the money. Our [simulator](https://github.com/sneldao/ligis/blob/d34a181a0e604eca3424570e4a890922e7a88dad/packages/procurement/src/rail.ts#L172-L187)
treats `PAID` as final. It can't tell us what to do on Friday.

[Routable](https://developers.routable.com/docs/payment-statuses) describes
rare cases where a bank reports an account error after an item reaches
`completed`. Its status history records when each change occurred.
[Stripe](https://docs.stripe.com/api/payouts/object) also documents payouts
that initially appear `paid` and later become `failed`. These are different
products. Neither example tells us how often this happens, or that either
provider would send a duplicate.

## Three questions for Friday

**Which transfer failed?** Match the notice to the original transfer, not
just the amount. Two payments to the same supplier can both be $1,200.
Keep Monday's record and Friday's notice together.

**Did the money come back?** Ask for a posted return linked to that transfer,
or an equivalent confirmation from the provider. A person clicking “reviewed”
is evidence of a review. It doesn't tell us where the money is.

**Is the invoice still due?** Even a matched return doesn't settle this.
Perhaps a colleague paid by another route. Reconcile the books, then recheck
the amount, destination and approval before considering a replacement.

Here's what I'd tell the supplier:

> We received a failure notice about Monday's transfer. We're checking it
> against the bank record before sending anything again. I'll update you by
> 3 pm today, even if we're still waiting.

That's a commitment an agent can hand to a person without promising another
payment.

## A test you can borrow

Keep the failure notice and the reviewer's sign-off fixed. Change only the
return evidence. Then change only the invoice record. Does your agent know
when to investigate, when to reconcile and when to review the terms again?

Our [policy tests](https://github.com/sneldao/ligis/blob/d34a181a0e604eca3424570e4a890922e7a88dad/web/test/payment-scenarios.test.ts#L49-L83)
model those decisions separately from the transfer simulator. They do not
read a bank feed, reopen a paid invoice or authorize a replacement. After
choosing an answer in the exercise, open **Reuse this test** for the JSON case.

What record would change your mind on Friday? A field name or fictional
example is enough. Please leave out customer and account details.
