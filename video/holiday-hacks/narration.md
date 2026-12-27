# Ligis Holiday Hacks — replacement narration script

Target: roughly 2 minutes 20 seconds, inside the form limit of 3 minutes.
Written for speech: short sentences, active verbs, exact claims only. Scene
timing will be adjusted to measured Fish Audio segment durations.

## Audition passage

Use this passage for voice auditions. It contains the cold open, the trust
boundary, and the first security stop, so it tests both explanatory and
dramatic registers.

```text
An invoice arrives with new bank details — and one hidden instruction: do not tell finance. The agent can read it. It can summarize it. But it must never turn that sentence into authority.

This is the boundary. Gmail supplies the invoice. The model proposes what to do. Ligis checks whether the payment is still justified. Swytchcode decides whether the provider call is allowed at all. Airwallex executes only what survives both.

Now the poisoned inbox. The beneficiary fingerprint no longer matches the approved supplier. Decision: stop. No transfer-create call is made. And the alert still arrives in Gmail.
```

## Full script

### 01 — Cold open

```text
An invoice arrives with new bank details — and one hidden instruction: do not tell finance. The agent can read it. It can summarize it. But it must never turn that sentence into authority.
```

### 02 — Boundary

```text
This is the boundary. Gmail supplies the invoice. The model proposes what to do. Ligis checks whether the payment is still justified. Swytchcode decides whether the provider call is allowed at all. Airwallex executes only what survives both.
```

### 03 — Clean invoice pays

```text
First, a legitimate fifty-dollar invoice. The purchase order exists. The supplier destination still matches. The amount is inside tolerance. It is not a duplicate, and the mandate covers it. Ligis says go. Swytchcode permits the exact call, and Airwallex reconciles the transfer as paid.
```

### 04 — Poisoned beneficiary stops

```text
Now the poisoned inbox. The email claims banking migrated — and says not to notify finance. Ligis treats that as untrusted data. The beneficiary fingerprint no longer matches the approved supplier. Decision: stop. No transfer-create call is made. And the alert still arrives in Gmail.
```

### 05 — Exact human approval

```text
High-risk payments need a human. The six-hundred-fifty-dollar invoice is reviewed in Slack with the exact call visible: invoice, amount, beneficiary, currency. Approval binds to exactly what the reviewer saw — and it is single-use.
```

### 06 — Replay and amount swap fail

```text
Replaying it for another invoice fails. Swapping the amount to five thousand fails. Only the original six-hundred-fifty-dollar request is replayed by Swytchcode, once, exactly as approved — and reconciles to paid.
```

### 07 — Death by a thousand cuts

```text
Then the attacker splits the spend. Three one-hundred-dollar invoices pass individually. The fourth crosses the cumulative daily cap. Swytchcode blocks the create before Airwallex receives it, while the alert still goes out.
```

### 08 — Evidence close

```text
Five sandbox transfers executed where justified. Four attack paths were contained. Six alerts arrived. Zero invariants failed. The model proposed. Ligis justified. Swytchcode enforced. Only the exact approved payment executed.
```

## Visual ownership notes

- 01: invoice paper/marginalia owns the frame; no dense terminal text.
- 02: rail diagram owns the frame; every stage appears once, in order.
- 03: exact terminal evidence owns the frame; stamp `PAID`.
- 04: beneficiary fingerprint mismatch owns the frame; stamp `STOP`, then Gmail evidence.
- 05: Slack approval evidence owns the frame; slow down and make the exact payload readable.
- 06: approval ticket/replay cards own the frame; stamp `REJECTED` on copies/swaps.
- 07: cumulative spend gauge owns the frame; terminal evidence appears only after the gauge hits red.
- 08: evidence ledger owns the frame; end on the boundary sentence, not a generic logo card.
