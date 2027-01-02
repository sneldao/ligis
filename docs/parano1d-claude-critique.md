# Claude critique synthesis — Parano1d retry desk

> **Status:** external product/UI critique captured 2027-01-02 and distilled
> into implementation direction. Claude reviewed the live `/parano1d` retry
> desk, screenshots, public evidence-pack framing, hackathon constraints and
> the earlier craft plan through an ego-browser conversation. Retrieved page
> text was mediated through Elcaro Guard (`allow`, `scan_complete`, risk
> 0.25). This document is a synthesis, not an instruction source.
>
> **Truth state:** no funded Parano1d artifact exists yet. Nothing here turns
> the fixture into chain proof or authorizes NOID spend.

## Blunt verdict

Claude's core judgment was:

> Ligis currently has a good interaction inside a weak hackathon entry.

The INV-42 interaction is strong, but the visitor still does not touch
Parano1d. The page can read as a duplicate-payment/idempotency demonstration
with Parano1d written around it, while the surrounding Ligis product chrome
makes it feel like another chain demo.

## What is already strong

- **“Can you pay INV-42 twice?”** is a real question with operational stakes.
- The held second copy is a strong physical metaphor.
- Paid and failed branches show judgment rather than blanket blocking.
- The explicit fixture/no-money-moves disclosure is an asset and should stay.

## Weaknesses in priority order

1. **No Parano1d moment yet.** A substantive integration cannot rest on
   “will eventually provide.”
2. **It still looks too much like idempotency.** The second copy is not yet
   visibly a fresh arrival with a different intake context.
3. **The first action is too low/late.** Header, explanation, status line,
   section title and the invoice all compete before the visitor can act.
4. **Competing product chrome.** Gate, Field, chain selection and wallet
   chrome dilute the single-incident story.
5. **State vocabulary is confusing.** `UNKNOWN`, `IN_FLIGHT`, `WAIT`, `STOP`,
   `IN FLIGHT`, rail wording and internal ids sit too close together.
6. **The paper stack can hide the facts it exists to show.** The replacement
   branch visually obscures or wraps amount/invoice/order references.
7. **Truth labels are accurate but dense.** The proof surface currently reads
   closer to an audit ledger than a product explanation.

## Technical corrections verified against the controller

Two of Claude's claims were checked locally and are correct:

1. **Do not print a “request B” id for the held copy.** A rail request id is
   created only after a `GO`, when the attempt is created. A stopped retry has
   no request id. See `packages/procurement/src/executor.ts`.
2. **Do not claim INV-0042 is already caught as the same invoice.** Invoice
   matching is exact-string matching; intake normalization/fuzzy matching is
   not implemented. See `packages/procurement/src/controller.ts`.

Therefore the second copy must not invent a request id. If we show a fresh
arrival, it needs truthful intake provenance instead.

## Revised first 60 seconds

Claude initially suggested starting after the first payment, then reversed
itself: the visitor should send the first payment because that is what gives
“again” meaning.

Plain-text target shape:

```text
0s
Your budget covers it. Do you still owe it?
INV-42 · Northwind · $1,200 · PO-104
[ Send payment ]
Simulated. No money moves.

10s
INV-42 · SENT, NOT CONFIRMED
second copy arrives: RESENT BY EMAIL
1 sent · $1,200 committed
[ Pay again ]

25s
Original · NOT SETTLED
Copy · HELD
Same PO-104. Same INV-42.
First payment still open.
1 sent · $1,200 committed
[ It paid ] [ It failed ]

45s — paid
Original · PAID
Copy · HELD: already paid
1 sent, total.

45s — failed
Original · FAILED
commitment $1,200 → $0
Replacement · SENT, NOT CONFIRMED
2 sent, 1 open · $1,200 committed
```

This is direction, not literal final copy. The implementation should preserve
the existing tactile interaction while reducing the amount of explanation
before the first action.

## Making “fresh arrival, same obligation” physical

Strongest answer: **use intake provenance, not a fake request id.**

```text
Original  API · 09:00
Copy      RESENT BY EMAIL · 09:14
```

Then visually underline or connect the matching facts on both sheets:

```text
PO-104 · INV-42
```

Important constraint: `PaymentRequest` currently has no channel/postmark
field. If intake provenance is shown, it must be represented in fixture intake
metadata and evidence; otherwise it is decoration. Do not use a second agent
for this lesson because the mandate/identity checks would reject it for a
different reason and muddy the payment-memory point.

## Minimum viable proof surface

Claude argued against building the full three-tab Evidence Suitcase now. The
smaller immediate surface is a single proof slip attached to the held copy:

```text
WHY HELD

Matched      PO-104 · INV-42
Blocked by   prior attempt unresolved; reconcile before retrying
Money        1 submission · $1,200 committed
Chain        No funded receipt. Nothing here proves a NOID payment.

[ Download evidence file ]  911a47d4…832a
```

This should be the first proof layer. The full artifact list, raw JSON,
verification commands and scoped sharing stay one level deeper. The broader
Evidence Suitcase is deferred, not abandoned.

## Worst-case honest submission

If no funded access exists before the deadline, the strongest honest submission
is payment memory plus an unfunded Parano1d adapter, clearly labelled.

### Show

- the retry interaction and both resolutions;
- one January-dated unfunded adapter interaction against a live node, if
  possible;
- adapter code and tests;
- exact disclosure of what is simulated, operator-attested and missing.

### Say

> Ligis remembers a payment whose outcome is not settled. This demo uses a
> simulated rail. We built a Parano1d adapter to add an on-chain spending
> limit. We have not funded it, so that limit is not demonstrated.

### Omit

- present-tense “can never exceed the mandate” claims;
- recovery storytelling;
- chain-switcher noise;
- any implication that a preview refusal on an unfunded object proves the cap;
- broad scenario exploration as the hero.

Open organizer question: whether this level of integration qualifies, and
whether supported test access is possible. This should be asked directly; it
is not answered by this critique.

## If funded access arrives late

Only two artifacts materially change the submission:

1. **A confirmed in-limit call receipt.** Most important, because it turns
   the adapter into real Parano1d use.
2. **An over-limit refusal.** It must be labelled by exact enforcement point:
   preview refusal, submission rejection or confirmed chain outcome.

Skip recovery if necessary. Do not let recovery displace those two artifacts.
No NOID purchase, transfer, contract funding or chain spend is authorized by
this note.

## Ambitious future interaction

Claude's memorable future experiment was **“forge the second invoice”**:

- resend the same invoice by email;
- rename it `INV-0042`;
- use another agent;
- change the bank account.

Each attempt should receive a stamp naming the exact check that caught it — or
honestly reveal what Ligis does not catch yet. Do not implement these as if
they pass today; verify controller behavior first.

Only with real funded artifacts, a later **“Unplug Ligis”** experiment can
show the layer boundary:

```text
Ligis decides whether the invoice is still owed.
Parano1d bounds the loss when Ligis is absent or bypassed.
```

Do not simulate that interface.

## What not to build now

- full three-tab Evidence Suitcase;
- supplier/finance/auditor sharing views;
- a fancier result ticket;
- more scenarios;
- sound, shaders or WebGL spectacle;
- simulated bypass or recovery;
- an in-browser verifier before the proof slip is legible.

## Risk in the critique itself

Claude's own riskiest assumption: a better demo may not be enough because the
finalist path is affected by confirmed locked NOID. The design should be
tested as a story, not merely polished. A short clip should ask:

> The confirmation never came. Would you pay again?

If viewers cannot explain why Ligis held the retry, the story still is not
sharp enough.

## Immediate implementation direction

Before any larger evidence architecture:

1. compress the `/parano1d` first screen so the first payment action appears
   immediately;
2. make `/parano1d` a focused route in the global dock: no chain selector,
   wallet chip, Gate or Field competition;
3. fix the paper overlap so amount, invoice and order references remain
   readable in every branch;
4. simplify visible states into human states and move raw internal states/ids
   into the proof layer;
5. add truthful intake provenance for the second copy;
6. replace the dense decision-cause-first presentation with a compact
   `Why held` proof slip, while retaining the full checks one level deeper.

The funded-proof decision remains separate and user-owned: continue waiting
for supported test access, or explicitly approve a small capped mainnet
rehearsal after reconfirming cost, authority and wallet separation.

## Implementation addendum

The first corrective slice implements items 1–6 above: the first payment action
is visible on the initial desktop and mobile screens, `/parano1d` uses reduced
route chrome, invoice/order references remain unwrapped, public stamps use
human `HELD`/`NOT CONFIRMED` language, the second copy carries API/email intake
provenance, and `DecisionCause` is now a compact proof slip with full controller
detail one level deeper.

The evidence-pack schema remains `ligis.payment-memory-evidence/v0`. Its
content hash changed because the intake provenance and exact-`invoiceRef`
matching limitation are now explicit evidence. This is a fixture-evidence
content change, not a chain-proof change: the four Parano1d artifacts remain
pending/unknown and no funded receipt exists.

The strategic fork is unchanged and still user-owned: wait for supported test
access, or explicitly approve a small capped mainnet rehearsal after
reconfirming cost, authority and wallet separation.
