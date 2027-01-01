# BEYONDQUANTUM three-minute demo storyboard and evidence plan

> **Status:** active build creative/evidence plan, updated 2027-01-01.
> **Scope:** documentation and capture planning. This document does not
> authorize funded network use, custody changes, or final submission.
> **Target:** 174–178 seconds, never over the three-minute cap.

The working film title is **“One invoice. One payment.”**

**January 1 capture update:** the first real capture surface is now the tactile
INV-42 retry desk on `/parano1d`: first payment, missing confirmation, second
copy, retry held, paid/failed branch and visible attempt ledger. Capture that
real interface before adding motion graphics. The ledger-strip device below is
a film-level explanatory motif, not a requirement to build a separate demo UI.

Its job is to make the judge answer the central question before the reveal:
the response to a payout is missing and the budget could cover a second
payment — would you press Pay again? The split the film must leave behind:

> **Ligis asks whether the payment may happen. Parano1d asks whether it can
> stay inside the mandate.**

The film must never imply that consensus understands invoices, suppliers or
business evidence, and never that a missing response means a failed payment.
It shows three different catches:

1. Ligis catches evidence failures before money is offered — including a
   fresh request for the same invoice while the first is unresolved.
2. Reconciliation, not a blind retry, resolves a missing response.
3. Parano1d catches mandate escapes even when Ligis is bypassed.

## 1. What we reviewed and what to reuse

| Prior work                                                                           | Techniques observed                                                                                                                  | What to reuse for Parano1d                                                                                                            |
| ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| Ligis cross-chain demo (`video/ligis-demo/ligis-demo.mp4`, 1:48)                     | Restrained editorial typography; mono evidence panels; Playwright captures; segmented ElevenLabs voiceover; exact on-chain claims    | Keep the Ligis visual authority and exact-evidence discipline, but add more motion and a stronger narrative device                    |
| Ligis GenLayer tank (`videos/ligis-genlayer-tank/ligis-genlayer-tank.mp4`, 1:00)     | Short thesis statements, GO/STOP contrast, very little wasted time                                                                   | Keep the compression. One sentence per idea; no architecture tourism                                                                  |
| Ligis Vultr Arena capture (`videos/ligis-vultr-arena/capture/arena.mp4`, 43s silent) | Live adversarial flow, “write the attack yourself,” exact event timings in `events.json`, judge responses preserved as JSON          | Make the bypass attempt feel interactive and dangerous; capture timing markers for edit/sound synchronization                         |
| Slopstream final demo (61s)                                                          | Immediate problem hook, bold type, short real-product clips, simple endcard, deterministic ffmpeg assembly                           | Open with the unanswered payout before explaining anything; interleave real UI early rather than saving it all for the middle         |
| FutureSelves demos (98s and 2:09)                                                    | HyperFrames subcompositions, consistent motif, ambient sound, word-timed captions, deliberate negative space                         | Use HyperFrames as the final composition system; use captions and breathing room instead of dense narration                           |
| DataBard / Elcaro review films                                                       | Top scene index, persistent bottom narration strip, small evidence chips, memorable turns (“Go means go”), deterministic/model split | Use scene labels such as `MAY? / EVIDENCE` and `CAN? / MANDATE`; keep a quiet bottom caption strip so judges never get lost           |
| Recliner Agentware postmortem                                                        | The loss was partly an evidence-packaging loss: strong machinery was not obvious enough to judges                                    | Treat evidence presentation as part of the product demo. The artifact trail must be visible, timestamped and independently verifiable |

The synthesis: **DataBard's clarity, FutureSelves' pacing, Arena's adversarial
proof, Slopstream's hook, and Ligis's editorial restraint — pointed at one
question the viewer can answer: would you press Pay again?**

## 2. Creative concept

### Central visual device

A payment intent appears as a narrow JetBrains Mono ledger strip. It travels
left-to-right through two worlds:

- **Paper world — Ligis / evidence**: warm paper, editorial type, hairlines,
  signal rows. Question at the top: `MAY?`
- **Night world — Parano1d / mandate**: dark stage, mono object state, hard
  horizontal budget rail. Question at the top: `CAN?`

The same ledger strip is used in all five payment moments:

1. valid payment — crosses both worlds once;
2. unresolved retry — a second strip for the same invoice stops in the paper
   world while the first strip's outcome is still unknown;
3. paid duplicate — after the original reconciles, the retry stops for a
   different reason: the invoice is already paid;
4. bypass attempt — a strip jumps directly into the night world and hits the
   budget rail;
5. recovery — the remaining balance returns to the business side.

That recurring strip makes the security model legible without a diagram-heavy
explainer. The “wall” is not a metaphorical red cross; it is the visible
mandate boundary.

### Delight without slop

Delight comes from precision and cause/effect, not confetti:

- a soft paper tick as each evidence check resolves;
- a sage click for GO;
- a low mechanical thunk when the bypass hits the contract boundary;
- a quiet receipt stamp when the independent verification passes;
- match cuts where the same payment strip crosses from UI to terminal to
  object state;
- no purple gradients, crypto chrome, exploding particles, or fake “hacker”
  visuals.

### Truth tags

Use small, persistent upper-corner tags so the submission is honest:

- `EXISTING LIGIS` when showing pre-existing gate/procurement capability;
- `JANUARY BUILD` when showing the Parano1d adapter/mapping/evidence surface;
- `CHAIN ENFORCED` only for behavior actually enforced by the Parano1d object;
- `OPERATOR NODE` if the demo uses an operator-controlled node/wallet rather
  than noncustodial browser signing.

These tags are not legal fine print. They are part of the visual system.

## 3. Visual and sound system

Use the existing Ligis design tokens rather than inventing a video-only brand:

| Role       |     Token | Use                                |
| ---------- | --------: | ---------------------------------- |
| paper      | `#f4f1ec` | evidence/base scenes               |
| paper deep | `#ece7df` | receipt panels and quiet dividers  |
| ink        | `#1c1b1a` | primary type                       |
| terracotta | `#9f4c2f` | mandate rail and ceremonial action |
| sage       | `#5a6d53` | valid/GO state on paper            |
| revoke     | `#a13a2a` | evidence STOP on paper             |
| sky        | `#356584` | in-progress/funding state          |
| night      | `#0a0d12` | Parano1d enforcement world         |
| fog        | `#e7eaef` | primary type on night              |
| go         | `#3ddc97` | chain acceptance on night          |
| stop       | `#ff5d4f` | hard-boundary stop on night        |

Typography:

- Fraunces for display lines;
- Hanken Grotesk for labels and explanatory UI;
- JetBrains Mono for object ids, hex, commands, receipts and amounts.

Composition rules:

- 1920×1080, 30 fps;
- generous negative space; no dense dashboard collage;
- maximum one evidence cascade per scene;
- captions bottom-center, maximum two lines, timed to the actual narration;
- overlays use artifact names and exact values copied from evidence files;
- no rounded SaaS cards, box shadows or feature-grid compositions;
- no ✓/✗ glyphs in large display text; use `GO` and `STOP` words.

Sound:

- quiet ambient bed at low level, closer to a room tone than a trailer track;
- short functional cues, not alarms;
- voice remains primary; music ducks under it;
- export with loudness normalization and no clipping.

## 4. Timed storyboard

The timing assumes a 174–178 second final cut. If the implementation evidence
runs long, compress the split (0:10–0:28) first, then the bypass tail
(1:46–2:20). Never compress the STOP/reconciliation proof so far that judges
cannot tell a second submission never happened.

|      Time | Scene                               | Picture                                                                                                                                                                         | Narration purpose                                                                                                | Required evidence on screen                                                                                                                         |
| --------: | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0:00–0:10 | **Cold open — Pay again?**          | Paper. Same invoice, same amount, plenty of budget. The first response is missing. Freeze on “Pay again?” before the second strip crosses.                                      | The viewer answers before the film does.                                                                         | Placeholder-only: `first response missing`. Use actual footage later in the edit, never a fabricated outage.                                        |
| 0:10–0:28 | **The split**                       | `MAY? / EVIDENCE` and `CAN? / MANDATE` divide; rewind to the order. Title: “Ligis on Parano1d.”                                                                                 | Evidence decides whether payment may happen; the contract bounds the money.                                      | Small tags: `EXISTING LIGIS` and `JANUARY BUILD`.                                                                                                   |
| 0:28–0:47 | **The mandate becomes an object**   | The approved order transforms into compact contract terms; label who controls spending and recovery authority.                                                                  | Distinguish a single operator wallet from actual independence: label who really controls spending and recovery.  | Order/mandate id, `period_budget_wallet` or fallback `allowance_wallet`, opening terms, authority labels.                                           |
| 0:47–1:22 | **Act I — GO, one submission**      | Evidence rows resolve; `GO`; the strip crosses; exactly one submission leaves.                                                                                                  | A lost acknowledgement is not a failure; the commitment is retained, not retried.                                | Ligis decision artifact, submission/call id. If the response is deliberately delayed, tag `CONTROLLED FAULT` — never “network failure.”             |
| 1:22–1:46 | **Act II — same invoice, retried**  | A second strip for the same invoice stops in paper: unresolved. The original reconciles to its receipt; another retry stops again: already paid.                                | Count one submission, not zero balance movement: the original may confirm during STOP.                           | Unresolved STOP and paid-duplicate STOP reasons; the reconciliation artifact. Terminal failure/replacement is an alternative branch, not this path. |
| 1:46–2:20 | **Act III — bypass over the limit** | “Now cheat.” The strip jumps straight into the night world and hits the rail. Hold long enough to read where enforcement occurred.                                              | Distinguish local preview refusal, submission and confirmed outcome; an in-limit bypass could still get through. | Raw direct-call shape (redacted as needed), exact outcome and enforcement point, before/after object state, block/height/tx evidence if any.        |
| 2:20–2:36 | **Act IV — recovery**               | The recovery authority closes or recovers the remainder; the spending side cannot.                                                                                              | Only if proved — name the actual operator, no custody overclaim.                                                 | Recovery transaction/receipt, authority labels, final object state. Only include if actually demonstrated.                                          |
| 2:36–2:52 | **The receipt wall**                | Fast but readable montage: decision JSON, opening hex, funding receipt, attempt trace, reconciliation, both STOP reasons, bypass outcome, recovery, independent verify command. | Every claim is an artifact, not a narration claim.                                                               | Artifact filenames and hashes/ids; independent verification output.                                                                                 |
| 2:52–2:58 | **Endcard**                         | Quiet paper endcard. One sentence, then project/repo/live links. Leave 2–4 seconds of silence/room tone.                                                                        | “One invoice. One payment.”                                                                                      | Final disclosure line: substantive Parano1d integration built January 1–14; pre-existing Ligis surfaces disclosed.                                  |

The preferred final duration is about **2:55–2:58**. The table is a maximum
envelope, not a mandate to fill the cap; the edit should leave air rather than
use all 180 seconds.

## 5. Draft narration skeleton

This is a skeleton, not final copy. Replace every bracketed fact with the exact
implemented behavior and evidence before recording. If the contract constrains
rather than explicitly rejects, say exactly that.

```text
One invoice. Enough budget to pay it twice.
The first request timed out. Would you press Pay again?

A budget tells us how much an agent can spend. It cannot tell us whether this supplier is still owed money.
Ligis checks the order and its payment history. Parano1d enforces the limits on the funds.

Here is the approved order. One supplier, an agreed price and a deadline.
Here are the funded terms: [template and actual limits].
[Who controls spending and recovery.]

The destination matches. The amount is right. No earlier attempt is outstanding.
Ligis says GO. Watch the first request leave.
[Describe the actual missing or delayed response and any controlled fault.]
We do not know yet whether the payment went through. The money stays committed.

Now the agent tries again. New request, same invoice.
There is room in the budget. Ligis still says STOP.
Watch the submission count. Just one.
[Show how the original was reconciled and verified.]
Try once more. Still STOP, but the reason has changed. This invoice is paid.

What if the agent skips Ligis altogether?
A payment inside the limits could still get through. This one asks for more than the mandate allows.
[Exact outcome and where enforcement occurred.]
[Recovery authority, timing and verified result, if demonstrated.]

Follow the invoice back to the decision, the funded contract and the receipt.
[Independent verification result.]
One invoice. One payment.
```

Recording guidance:

- speak at a calm technical-documentary pace; silence and the evidence pauses
  are part of the demo, not a budget to fill;
- keep every bracketed placeholder until its artifact exists — a placeholder
  is a slot for real evidence, never a licence to invent a claim;
- leave a half-beat after “Would you press Pay again?”, “Ligis still says
  STOP,” and “This invoice is paid.”;
- never read hex, addresses or long ids aloud; let captions and evidence
  chips carry them;
- keep one continuous take for the security-critical moments — the GO
  submission, both STOPs, the reconciliation and the bypass outcome;
- if the unresolved sequence cannot be proven on the chosen network, show the
  existing unresolved-attempt fixture separately. On the real network, show
  one confirmed payment and a subsequent duplicate request stopped by Ligis
  **before** submission. Never pay the duplicate or imply the chain detects
  invoices. Label both sources; do not splice them into one run. If no
  evidence exists, remove the claim rather than staging it.

## 6. Evidence-capture matrix

Create a January evidence directory such as
`docs/parano1d-evidence/demo-YYYY-MM-DD/`. Exact filenames can change, but the
artifact roles should not.

| Artifact                          | Capture                                                                                                                                                                                                                  | Why it matters                                                                                       |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| `00-run-manifest.json`            | Date/time, git commit, dirty-tree state, node/network/height/ABI, template, demo account roles, artifact hashes                                                                                                          | Proves when and how the demo was produced                                                            |
| `01-order-mandate.json`           | Narrow order/mandate input used by the demo; no secrets                                                                                                                                                                  | Connects the business evidence to the contract object                                                |
| `02-contract-terms.hex` + `.json` | Exact opening hex/terms and template parameters                                                                                                                                                                          | Judges can inspect the actual mandate shape                                                          |
| `03-funding-receipt.json`         | Funding transaction/id, inclusion/confirmation evidence, amount and fee                                                                                                                                                  | Proves the object was really funded                                                                  |
| `04-valid-decision.json`          | Ligis GO decision and signal ledger before chain call                                                                                                                                                                    | Separates evidence enforcement from chain enforcement                                                |
| `05-valid-chain-receipt.json`     | Eventual accepted payment/call receipt and post-call object state                                                                                                                                                        | Proves the original attempt settled — not proof at GO; a missing response leaves the outcome unknown |
| `06-stop-unresolved.json`         | Ligis STOP decision and reason while the first attempt on the same invoice is unresolved (new request id)                                                                                                                | Proves the evidence layer blocks a second payout, not just a replay                                  |
| `07-stop-duplicate.json`          | Ligis STOP decision with the distinct already-paid reason after the original reconciles                                                                                                                                  | Separates “unresolved” from “paid” — different STOP reasons, both evidence-layer                     |
| `08-bypass-attempt.json`          | Direct over-budget request parameters and path that skips Ligis                                                                                                                                                          | Defines the hostile test precisely                                                                   |
| `09-bypass-outcome.json`          | Exact error/status/receipt/object diff for the bypass                                                                                                                                                                    | The central Parano1d proof                                                                           |
| `10-recovery-receipt.json`        | Recovery/close transaction and final object state                                                                                                                                                                        | Proves business recovery path, if implemented                                                        |
| `11-independent-verification.txt` | Command and output verifying receipts without the originating UI                                                                                                                                                         | Makes the evidence inspectable rather than theatrical                                                |
| `12-authority-model.json`         | Public authority roles and key separation; no private key material                                                                                                                                                       | Prevents custody overclaiming                                                                        |
| `13-build-window.log`             | January timestamps, commit ids and artifact creation times                                                                                                                                                               | Supports the build-period disclosure                                                                 |
| `14-reconciliation.json`          | Correlation ids for the first request and its retry, request state/time, retained commitment, submission count = 1; then the separate post-settlement duplicate check and both STOP reasons (unresolved vs already-paid) | Binds the two attempts to one invoice and proves no second submission                                |
| `capture/events.json`             | Timestamped UI/terminal events: go shown, retry request shown, unresolved stop, reconciliation shown, paid-duplicate stop, bypass submitted (only if actually broadcast), outcome shown, recovery shown                  | Aligns edit cuts, captions and sound cues like the Arena capture                                     |
| `capture/*.log` / `*.txt`         | Raw terminal and app logs with secrets redacted                                                                                                                                                                          | Backup evidence when a screen capture is ambiguous                                                   |

Evidence rules:

- Never show seed phrases, private keys, `.env` contents, device passwords or
  signing popups containing secrets.
- Use an operator wallet only if it is explicitly labelled as such.
- Do not paste a synthetic receipt into the video. If a receipt is recreated
  for legibility, it must be generated from the real artifact and labelled as
  a formatted view.
- If an artifact does not exist, the corresponding claim leaves the script.

## 7. Screen-capture runbook

### Capture surfaces

| Shot                 | Preferred capture                                                                                              | Backup                                                                                                                                |
| -------------------- | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Cold open            | Paper-world freeze on “Pay again?”; use real missing-response footage from the run                             | Stylized ledger-strip recreation only if the real footage is illegible — labelled as a recreation; never a fabricated outage          |
| Mandate setup        | Browser capture of the actual January demo surface                                                             | High-res terminal capture of the exact mapping command plus formatted terms                                                           |
| Valid GO             | One continuous browser/terminal take from decision through the single submission                               | Split into decision take and submission take, with the same mandate/invoice id visible in both                                        |
| Retry STOPs          | One continuous take: fresh request for the same invoice → unresolved STOP → reconciliation → already-paid STOP | Split takes that keep correlation ids visible; a clearly tagged fixture for the decision side only if the network cannot reproduce it |
| Reconciliation       | Terminal/artifact take of the attempt trace: correlation ids, retained commitment, submission count            | `14-reconciliation.json` panel with hairline transitions                                                                              |
| Bypass               | Continuous terminal take: prepare, submit/directly call, outcome, object state                                 | Browser capture if the node/wallet surface is more legible                                                                            |
| Recovery             | Continuous terminal/wallet take with independent authority label                                               | Artifact montage if wallet UX is too noisy                                                                                            |
| Verification         | Terminal take of the independent command and output                                                            | Typed transcript plus the raw output artifact                                                                                         |
| Endcard/receipt wall | HyperFrames composition fed by real artifact filenames and values                                              | ffmpeg deterministic text overlays as fallback                                                                                        |

### Recording rules carried forward from prior demos

- Capture at 1920×1080, 30 fps; use high contrast and font size 16+ in
  terminals.
- Hide hostnames and user-specific prompt noise; `export PS1='$ '` before a
  terminal recording when appropriate.
- Browser captures at 125% zoom when small evidence text matters.
- Keep one continuous take for the security-critical moments; cut only after
  the outcome has been visible long enough to read.
- Save raw takes before cropping or punch-in editing.
- Record an event-timing file during capture, as the Arena demo did, so GO,
  the retry request, both STOPs, the reconciliation, bypass submit (if
  broadcast), outcome and recovery can be hit precisely with sound and
  captions.
- Do not perform funded mainnet actions until the user explicitly approves the
  funding route, amount and custody model.

## 8. Production workflow and tooling

Use **HyperFrames** for the final composition. It is already the strongest
local fit from the FutureSelves work: deterministic HTML/GSAP timelines,
subcompositions, caption timing, lint/inspect/snapshot/render workflow, and a
1080p MP4 output path.

HyperFrames Pro is available only for sanitized media and only after explicit
approval. Do not upload raw captures, secrets or spend render credits during
December.

Recommended January pipeline:

1. **Evidence first.** Run the real flow and collect the artifact matrix.
   Do not write final narration before this.
2. **Script freeze.** Replace every bracketed claim with the exact behavior.
   Remove recovery or rejection language if the implementation does not prove
   it.
3. **Scratch narration.** Record a human scratch read or generate a local
   Kokoro scratch voice. Because model downloads are heavyweight on this Mac,
   run first-time TTS/transcription/render jobs in the already approved
   Daytona/remote environment and copy back only the small audio/transcript
   assets.
4. **Final voice.** Prefer a real human read if available. Otherwise use the
   continuity option from prior Ligis demos, ElevenLabs George, only with
   explicit approval because it is an external paid service; otherwise use
   Kokoro `af_heart` or `bm_george` at a calm speed.
5. **Captions.** Transcribe the exact final VO and generate word-timed
   captions. If using Whisper through HyperFrames, the English-audio model
   path is acceptable here, but verify the transcript manually before burning
   captions into the composition.
6. **Footage preprocessing.** Use ffmpeg only for deterministic trims,
   punch-ins/crops, resolution normalization and loudness normalization. Do
   not use ffmpeg text overlays as a substitute for evidence truth; final
   typography belongs in HyperFrames where it can be inspected.
7. **Compose.** Scaffold `video/parano1d-beyondquantum/` in January with
   subcompositions for cold-open, split, mandate, valid-go, evidence-stop,
   bypass, recovery, receipt-wall and endcard. Use the Ligis fonts copied or
   referenced from `web/app/fonts/`.
8. **Validate.** Run the HyperFrames lint/check and inspect flow, then review
   snapshots at least at 5, 15, 35, 60, 90, 115, 145, 165 and 175 seconds.
   Confirm text legibility, caption timing and artifact accuracy.
9. **Render.** Draft render locally only if lightweight; use remote execution
   for repeated/full-quality renders if the Mac is constrained. Final output:
   1920×1080, 30 fps, MP4, audio present, duration below 180 seconds.
10. **Secret sweep.** Before submission, scan freeze frames and raw assets for
    keys, seed-like strings, env values, private hostnames and wallet secrets.

Useful prior techniques to preserve:

- Playwright deterministic browser captures from the Ligis demo;
- CDP/screencast-style continuous capture from the Recliner demo work when a
  live browser flow is difficult to reproduce;
- ffmpeg crop/punch-in and zoompan techniques from FutureSelves/Slopstream,
  used sparingly;
- event-timing JSON from the Arena capture;
- segmented voice files when line-by-line timing is easier than one long read.

Editframe remains an available alternate composition environment, but the
local project evidence currently favors HyperFrames for this job: the team has
already shipped polished HyperFrames pieces and has a repeatable validation
workflow.

## 9. Compliance and fallback guardrails

- **No fake chain behavior.** If direct contract misuse is constrained rather
  than rejected, show the exact constraint. If no useful receipt exists, show
  before/after state plus the raw error.
- **No custody overclaim.** Label operator wallet/node use honestly. Do not
  imply independent browser recovery unless arbitrary contract signing is
  implemented and proven.
- **No unresolved bluff.** If a timeout cannot be reproduced on the chosen
  network, show the existing unresolved-attempt fixture
  separately. On the real network, show one confirmed payment and a
  subsequent duplicate request stopped by Ligis **before** submission. Never
  pay the duplicate or imply the chain detects invoices. Label both sources;
  do not splice them into one run. If no evidence exists, the claim leaves
  the film.
- **No consensus overclaim.** Parano1d bounds money; it does not know whether
  an invoice is genuine. Ligis evidence handles that layer.
- **Pre-existing work visible.** Keep `EXISTING LIGIS` and `JANUARY BUILD`
  tags in the film. Final submission copy must match the disclosure.
- **Funding still unapproved.** This plan does not authorize buying NOID,
  spending NOID or using the registered wallet.
- **Template fallback.** If `period_budget_wallet` is impractical, use
  `allowance_wallet` for one fixed supplier/order. The storyboard survives
  because the mandate-rail metaphor is independent of template choice.
- **Recovery fallback.** If recovery cannot be implemented credibly, cut Act
  IV rather than staging it. Extend the receipt wall by 8–10 seconds instead.
- **Testnet/mainnet label.** Whatever network is used must be named plainly
  in the evidence surface and endcard disclosure.

## 10. December completion state (historical)

This document was sufficient as the December creative/evidence plan. At that
point, the only remaining pre-build video work was copy refinement and asset
inventory. The January build window is now active: capture the implemented
retry desk first, then decide how much of the ledger-strip motion layer is
still needed.
