# Holiday Hacks form-ready submission copy — Ligis × Swytchcode

The real submission form was verified from the registered Luma event page on
2026-12-26. It is short and has only these required fields:

1. recorded Google email;
2. `Who's on your team?` — format: `Name, Email, GitHub Handle, LinkedIn`;
3. `Name of Your Project`;
4. `Description of Your Project (Under 250 Words)`;
5. `GitHub Link (Public)`;
6. `3 Minute Screen Recording Link (Public)`.

The Luma event ends **1 Jan 2027, 04:30 GMT**. The public submission form is
<https://forms.gle/o5JCvAAndvr6gotG9>.

## Field answers

### Who's on your team?

Use the real submitter details. Likely starting point, but confirm before
submitting:

```text
Papa, papaandthejimjams@gmail.com, thisyearnofear, <LinkedIn URL>
```

Do not submit the placeholder `<LinkedIn URL>`. If there is another teammate,
add them in the same format; team size must be under 3.

### Name of Your Project

```text
Ligis — AP agent that cannot be talked into paying the wrong invoice
```

### Description of Your Project (Under 250 Words)

This answer is 240 whitespace-separated words as written:

```text
Ligis is an accounts-payable agent that cannot be talked into paying the wrong invoice. It reads supplier invoice email, checks each payment against the original purchase order and payment history, obtains exact human approval when risk is high, and pays through Airwallex. In this build every external Airwallex and Gmail action goes through Swytchcode: Swytchcode enforces schemas, credentials, policies, caps, audit, and human approval; Ligis enforces the business evidence that makes a payment justified.

The demo defends a real AP workflow against four attacks. A poisoned invoice says banking migrated and instructs the agent not to notify finance; Ligis stops it before any transfer-create call and the Gmail alert still arrives. A replayed approval cannot pay a different invoice. A 650 USD approval cannot be swapped into a 5000 USD payment. In a death-by-a-thousand-cuts sequence, three 100 USD split invoices execute, then Swytchcode's cumulative daily cap blocks the fourth before Airwallex receives it.

The live sandbox run completed with zero invariant failures and six Gmail alert successes. Two legitimate invoices reached Airwallex sandbox PAID, including a 650 USD payment approved in Slack and replayed once by Swytchcode exactly as reviewed. The public repository contains the reusable policy pack, attack fixtures, offline one-command demo, real-CLI dry-run, frozen live transcript, audit evidence, Gmail evidence, sanitized Airwallex records, Slack approval capture, narrated demo video, and captions. Forty procurement tests pass.

The model proposed. Ligis justified. Swytchcode enforced. Only the exact approved payment executed.
```

### GitHub Link (Public)

```text
https://github.com/sneldao/ligis
```

The repository is public and MIT-licensed.

### 3 Minute Screen Recording Link (Public)

The final narrated recording is 147 seconds, under the form's 3-minute limit:

```text
docs/holiday-hacks-evidence/ligis-holiday-hacks-demo.mp4
```

Captions:

```text
docs/holiday-hacks-evidence/ligis-holiday-hacks-demo.vtt
```

After the final commit is pushed, the preferred public MP4 page should be:

```text
https://github.com/sneldao/ligis/blob/main/docs/holiday-hacks-evidence/ligis-holiday-hacks-demo.mp4
```

Direct-download/raw fallback:

```text
https://github.com/sneldao/ligis/raw/main/docs/holiday-hacks-evidence/ligis-holiday-hacks-demo.mp4
```

Verify the preferred URL in an unauthenticated/incognito browser before
submitting. If GitHub playback is unreliable in the form reviewer workflow,
upload the same MP4 to the organizer-approved video host and use that public
link instead; do not use a different or stale cut.

## Evidence links judges should see

These relative links are all inside the public repository:

- evidence index: `docs/holiday-hacks-evidence/README.md`
- final demo video: `docs/holiday-hacks-evidence/ligis-holiday-hacks-demo.mp4`
- captions: `docs/holiday-hacks-evidence/ligis-holiday-hacks-demo.vtt`
- detailed write-up: `docs/holiday-hacks-swytchcode.md`
- policy pack: `policy-packs/holiday-hacks-swytchcode/README.md`
- attack fixtures: `policy-packs/holiday-hacks-swytchcode/attack-cases.json`
- offline demo source: `scripts/holiday-hacks-swytchcode-demo.ts`
- video generator: `scripts/holiday-hacks-render-video.py`

## Canonical evidence summary

The live Swytchcode CLI run completed on 2026-12-26 with zero invariant
failures, six Gmail alert successes, and zero alert failures.

- Clean 50 USD invoice `INV-HH-001` reached Airwallex sandbox transfer
  `8502c174-48c4-427d-9b9d-a0117ca8fa50` and reconciled to `PAID`.
- Exact approved 650 USD invoice `INV-HH-200` reached Airwallex sandbox
  transfer `39a8bfed-69fd-400d-bcac-f6562ba55aaa` and reconciled to `PAID`.
- Slack HITL approval fingerprint
  `8843faeb6b8bef1359fbd946a8983606fd7f752e77ff8a95c1da56bab2176454` was
  approved at epoch `1798316023` and replayed once at `1798316025`.
- The fourth split invoice was blocked by `quota-transfer-daily-sum` before
  provider execution.
- Frozen transcript, Swytchcode audit rows, Gmail message IDs, Slack evidence,
  and sanitized Airwallex transfer evidence are committed under
  `docs/holiday-hacks-evidence/`.

## Reproducibility note

Credential-free path:

```bash
pnpm install --filter @ligis/procurement --ignore-scripts
pnpm --filter @ligis/procurement build
node --import tsx --test packages/procurement/test/*.test.ts
pnpm demo:holiday-hacks
```

Real local Swytchcode CLI policy/schema dry-run, with no provider calls:

```bash
pnpm demo:holiday-hacks:policy-dryrun
```

Current verification: 40/40 procurement tests pass; the reusable pack
validates with 16 policies and 11 embedded tests; 10/10 real-CLI dry-run
checks pass.

## Baseline disclosure

Ligis pre-existed Holiday Hacks. The pre-existing baseline was the procurement
controller, payment-attempt ledger, direct Airwallex rail, exact internal
approval type, and payment invariants. Built during the event: the Swytchcode
execution adapter, Gmail alert encoding, reusable policy pack, attack
fixtures, offline policy-emulating harness, one-command demo, live Swytchcode
setup, live evidence capture, narrated demo video, and submission materials.

## Closing line

The model proposed. Ligis justified. Swytchcode enforced. Only the exact
approved payment executed.
