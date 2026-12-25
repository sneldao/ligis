# Parano1d operational notes — BEYONDQUANTUM

Event-specific notes for the Ligis BEYONDQUANTUM entry. The strategy and copy
live in [`../parano1d-beyondquantum.md`](../parano1d-beyondquantum.md) and
[`../parano1d-application-draft.md`](../parano1d-application-draft.md). Keep
this file operational: exact endpoints, command shapes, constraints and spike
results.

## Registration state

Registered and accepted on 2026-12-24 23:44 UTC:
<https://hackathon.parano1d.org/projects/ligis-becc7b17>. Public registration
facts are recorded in [`../parano1d-evidence/registration.json`](../parano1d-evidence/registration.json).
GitHub is connected as `@sneldao`; the project owner/prize address begins
`o1m87uz3x5r…` (full public address in the evidence JSON). No secret is in the
repository.

Browser lesson: the registration text draft is localStorage keyed by project
owner; processed artwork is in IndexedDB through the hackathon's artwork draft
store. Closing the tab locks the wallet but does not necessarily erase those
drafts in the same browser profile. The master secret is still the only real
recovery mechanism.

## Network state observed

- Hackathon API checked 2026-12-24: `GET https://hackathon.parano1d.org/api/status`.
- Network: **mainnet**, not testnet (`chain.testnet: false`).
- Node service: synced, P2P healthy, version `2.1.0`.
- Native finance runtime active. For the separate contract protocol check, see the Daytona results below.
- Observed chain height was 424348 at that moment. Treat as a point-in-time
  fact only.

The hackathon browser wallet uses backend endpoints including:

- `/api/status`
- `/api/balance/<address>`
- `/api/contracts/instances`
- `/api/plan/contract`
- `/api/prove`
- `/api/relay`

These are used by the site's noncustodial browser wallet, but they are not the
same as the documented Parano1d node RPC surface. Do not make them the only
reproduction path unless the organizers document or bless that usage. The
judge-reproducible baseline should remain a documented node/CLI/RPC flow.

## Core runtime facts

Latest release observed: `v2.1.0` (published 2026-10-23).

Approximate archive sizes:

- macOS arm64 core: 102.3 MB
- macOS x86_64 core: 102.2 MB
- Linux x86_64 core: 103.5 MB
- Linux aarch64 core: 102.9 MB
- GUI images are separate and roughly 95–114 MB

Always verify the archive against `SHA256SUMS` from the same release.

Production CPU floor:

- x86-64: SSE4.1 + PCLMULQDQ
- ARM64: NEON + PMULL

Preflight:

```sh
./parano1d --check-hardware
```

It must end with `NODE READY`.

Default ports:

- P2P: `0.0.0.0:9600`
- RPC: `127.0.0.1:9601`

RPC is administrative. Unauthenticated RPC is allowed only from real loopback;
do not expose it publicly. Contract methods require local owner scope. Mining
and operator tokens do not authorize contract methods.

Disk is state-dependent, not a fixed small number. MDBX grows in 64 MiB steps;
recent bodies are bounded, but live State and snapshot staging are not zero.
Prefer a short-lived Linux x86_64 remote sandbox for the first sync/runtime
spike rather than filling this Mac. Check `du -sh <data-dir>` and free space
before keeping a node around.

Useful docs:

- `docs/getting-started/core.md`
- `docs/operate/hardware.md`
- `docs/contracts/api.md`
- `docs/contracts/templates.md`
- `docs/contracts/receipts-and-recovery.md`
- `docs/reference/rpc.md`

## Contract system constraints

ABI 3 shared limits:

- 16 instructions;
- 2 persistent `u64` counters;
- no loops;
- no cross-contract calls;
- no external data reads;
- no automatic timers or background execution.

Classes observed in docs: Small 63/504/63, Large 206/504/63, Native
63/504/63. Confirm live availability through `paranoid_getContractProtocol`;
funding, previews and calls require `runtime_available = true`.

Amounts:

- RPC uses integer μNOID strings.
- CLI uses decimal NOID.
- `1 NOID = 1,000,000 μNOID`.
- Do not pass u64 values through JavaScript `Number`.

Use block heights for deadlines. The isolated node reported
`next_block_time_seconds: 20` at height 0; do not infer mainnet timing from it.

## Template selection

### Period budget — default fit for a mandate

Constructor fields:

```text
spending_key
start_height
period_blocks
recover_at
budget
max_payment
reserve
max_fee
payee (optional fixed recipient)
out
```

RPC definition kind: `period_budget_wallet`; it includes all allowance fields
plus `start_height`, `period_blocks` and `budget_micronoid`.

Behavior:

- spending forbidden before start;
- payment and fee debit the remaining period budget;
- boundary resets on the next successful call after the saved boundary;
- unused budget does not accumulate;
- recovery key closes at/after `recover_at`.

This is the best fit when the Ligis mandate is a bounded budget over time.

### Allowance — better for one order or simple cumulative cap

Constructor fields:

```text
spending_key
recover_at
max_payment
reserve
max_fee
payee (optional fixed recipient)
out
```

RPC definition kind: `allowance_wallet`.

Behavior:

- per-call payment ceiling;
- minimum retained reserve;
- optional fixed payout recipient;
- spending key cannot close;
- recovery key closes at the boundary;
- no period budget.

This is simpler when one approved order maps to one supplier and one maximum
invoice payment.

### Important semantic boundary

Neither template knows invoice numbers, agreed price, duplicate invoices or
supplier evidence. Ligis owns those checks. Parano1d enforces only authority,
amount/budget, recipient restriction when configured, timing and recovery. The
demo must say this plainly.

## CLI workflow references

Creation does not broadcast or charge a fee. Funding is a separate ordinary
wallet transaction and can create multiple independent instances of the same
opening.

Payment example from the official docs:

```sh
parano1d-cli contract protocol
parano1d-cli contract payment <payee-o1-address> <expiry-height> --max-fee 1 --out payment.json
parano1d-cli contract fund payment.json 10
parano1d-cli contract watch payment.json
parano1d-cli contract instances payment.json --limit 64
parano1d-cli contract call payment.json <slot> <creation-id> --close --preview
parano1d-cli contract call payment.json <slot> <creation-id> --close --expected-txid <reviewed-txid> --out closing.json
parano1d-cli contract receipt payment.json <confirmed-txid> --out closing.receipt
parano1d-cli contract verify closing.receipt
```

Allowance constructor shape:

```sh
parano1d-cli contract allowance <spending-key> <recover-at-height> \
  --max-payment <noid> --reserve <noid> --max-fee <noid> \
  [--payee <fixed-o1-address>] --out allowance.json
```

Budget constructor shape:

```sh
parano1d-cli contract budget <spending-key> <start-height> <period-blocks> <recover-at-height> \
  --budget <noid> --max-payment <noid> --reserve <noid> --max-fee <noid> \
  [--payee <fixed-o1-address>] --out budget.json
```

Call workflow invariant: preview first, preserve the review, then submit only
with the matching `expected_txid` / expected body. Submission is not
confirmation. Export and verify receipts after inclusion.

## RPC methods needed by the adapter

Minimum adapter surface:

- `paranoid_getContractProtocol`
- `paranoid_createObject`
- `paranoid_walletFundObject`
- `paranoid_walletWatchObject`
- `paranoid_getObjectInstances`
- `paranoid_getObjectStatus`
- `paranoid_previewObjectCall`
- `paranoid_walletCallObject`
- `paranoid_exportObjectReceipt`
- `paranoid_verifyObjectReceipt`
- `paranoid_walletListObjectReceipts`

`createObject` returns an opening; save it. `opening_hex` encodes 699 bytes.
Losing openings/receipts is an operational failure: the chain commitment alone
does not reconstruct arbitrary public terms after pruning.

Receipt limits:

- decoded contract receipt at most 1,110,624 bytes;
- HTTP request-body cap 2,237,632 bytes;
- ordinary payment receipts have a separate 128 KiB bound.

## Authority-model options to test

1. **Single operator wallet, separate key indexes** — easiest CLI path because
   constructors set `recovery_key` to the active wallet owner and accept a
   supplied `spending_key`. Weaker operational separation if both indexes are
   in the same node wallet, but adequate for a first local proof.
2. **Agent spending key held by demo executor; recovery key held by business
   wallet** — better product story. Need to confirm how to import or control
   the two secrets across CLI/GUI/browser wallet without exposing either.
3. **Hackathon browser wallet as business wallet** — strong noncustodial demo
   if its master-secret address format and contract-call support can be reused.
   The backend endpoints are undocumented, so treat this as an enhancement, not
   the reproducibility baseline.
4. **Remote operator node** — realistic service deployment, but owner-scope RPC
   must never be exposed publicly without a private authenticated transport.

Do not put a master secret in the repository, shell history, environment files,
Vercel variables or demo screenshots. The demo may use a small explicitly
labelled hackathon treasury, but the recovery authority should still be visibly
separate in the workflow.

## Daytona feasibility check — 2026-12-25 UTC

Pre-build research only. No Ligis integration code, mining, funding or
broadcasts. The registered wallet was not used.

- On a disposable Daytona `node22` Linux x86_64 sandbox, Core v2.1.0 passed
  `sha256sum --check` against the release `SHA256SUMS`. `--check-hardware`
  reported `avx512bw+vpclmul` and `NODE READY`.
- Started `--mode node --disable-dns-seeds` with fresh config and data, P2P
  and RPC bound to loopback. RPC responded in about 4 seconds. Zero peers,
  height 0, roughly 807 MB resident memory and 12 MB of node data. These are
  **unsynced** figures, not capacity estimates for mainnet. Stopped the node;
  the sandbox was configured to expire after eight minutes.
- `paranoid_getContractProtocol` returned `runtime_available: true`, ABI 3,
  16 instructions and two registers, but `active_at_next_block: false`:
  activation height was 210537. A fresh isolated node can encode terms but
  cannot demonstrate active contract enforcement at genesis.
- `parano1d-cli address --new` produced a disposable `o1` address at index 1.
  Both `contract allowance` and `contract budget` accepted it as the spending
  key without funding. Each opening was 1,398 hex characters (699 bytes).
  The allowance object reported `abi_version: 1`; distinguish the object's
  version from the node's protocol response. Separate indexes in one wallet
  do not demonstrate independent custody.

Next: use a synced, active node or an organizer-supported test environment.
Check both activation and runtime availability. Price funding with the real
input/output counts and preview payout and recovery fees against live state;
`--max-fee` is a ceiling, not a quote. Obtain explicit approval before any
mainnet spend. Settlement, rejection, recovery and receipt verification remain
untested. Keep substantive implementation inside the January 1-14 build window.

## Questions still open

- Is there any organizer-supported test environment, or is every meaningful
  contract demo necessarily mainnet?
- Does the hackathon backend expose a documented contract-creation/proving API,
  or only the voting-lock flow used by its wallet?
- Can the browser wallet sign arbitrary ABI 3 contract calls if given opening
  terms, or is its contract path hard-coded to voting vault recovery?
- What is the cheapest reliable way to obtain a small NOID demo balance?
- Can a judge verify a receipt using a public/service node without downloading
  the full core?
- Does the fixed recipient represent the exact payee address format used by the
  CLI constructors and browser wallet consistently?
