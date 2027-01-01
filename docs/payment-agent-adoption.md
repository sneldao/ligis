# When the payment went through but the books did not update

December 26, 2026. Public documentation and source review, not a deployed
integration, user study or claim that any team has agreed to participate.
No ERP, agent server, wallet or external payment API was connected.

## First approach: Frappe Assistant Core

An [ERPNext Payment Order](https://docs.frappe.io/erpnext/payment-order)
groups supplier payments. A run based on existing Payment Entries can be
Completed immediately on submission. Submission itself does not move money.
The [bank transaction](https://docs.frappe.io/erpnext/bank-transaction)
is a different record. Bank batches can combine several vouchers or split a
payment across statement lines. A missing one-to-one match proves little.

[Frappe Assistant Core](https://github.com/buildswithpaul/Frappe_Assistant_Core/tree/635f7d304776aeb45358964329f0e852cbcb899e)
already exposes documents, workflows and approvals under ERP permissions.
Its `assistant_tools` hook lets another app supply a read-only explanation
without modifying the assistant itself. Start in [Ideas](https://github.com/buildswithpaul/Frappe_Assistant_Core/discussions/categories/ideas)
with the question in the private distribution notes. Ask for a field or a
counterexample, not credentials or an installation. If an existing report
provides the answer, ask to see its public documentation and use that instead.

## A synthetic exercise an implementer can try

Northwind Data asks about INV-42 for USD 1,200. A colleague wants to pay it
again. In each row below change only the evidence shown to the reviewer.
The reference `attempt-A` is invented. There is no connection to a real bank.

| What the reviewer sees                                                                      | Question to ask before releasing anything                             |
| ------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Payment Order Completed, Payment Entry present, bank response missing                       | What can establish the outcome of `attempt-A`?                        |
| Provider confirms `attempt-A` settled, but the ERP still shows an open invoice              | Can we repair the books without initiating a second transfer?         |
| A payment was marked paid, then failed; there is no linked return                           | What record proves whether funds came back?                           |
| A return matches `attempt-A`, the invoice is open and the supplier has changed bank details | Who must verify the new destination before a replacement is reviewed? |

Keep provider attempt ID, supplier, invoice, amount, currency and destination
separate. The same amount alone is not a match. Never translate a missing
statement line into a failure or an accounting repair into permission to pay.
These are discussion prompts, not new executable scenarios. The live
[conflicting-records exercise](https://ligis.vercel.app/scenarios/conflicting-records)
models a processing transfer, not the settled-but-unposted case in row two.

## Why the second row matters

[Custara's connector documentation](https://github.com/Samped/Custara/blob/50973da2e37dfcd3845fa24cb7e6fe7c8cd565ae/docs/erp-adapters.md)
describes writing a Payment Entry after settlement, including an intent
reference, skipping an existing match and retrying failed accounting updates.
Its [payment documentation](https://github.com/Samped/Custara/blob/50973da2e37dfcd3845fa24cb7e6fe7c8cd565ae/docs/payments-and-treasury.md)
separately describes a failed payment retry as a new transfer. This is a
reference implementation to learn from, not evidence of an unmet need.
Ask whether another agent operating outside the connector can tell which
operation actually failed. If yes, don't sell a duplicate control.

## Where not to duplicate existing work

- **Agent frameworks.** [LangGraph retries](https://docs.langchain.com/oss/python/langgraph/fault-tolerance)
  can restart the node after an external effect. Its guidance already calls
  for a durable key before the effect and [rechecking state after a pause](https://docs.langchain.com/oss/python/langgraph/interrupts).
  Ask a builder to resume the same invoice in a different workflow while the
  first attempt is unresolved. Can the second workflow find the original?
  Do not claim the existing Ligis in-memory examples survive process loss.
- **Open-source AP prototype.** [Invoice-to-Pay Agent](https://github.com/mshojaei77/invoice-to-pay-agent/tree/98658e583f72dfa4edeaf4fa4eb534a716e71d73)
  uses LangGraph and human review. Its [payment planner](https://github.com/mshojaei77/invoice-to-pay-agent/blob/98658e583f72dfa4edeaf4fa4eb534a716e71d73/app/services/payment_execution.py)
  reports readiness, not settlement. [Issue 5](https://github.com/mshojaei77/invoice-to-pay-agent/issues/5)
  already has [two](https://github.com/mshojaei77/invoice-to-pay-agent/pull/10)
  [proposals](https://github.com/mshojaei77/invoice-to-pay-agent/pull/13)
  for invoice samples. Ask whether a separate post-approval exercise fits
  their roadmap before offering work. Don't file another generic sample PR.
- **ERP controls.** [Frappe Agent Guard](https://github.com/0xsarfo/frappe-agent-guard)
  already rechecks permissions on approval. [Odoo 20](https://www.odoo.com/documentation/20.0/applications/finance/accounting/payments.html)
  distinguishes payment registration from reconciliation, with behavior
  depending on account configuration. A [merged OCA 18.0 correction](https://github.com/OCA/bank-payment/pull/1642)
  illustrates why payment order, payment and invoice state need separate
  checks. It was a cancellation fix, not evidence of a current duplicate
  payout problem in Odoo.

**Decision rule:** prioritize an integration only if a reviewer identifies a
specific missing cross-system reference or a manual step and agrees to check
the fictional example. A response, trial, independent reproduction and
adoption are four different outcomes.
