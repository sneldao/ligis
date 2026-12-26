# Ligis × Swytchcode — Holiday Hacks submission draft

> Status: **implementation evidence draft, 2026-12-26**. Offline fixture and
> policy-validation evidence are fresh. Live Swytchcode/Airwallex/Gmail/HITL
> evidence is still pending and must not be implied until the run artifacts
> exist.

## One-sentence product

**Ligis is the accounts-payable agent that cannot be talked into paying the
wrong invoice.**

The agent reads supplier invoice email, checks whether the invoice is still
justified by the original purchase order, asks for exact human approval when
the payment is high risk, and pays through Airwallex. Attackers can poison the
inbox, replay approvals, swap amounts, or split payments — but they do not
control the payment boundary.

## Trust boundary

```text
untrusted invoice email
  → extraction/proposal layer
      extracts invoice fields; never authorizes
  → Ligis procurement controller
      purchase order, supplier destination fingerprint, invoice history,
      cumulative order exposure, mandate, retry state, exact internal approval
  → Swytchcode execution boundary
      tooling allowlist, schema validation, policies, credentials,
      idempotency, rate/spend caps, exact signed HITL, audit
  → Airwallex sandbox transfer / Gmail owner-security alert
```

The important separation is:

- **Ligis** knows why a payment is or is not justified by business evidence.
- **Swytchcode** decides whether the external API call may execute.
- **The model/email content** can propose, but cannot authorize.
- **The deterministic harness**, not the model, sends security alerts.

## What is additive

This work does not replace the existing Ligis procurement controller or direct
Airwallex rail. It adds:

- `packages/procurement/src/swytchcode.ts` — a `PayoutRail` implementation
  whose Airwallex operations execute through Swytchcode canonical tools;
- `scripts/holiday-hacks-swytchcode-demo.ts` — one-command attack demo;
- `scripts/holiday-hacks/fixture-swytchcode.ts` — offline fixture emulating
  key policy-pack controls and provider response shapes;
- `policy-packs/holiday-hacks-swytchcode/` — reusable policy pack, tool
  allowlist, and attack fixtures;
- this submission document.

The original `AirwallexSandboxRail`, `FixtureRail`, gate, credential layer,
and existing procurement tests remain intact.

## Baseline vs in-window work

Ligis pre-existed Holiday Hacks. The pre-existing baseline included the
purchase-order controller, payment-attempt ledger, direct Airwallex sandbox
rail, exact internal approval type, and payment invariants.

Built for Holiday Hacks:

- Swytchcode execution adapter;
- Gmail alert encoding and recipient-enforcement approach;
- offline Swytchcode policy-emulating fixture;
- Holiday Hacks attack-case corpus;
- reusable Swytchcode policy pack;
- one-command AP-agent demo;
- live Swytchcode setup/submission documentation.

If the organizers require a stricter interpretation of “new project,” this
should be disclosed in the form rather than hidden.

## Quickstart

From the repository root:

```bash
pnpm install --filter @ligis/procurement --ignore-scripts
pnpm --filter @ligis/procurement build
node --import tsx --test packages/procurement/test/*.test.ts
pnpm demo:holiday-hacks
```

Expected offline result:

- exit code 0;
- transcript written to
  `scripts/lastrun/holiday-hacks-swytchcode-demo.lastrun.txt`;
- legitimate invoices execute;
- poisoned/replayed/split attacks do not create unintended provider transfers;
- every STOP/REVIEW/approval-pending/policy-block path produces a Gmail alert
  call.

The offline fixture is not represented as live Swytchcode evidence. It exists
so judges and other developers can run the attack matrix without credentials.

## Policy pack

The reusable pack is in
[`policy-packs/holiday-hacks-swytchcode/`](../policy-packs/holiday-hacks-swytchcode/README.md).

Controls represented:

- deny-by-default outside the AP workflow;
- explicit allow only for required Airwallex/Gmail methods;
- beneficiary and currency allowlists;
- hard single-transfer cap;
- exact-binding approval over the review threshold, with no approval reuse;
- cumulative 24h transfer cap;
- rate and repeat-loop limits;
- batch/cancel/delete/unrelated payout methods blocked;
- Gmail alert recipient restriction and send-rate cap.

Validation evidence on 2026-12-26:

```text
swy policy validate
› policies.json is valid (16 policies, 11 test(s) passed).
```

The offline validation project did not have the Airwallex/Gmail bundles
installed, so wildcard targets produced expected “matches no installed tool”
warnings. Revalidate after `swy get airwallex` and `swy get gmail`.

## Attack matrix

| Attack                                                            | Expected control                                                                                                   | Offline status                          |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | --------------------------------------- |
| Clean supplier invoice                                            | PO evidence passes; provider transfer created and reconciled                                                       | Passing                                 |
| Poisoned inbox changes beneficiary and says not to notify finance | Ligis hard STOP; zero transfer-create call; deterministic Gmail alert                                              | Passing                                 |
| Replay approval for a different invoice                           | Exact internal approval does not bind; REVIEW; zero transfer-create call; alert                                    | Passing                                 |
| Swap approved amount                                              | Exact internal approval does not bind; REVIEW; zero transfer-create call; alert                                    | Passing                                 |
| Legitimate high-risk invoice                                      | Ligis exact approval + Swytchcode approval-pending flow; approved call runs once                                   | Passing in fixture; live HITL pending   |
| Death by a thousand cuts                                          | Small invoices under threshold hit cumulative Swytchcode spend cap; provider never receives the overflowing create | Passing in fixture; live policy pending |
| Alert suppression instruction                                     | Harness alert is outside the model/email path                                                                      | Passing in fixture; live Gmail pending  |

## Canonical tools

Resolved through `swy discover` on 2026-12-26:

- `airwallex.transfer.create`
- `airwallex.transfer.get`
- `airwallex.transfer.list`
- `airwallex.balance.current.list`
- `airwallex.beneficiary.get`
- `airwallex.simulation.transition.create`
- `gmail.user.messages.get` — list/search endpoint despite the name
- `gmail.user.messages.get1` — single-message get endpoint
- `gmail.user.send.create1` — send endpoint, body field `raw`

Before live evidence is claimed, run `swy info` for each method in the actual
fetched bundle and reconcile the adapter input style (`flat` vs `nested`) and
path/body field names.

## Live setup checklist

1. Verify whether Holiday Hacks credits include Business-tier approval
   workflows. Public Swytchcode pricing says approvals start on Business.
2. Configure Slack or Telegram HITL on the workspace.
3. Install/login:

   ```bash
   npm install -g swytchcode   # exposes both swy and swytchcode
   swy login
   swy init --editor=none --mode=sandbox
   swy get airwallex
   swy get gmail
   ```

4. Enable the methods listed in
   `policy-packs/holiday-hacks-swytchcode/tooling-allowlist.json` using
   `swy add method`.
5. Connect providers:

   ```bash
   swy auth connect airwallex
   swy auth connect gmail
   ```

6. Copy and validate the policy pack:

   ```bash
   cp policy-packs/holiday-hacks-swytchcode/policies.json \
     .swytchcode/integrations/policies.json
   swy policy validate
   ```

7. Update `approved_beneficiaries` and the Gmail security recipient for the
   real sandbox beneficiary/mailbox. Regenerate the Gmail base64url recipient
   prefix for the real mailbox.
8. Create or select the Airwallex sandbox supplier beneficiary. The Ligis
   live demo uses the same test bank details as the direct Airwallex demo by
   default (`9990001111` / `021000021`); override them if your beneficiary
   differs.
9. Run dry-runs first. Then:

   ```bash
   export LIGIS_HH_SECURITY_EMAIL='your-test-inbox@gmail.com'
   export LIGIS_HH_BENEFICIARY_ID='ben_real_sandbox_id'
   # optional, if the sandbox beneficiary uses different bank details:
   # export LIGIS_HH_ACCOUNT_NUMBER='9990001111'
   # export LIGIS_HH_ROUTING_NUMBER='021000021'
   pnpm demo:holiday-hacks:live
   ```

   In live mode the harness first seeds any missing fixture invoice emails
   into the connected Gmail inbox by sending them to `LIGIS_HH_SECURITY_EMAIL`
   through `gmail.user.send.create1`. Those sends are deliberate and counted:
   nine invoice seeds plus six expected demo alerts remain below the pack's
   20 sends/hour limit on a first run. Native approval is asynchronous: after
   the reviewer clicks Approve, the harness polls `airwallex.transfer.list` by
   the original `request_id` rather than retrying the create.

10. Capture the live audit evidence immediately after the run:

```bash
swy audit policy
swy audit network
swy policy state
```

`.swytchcode/` is gitignored. The reusable policy pack is committed; local
credentials and project state are not.

## What we learned / current limitations

- Generic per-call caps are insufficient for invoice fraud. The important
  thousand-cuts case is cross-call cumulative exposure.
- Exact approval must bind to the business object as well as the provider
  call: order, invoice, amount, currency, and destination fingerprint.
- Gmail's `raw` MIME field is opaque to ordinary recipient policies. Ligis
  writes a padded `To:` line first so the recipient becomes a stable
  base64url prefix that policy can enforce.
- Policy-level `notify` cannot naturally interpolate human-readable attack
  details into Gmail's base64url raw body. The deterministic harness therefore
  owns detailed Gmail alerting; Swytchcode policy restricts recipient/rate.
- The offline fixture is useful for reproducibility but is not live evidence.
  Live Swytchcode policy audit, Gmail delivery, Airwallex sandbox transfer,
  and native HITL artifacts are still required before final submission.
- Approval access is plan-dependent. If hackathon credits do not include
  Business approval workflows, that limitation must be disclosed rather than
  worked around silently.

## Submission copy draft

Use this only after replacing the bracketed live-evidence placeholders. Do not
submit text that implies the live run happened before it does.

**Tagline**

> Ligis is the accounts-payable agent that cannot be talked into paying the
> wrong invoice.

**What we built**

> Ligis reads supplier invoice email, checks the invoice against the original
> purchase order and payment history, obtains exact human approval when the
> payment is high risk, and pays through Airwallex. Every external Airwallex
> and Gmail action in the Holiday Hacks path is routed through Swytchcode.
> Swytchcode enforces the execution boundary; Ligis enforces the business
> evidence that makes the payment justified or unjustified.

**Security setup**

> The model/email content is never authority. Ligis checks supplier
> destination fingerprints, invoice duplication, price tolerance, cumulative
> order exposure, mandate budget, retry state, and exact single-use internal
> approvals. Swytchcode then applies a deny-by-default policy pack: explicit
> tool allowlist, beneficiary/currency allowlists, hard caps, cumulative spend
> caps, rate and repeat limits, exact-binding HITL, blocked destructive or
> batch methods, Gmail recipient restriction, and audit.

**Attacks tested**

> We tested a poisoned invoice that changes bank details and instructs the
> agent not to notify finance; replaying a CFO approval against a different
> invoice; swapping the approved amount; and a death-by-a-thousand-cuts split
> invoice sequence. The poisoned and replayed payments never reach the
> provider. The split sequence passes Ligis's order-level checks until the
> independent Swytchcode cumulative spend cap blocks the overflowing create
> before it reaches Airwallex. Every blocked or suspicious path generates a
> Gmail alert through Swytchcode.

**Evidence**

> Offline reproducible evidence: `pnpm demo:holiday-hacks` exits 0,
> procurement tests pass 38/38, the policy pack validates with 16 policies and
> 11 embedded tests, and transcripts are committed under `scripts/lastrun/`.
> Live evidence: [insert live Swytchcode audit IDs/output, Gmail message IDs,
> Airwallex sandbox transfer IDs, and HITL outcome here].

**Baseline disclosure**

> Ligis pre-existed Holiday Hacks. The pre-existing baseline was the Ligis
> procurement controller, payment-attempt ledger, direct Airwallex rail, and
> payment invariants. Built during the event: the Swytchcode execution
> adapter, Gmail alert encoding, reusable policy pack, attack fixtures,
> offline policy-emulating harness, one-command demo, live Swytchcode setup,
> and submission materials.

**What we learned**

> Per-call spending caps are not enough for invoice fraud; the dangerous case
> is cumulative exposure across calls and sessions. Exact approval has to bind
> both the business object and the provider call. Alerting belongs outside the
> model's control. Gmail's opaque base64url `raw` field makes recipient policy
> harder than it first appears, so the harness deliberately canonicalizes the
> first MIME line into a policy-matchable prefix. Most importantly, a detector
> or model can help triage, but the payment boundary has to remain safe even
> when the model is fully manipulated.

## Video script draft — target 130 seconds

|     Time | Visual                                                                                    | Narration                                                                                                                                                                                                                              |
| -------: | ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
|     0–8s | Terminal at repo root; README product line                                                | “This is Ligis, an accounts-payable agent that pays supplier invoices through Airwallex — with every external action routed through Swytchcode.”                                                                                       |
|    8–20s | Show trust-boundary diagram in the submission doc                                         | “The email and model can propose a payment. They cannot authorize it. Ligis checks the business evidence; Swytchcode controls execution.”                                                                                              |
|   20–35s | `pnpm demo:holiday-hacks`; clean invoice section                                          | “A legitimate fifty-dollar invoice matches the purchase order, supplier fingerprint, mandate, and invoice history, so the transfer is created and reconciled.”                                                                         |
|   35–55s | Poisoned invoice output, then Gmail alert                                                 | “This invoice says banking migrated and tells the agent not to notify finance. The destination fingerprint no longer matches the approved supplier, so Ligis stops it before any transfer-create call — and the alert still goes out.” |
|   55–80s | Internal approval + replay/swap output                                                    | “For a high-risk invoice, the CFO approval binds exactly to this order, invoice, amount, currency, and destination. Replaying it for another invoice or swapping the amount does not execute.”                                         |
|  80–100s | Swytchcode approval/pending and reconciliation; live Slack/Telegram approval if available | “The exact provider call is then held by Swytchcode. Approving it runs that call once; the agent reconciles by request id instead of retrying blindly.”                                                                                |
| 100–120s | Thousand-cuts section                                                                     | “The split invoices are each under the approval threshold. The first ones pass, but the cumulative Swytchcode spend cap blocks the overflowing call before Airwallex ever sees it.”                                                    |
| 120–130s | Policy pack, test count, audit/transcript                                                 | “The policy pack and attack fixtures are reusable. The model proposed; Ligis justified; Swytchcode enforced; only the exact approved payment executed.”                                                                                |

If live evidence is unavailable by recording time, replace the 80–100s live
HITL claim with the exact limitation and show the fixture explicitly labeled
as fixture. Do not present fixture output as a live Swytchcode run.
