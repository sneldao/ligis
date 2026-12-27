# Ligis

> **Payment control for finance agents.**
> **Your agent has permission to spend. Should it pay this invoice again?**
> **Order-bound checks (supplier destination, price tolerance, duplicate invoice, unresolved retry, mandate) enforced on the Airwallex payout path.**
> **Also live:** the stateless pre-payment gate on Pharos + Casper + Monad (right payee, right amount, in scope, verified payee).
> **Hackathon and program entries:** indexed in [`docs/hackathons/`](docs/hackathons/README.md); evidence in [`docs/proofs.md`](docs/proofs.md).

[![CI](https://github.com/sneldao/ligis/actions/workflows/ci.yml/badge.svg)](https://github.com/sneldao/ligis/actions/workflows/ci.yml)

**The product.** A business records what it agreed to buy. Its agent asks
Ligis to pay against that order, and `packages/procurement` checks the
request against the order and its payment history, returning `GO`, `STOP`
or `REVIEW`. Ligis's executor holds the Airwallex credentials and calls
`transfers/create` only on `GO`. Each decision is linked to its transfer
and final settlement state. The full `pnpm demo:airwallex` demo can use the Airwallex sandbox when credentials are configured.

**The stateless gate.** A single API call — `POST /api/gate` — returns `GO` or
`STOP` before your agent's wallet pays a stranger. Decisions are built
from four signals — right payee, right amount, in scope, verified payee —
evaluated concurrently, with the chain-agnostic credential read as one
of them, never the whole answer. Positioning, glossary, and measured
claims: [`docs/positioning.md`](docs/positioning.md).

### Check the retry case without moving money

A payout times out. The supplier and amount still match, and there is room in the budget. The controller keeps the amount committed and stops a fresh request for the same invoice while the outcome is unknown. A confirmed failure allows a replacement after fresh checks. An already paid invoice stays blocked.

After `pnpm install`, run the [procurement tests](packages/procurement/test/procurement.test.ts) with the in-memory ledger and fixture rail. No wallet or payment credentials are needed:

```sh
node --import tsx --test packages/procurement/test/procurement.test.ts
```

### Holiday Hacks / Swytchcode AP attack demo

The additive Swytchcode adapter runs invoice-payment actions through a
governed execution boundary. The offline demo exercises a legitimate invoice,
a poisoned beneficiary change, exact approval replay/swap attacks, and a
death-by-a-thousand-cuts spend-cap attack without credentials:

```sh
pnpm demo:holiday-hacks
```

It writes `scripts/lastrun/holiday-hacks-swytchcode-demo.lastrun.txt`.
After local Swytchcode setup, `pnpm demo:holiday-hacks:policy-dryrun` checks
the real installed schemas and policies with the real CLI but no provider
calls.
Policy pack, live Swytchcode setup, evidence status, and honest limits:
[`docs/holiday-hacks-swytchcode.md`](docs/holiday-hacks-swytchcode.md).
Submission copy and final form record:
[`docs/holiday-hacks-submission.md`](docs/holiday-hacks-submission.md).
Final narrated demo video (147 seconds, unlisted YouTube):
<https://youtu.be/K1T3Raa15Uw>. Frozen live evidence:
[`docs/holiday-hacks-evidence/`](docs/holiday-hacks-evidence/README.md).

## Quick start

```bash
pnpm install

# Mint an Agent ID on Pharos (default chain)
PRIVATE_KEY=0x... pnpm start -- issue --token-uri "ipfs://bafy.../meta"

# Read-only: does this agent hold a valid credential?
pnpm start -- verify --subject 0x... --capability "agent.commerce.escrow"

# Trust check before paying a stranger
MONID_API_KEY=monid_... PRIVATE_KEY=0x... \
  pnpm start -- trust check --counterparty 0x... \
    --intent "pay for premium RWA data" --amount "10 USD" \
    --capability data.premium

# Run the autonomous Steward loop (boot → reason → gate → act → record)
PRIVATE_KEY=0x... ZEROG_PRIVATE_KEY=0x... \
  pnpm start -- agent run --goal "open an escrow with counterparty X"
```

**Try the live gate:** <https://ligis.vercel.app/gate> — the same
decision service, exposed as a UI with measured verdict headers.

## What this is

Ligis is a payment authorization and execution layer for finance agents.
The product we lead with is the order-bound controller
(`packages/procurement`, Airwallex payout path). The stateless gate
(`POST /api/gate`) is the entry point for agent wallets and x402
merchants. Credentials, cross-chain portability, the Steward loop and
CROO distribution exist to make one of the gate's four signals —
_verified payee_ — hold up under scrutiny. The full positioning (what we
say, what we don't, what the words mean) lives in
[`docs/positioning.md`](docs/positioning.md). This README is the
operational entry point — install, run, deploy.

### What is core and what is showcase

| Tier                 | What it is                                                                 | Where                                                                                                                                                                                   |
| -------------------- | -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Product**          | Order-bound payment controller; stateless gate and its signing boundary    | `packages/procurement`, `packages/core`, `web` (`/gate`, `/api/gate`), `packages/x402-server`, `packages/wallet-plugin`, `packages/metamask-plugin`                                     |
| **Credential layer** | The _verified payee_ signal: registries, adapters, steward, distribution   | Pharos / Monad / 0G via `adapter-evm` + `contracts-evm`, Casper via `adapter-casper` + `contracts-casper`, `agent-logic`, `cli`, `mcp-server`, `zerog`, `croo-adapter`, `envio-indexer` |
| **Showcase**         | Event-specific demos built on the layers above; kept working, not extended | GenLayer (`adapter-genlayer`, `contracts-genlayer`, `/genlayer`), Zcash (`circuits-zcash`, `adapter-zcash`, `/zcash`), `/arena`                                                         |

Per-package tiers: [`MONOREPO_STRUCTURE.md`](MONOREPO_STRUCTURE.md).

### Jev intent layer — the gate has reflexes

The x402 Trust Gate annotates every decision (401/402/200) with a typed
GO/STOP intent verdict from **Jev** (TypeSafe's System One model — the AI
Gateway's free window ended 2026-09-25, so production runs the **direct** route
via `TYPESAFE_API_KEY`): scope consistency, amount plausibility, payee match,
and request normality — four questions, one parallel call, 75–160 ms on prod,
billed at ~$0.00005 per call. Fail-open: a missing model becomes `SKIPPED`,
never a silent GO.

```bash
# Terminal 1 — gate with the intent layer on
set -a; source .env.d/casper.env .env.d/typesafe.env; set +a
LIGIS_JEV_ENABLED=1 LIGIS_GATE_CREDENTIAL_TTL_MS=30000 pnpm x402:dev

# Terminal 2 — stress it
pnpm demo:jev
```

Every response carries `x-jev-verdict`, `x-jev-confidence`, `x-jev-flags`,
`x-jev-latency-ms`, `x-jev-cost-usd`. `/gate` renders the live telemetry
waterfall. Fail-open means an outage is invisible, so two checks exist — the
transport smoke test, and a watchdog that asks production's own gate whether
its provenance reports a `jev` line that answered
(`.github/workflows/jev-watchdog.yml`, daily 06:30 UTC):

```bash
set -a; source .env.d/typesafe.env; set +a
LIGIS_JEV_ENABLED=1 pnpm smoke:jev   # the route, from here
pnpm watchdog:jev                    # prod itself, no key needed
```

## Decisioning stack

When Jev is unavailable, the gate keeps serving payments and the verdict
silently becomes `SKIPPED`. Reasoning falls back to **0G Compute**
(default: Qwen 2.5 7B on Galileo) and, when that's also unavailable, to
the in-process `LocalReasoner` (keyword-matched, labeled
`model: "local-keyword-match"` in the deliverable). Prompts and model
identifiers are read from `@ligis/core` config — there is no separate
Runware endpoint in the live stack. See
[`AGENTS.md`](AGENTS.md) "0G Compute" for the ledger-top-up command
(Qwen 2.5 7B requires ≥ 1.0 OG in the provider's reserve before the first
call).

## Skills

| Skill               | What it does                                                 |
| ------------------- | ------------------------------------------------------------ |
| `ligis-issue`       | Mint an Agent ID NFT; issue an EIP-712 capability credential |
| `ligis-verify`      | Read-only: does a subject hold a valid credential?           |
| `ligis-revoke`      | Issuer revokes a credential (permanent)                      |
| `ligis-rotate`      | Move Agent ID to a new controller key (recovery)             |
| `ligis-hash`        | Helper: keccak256 a capability name                          |
| `ligis-sign`        | Helper: build + sign an EIP-712 credential off-chain         |
| `ligis trust check` | GO/STOP pre-payment decision for a counterparty              |
| `ligis agent run`   | Trust Steward: boot → reason → risk → gate → act → record    |

## Deployed contracts

First deployment is live on **Pharos Atlantic testnet** (chainId 688689):

| Contract             | Address                                      |
| -------------------- | -------------------------------------------- |
| `PharosAgentID`      | `0xbd163Be6882CF6DE54bA10d726F4f619Bdc28a89` |
| `CredentialRegistry` | `0x9E6eC93200E185c11423eb3A5150449D49d3473A` |

`LigisSponsor` (`0xa0AE63AA1528ED4d604a0997B1ff629f99Fa9855`) is the Build
Gasless type-`0x53` payer policy: deployed and tested on the same chain, with
live STOP boundaries, a live GO decision, and a real sponsored transaction
([`0xf45547…5c9c`](https://atlantic.pharosscan.xyz/tx/0xf45547daf8156f28ddfbb1b632d4a8916543bbaf03842a7bf937edaf40745c9c),
sender delta 0). Pharos locked 205 PROS into the vault on
2026-12-14; no protocol-side payer allowlist is required. The final Build
Gasless submission was filed on 2026-12-16
([docs/pharos-gasless.md](docs/pharos-gasless.md)).

Casper Testnet: `AgentId` + `CredentialRegistry` + `GatedVault` —
deployed. Note: the GatedVault deposit/withdraw demo is broken at the
protocol level (pre-2.x Odra build incompatible with the Casper 2.x
runtime's value semantics; see `docs/agent-notes/casper.md`) — the
credential registry and gate flow are the working evidence. See
[`docs/setup.md`](docs/setup.md) for the deploy recipe.

## Chain support

Ligis is **chain-agnostic by design.** Every chain implements the same
`ChainAdapter` interface from `@ligis/core`; the Trust Steward, CLI, and
MCP server consume the interface, not the implementation.

| Chain                     | Adapter                                      | Contracts                                                | Status                                                                                                                  |
| ------------------------- | -------------------------------------------- | -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| **Pharos Atlantic** (EVM) | `@ligis/adapter-evm`                         | `packages/contracts-evm` (Solidity)                      | Live — deployed, tested, steward running                                                                                |
| **Casper Testnet**        | `@ligis/adapter-casper`                      | `packages/contracts-casper` (Odra)                       | **Live** — contracts deployed, smoke test passing, web UI live                                                          |
| **Monad Testnet**         | `@ligis/adapter-evm`                         | `packages/contracts-evm` (Solidity)                      | Live — passkey issuer demo, GateStates walk                                                                             |
| **Zcash Testnet**         | `@ligis/adapter-zcash` (`ZcashChainAdapter`) | `packages/circuits-zcash` (Noir + UltraHonk) + 512B memo | **Showcase** — `/zcash` guided demo, payee-bound ZK membership + nullifier, viewing-key disclosure (Zecathon Weeks 1–3) |

**Why this works across chains:**

- Capabilities are chain-neutral: `capabilityHash("kyc.basic")` produces
  the same `0x...32` on every chain because `@ligis/core` computes
  keccak256 off-chain and passes it to each adapter. The hash is the
  canonical id.
- Agent identity uses DIDs: `did:ligis:<chain-id>:<chain-native-id>`.
- EIP-712 domain separation is per-chain: the domain separator binds
  the chain name + contract package hash, so a credential signed for
  one chain cannot be replayed on another.
- The same secp256k1 key can sign credentials for both chains — the
  off-chain EIP-712 signature verifies against the same issuer address
  on either chain.

To bring up another chain: implement `ChainAdapter`, add the chain
branch to `getAdapter()` in the CLI and MCP server, and (optionally)
create `packages/contracts-<chain>`. See
[`MONOREPO_STRUCTURE.md`](MONOREPO_STRUCTURE.md) for the full
architecture.

## CROO Agent Protocol (CAP) integration

Ligis is listed as a callable agent on the [CROO Agent
Store](https://agent.croo.network). Before one agent pays another, it
can hire Ligis to run a **counterparty check** and receive a pass/warn/fail
verdict with a 0–100 risk score. The provider runs 24/7 in production
(`pm2`-managed), so judges only need a requester — no need to run a
provider yourself.

**Judge repro (CROO Hackathon):**

```bash
set -a && source .env.d/casper.env && source .env.d/croo.env && set +a && pnpm demo:croo
```

| Service         | Price | What you get                                                                                              | Input                                                                                                |
| --------------- | ----- | --------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `ligis.risk`    | $0.50 | Counterparty check — pass/warn/fail + 0–100 score                                                         | `{ subject, capabilities, issuer?, minTtlSeconds? }`                                                 |
| `ligis.verify`  | $0.25 | On-chain credential verification                                                                          | `{ subject, capability, issuer? }`                                                                   |
| `ligis.issue`   | $2.00 | Signed capability credential issuance — requires external evidence unless allowlisted                     | `{ subject, capability, expiresInSeconds?, externalAttestation? }`                                   |
| `ligis.gate`    | $0.25 | Payment check — Jev intent verdict (GO/STOP + confidence + flags) alongside the on-chain credential check | `{ subject, capability, priceSmallestUnit, payTo, payment?, issuer?, tokenSymbol?, tokenDecimals? }` |
| `ligis.qualify` | $2.50 | One order from not-credentialed to credentialed — check, issue, re-check, return both verdicts            | `{ subject, capabilities, evidence?, issuer?, minTtlSeconds?, expiresInSeconds? }`                   |

Pricing reflects the live CROO Dashboard; rates move with `services.ts`.
Phase 5 keeps `services.ts`, `croo-store-manifest.json`, and the CROO
Dashboard in lockstep.

All five services are live and tested end-to-end. **`ligis.qualify`
collapses the funnel into one order** — payment alone never mints
trust, every issuance is evidence-gated or allowlist-gated, and a refusal
is a structured deliverable (`{ issued: false, reason, detail }`), not
an error. See [`AGENTS.md`](docs/agent-notes/croo.md) "CROO Provider Deployment" for
the refusal shape and the `LIGIS_SELF_ISSUABLE_CAPABILITIES` semantics.

A `fail` verdict doesn't dead-end the buyer: `ligis.risk` returns a
`pathToTrust` block — missing capabilities, the recommended
one-order route (`ligis.qualify`, cheaper than risk + issue separately),
the fallback issuance route, and the chain the credential will land on.

See [`docs/croo-integration.md`](docs/croo-integration.md),
[`docs/okx-ai.md`](docs/okx-ai.md),
[`docs/attestation-integrations.md`](docs/attestation-integrations.md),
[`docs/strategy.md`](docs/strategy.md), and
[`packages/croo-adapter/`](packages/croo-adapter/).

## Proofs

See [`docs/proofs.md`](docs/proofs.md) for hackathon submissions, demo
videos, and the on-chain deployment evidence chain — the Ligis → venue →
outcome trail that backs every measured claim in
[`docs/positioning.md`](docs/positioning.md).

## Documentation

| Doc                                                              | What's in it                                                                                                  |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| [Positioning](docs/positioning.md)                               | Source of truth: pitch, signals, glossary, claims, privacy, pricing                                           |
| [Strategy](docs/strategy.md)                                     | Product strategy, competitive landscape, differentiation, roadmap, business model                             |
| [Consolidation (2026-11)](docs/consolidation-2026-11.md)         | Post-hackathon postmortem, frozen surfaces, proof-bench rules                                                 |
| [Build Gasless (Pharos)](docs/pharos-gasless.md)                 | Track 1 `willPay` policy, Atlantic deployment, boundary evidence                                              |
| [Architecture](docs/architecture.md)                             | Contract design, module structure, repository layout                                                          |
| [Hackathon entries](docs/hackathons/README.md)                   | Index of hackathon and program entries and which docs belong to each                                          |
| [CROO Integration](docs/croo-integration.md)                     | CAP adapter, Agent Store listing, provider/requester usage                                                    |
| [OKX.AI Integration](docs/okx-ai.md)                             | ASP strategy, services, demo plan, and submission checklist                                                   |
| [Proofs](docs/proofs.md)                                         | Hackathon submissions, demo videos, on-chain deployment evidence                                              |
| [Attestation integrations](docs/attestation-integrations.md)     | Self Protocol and EAS provenance, privacy boundaries, and rollout                                             |
| [Zcash shielded credentials](docs/zcash-shielded-credentials.md) | Additive primitive: shielded credential presentation, costs, risks, and architecture                          |
| [ZK reputation evidence](docs/zk-reputation-evidence.md)         | Research note: private, ZK-proven counterparty history as a second evidence mode — **not built, not claimed** |
| [Monorepo structure](MONOREPO_STRUCTURE.md)                      | Package layout, dependency graph, ChainAdapter interface, adding a new chain                                  |
| [API Reference](docs/api.md)                                     | Service schemas, input/output examples, capability names, chains                                              |
| [Archive](docs/archive/)                                         | Completed hackathon submissions + unpublished drafts                                                          |
| [Trust Steward Agent](docs/trust-steward-agent.md)               | The autonomous loop, 0G integration, build phases                                                             |
| [Security](docs/security.md)                                     | Non-custodial design, EIP-712 replay protection                                                               |
| [Setup](docs/setup.md)                                           | From-scratch install, env vars, 0G wallet, Casper wallet, x402 server, deploy, verify                         |
| [SKILL.md](SKILL.md)                                             | Director entry point for AI agents                                                                            |
| [References](references/)                                        | Per-skill command specs (issue, verify, revoke, rotate, hash, sign, composability)                            |

## License

MIT — see [LICENSE](./LICENSE).

## Links

- **Web app:** [ligis.vercel.app](https://ligis.vercel.app) (live, chain-aware)
- **GitHub:** [github.com/sneldao/ligis](https://github.com/sneldao/ligis)
