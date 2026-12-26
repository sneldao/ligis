# Holiday Hacks Swytchcode policy pack

Reusable policy pack for the Ligis accounts-payable agent demo. It is designed
for a **sandbox** AP workflow in which an agent may inspect invoice email and
pay only order-justified supplier invoices through Airwallex.

Status on 2026-12-26: `swy policy validate` passes locally with **16 policies
and 11 embedded tests**. The Airwallex/Gmail bundles were not installed in the
offline validation project, so wildcard-target warnings are expected until
`swy get airwallex` is run. This is not yet live provider evidence.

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
npm install -g swytchcode   # exposes both swy and swytchcode
swy login
swy init --editor=none --mode=sandbox
swy get airwallex
swy get gmail
swy add method airwallex.transfer.create
swy add method airwallex.transfer.get
swy add method airwallex.transfer.list
swy add method airwallex.balance.current.list
swy add method airwallex.beneficiary.get
swy add method airwallex.simulation.transition.create
swy add method gmail.user.messages.get
swy add method gmail.user.messages.get1
swy add method gmail.user.send.create1
swy auth connect airwallex
swy auth connect gmail
cp policy-packs/holiday-hacks-swytchcode/policies.json \
  .swytchcode/integrations/policies.json
swy policy validate
```

Then run `swy info <canonical-id>` for every enabled method and reconcile the
Ligis adapter input mapping with the real bundle schema. Do not treat the
pack as live evidence until that validation and at least one dry-run/live
sandbox execution have completed.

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

## HITL caveat

`REQUIRES_APPROVAL` requires a Swytchcode plan/workspace with approval
workflows and a Slack or Telegram approval channel. Public pricing says
approval workflows start on Business. The hackathon credit grant must be
verified before claiming native Swytchcode HITL evidence.
