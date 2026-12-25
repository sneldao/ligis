# BEYONDQUANTUM three-minute demo storyboard and evidence plan

> **Status:** pre-build creative/evidence plan, prepared 2026-12-25.
> **Scope:** documentation only. This does not start the Parano1d adapter,
> demo surface, video composition, funded network use, or final submission.
> **Target:** 174–178 seconds, never over the three-minute cap.

The working film title is **“The payment that hit the wall.”**

Its job is not to make Parano1d look like a generic payment rail. Its job is
to make the judge feel the central split in the first ten seconds and remember
it after the video ends:

> **Ligis asks whether the payment may happen. Parano1d asks whether it can
> stay inside the mandate.**

The film must never imply that consensus understands invoices, suppliers or
business evidence. It shows two different failure catches:

1. Ligis catches evidence failures before money is offered.
2. Parano1d catches mandate escapes even when Ligis is bypassed.

## 1. What we reviewed and what to reuse

| Prior work                                                                           | Techniques observed                                                                                                                  | What to reuse for Parano1d                                                                                                            |
| ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| Ligis cross-chain demo (`video/ligis-demo/ligis-demo.mp4`, 1:48)                     | Restrained editorial typography; mono evidence panels; Playwright captures; segmented ElevenLabs voiceover; exact on-chain claims    | Keep the Ligis visual authority and exact-evidence discipline, but add more motion and a stronger narrative device                    |
| Ligis GenLayer tank (`videos/ligis-genlayer-tank/ligis-genlayer-tank.mp4`, 1:00)     | Short thesis statements, GO/STOP contrast, very little wasted time                                                                   | Keep the compression. One sentence per idea; no architecture tourism                                                                  |
| Ligis Vultr Arena capture (`videos/ligis-vultr-arena/capture/arena.mp4`, 43s silent) | Live adversarial flow, “write the attack yourself,” exact event timings in `events.json`, judge responses preserved as JSON          | Make the bypass attempt feel interactive and dangerous; capture timing markers for edit/sound synchronization                         |
| Slopstream final demo (61s)                                                          | Immediate problem hook, bold type, short real-product clips, simple endcard, deterministic ffmpeg assembly                           | Open with the hostile payment before explaining anything; interleave real UI early rather than saving it all for the middle           |
| FutureSelves demos (98s and 2:09)                                                    | HyperFrames subcompositions, consistent motif, ambient sound, word-timed captions, deliberate negative space                         | Use HyperFrames as the final composition system; use captions and breathing room instead of dense narration                           |
| DataBard / Elcaro review films                                                       | Top scene index, persistent bottom narration strip, small evidence chips, memorable turns (“Go means go”), deterministic/model split | Use scene labels such as `MAY? / EVIDENCE` and `CAN? / MANDATE`; keep a quiet bottom caption strip so judges never get lost           |
| Recliner Agentware postmortem                                                        | The loss was partly an evidence-packaging loss: strong machinery was not obvious enough to judges                                    | Treat evidence presentation as part of the product demo. The artifact trail must be visible, timestamped and independently verifiable |

The synthesis: **DataBard's clarity, FutureSelves' pacing, Arena's adversarial
proof, Slopstream's hook, and Ligis's editorial restraint.**

## 2. Creative concept

### Central visual device

A payment intent appears as a narrow JetBrains Mono ledger strip. It travels
left-to-right through two worlds:

- **Paper world — Ligis / evidence**: warm paper, editorial type, hairlines,
  signal rows. Question at the top: `MAY?`
- **Night world — Parano1d / mandate**: dark stage, mono object state, hard
  horizontal budget rail. Question at the top: `CAN?`

The same ledger strip is used in all four payment moments:

1. valid payment — crosses both worlds;
2. evidence failure — stops in the paper world and never reaches the night
   world;
3. bypass attempt — jumps directly into the night world and hits the budget
   rail;
4. recovery — the remaining balance returns to the business side.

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
runs long, compress scene 2 first, then scene 7. Never compress the bypass
proof so far that judges cannot tell what happened.

|      Time | Scene                             | Picture                                                                                                                                                                                                              | Narration purpose                                                                                                           | Required evidence on screen                                                                                                                         |
| --------: | --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0:00–0:10 | **Cold open — the wall**          | Night stage. A mono payment strip marked `DIRECT CALL / GATE SKIPPED` accelerates toward the terracotta budget rail. Freeze on impact.                                                                               | “This payment never asks Ligis. It goes straight for the budget.”                                                           | Placeholder-only in the opening: `over-cap attempt`; exact amount appears later. Do not invent a rejection receipt for the hook.                    |
| 0:10–0:28 | **The split**                     | Match-cut backward from the frozen strip. Screen divides: paper `MAY? / EVIDENCE` and night `CAN? / MANDATE`. Title: “Ligis on Parano1d.”                                                                            | State the thesis: evidence decides whether payment may happen; the contract decides it cannot exceed the mandate.           | Small tags: `EXISTING LIGIS` and `JANUARY BUILD`.                                                                                                   |
| 0:28–0:47 | **The mandate becomes an object** | A business order/mandate in the existing Ligis world transforms into compact contract terms. Show the template name and authority split without exposing secrets.                                                    | A narrow approved order is mapped to a bounded Parano1d period-budget object; spending and recovery authority are separate. | Order/mandate id, `period_budget_wallet` or fallback `allowance_wallet`, opening hex/terms, authority-model diagram.                                |
| 0:47–1:22 | **Act I — valid invoice**         | Evidence rows resolve one at a time: right payee, right amount, no duplicate, retry state clean. `GO` in sage. The payment strip crosses into the night world, stays below the rail, and the object receipt appears. | The honest payment is not merely allowed; it is bounded, settled and receipted.                                             | Ligis decision artifact, funding/inclusion evidence, accepted call/payment receipt, object state after settlement.                                  |
| 1:22–1:46 | **Act II — evidence failure**     | The same flow restarts, but one fact changes: wrong payee or inflated amount. The affected row turns revoke. The strip stops in the paper world.                                                                     | Ligis stops evidence failures before any chain spend. The key proof is the non-event.                                       | STOP decision with plain-language reason; before/after object state or ledger showing no spend.                                                     |
| 1:46–2:20 | **Act III — bypass attempt**      | “Now cheat.” A terminal/direct-call path skips Ligis. The strip jumps straight into the night world and hits the rail. Hold long enough to read the exact error/status and object state.                             | No policy server is involved. The contract itself is the hard boundary.                                                     | Raw direct-call command shape (redacted as needed), exact rejection/constraint outcome, before/after object state, block/height/tx evidence if any. |
| 2:20–2:36 | **Act IV — recovery**             | Authority split returns. The business recovery side closes or recovers the unused balance; the agent spending side cannot perform that action.                                                                       | Spending authority was bounded; control never left the business.                                                            | Recovery transaction/receipt, authority labels, final object state. Only include if actually implemented.                                           |
| 2:36–2:52 | **The receipt wall**              | A fast but readable montage: decision JSON, opening hex, funding receipt, GO receipt, STOP no-spend proof, bypass outcome, recovery receipt, independent verify command.                                             | Every claim is an artifact, not a narration claim.                                                                          | Artifact filenames and hashes/ids; independent verification output.                                                                                 |
| 2:52–2:58 | **Endcard**                       | Quiet paper endcard. One sentence, then project/repo/live links. Leave 2–4 seconds of silence/room tone.                                                                                                             | “Evidence decides. The mandate holds.”                                                                                      | Final disclosure line: substantive Parano1d integration built January 1–14; pre-existing Ligis surfaces disclosed.                                  |

The preferred final duration is about **2:55–2:58**. The table reaches the cap only
because scene boundaries are approximate; the edit should leave air rather than
fill all 180 seconds.

## 5. Draft narration skeleton

This is a skeleton, not final copy. Replace every bracketed fact with the exact
implemented behavior and evidence before recording. If the contract constrains
rather than explicitly rejects, say exactly that.

```text
This payment never asks Ligis.
It goes straight for the budget.
Watch what happens.

It does not get through.

Ligis on Parano1d is built on a simple split.
Evidence decides whether a payment may happen.
The contract decides it can never exceed the mandate.

A business approves one narrow order:
this supplier, this amount, this period.
Ligis already knows how to test that evidence.
In the January build, the approved mandate is also opened as a
Parano1d [period-budget / allowance] object,
with spending authority separated from recovery authority.

First, the honest case.
The invoice matches the supplier.
The amount is inside the mandate.
It is not a duplicate, and the retry state is clean.
Ligis returns GO.
Only then does the agent call the funded object.
The payment settles inside the budget —
and the receipt is exported.

Now change one fact.
The payee is wrong.
Ligis stops before any chain spend.
The important evidence is the non-event:
object state before and after is unchanged.

Now the hostile case.
The agent skips Ligis entirely
and calls Parano1d directly for more than the remaining mandate.
There is no policy server to save it.
The contract itself is the boundary.
[exact enforced outcome, copied from the actual receipt or error].
The object state proves the budget held.

When the business is done, the recovery authority closes the loop
and reclaims the unused balance.
Spending authority was bounded.
Control never left the business.

Every step leaves a judge-readable artifact:
decision, opening hex, funding receipt, accepted call,
STOP with no spend, bypass outcome, recovery,
and an independent verification command.

Ligis: evidence-bound agent payments on Parano1d.
Evidence decides.
The mandate holds.
```

Recording guidance:

- the skeleton is 274 words, about 2:10–2:17 at a calm 120–130 wpm; that is
  intentional, leaving roughly 40 seconds for evidence moments, impact pauses
  and captions to breathe;
- approximately 260–290 spoken words is enough; silence is part of the demo;
- speak at a calm technical-documentary pace, not a launch-trailer pace;
- leave a half-beat after “It does not get through,” “Now cheat,” and “The
  important evidence is the non-event”;
- never read hex or long ids aloud; let captions and evidence chips carry them.

## 6. Evidence-capture matrix

Create a January evidence directory such as
`docs/parano1d-evidence/demo-YYYY-MM-DD/`. Exact filenames can change, but the
artifact roles should not.

| Artifact                          | Capture                                                                                                         | Why it matters                                                   |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| `00-run-manifest.json`            | Date/time, git commit, dirty-tree state, node/network/height/ABI, template, demo account roles, artifact hashes | Proves when and how the demo was produced                        |
| `01-order-mandate.json`           | Narrow order/mandate input used by the demo; no secrets                                                         | Connects the business evidence to the contract object            |
| `02-contract-terms.hex` + `.json` | Exact opening hex/terms and template parameters                                                                 | Judges can inspect the actual mandate shape                      |
| `03-funding-receipt.json`         | Funding transaction/id, inclusion/confirmation evidence, amount and fee                                         | Proves the object was really funded                              |
| `04-valid-decision.json`          | Ligis GO decision and signal ledger before chain call                                                           | Separates evidence enforcement from chain enforcement            |
| `05-valid-chain-receipt.json`     | Accepted payment/call receipt and post-call object state                                                        | Proves valid spend settled inside the mandate                    |
| `06-stop-decision.json`           | Ligis STOP decision and reason for wrong payee/amount/duplicate case                                            | Proves evidence-layer catch                                      |
| `07-stop-no-spend.json`           | Object/ledger state before and after STOP                                                                       | Proves no chain spend followed the evidence failure              |
| `08-bypass-attempt.json`          | Direct over-budget request parameters and path that skips Ligis                                                 | Defines the hostile test precisely                               |
| `09-bypass-outcome.json`          | Exact error/status/receipt/object diff for the bypass                                                           | The central Parano1d proof                                       |
| `10-recovery-receipt.json`        | Recovery/close transaction and final object state                                                               | Proves business recovery path, if implemented                    |
| `11-independent-verification.txt` | Command and output verifying receipts without the originating UI                                                | Makes the evidence inspectable rather than theatrical            |
| `12-authority-model.json`         | Public authority roles and key separation; no private key material                                              | Prevents custody overclaiming                                    |
| `13-build-window.log`             | January timestamps, commit ids and artifact creation times                                                      | Supports the build-period disclosure                             |
| `capture/events.json`             | Timestamped UI/terminal events: go shown, stop shown, bypass sent, outcome shown, recovery shown                | Aligns edit cuts, captions and sound cues like the Arena capture |
| `capture/*.log` / `*.txt`         | Raw terminal and app logs with secrets redacted                                                                 | Backup evidence when a screen capture is ambiguous               |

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

| Shot                 | Preferred capture                                                                                     | Backup                                                                                                              |
| -------------------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Cold open            | Re-time the real bypass outcome in the edit; use actual terminal/object footage for the impact moment | Use a stylized ledger-strip recreation only if the real outcome is visually illegible, and label it as a recreation |
| Mandate setup        | Browser capture of the actual January demo surface                                                    | High-res terminal capture of the exact mapping command plus formatted terms                                         |
| Valid GO             | One continuous browser/terminal take from decision through object receipt                             | Split into decision take and chain receipt take, with the same mandate id visible in both                           |
| Evidence STOP        | One continuous take from mutated invoice through STOP, followed by object-state before/after          | Static artifact panels with hairline transitions                                                                    |
| Bypass               | Continuous terminal take: prepare, submit/directly call, outcome, object state                        | Browser capture if the node/wallet surface is more legible                                                          |
| Recovery             | Continuous terminal/wallet take with independent authority label                                      | Artifact montage if wallet UX is too noisy                                                                          |
| Verification         | Terminal take of the independent command and output                                                   | Typed transcript plus the raw output artifact                                                                       |
| Endcard/receipt wall | HyperFrames composition fed by real artifact filenames and values                                     | ffmpeg deterministic text overlays as fallback                                                                      |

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
  STOP, bypass submit, outcome and recovery can be hit precisely with sound
  and captions.
- Do not perform funded mainnet actions until the user explicitly approves the
  funding route, amount and custody model.

## 8. Production workflow and tooling

Use **HyperFrames** for the final composition. It is already the strongest
local fit from the FutureSelves work: deterministic HTML/GSAP timelines,
subcompositions, caption timing, lint/inspect/snapshot/render workflow, and a
1080p MP4 output path.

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

## 10. Pre-January completion state

This document is sufficient as the December creative/evidence plan. The only
remaining pre-build video work should be copy refinement and asset inventory.
Do not scaffold the final video composition or implement capture automation
for the Parano1d demo until the January build window, unless the user
explicitly decides that generic non-implementation preparation is acceptable.
