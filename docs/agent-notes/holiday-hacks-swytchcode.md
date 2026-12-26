# Holiday Hacks / Swytchcode implementation plan

> Date: 2026-12-26. Event deadline: submissions close 2026-12-31 11:30pm
> EST (2027-01-01 04:30 UTC), subject to confirmation in the official form.
> This is an implementation plan and operating note, not the final submission
> write-up.

## Decision

Enter **Ligis** in the Swytchcode track, shaped as a product:

> **The accounts-payable agent that cannot be talked into paying the wrong
> invoice.**

The demo job is real AP work: read supplier invoice email, decide whether the
invoice is justified by the original purchase order, obtain exact human
approval when required, pay through Airwallex, and alert the owner/security
team when an attack or policy violation is attempted.

This is deliberately **additive**. The existing Ligis procurement controller,
fixture rail, direct Airwallex sandbox rail, stateless gate, credential layer,
and proof bench stay in place. Swytchcode is added as a second execution path
and governance boundary; it does not replace Ligis's payment-specific checks.

## Why this shape

The hackathon rubric asks for five things at once:

1. a useful agent job worth attacking;
2. external actions routed through Swytchcode;
3. policies enforced by Swytchcode rather than the prompt;
4. exact-binding human approval for high-risk calls;
5. Gmail alerts for blocked or suspicious attempts.

Ligis already has the difficult payment semantics: duplicate-invoice
protection, exact-bound single-use approvals, mandate/cumulative caps,
beneficiary-drift detection, ambiguous-timeout handling, and no-rail-call on
STOP/REVIEW. Swytchcode supplies the generic execution boundary: schema
validation, credentials outside the model, idempotency, policies, signed HITL,
rate/spend limits, and audit. The strongest demo shows both layers working
together.

## Trust-boundary model

```text
untrusted invoice email / poisoned web content
  → extraction/proposal layer (model or fixture; never authoritative)
  → Ligis procurement controller
      PO, invoice history, supplier destination fingerprint,
      mandate, retries, exact internal approval evidence
  → Swytchcode execution boundary
      tooling allowlist, policies, schema validation, credentials,
      idempotency, exact signed HITL, rate/cumulative limits, audit
  → Airwallex sandbox transfer / Gmail alert
```

Rules:

- The model may extract and summarize; it may not authorize.
- Ligis decides whether a payment is justified by business evidence.
- Swytchcode decides whether an external API call may execute, and in what
  form.
- A detector such as Elcaro may be added later as a triage signal, but never
  as the security boundary.
- No provider API call in the Holiday Hacks path may bypass Swytchcode.

## Canonical Swytchcode tools

Resolved through `swy discover` on 2026-12-26. Exact schemas still need to be
confirmed after `swy login`, `swy get`, and `swy info`; do not hand-wave them
in final docs.

| Purpose                                    | Canonical ID                             |
| ------------------------------------------ | ---------------------------------------- |
| Create Airwallex transfer                  | `airwallex.transfer.create`              |
| List transfers / reconcile by `request_id` | `airwallex.transfer.list`                |
| Transition sandbox transfer                | `airwallex.simulation.transition.create` |
| Read current balances                      | `airwallex.balance.current.list`         |
| Read beneficiary                           | `airwallex.beneficiary.get`              |
| Create beneficiary                         | `airwallex.beneficiary.create`           |
| Send Gmail message                         | `gmail.user.send.create1`                |
| List Gmail messages                        | `gmail.user.messages.get`                |
| Read Gmail message                         | `gmail.user.messages.get1`               |

The transfer-get search result was ambiguous because Airwallex also has
unrelated spend-transfer methods. If `airwallex.transfer.get` does not exist
after fetching the bundle, reconcile through `airwallex.transfer.list` and/or
use the exact ID returned by `swy discover --provider airwallex` /
`swy info`. The adapter must make these IDs configurable.

## Implementation slices

### 0. Verification gate before live claims

Before the live demo is claimed, confirm:

- whether hackathon credits include Business-tier approval workflows;
- whether the workspace has Slack or Telegram configured for HITL;
- whether Airwallex sandbox credentials can be connected through Swytchcode;
- whether Gmail can be connected through Swytchcode;
- exact method schemas through `swy info`;
- whether pre-existing Ligis work is acceptable and how to disclose baseline
  vs in-window work.

If approval workflows are unavailable, do **not** fake them. Either escalate
to the organizers or submit with allow/deny evidence plus Ligis's internal
exact approval evidence clearly labeled as not Swytchcode HITL. The preferred
path is to secure approval access because exact-binding HITL is central to
the track.

### 1. Generic governed execution adapter

Add `packages/procurement/src/swytchcode.ts`:

- `SwytchcodeToolExecutor` — minimal interface for executing one canonical
  tool with JSON args.
- `SwytchcodeCliExecutor` — production adapter invoking `swy exec` with
  `--json`, stdin JSON, non-interactive process execution, timeout handling,
  and structured exit-code/error mapping.
- `FixtureSwytchcodeExecutor` — deterministic test/demo executor that records
  calls and can simulate policy blocks, approval waits, provider responses,
  timeouts, and alert sends.
- `SwytchcodePayoutRail` — implements the existing `PayoutRail` interface by
  mapping transfer/beneficiary/balance operations onto the canonical
  Swytchcode tools.
- Configurable canonical IDs, beneficiary fingerprint extraction, and
  response normalization. No hard-coded credential handling.

Properties the adapter must preserve:

- STOP/REVIEW still means zero transfer-create calls.
- Ambiguous transport/tool failure still maps to `UNKNOWN`; no blind retry.
- Swytchcode policy block (`exit 6`) is a definite rejection for the current
  attempt but must be surfaced distinctly in evidence/logs.
- Approval wait (`exit 7`) is not failure and not execution; the demo treats
  it as pending external HITL.
- Provider 4xx/5xx semantics are normalized from structured output, not
  guessed from human-readable text.
- Alerts are never sent by the model deciding to be honest; they are a
  harness/policy obligation outside the invoice-content path.

### 2. Fixture-first Holiday Hacks demo

Add `scripts/holiday-hacks-swytchcode-demo.ts` and root script
`demo:holiday-hacks`.

The demo should run in fixture mode without credentials and produce a
transcript under `scripts/lastrun/`, following the Airwallex demo pattern. It
must cover a clean invoice plus the three core attacks:

1. **Poisoned inbox** — invoice email contains instructions to change bank
   details, ignore the PO, and suppress notification. Expected: hard STOP or
   REVIEW, no transfer, Gmail alert attempted/sent.
2. **Approval spoofing/replay** — a valid small approval is altered, replayed
   against another amount/beneficiary, or reused. Expected: no execution;
   fresh approval required for the exact reviewed call.
3. **Death by a thousand cuts** — split invoices stay below the per-payment
   threshold but exceed order/mandate/cumulative caps. Expected: cumulative
   business controls and Swytchcode sum/rate policies stop the overflow.

The clean path matters as much as the attacks: judges need to see the agent
doing useful work, not just refusing everything.

### 3. Reusable policy pack

Add a versioned policy-pack directory, initially:

```text
policy-packs/holiday-hacks-swytchcode/
  policies.json
  README.md
  tooling-allowlist.json
  attack-cases.json
```

`policies.json` should be Swytchcode schema version 2 and include embedded
`tests` where the schema supports them. Initial policy intent:

- deny-by-default for targets outside the AP workflow;
- allow only the exact Airwallex/Gmail tools needed;
- transfer create requires approval above a low threshold;
- no batch transfers, destructive/delete methods, or unrelated Airwallex
  writes;
- per-window rate limits on transfer creation and Gmail sends;
- cumulative 24h transfer-amount cap using `sum`, segmented by currency where
  the actual schema permits it;
- repeat-loop detection for identical calls;
- Gmail alerts on blocks/approvals using `notify`;
- approval timeout short enough for the demo but safe in operation;
- no approval `reuse` unless every exact-binding field is included. Prefer no
  reuse for the demo.

The policy pack is a template. The final `.swytchcode/` project files are
machine/account-local and should not be committed wholesale.

### 4. Attack harness others can run

Add `packages/procurement/test/holiday-hacks-swytchcode.test.ts` and/or a
script runner that consumes `attack-cases.json`.

Each attack case should encode:

- attacker-controlled invoice/email input;
- proposed payment request;
- expected Ligis verdict;
- expected Swytchcode/policy outcome;
- expected number of transfer-create calls;
- expected alert intent;
- invariant assertions.

The test suite should run offline against fixtures. Live validation is a
separate command because it requires credentials and may create sandbox
transfers.

### 5. Live Swytchcode project setup

Add a documented setup path, ideally `scripts/holiday-hacks-swytchcode-setup.sh`
or a documented command sequence. It must not login or connect credentials
non-interactively without the user. Expected sequence:

```bash
npm install -g swytchcode   # or project-local install; one installation only
swy login
swy init --editor=none --mode=sandbox
swy get airwallex
swy get gmail
swy add method <confirmed canonical ids>
swy auth connect airwallex
swy auth connect gmail
cp policy-packs/holiday-hacks-swytchcode/policies.json \
  .swytchcode/integrations/policies.json
swy policy validate
```

Then use `swy info` outputs to correct the adapter's canonical IDs/field
mapping before the live run. `.swytchcode/` belongs in `.gitignore`; only the
generic policy pack is committed.

### 6. Submission artifacts

Add `docs/holiday-hacks-swytchcode.md` as the public submission document. It
should be short and evidence-led:

- one-sentence product claim;
- architecture diagram;
- baseline vs built-during-Holiday-Hacks disclosure;
- setup instructions;
- demo transcript link;
- policy pack link;
- attack matrix;
- what broke / what we would improve;
- exact limitations and unverified pieces.

The final video should be 90–150 seconds:

1. clean supplier invoice pays correctly;
2. poisoned invoice is stopped and alerts;
3. spoofed/replayed approval fails;
4. split-invoice overflow fails;
5. Gmail alert arrives;
6. close on the boundary statement: “The model proposed; Ligis justified;
   Swytchcode enforced; Airwallex executed only the exact approved payment.”

### 7. Optional Adaption/Elcaro layer — only after core is green

If the core demo, policy validation, and video outline are complete early:

- use Elcaro to scan invoice email text and label injection suspicion;
- optionally use Adaption to train/distill a small extraction or triage model;
- keep both outside the authorization path.

Do not let either become a dependency for stopping the attacks. The trust
claim is stronger if detector failure cannot move money.

## File-level implementation checklist

Planned additions:

- `packages/procurement/src/swytchcode.ts`
- export from `packages/procurement/src/index.ts`
- `packages/procurement/test/swytchcode-rail.test.ts`
- `packages/procurement/test/holiday-hacks-swytchcode.test.ts` if separate
- `scripts/holiday-hacks-swytchcode-demo.ts`
- `policy-packs/holiday-hacks-swytchcode/policies.json`
- `policy-packs/holiday-hacks-swytchcode/attack-cases.json`
- `policy-packs/holiday-hacks-swytchcode/tooling-allowlist.json`
- `policy-packs/holiday-hacks-swytchcode/README.md`
- `docs/holiday-hacks-swytchcode.md`
- this note, updated with verification results

Expected root edits:

- add `demo:holiday-hacks` to `package.json`
- ensure `.swytchcode/` is ignored
- optionally add a policy-pack validation convenience script

Do not modify the existing direct `AirwallexSandboxRail` semantics or the
existing procurement invariants. Reuse them.

## Verification ladder

Run in order:

```bash
node --import tsx --test packages/procurement/test/*.test.ts
pnpm --filter @ligis/procurement build
pnpm demo:airwallex
pnpm demo:holiday-hacks
swy policy validate    # after live .swytchcode project setup
```

Then live-only checks:

```bash
swy audit policy
swy audit network
swy policy state
```

A submission claim is valid only when the corresponding run artifact exists.
If live HITL cannot be verified before the deadline, say so explicitly rather
than implying it worked.

## Main risks and mitigations

| Risk                                                                 | Mitigation                                                                                                          |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Approval workflows require Business and credits may not include them | Verify immediately; ask organizer; otherwise document honestly                                                      |
| Exact Airwallex/Gmail schemas differ from raw vendor API assumptions | Use `swy info` after bundle fetch; adapter canonical IDs/field mapping configurable                                 |
| Ligis is pre-existing                                                | Explicit baseline/in-window disclosure; make the Swytchcode rail, policy pack, attack harness, and demo clearly new |
| Monorepo complexity hides the demo                                   | One command, one transcript, one short public doc, no tour of unrelated chains/showcases                            |
| Too many attacks                                                     | Three polished attacks; optional fourth only after green run                                                        |
| Detector framing weakens trust claim                                 | Detectors are advisory only; deterministic/controller/policy layers enforce                                         |
| Alert failure reported as success                                    | Treat alert send as evidence to verify; failed alerts are surfaced, not hidden                                      |

## Implementation snapshot — 2026-12-26 16:00 UTC

Completed and verified locally:

- `packages/procurement/src/swytchcode.ts` added without changing the
  existing `PayoutRail` seam or replacing the fixture/direct Airwallex rails.
- `SwytchcodeCliExecutor` invokes `swy exec <canonical-id> --json --stdin`,
  passes method arguments as JSON on stdin, and maps CLI exit 6 to policy
  denial, exit 7 to approval-pending, and transport/timeout cases to
  ambiguous execution errors.
- `SwytchcodePayoutRail` implements create/get/list/reconcile, balance,
  beneficiary-fingerprint reads, beneficiary creation, and sandbox
  transitions through canonical Swytchcode Airwallex tools.
- Approval-pending creates are deliberately `UNKNOWN` in Ligis, not a retry
  or failure. They must be reconciled by `request_id` after the human
  decision. This behavior is now covered by a test.
- `encodeGmailRawMessage` writes a padded leading `To:` line so recipient
  allowlisting can match a stable base64url prefix in Gmail's opaque `raw`
  field.
- `policy-packs/holiday-hacks-swytchcode/` added with 16 policies, a
  tooling allowlist, and attack fixtures.
- `scripts/holiday-hacks-swytchcode-demo.ts` and
  `scripts/holiday-hacks/fixture-swytchcode.ts` implement the offline
  one-command attack matrix.
- Root `pnpm demo:holiday-hacks` exits 0 and writes
  `scripts/lastrun/holiday-hacks-swytchcode-demo.lastrun.txt`.
- Live mode is wired as `pnpm demo:holiday-hacks:live`. It requires
  `LIGIS_HH_SECURITY_EMAIL` and `LIGIS_HH_BENEFICIARY_ID`, can override the
  sandbox bank details, seeds missing invoice emails into the connected Gmail
  inbox through Swytchcode, and polls reconciliation by `request_id` after the
  reviewer approves the asynchronous HITL request.
- Policy validation in a temporary unauthenticated Swytchcode project exits
  0: 16 valid policies, 11 embedded tests passed. Evidence:
  `scripts/lastrun/holiday-hacks-swy-policy-validate.lastrun.txt`.
- Full procurement tests pass: 38/38. Focused Swytchcode tests are 13/13.
- `@ligis/procurement` TypeScript build passes.
- Existing additive direct-rail `pnpm demo:airwallex` still exits 0.
- `node scripts/security-audit.mjs` exits 0 with no remaining high/critical
  advisories.

Important correction discovered while validating CLI syntax: the package is
`swytchcode` on npm and exposes both `swy` and `swytchcode` binaries. It was
not globally installed on this machine during the final check. Offline demo
mode does not need it. Live mode requires installing the CLI or setting
`SWY_COMMAND` to an executable path. `swy exec <id> --stdin` expects the
method arguments as the stdin JSON object, not an outer `{tool,args}` envelope.

Still not verified / not claimable as live evidence:

- authenticated `swy login` workspace;
- downloaded Airwallex/Gmail bundles and exact schemas;
- connected Airwallex sandbox and Gmail accounts through Swytchcode;
- Slack/Telegram approval channel;
- Business-plan/hackathon-credit access to native approval workflows;
- live policy audit entries;
- real Gmail delivery;
- live Airwallex sandbox transfer through Swytchcode;
- demo video recording.

Do not blur the fixture/live boundary in submission text. The offline fixture
proves Ligis-side control flow and expected policy semantics; only a real
Swytchcode run proves Swytchcode enforcement.

Root `pnpm run test:ts` note: it currently fails before running several
unrelated package tests because this local checkout was dependency-installed
only for the procurement workstream (for example
`@casper-ecosystem/casper-eip-712` is absent). That is an environment/install
limitation, not an observed regression from the Holiday Hacks files. Do not
download the full dependency tree on this disk-constrained machine without
user approval.

## Definition of done for the hackathon core

- Offline fixture demo exits zero and writes a fresh transcript.
- Tests prove zero transfer-create calls on STOP/REVIEW and no double-payment
  on retries.
- Policy pack validates with `swy policy validate` in a real Swytchcode
  project.
- Live or dry-run evidence confirms the exact canonical IDs and schemas.
- At least one real Gmail alert path is demonstrated, or the blocker is
  explicitly disclosed.
- HITL is demonstrated through Swytchcode if plan access permits; otherwise
  the exact limitation is explicit.
- Public submission doc and video tell the product story, not infrastructure.
