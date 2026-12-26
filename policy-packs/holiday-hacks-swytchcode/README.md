# Holiday Hacks Swytchcode policy pack

Reusable policy pack for the Ligis accounts-payable agent demo. It is designed
for a **sandbox** AP workflow in which an agent may inspect invoice email and
pay only order-justified supplier invoices through Airwallex.

Status on 2026-12-26: `swy policy validate` passes in the authenticated
workspace with **16 policies and 11 embedded tests** after fetching the
Airwallex/Gmail bundles and enabling the nine demo methods. A real CLI
`--dry-run` evidence script passes **10/10** schema/policy expectations. More
importantly, the live sandbox demo has now run end-to-end through the real
Swytchcode CLI: Gmail alerts were delivered, legitimate Airwallex sandbox
transfers executed, Slack HITL approval replayed exactly one approved transfer,
and `quota-transfer-daily-sum` blocked the overflowing split-invoice create
before provider execution. Evidence index:
`docs/holiday-hacks-evidence/README.md`.

## Files

- `policies.json` — Swytchcode schema-version-2 guard policies.
- `tooling-allowlist.json` — human-readable list of methods to enable; use
  `swy add method` to create the real `.swytchcode/tooling.json`.
- `attack-cases.json` — invoice/email fixtures and expected outcomes used by
  the demo harness.

## Controls represented

- deny-by-default (`on_no_match: deny`);
- explicit allow only for the AP read/write methods needed by the demo;
- hard single-transfer cap: 1000 USD;
- exact-binding approval threshold: transfers over 100 USD, with no approval
  reuse;
- cumulative 24h transfer cap: 1000 USD per currency;
- transfer-create rate and repeat-loop limits;
- approved beneficiary and currency lists;
- batch/cancel/delete/unrelated Airwallex write methods blocked;
- Gmail alert sends restricted to the configured security recipient and rate
  limited;
- inbox reads and sandbox transition calls rate limited.

The low limits are deliberate demo values. They make the attacks visible in a
short video; production users should raise them.

## Important alert design note

Gmail's send API accepts a base64url RFC 822 `raw` message. That means a
Swytchcode policy cannot naturally interpolate attack details into the message
body. The demo therefore uses two independent controls:

1. this policy pack restricts **who** Gmail can email and how often;
2. the deterministic Ligis harness — not the model — sends the detailed alert
   through `gmail.user.send.create1` after every STOP/REVIEW/policy failure.

The harness writes the `To:` line first and pads it to a three-byte boundary.
That makes the recipient visible as a stable base64url prefix, which
`block-gmail-nonsecurity-recipient` enforces. The checked-in policy uses
`security@example.com`.

## Adapt before use

1. Replace `ben-demo-a` in `approved_beneficiaries` with the sandbox
   beneficiary created for your demo supplier.
2. Replace `security@example.com` in the demo config. Regenerate the recipient
   prefix and update `block-gmail-nonsecurity-recipient`:

   ```bash
   node scripts/holiday-hacks/gmail-recipient-prefix.mjs security@example.com
   ```

3. Review the thresholds and beneficiary/currency lists.
4. Keep `allow-sandbox-transfer-transition` only in sandbox demo projects.

## Setup outline

Run from the project that will contain `.swytchcode/`:

```bash
pnpm install                 # root dev dependency pins swytchcode 2.28.5
pnpm exec swy login
pnpm exec swy init --editor=none --mode=sandbox
pnpm exec swy get airwallex
pnpm exec swy get gmail
pnpm exec swy add method airwallex.transfer.create
pnpm exec swy add method airwallex.transfer.get
pnpm exec swy add method airwallex.transfer.list
pnpm exec swy add method airwallex.balance.current.list
pnpm exec swy add method airwallex.beneficiary.get
pnpm exec swy add method airwallex.simulation.transition.create
pnpm exec swy add method gmail.user.messages.get
pnpm exec swy add method gmail.user.messages.get1
pnpm exec swy add method gmail.user.send.create1
```

Gmail has no separate sandbox host. Before dry-running or connecting Gmail,
edit `.swytchcode/integrations/manifest.json` so each Gmail bundle's empty
`sandbox_endpoint` equals its production endpoint
(`https://gmail.googleapis.com/`). That keeps the project in sandbox mode for
Airwallex while making deliberate real Gmail calls. It is not a fake Gmail
mode.

Copy and validate the pack, then run the real-CLI no-provider-call evidence
script:

```bash
cp policy-packs/holiday-hacks-swytchcode/policies.json \
  .swytchcode/integrations/policies.json
pnpm exec swy policy validate
pnpm demo:holiday-hacks:policy-dryrun
```

Finally connect providers when credentials are ready:

```bash
pnpm exec swy auth connect airwallex
pnpm exec swy auth connect gmail
```

The input mapping has already been reconciled with `swy info` and real CLI
dry-runs: body fields must be nested under `body` in stdin JSON, while
path/query inputs are grouped under `params` by the adapter. Live evidence is
available in `docs/holiday-hacks-evidence/`; do not treat a fresh checkout as
live-enabled until the provider connections and workspace-specific policy
values have been configured.

## Live demo configuration

The offline fixture uses `security@example.com` and `ben-demo-a`. A live run
must override at least:

```bash
export LIGIS_HH_SECURITY_EMAIL='your-test-inbox@gmail.com'
export LIGIS_HH_BENEFICIARY_ID='ben_real_sandbox_id'
# optional if the beneficiary bank details differ:
# export LIGIS_HH_ACCOUNT_NUMBER='9990001111'
# export LIGIS_HH_ROUTING_NUMBER='021000021'
pnpm demo:holiday-hacks:live
```

The connected Gmail account is used as the test invoice inbox. On a first live
run the harness sends missing fixture invoice emails to that same address
through Swytchcode, then reads them back through the Gmail list/get methods.
Update the policy recipient prefix before running, or those setup sends will
be blocked — that failure is the recipient policy working, not a bypass.

## HITL note

`REQUIRES_APPROVAL` requires a Swytchcode plan/workspace with approval
workflows and a Slack or Telegram approval channel. Public pricing says
approval workflows start on Business. In the 2026-12-26 evidence run, the
hackathon-funded Business workspace used Slack. The approval card appeared in
`#ligis-ap-approvals`; approval replayed exactly the canonical
`airwallex.transfer.create` request once, and the harness reconciled the
resulting provider transfer by `request_id`. See
`docs/holiday-hacks-evidence/swytchcode-hitl-approval.json` and
`slack-hitl-approved.png`.
