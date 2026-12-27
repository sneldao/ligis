# Ligis — proofs

> The evidence bench. Three artifacts, each verifiable by a skeptic in
> under five minutes, each with a freshness date. Below them: the honest
> ledger of what does not work, then the historical record. When a
> positioning claim needs a measured number, the measurement lives here.
> Structure per `docs/consolidation-2026-11.md` — the post-hackathon
> consolidation plan.

## The bench — three artifacts

### 1. Invoice retry — order-bound payment control

A payout times out. Ligis holds the amount committed and blocks a second
request for the same invoice while the outcome is unknown; only after
reconciliation and fresh checks does a replacement get GO, and an already
paid invoice stays blocked. The [homepage example](../web/lib/invoice-example.ts)
replays both outcomes using the same controller and an in-memory provider.
The supplier, invoice and amount are synthetic. No payment is sent. Verify
from a checkout with dependencies installed — no wallet or payment
credentials needed:

```sh
node --import tsx --test packages/procurement/test/procurement.test.ts
```

On 2026-12-25 all 19 procurement tests passed against fixtures, including the paid-invoice, ambiguous-transfer and concurrent-request cases. This is not live settlement. The separate `pnpm demo:airwallex` command can use the Airwallex sandbox when credentials are configured. Its [archived fixture transcript](../scripts/lastrun/airwallex-procurement-demo.lastrun.txt) is a different run, not fresh evidence. Re-run before citing it externally.

#### Reuse the payment scenarios

Open `/scenarios` in the web app. Pick a response, then open **Reuse this test**.
The JSON contains the synthetic incident and expected result, not the visitor's
choice. The illustrated example describes a decision, not a bank transaction.

| Cases                                                       | What the [tests](../web/test/payment-scenarios.test.ts) exercise                                                                                                                      |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `timeout`, `already-paid`, `confirmed-failure`              | Snapshots of the homepage controller replay, including the count of simulated submissions and the budget still committed.                                                             |
| `bank-change`, `concurrent`, `price-change`                 | Fresh in-memory fixtures: changed destination, two requests sharing a ledger, and a price above the approved order.                                                                   |
| `late-failure`, `human-verification`, `conflicting-records` | [Proposed exception rules](../web/lib/payment-scenarios.ts) only. Null counters mean no executor ran. No live provider, automatic reopening of a paid attempt or permission to retry. |

Run all cases from the repository root with Node 22 and pnpm 10:

```sh
pnpm install --frozen-lockfile
pnpm --filter @ligis/procurement build
pnpm --dir web exec node --conditions=react-server --import tsx --test test/payment-scenarios.test.ts
```

For one exercise, insert `--test-name-pattern='^late-failure$'` before the
test filename, substituting its URL slug. To test another system, use the
incident as input and compare its response to the expectation. The included
tests exercise Ligis, not third-party software.

### 2. Credential lookup — live verification with enforcement

On [the Casper payee check](https://ligis.vercel.app/gate?chain=casper-testnet),
open **Use an example**, choose `verified agent` and select **Check permission**.
Inspect the issuer and expiry. The `rwa accredited` example also requires an
accredited issuer under the registry's `rwa` policy. These are credential
checks, not approval to pay. The [demo credentials workflow](../.github/workflows/demo-credentials.yml)
checks live fixtures on Mondays, on changes to specified paths and on manual runs.

### 3. Payment policy — terms checked before money moves

A full payment check can include an intent verdict when configured; the
credential lookup alone does not. A skipped signal is not a pass.
The [daily watchdog](../.github/workflows/jev-watchdog.yml) checks whether
the intent service answered. It does not verify settlement.

## The honest ledger — what does not work

| What                                       | State                                                                                                                                                                                                                                                                                                                                                                                     | Since                 |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| GatedVault deposit/withdraw demo           | Broken at protocol level (pre-2.x Odra vs Casper 2.x value semantics). Never verifiably completed end-to-end. Repair path documented, not scheduled.                                                                                                                                                                                                                                      | discovered 2026-11-28 |
| x402-server                                | Runs nowhere — no hosted instance. Dev-local only (`pnpm x402:dev`). Merchants cannot integrate against a live endpoint.                                                                                                                                                                                                                                                                  | always                |
| GenLayer / Zcash / arena showcase surfaces | Frozen — venues closed without wins. Kept for the code, removed from the active proof bench.                                                                                                                                                                                                                                                                                              | 2026-11-28            |
| Monad demo evidence                        | Fixtures pass in smoke, but the demo scripts' lastrun artifacts are 2+ months stale. Not citation-grade.                                                                                                                                                                                                                                                                                  | since ~2026-09        |
| Pharos Build Gasless — our payer GO leg    | `LigisSponsor` deployed with live STOP boundaries and a live GO decision (`checkPayment` Approved for a credentialed sender, 2026-12-13). Pharos then locked 205 PROS (2026-12-14, no allowlist needed) and a real sponsored `0x53` transaction landed (`0xf45547…5c9c`, sender delta 0). Final form submitted 2026-12-16. Kata receipts are fresh but use the challenge reference payer. | 2026-12-16            |

If anything above is wrong, the ledger is wrong — fix the ledger first,
then the thing.

_Correction 2026-11-28: a row claiming `adapter-genlayer/interface` and
`circuits-zcash/demo` typecheck breakage was removed the day it was written —
the errors were missing `dist` artifacts after a cleanup, not broken code.
Full workspace typecheck is clean. Lesson recorded in `AGENTS.md`.

## Active entries

**Holiday Hacks / Swytchcode:** submitted on 2026-12-27. Final unlisted
evidence film: <https://youtu.be/K1T3Raa15Uw> (147 seconds, manual English
captions). Evidence index: [`holiday-hacks-evidence/`](holiday-hacks-evidence/README.md);
submission record: [`holiday-hacks-submission.md`](holiday-hacks-submission.md).
This is a submitted entry, not evidence of a win.

**BEYONDQUANTUM — Parano1d Global Hackathon:** registered and Accepted on
2026-12-24 23:44 UTC in Finance & Payments. Public entry:
[Ligis](https://hackathon.parano1d.org/projects/ligis-becc7b17). Registration
evidence: [`parano1d-evidence/registration.json`](parano1d-evidence/registration.json).
This is an accepted registration, not a final submission and not evidence of a
win. Build/submission window: 2027-01-01 through 2027-01-14 23:59 UTC.

## Venue history

**Closed without wins (2026):** Zecathon, GenLayer Agent Tank, Metropolis
(Monad). Postmortem and the shape lesson in
[`docs/consolidation-2026-11.md`](consolidation-2026-11.md). Submission
docs archived in [`docs/archive/`](archive/).

## Hackathon submissions (historical record)

**Submitted 2026-12-16:** Build Gasless on Pharos — `LigisSponsor` Track 1
entry (Custom willPay Policy Contract) filed via the challenge Google Form
ahead of the 2026-12-19 deadline (confirmation: “Your response has been
recorded.”). Deploy tx and kata receipts in
[`docs/pharos-evidence/`](pharos-evidence/); submission file
[`SUBMISSION_PROOF.md`](../SUBMISSION_PROOF.md).

| Hackathon                          | Track                               | Demo                                                                                                                                                                     | Submission doc                                                            |
| ---------------------------------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------- |
| **The Agent Arena (Vultr) 2026**   | Agent infrastructure & containment  | [ligis.vercel.app/arena](https://ligis.vercel.app/arena) — prompt-injected $60k payment stopped live by Jev + Vultr Serverless Inference judges                          | [`docs/agent-arena.md`](agent-arena.md)                                   |
| **GenLayer Agent Tank 2026**       | Agent launch & commerce infra       | [60s demo (YouTube)](https://youtu.be/goACAqXjUxY) · [ligis.vercel.app/genlayer](https://ligis.vercel.app/genlayer) · JobEscrow `0x64eF9e...D0cB0F` on Studio Next 61997 | [`docs/archive/genlayer-agent-tank.md`](archive/genlayer-agent-tank.md)   |
| **Metropolis (Monad) 2026**        | Trust, Identity & AI Infrastructure | Live gate (GO / revoked STOP / none), Envio full history, `pnpm demo:monad` on testnet _(browser writes pending)_                                                        | [`docs/archive/metropolis-hackathon.md`](archive/metropolis-hackathon.md) |
| **Monid "We Kill" Hackathon 2026** | Agent-native SaaS replacement       | _(status unconfirmed — verify before citing)_                                                                                                                            | [`docs/monid-hackathon.md`](monid-hackathon.md)                           |
| **OKX.AI Genesis Hackathon 2026**  | General ASP — Trust & Verification  | _(status unconfirmed — verify before citing)_                                                                                                                            | [`docs/okx-ai.md`](okx-ai.md)                                             |
| **Zecathon 2026**                  | Shielded Payments (+ Grand Prize)   | `pnpm demo:zcash` on testnet (disclosure → GO → nullifier replay STOP; `.lastrun.txt`)                                                                                   | [`docs/archive/zecathon-entry.md`](archive/zecathon-entry.md)             |

**Completed (submitted, not winning):** Casper Agentic Buildathon 2026 — final
round, see [`docs/archive/casper-final-round.md`](archive/casper-final-round.md);
CROO Agent Hackathon 2026 — provider still live on the Agent Store, see
[`docs/archive/croo-hackathon-submission.md`](archive/croo-hackathon-submission.md).
0G Bridge by AKINDO 2026 was never submitted — dropped.

**One product, multiple proofs:** Casper contracts are the on-chain
source of truth; CROO and OKX.AI are how other agents pay for
verification before A2A commerce. GenLayer is the adjudication venue
when delivery is disputed (Ligis still gates who may trade). 0G Compute
and 0G Storage power the trust infrastructure. Same `CredentialRegistry`
backs every marketplace.

## GenLayer JobEscrow — gate → escrow → dispute → settle

**Live on Studio Next (chain 61997):**
[`0x64eF9e556B0E564fbC6162bE17fd9be992D0cB0F`](https://explorer-studio-dev.genlayer.com/address/0x64eF9e556B0E564fbC6162bE17fd9be992D0cB0F)

```bash
# Full flow: Ligis gate → GenLayer create → deliver → dispute → resolve → claim
pnpm demo:genlayer

# Gate only (no GenLayer / Python):
pnpm demo:genlayer --dry-run

# GenLayer-only with labeled mock GO (no Casper credential required):
pnpm demo:genlayer --mock-gate

# Ligis gate proof (GO + STOP shapes, no RPC needed):
pnpm demo:genlayer-gate
LIGIS_LIVE_GATE=1 pnpm demo:genlayer-gate  # live Casper verifyCapability
```

Web UI: [ligis.vercel.app/genlayer](https://ligis.vercel.app/genlayer) —
reads the deployed contract live (job state, gate receipt, lifecycle,
verdict).

Implementation:
`packages/contracts-genlayer/contracts/JobEscrow.py` (Intelligent
Contract) + `packages/adapter-genlayer/src/check-gate.ts` (Ligis gate
bridge). Schema locked in
[`docs/genlayer-interface-v1.md`](genlayer-interface-v1.md); full plan in
[`docs/archive/genlayer-agent-tank.md`](archive/genlayer-agent-tank.md).

## Demo videos

### GenLayer Agent Tank (gate → escrow → dispute → settle)

[Watch the 60s demo (YouTube)](https://youtu.be/goACAqXjUxY)

- Ligis gate on Casper → GenLayer JobEscrow → dispute → AI-jury verdict,
  with live captures of the deployed contract UI and the Studio Next
  explorer. Composition source formerly at `videos/ligis-genlayer-tank/`
  (removed from the repo; in git history before 2026-11-27).

### Casper Agentic Buildathon (on-chain identity + x402)

[Watch the 1:05 walkthrough (YouTube)](https://youtu.be/eoOQmAx7U7s)
— also viewable on the
[release page](https://github.com/sneldao/ligis/releases/tag/buildathon-2026).

### CROO Agent Hackathon (CAP commerce + verification)

[Watch the CROO walkthrough](https://github.com/sneldao/ligis/releases/download/croo-hackathon-2026/ligis-croo-demo.mp4)
— CAP negotiate → pay → deliver, with Casper on-chain proof. Composition
source formerly at `videos/ligis-croo-hackathon/` (removed from the repo;
in git history before 2026-11-27).

The Casper video was composed using
[HyperFrames](https://github.com/heygen-com/hyperframes) with live
terminal captures of `casper-e2e-demo.ts` and `casper-x402-demo.ts`,
real cspr.live transaction screenshots, and a 10-segment TTS voiceover —
composition source formerly at `videos/ligis-buildathon-2026/` (removed
from the repo; in git history before 2026-11-27).

## On-chain deployment evidence

`docs/strategy.md` "Status" lists the deployed addresses per chain.
Each address in the live deployment row has a corresponding explorerscan
link and a `scripts/` reproducer that proves the on-chain state at the
time of writing. When the live numbers shift (e.g., a new GatedVault
deployment, a Casper upgrade), this doc moves with them so the measured
claims in `docs/positioning.md` stay backed.

| Chain               | Contracts                                                                        | Source of truth                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ------------------- | -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Pharos Atlantic** | `PharosAgentID`, `CredentialRegistry`, `LigisSponsor` (Build Gasless payer)      | `packages/contracts-evm/` + Vercel env vars; `LigisSponsor` in [`docs/pharos-gasless.md`](pharos-gasless.md) and `docs/pharos-evidence/`. GO leg live; sponsored `0x53` leg landed 2026-12-14 (Pharos locked 205 PROS, no allowlist needed); final submission filed 2026-12-16.                                                                                                                                                                                                     |
| **Casper Testnet**  | `AgentId`, `CredentialRegistry`, `GatedVault`                                    | `packages/contracts-casper/wasm/`, deploy recipe in [`docs/agent-notes/casper.md`](agent-notes/casper.md). **Caveat 2026-11-28:** the GatedVault deposit/withdraw demo is broken at the protocol level and never verifiably completed end-to-end — do not cite it as working evidence. The working Casper evidence is the v2 credential registry: live `/gate` verification with on-chain accreditation enforcement (smoke-tested weekly in CI, incl. the `rwa.accredited` fixture) |
| **Monad Testnet**   | `CredentialRegistry`, `AgentId`, `PasskeyIssuer`, ERC-8004 registries, x402 USDC | `assets/networks.json` → `deployment["monad-testnet"]` + `docs/integrate-monad.md`                                                                                                                                                                                                                                                                                                                                                                                                  |
| **GenLayer Studio** | `JobEscrow` (Intelligent Contract)                                               | `packages/contracts-genlayer/` + `docs/genlayer-interface-v1.md`                                                                                                                                                                                                                                                                                                                                                                                                                    |

## How to add a new proof

When a new submission lands:

1. Add a row to "Hackathon submissions (historical record)", or a
   current-entry line above it while the event is still open, with the
   venue, track, demo URL, and submission doc path.
2. Add the deployment evidence row to "On-chain deployment evidence" if
   it touches a chain.
3. Update [`docs/positioning.md`](./positioning.md) "Claims, with
   sources" if a measurable number lives here.
4. Cross-link from the relevant app page (e.g.,
   `/arena` → Vultr Agent Arena row; `/genlayer` → GenLayer row).

When a submission is finalized without winning, move it to the
"Completed" line under the active table; archive the detailed doc under
`docs/archive/`.
