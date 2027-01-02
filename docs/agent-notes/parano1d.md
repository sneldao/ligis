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

- RPC constructor, funding and call amount fields are JSON `u64` integers in
  μNOID (source-checked in `noid_rpc/src/object_types.rs`).
- ABI state/counter and instruction-immediate values are canonical decimal
  u64 strings; do not confuse these with constructor amount fields.
- CLI uses decimal NOID.
- `1 NOID = 1,000,000 μNOID`.
- Do not pass u64 values through JavaScript `Number`. The Ligis adapter keeps
  inputs as `bigint` and uses a custom JSON serializer so large values are not
  quoted incorrectly or rounded before transport.

Use block heights for deadlines. The isolated node reported
`next_block_time_seconds: 20` at height 0; the synced mainnet probe reported
the protocol target of 30 seconds. Treat wall-clock timing as approximate.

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

Source-checked against the v2.1.0 CLI: allowance and budget constructors set
`recovery_key` to the node wallet's active address; contract-call requests also
set `expected_authority` to that active address. Therefore a spending call must
be authorized by a wallet whose active address is the spending key, while a
recovery call must be authorized by a wallet whose active address is the
recovery key. Meaningful separation needs two independent wallet
secrets/nodes, a browser/noncustodial signer, or a custom signing integration.
Different address indexes inside one master wallet are operational separation
only, not custody separation.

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
  Separate indexes in one wallet do not demonstrate independent custody.
  January 1 correction: both the v2.1.0 CLI and direct `createObject` RPC now
  report object `abi_version: 3`; the earlier `abi_version: 1` note should not
  be used for implementation decisions.

Next: reproduce the synced-node probe near the build window or use a small
persistent operator node. Price funding with the real input/output counts and
preview payout and recovery fees against live state; `--max-fee` is a ceiling,
not a quote. Obtain explicit approval before any mainnet spend. Settlement,
rejection, recovery and receipt verification remain untested. Keep substantive
implementation inside the January 1-14 build window.

## Daytona mainnet sync probe — 2026-12-25 UTC

This probe answers the network-access question. It used a fresh disposable
Daytona `node22` Linux x86_64 sandbox with 4 CPU cores, 8 GiB memory and 20
GiB disk, auto-deleting after two hours. The registered wallet was not used;
there were no funds, transactions, mining or public RPC exposure. Machine-readable
probe facts are in
[`../parano1d-evidence/mainnet-probe-2026-12-25.json`](../parano1d-evidence/mainnet-probe-2026-12-25.json).

- Core v2.1.0 Linux x86_64 archive downloaded inside the sandbox:
  108,528,718 bytes; `sha256sum --check` passed. `--check-hardware` again
  ended in `NODE READY`.
- The node started at 02:59:55 UTC with normal DNS seeding, loopback-only P2P
  and RPC listeners. It had 3 peers within seconds and 10 peers when checked
  after synchronization.
- Snapshot sync selected boundary height 426090 with 135 state segments. The
  node staged 90,331,080 bytes of boundary headers, downloaded 5,859,693
  canonical state bytes (1,757,879 bytes on the wire after compression),
  installed the state, then applied a 25-block exact suffix.
- Initial sync readiness was logged at 03:01:05 UTC at height 426115, about
  70 seconds after process start. The node followed height 426117 before a
  clean one-second shutdown at 03:01:56 UTC.
- Peak observed RSS during/just after synchronization was about 2.9 GiB
  (`VmHWM` 3,025,820 kB). Do not treat this as a steady-state service limit;
  it is a point-in-time probe measurement. Node data was 406 MiB after clean
  shutdown. These figures make a short-lived remote mainnet node practical.
- At height 426115, `paranoid_getContractProtocol` returned
  `active_at_next_block: true`, `runtime_available: true`,
  `activation_height: 210537`, `next_block_time_seconds: 30`, ABI 3,
  16 instructions, two persistent registers, and the documented Small, Large
  and Native classes.
- `paranoid_getNativeProtocol` also returned active/available at height
  426115, with native activation height 279370.
- Live State then had 85,346 active UTXOs, about 0.51% of the 2^24 slot
  space. `parano1d-cli state` reported 27.0 MB materialized RAM and 4.1 MB
  encoded state.
- Format-level fee probes at that occupancy returned 9,000 μNOID for one
  input, two outputs and one net-new slot, and 12,200 μNOID for one input,
  three outputs and two net-new slots. The first breakdown was base 5,000,
  input/output 1,500, state growth 2,500. These are not exact contract funding
  or call quotes; use the real transaction shape and previewed call.

Operational conclusion: do not keep a node running for weeks just for the
hackathon. A fresh remote mainnet node can be recreated close to the build/demo
window. The remaining environment question is contract-capable test access or a
small funded NOID balance, not node access.

## Hackathon browser-wallet contract reach — 2026-12-25 UTC

Source: inspection of the public static `app.js`, `wallet.js`, `worker.js` and
API status responses. No authenticated session, wallet secret or transaction
was used.

- The browser loads a pinned `wallet.wasm` whose SHA-256 must be
  `5ffe9fbd09dc7fc3486539c9b2ebab8c22361765a296bfd0a651fdef25cf2a82`. Wallet
  operations run in a Web Worker; the master secret remains in browser memory
  or the encrypted local vault.
- The WASM operation map includes generic `prepare`, `begin`, `finish`,
  `review` and `cancel` operations, plus address/metadata helpers,
  `createVault`, `inspectNative` and the hackathon-specific `voteVault`.
- The generic authorization path can sign any operation supplied by the backend
  after `review` validates it. Therefore the signing core is not inherently
  limited to ordinary payments.
- The public hackathon UI is limited. It hard-codes `voteVault` construction
  and uses `/api/plan/contract` only for terminal voting-vault recovery. It
  does not expose constructors or arbitrary payout calls for
  `allowance_wallet` / `period_budget_wallet`.
- `/api/status` exposes native-finance protocol state but not the ABI 3
  contract protocol. The presence of `/api/plan/contract` is therefore not
  evidence of a documented general-purpose contract API.
- A noncustodial browser demo may still be possible if the backend accepts
  externally created openings and arbitrary contract calls, but that requires
  organizer documentation/blessing or a careful funded test. Until then, plan
  the judge-reproducible baseline around a documented operator node and treat
  browser signing as an enhancement.

## Noidium public infrastructure notes — 2026-12-25 UTC

Noidium describes itself as part of Parano1d and operates a public data API,
web wallet, Chrome extension, explorer and wallet API. This is useful ecosystem
infrastructure, but do not make it the only judge-reproduction path: keep the
documented Core node/CLI flow as the independent baseline.

Verified public-read facts:

- `GET https://api.noidium.com/v1/wallet/network` reported mainnet chain id
  `860e70453390bf815718e933aa4927167a13d098b0151391eefd722ee1add610`, matching
  the genesis/best hash seen on the fresh Core node at height 0, and tip/index
  height 426127 shortly after the Daytona probe.
- The same response reported a 200,000 μNOID wallet fee ceiling, relay floor
  5,000 μNOID, server-assisted proving availability, 2 MiB maximum proving
  jobs and 30-minute plan TTLs.
- `GET /v1/mempool/fees` was live and reported current fee-rate percentiles.
- OpenAPI 3.1 exposes `/v1/receipts/verify` and `/v1/tx/{txid}/receipt`. These
  may let a judge inspect or verify receipt evidence without syncing Core, but
  the exact receipt input/output shape still needs a small test after we have a
  real transaction.
- Public reads need no API key. Wallet write/plan/prove/submit endpoints are
  not open to arbitrary browser origins; server/extension use or partner CORS
  registration is required.
- Noidium says wallet keys and signing remain local, and server-assisted
  proving jobs are masked. Treat the service as an availability/censorship
  dependency even if the key-custody claim is correct.
- Its security documentation links `github.com/noidium/noidium-wallet-oss` as
  the open wallet core, but that repository returned 404 on 2026-12-25 and
  `noidium.com/source` said “Source code coming soon.” Do not treat the wallet
  cryptography as source-audited until that inconsistency is resolved.
- Do not enable or configure Noidium MCP unless the user explicitly asks. The
  public REST evidence above does not require MCP.

Important limitation: the inspected public OpenAPI had no ABI 3 contract or
object endpoints. Its wallet API covers ordinary payments, native token/NFT
operations and staking. It does not currently remove the need for a Core node
or custom adapter for `allowance_wallet` / `period_budget_wallet`.

## Test network and NOID acquisition notes — 2026-12-25 UTC

Initial inspection of Core and BEYONDQUANTUM materials did not find an
organizer faucet. However, Noidium's developer documentation says a **public
test network** runs the same API with test coins that have no value. Its host
addresses are intentionally provided on request through `support@noidium.com`
or the Noidium Discord; its keys use the `nk_test_` prefix. Mainnet and the
test network share the same genesis chain id, so clients must distinguish them
by validating header proof-of-work difficulty and height pins rather than
trusting a host or chain id alone.

Follow-up public research on 2026-12-25 used no login, partner key, wallet
secret, transaction or probe beyond ordinary public DNS/HTTPS reads:

- DNS confirms that `testnet.noidium.com`, `testnet-api.noidium.com`,
  `testnet-docs.noidium.com` and `testnet-media.noidium.com` exist, but HTTPS
  requests land on a Cloudflare Access sign-in page. The test network is real
  but access-gated; even its documentation host is gated.
- The public v2.1.0 Core source supports only mainnet as a network kind;
  parsing `testnet` or `devnet` fails at startup. A stock release node cannot
  join Noidium's test network. The `getNodeStatus.testnet` boolean seen by
  ecosystem tooling refers to compile-time isolated test profiles, not a public
  testnet flag.
- Noidium's mainnet OpenAPI had 95 paths and zero object/contract paths. Its
  `/v1/wallet/prepare` action enum covers trades and native token/NFT actions,
  not ABI 3 object creation, funding, preview or calls. `/v1/wallet/submit`
  accepts signed raw intent hex, so it might still relay a correctly
  constructed contract intent, but Noidium does not expose the object state and
  planning surface needed for a complete Ligis contract lifecycle.
- The official source does contain compile-time isolated test profiles:
  `isolated-v2-fork-testnet` activates ABI 3 contracts at local height 10, and
  `isolated-v2-1-fork-testnet` activates native finance at local height 24.
  These profiles require a matching isolated proof bank and a loopback-only
  Linux network namespace. They use real wallet authorization, transaction
  relay, mining, consensus, receipts and P2P paths. However, no public release
  asset or indexed download for the isolated bank was found; the docs describe
  generated artifacts, and Testbed1d separately notes the proof-bank burden.
  The published v2 feasibility report gives a useful cost baseline: generating
  the known isolated v2 bank `be82f3be…a41fa9` took 271 seconds and about
  3.4 GiB peak RSS on the reference laptop once an H1–H9 fixture existed, and
  its two compressed matrices total about 31.9 MB. Full small-block contract
  preparation then took roughly 18 seconds per block on that laptop. Treat this
  as feasible but heavyweight January infrastructure, not as a solved test
  environment. Also note that the v2-only isolated profile does not exercise
  current v2.1/native authorization exactly; final behavior still needs mainnet
  or a correctly generated v2.1 isolated artifact.
- The accepted hackathon infrastructure entry
  [Testbed1d](https://hackathon.parano1d.org/projects/testbed1d-f1ca0ff7)
  independently identifies the same gap: “Parano1d has no testnet: the node
  accepts only mainnet.” It plans a local RPC-compatible chain built from the
  official crates, but it is only a prototype and an unreleased hackathon
  project. Treat it as validation and a possible future complement, not a
  dependency.

Conclusion: Noidium access is still worth requesting, but with narrow
expectations: test coins, documentation, possible raw relay, clarification of
any undocumented contract surface and—just as important—a supported isolated
proof-bank or testbed artifact. Do not assume it replaces Core or a custom
contract adapter. The practical January ordering is: resolve a supported test
environment first; otherwise use a short-lived mainnet node with a small,
explicitly approved balance for real evidence.

A user-approved access request was sent to `support@noidium.com` at
2026-12-25T03:58Z with subject “BEYONDQUANTUM: ABI 3 test access and contract
lifecycle surface.” It asked only the narrow questions above. No reply has been
received yet. The sender account details are deliberately not recorded here.

A January 1 documentation scan found that the public test network exists and
uses hosts matching `testnet-api.noidium.com` and `testnet-docs.noidium.com`,
but both redirect to Cloudflare Access. This is useful precision for the
follow-up; it is not access, and no protected content was bypassed or consumed.

A remote source/artifact check on January 1 also narrowed the isolated fallback:
the public v2.1.0 release includes verified mainnet history/proof packs, while
the source tree documents a different isolated bank for the older v2 profile.
No public isolated v2.1/ABI 3 proof bank or live v2.1 isolated scenario was
found. The v2-only isolated scripts are therefore not sufficient rehearsal
evidence for Ligis's ABI 3 adapter. Building a credible local ABI 3 network
still requires a matching isolated v2.1 proof bank or organizer guidance; do
not spend time compiling the incomplete v2-only route as a substitute.

SafeTrade lists a NOID/USDT market for real mainnet NOID. Public market
snapshots around this probe showed roughly $0.19 per NOID and tens of thousands
of dollars of 24-hour volume, but price, liquidity, withdrawal status,
withdrawal fee, minimums, jurisdiction and account requirements must be
rechecked before any purchase. Do not use the community atomic-swap software
by default; it requires a counterparty and has meaningful operational risk.

Network fees measured above are small compared with a deliberately visible demo
budget. At the observed rough price, a 5 NOID mandate budget is about $1 and
20 NOID about $4, before exchange/withdrawal costs and price movement. Those
are illustrations, not a purchase recommendation. Any acquisition or mainnet
spend requires explicit user approval.

## Demo storyboard and evidence plan — 2026-12-25

The pre-build three-minute storyboard and capture plan lives in
[`../parano1d-demo-storyboard.md`](../parano1d-demo-storyboard.md), and the
field/competition plan with metrics, outreach drafts and evidence criteria is
in [`../parano1d-field-plan.md`](../parano1d-field-plan.md). Both are
creative/planning documents only at that time: no adapter implementation,
video composition, funded transaction or submission action had started. The
central capture sequence is the valid GO with one submission, the
unresolved-retry STOP, the reconciled original plus already-paid STOP, the direct bypass
outcome, recovery if implemented, independent verification output, and
explicit existing-vs-January truth tags.

The narrow Noidium test-network access request sent 2026-12-25 is still
pending a reply, and no NOID has been acquired, approved or spent.

## Questions still open

- Does the Noidium public test network support ABI 3 contract creation,
  funding, calls and receipts despite the public OpenAPI omitting object
  endpoints? If yes, through which exact API/RPC surface?
- Can external builders join that network with a node/P2P seed, or is access
  limited to hosted Noidium infrastructure behind Cloudflare Access?
- Can Noidium relay independently constructed signed ABI 3 intents through
  `/v1/wallet/submit` on the test network, and how should object state be read?
- Can Noidium or the maintainers provide a supported isolated proof-bank,
  testbed artifact, or reproduction recipe suitable for contract lifecycle
  tests?
- Does the hackathon backend expose a documented contract-creation/proving API,
  or only the voting-lock flow used by its wallet?
- Can the browser wallet sign arbitrary ABI 3 contract calls if given opening
  terms, or is its contract path hard-coded to voting vault recovery?
- If real mainnet evidence is needed, which funding route does the user prefer:
  SafeTrade purchase/withdrawal, an organizer allocation if offered, or another
  explicitly approved source?
- Does `/v1/receipts/verify` accept exported Core receipt hex directly, and is
  hosted Noidium verification acceptable supplementary evidence for judges?
- Does the fixed recipient represent the exact payee address format used by the
  CLI constructors and browser wallet consistently?

## December 26, 2026 UTC — offline contract checks

No matching incoming Noidium reply found on December 26. Testnet docs still redirect to Cloudflare Access. [Public OpenAPI](https://api.noidium.com/v1/openapi.json): 95 paths; receipt routes exist, but no contract or object paths. This does not establish Core contract receipt compatibility. The [Testbed1d repository](https://github.com/testbed1d/testbed1d) linked from its entry returned HTTP 404 on this check; do not rely on its availability.

Ran unmodified [Core v2.1.0 application tests](https://github.com/ignotusnemo/parano1d/blob/848209d5db75137483cb41a94b310ad11463473f/noid_tx/tests/object_applications.rs) in disposable Daytona Linux x86_64 with Rust 1.96.0, Git, curl and build-essential. From that exact release checkout:

    git rev-parse HEAD  # 848209d5db75137483cb41a94b310ad11463473f
    unshare --user --map-root-user --net true
    cargo test --release --locked -p noid_tx --test object_applications

The namespace probe succeeded. Eight tests passed, none failed or ignored. In the period-budget case, 55 payout plus 5 fee leaves 40 of 100; 41 is refused in the same period. Closing fails at height 149 and selects recovery authority at 150. These are upstream synthetic values, not quotes, fees or transactions for Ligis. This run involved no Ligis adapter, wallet, node, live submission, consensus or receipt verification.

Next: ask for a supported ABI 3 environment with test coins and object lifecycle access, or a version-matched isolated bank and stopped fixture. The [official live scenarios](https://docs.parano1d.org/developers/testing) need more than a network namespace. Confirm v2.1 parity separately. Without access, keep offline results separate and request explicit approval before any capped mainnet funding.

## January 1, 2027 UTC — build-window start, unfunded adapter slice

The build window is open. Started the event-specific implementation without
NOID purchase, wallet funding, live transaction broadcast or secret use:

- added `packages/adapter-parano1d/` with a typed JSON-RPC client, exact
  decimal-NOID conversion, allowance/period-budget constructors, call-request
  construction and preview binding;
- the client refuses non-loopback owner-scope RPC unless
  `allowRemoteOwnerTransport` is explicitly true; this is a transport warning,
  not a substitute for a private authenticated tunnel;
- inputs carry u64 values as `bigint` and the request serializer emits them as
  JSON numbers, matching the source-checked `u64` constructor/call fields;
- initial mock tests cover exact amount conversion, period-budget/allowance
  constructor shape, loopback refusal, RPC method envelopes, malformed preview
  rejection and review binding;
- added the unfunded `/parano1d` public challenge surface and
  `/api/parano1d/evidence-pack` fixture pack. It is explicitly labelled
  fixture-only: no chain artifacts, no live payment rail and no NOID spend.

Important correction from source inspection: constructor, funding and call
amount fields are serde `u64` values (JSON numbers), while ABI program counter
and instruction-immediate values use canonical decimal u64 strings. The earlier
note that all RPC μNOID fields were strings was too broad.

Response-side parsing is lossless for integer u64 values: integers inside the
safe JS range become numbers and out-of-range integers remain bigint values.
Decimal/exponent JSON numbers remain JavaScript numbers. Not yet done: live
object creation, funding, inclusion tracking, receipt export/import
verification, custody separation or any chain transaction.

## January 1, 2027 UTC — access recheck

Public endpoint metadata only; no login, wallet secret, transaction or funded
probe:

- hackathon `/api/status` still reports mainnet (`chain.testnet: false`), Core
  version 2.1.0 and height 446637 at check time;
- Noidium mainnet OpenAPI still has 95 paths and no object/contract paths;
  receipt routes remain `/v1/wallets/{addr}/receipts`, `/v1/tx/{txid}/receipt`
  and `/v1/receipts/verify`;
- `testnet-api.noidium.com` still redirects to Cloudflare Access. No test-coin
  or ABI 3 contract lifecycle access is available without organizer/Noidium
  credentials.

Operational consequence: unfunded adapter and public-surface work can continue
now, but live contract evidence still requires either a positive access reply
or explicit user approval for a small mainnet funding route.

Adapter persistence added in the same unfunded slice:
`previewObjectCallArtifact` writes the exact reviewed request/preview to an
atomic JSON artifact before submission; `submitObjectCallArtifact` refuses to
resubmit an already-submitted artifact, records transport failure as
`submission-unknown`, records response divergence as `response-mismatch`, and
never treats an RPC timeout as proof of failure or authorization to retry.
The artifact contains public transaction/review terms only — no seed phrase,
spending key or wallet secret.

Address and opening validation now matches the pinned v2.1.0 source more
closely: o1 recipients/authorities are decoded as 32-byte bech32m payloads
with checksum validation, spending and recovery authorities must be distinct,
`slot_index` is bounded to u32, and object-call openings must be canonical
lowercase hex for the exact 699-byte opening body. This remains local input
validation; it is not chain validation or proof of custody separation.

The public invoice fixture is now byte-reproducible at the decision-evidence
level: the procurement executor, controller and fixture rail accept optional
id/clock injection, and the `/parano1d` fixture uses deterministic fixture
ids plus a fixed January 1 clock sequence. Tests compare two independent
replays and require identical decision ids, timestamps and evidence hashes.
This does not make the evidence chain-verified; it makes the operator-attested
fixture independently reproducible.

Independent checking is split deliberately. `scripts/verify-payment-memory-pack.py`
uses only the Python standard library: it does not import Ligis code, checks
schema-v0 invariants, recomputes the canonical pack hash and reports pending
chain artifacts. `web/scripts/reproduce-payment-memory-pack.ts` reruns the
deterministic fixture with Ligis code and can compare a saved/public pack.
Passing both means the operator evidence is reproducible and unaltered under
the stated canonicalization; it still says nothing about funded chain execution.

The adapter now includes a mock-tested procurement rail facade. It requires an
explicit invoice-money-to-μNOID conversion callback, treats the Parano1d
recipient address itself as the rail beneficiary fingerprint, selects a funded
object instance that covers payout + fee + retained reserve, writes the exact
preview artifact before submission, and returns `RECEIVED` only for mempool
admission. `getTransfer` reports `PAID` only after canonical receipt export
plus receipt verification; a missing receipt remains unresolved rather than a
failure. A source-checked structured JSON-RPC rejection before admission is
recorded as `rejected`; transport/timeout failures remain
`submission-unknown` and cannot be retried automatically. The procurement
executor now recognizes definite rail rejections structurally by status/code,
so adapter errors do not need to inherit from the Airwallex fixture error
class. A mock integration test drives the real executor end to end: one GO
submits one preview-bound contract call, an unresolved retry STOPs with no
second call, a verified receipt reconciles PAID, and the later duplicate STOPs.
Still absent: live object creation/funding, mempool inclusion timing,
reorg/pruning behavior, real recovery and any NOID spend.

## January 1, 2027 UTC — unfunded live adapter RPC probe

Repeated the disposable Daytona mainnet probe after the adapter implementation.
No registered wallet, wallet secret copy, funding transaction, contract-call
submission, mining or NOID spend was involved. Core v2.1.0 passed the release
checksum in the sandbox; the node reached height 446709 with ABI 3 active and
small/large/native runtime classes available.

The TypeScript adapter's `periodBudgetWalletDefinition` was accepted by live
`createObject`: opening length 1,398 hex characters, 16 program steps, object
`abi_version: 3`, ABI state/counter values as canonical decimal strings, and
small constructor policy u64 values as JSON numbers. `getObjectInstances`
returned zero slots for the unfunded opening. `previewObjectCall` for a dummy
incarnation failed with structured JSON-RPC code -32000, `opening or
incarnation does not match the current contract State`, before any submission.
Machine-readable evidence:
[`../parano1d-evidence/adapter-live-probe-2027-01-01.json`](../parano1d-evidence/adapter-live-probe-2027-01-01.json).

This validates the constructor wire schema and read-only client path against a
synced mainnet node. It does not validate funded slot selection, mempool
admission, inclusion, receipt export, reorg behavior, recovery or custody
separation. Those still require the access/funding decision.

Upstream mempool semantics also corrected one lifecycle edge case: structured
`already admitted` is not a decisive pre-admission rejection. The exact
reviewed transaction may already occupy the mempool, so the adapter now records
that outcome as `submission-unknown` and blocks automatic retry for operator
reconciliation, just like a transport failure or transaction-identity change.
Ordinary structured validation failures remain definite pre-admission
rejections.

## January 1, 2027 UTC — funding and custody decision posture

The user chose to **wait for supported test access** rather than acquire mainnet
NOID immediately. No purchase, transfer, contract funding or chain spend is
approved by that choice. If a later explicit decision does use mainnet, the
approved envelope to reconfirm at execution time is: acquire at most 5 NOID,
fund a 1 NOID rehearsal mandate, and cap total chain fees at 0.1 NOID. The
approved first-rehearsal custody model is separately keyed owner/spender/payee
demo wallets in isolated remote data directories, with secrets never printed or
exported; public evidence must describe this as agent-operated rehearsal
custody, not independent user custody.

## January 1, 2027 UTC — scripted rehearsal runner, still unfunded

`scripts/parano1d-rehearsal.ts` now prepares the funded-object lifecycle without
spending: read active addresses from separate owner/spender/payee wallet RPCs,
build the period-budget object, save the opening, plan and submit the funding
transaction, run one payment through the review-bound object rail, export and
verify receipts, record a bypass preview, and prepare/submit a terminal
recovery call. `fund`, `pay` and `recover` all require an explicit
`--yes-spend` flag. The runner has not been executed against a funded wallet.

The adapter now has local memory for two different transaction types:

- object calls are exactly review-bound to preview txid, height, authority and
  recovery branch before submission;
- object funding uses the best available upstream wallet surface: plan first,
  persist the plan, submit once, and stop after an unknown outcome. It is
  marked `reviewExact: false` because `walletPlanSend` does not expose a
  transaction id and `walletFundObject` cannot bind that exact reviewed body.

The rail now follows retained successor incarnations rather than assuming that
funds remain under the original opening after a call. Receipt export uses the
exact input opening recorded in the call artifact. Recovery preparation selects
the live successor instance and previews a terminal no-payout call. A local
fake-RPC smoke run exercised the runner through prepare, fund, pay, verify,
bypass-preview, recover and verify-recovery without any chain endpoint. These
paths are still mock-tested only; they need funded-network validation.

## January 1, 2027 UTC — controller-backed retry desk frontend

The `/parano1d` hero is now a playable tactile retry desk rather than a static
four-step explanation. It uses a serializable `ligis.retry-trace/v1` replay
captured from the real procurement fixture: original ambiguous transfer,
unresolved retry `STOP` on `prior-attempt`, paid-branch duplicate `STOP` on
`duplicate-invoice`, and failed-branch release plus exactly one linked
replacement. The browser reducer selects among those precomputed controller
states; it must not grow into a second payment engine or reimplement invoice,
mandate, retry or reconciliation logic.

Operational invariants for future edits:

- preserve all 11 real check ids/results/details/evidence in
  `web/lib/retry-trace.ts`; do not substitute invented UI checks;
- never invent a rail request id for a held retry. Request/attempt ids exist
  only after a `GO` creates an attempt; intake provenance is the truthful way
  to show that the second copy is a fresh arrival;
- invoice matching is exact-string matching. Intake channel/arrival time is
  evidence input only and does not normalize `INV-0042`-style variants;
- keep the public evidence-pack schema stable unless a deliberate, separately
  reviewed schema migration is made. Treat `packHash` as content-derived: the
  current fixture hash is
  `911a47d4bf1c5bee643cfb22b7e576b47cd6f51efa5052504336747b54ce832a`, changed
  from the pre-correction public hash because intake provenance and the
  exact-`invoiceRef` matching limitation became explicit evidence;
- the pull gesture is optional and bounded. The native button and keyboard
  path must expose the same transition, including under reduced motion;
- paper tactility comes from square layered sheets, hairlines, rotation and
  stamps. Do not add shadows, WebGL, scroll hijacking or a shader background;
- result copy must continue to say fixture replay / no money moves while the
  funded Parano1d artifacts remain pending or unknown;
- bypass and recovery interfaces remain pending-proof slots until real funded
  artifacts exist. Do not fake them as successful chain interactions.

Remote validation for the corrected slice covered production Next.js
build/typecheck, the full web suite (210 tests: 207 passed, 3 skipped, 0
failed), procurement tests (40 passed), `lint-design` (264 files), SSR smoke
(11 routes), independent Python verification of pack hash
`911a47d4bf1c5bee643cfb22b7e576b47cd6f51efa5052504336747b54ce832a`, keyboard
operation, reduced-motion operation, pointer-drag activation, 390px overflow,
mobile/desktop first-action visibility, visible programmatic focus and browser
console cleanliness (14/14 Playwright checks). The detailed frontend direction
is in [`../parano1d-frontend-craft-plan.md`](../parano1d-frontend-craft-plan.md);
the next product decision is funded proof access, not a broader dashboard.
