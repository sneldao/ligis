# Personal agents — `@ligis/notte-rail`

Trusted Completion rail for household/personal chores: pay bills, cancel
subscriptions, dispute charges — where finishing the task is not the same as
doing it safely.

## Package

`packages/notte-rail` — zero third-party runtime deps, depends only on
`@ligis/procurement`. Node 20+ built-ins only (`fetch`, `node:crypto`,
`node:fs`), so the modules also run inside Smol Cloud Alpine microVMs with no
`npm ci`.

- `notte-client.ts` — REST client for `api.notte.cc` (sessions, page
  execute/observe/scrape/check, profiles, embed viewer URLs).
- `notte-rail.ts` — `NotteBrowserRail implements PayoutRail`. Pays through a
  portal in a real cloud browser, then independently verifies the
  confirmation page via `check()`. Unverified confirmation throws a
  non-definite `RailError` (`confirmation_unverified`, 502) so the executor
  marks the attempt `UNKNOWN` and refuses blind retry. Sessions always stop
  in `finally`. Evidence (`sessionId`, `viewerUrl`, `embedUrl`,
  `confirmationProbability`) via `getTransferEvidence`.
- `primitive.ts` — `PrimitiveEmailChannel`: `REVIEW`/`STOP`/`GO` decision
  emails and inbound webhook parsing (`APPROVE <decisionId>` replies and
  invoice emails). Dry-runs unless API key + from email are set; never send
  outbound unless `PRIMITIVE_TEST_TO` is explicitly set.
- `smol-cloud.ts` — `SmolCloudRunner`: ephemeral `node:22-alpine` microVMs
  on `api.smolmachines.com`. `runIsolatedProposal` uploads a self-contained
  extractor, runs it with ZERO credentials inside the VM, proves isolation
  via `envKeysSeen`, and deletes the machine in `finally`.
- `otlp.ts` / `traceroot.ts` — hand-rolled OTLP protobuf encoder +
  `TraceRootClient` (in-memory spans + `POST /api/v1/public/traces` flush,
  list/fetch readback).
- `learner.ts` — `NebiusClient` (OpenAI-compatible, Nebius Token Factory
  only — **never `OPENAI_API_KEY`**), `LessonStore`, `learnFromTrace`
  (LLM lesson synthesis with deterministic fallback).
- `chore-guard.ts` — `StandingRules` for non-payment chores:
  cancel-subscription (household usage within 30 days → STOP
  `active-household-member`) and dispute-charge (receipt match within 1% →
  STOP `legitimate-receipt-matched`).
- `eval-suite.ts` — the exact 10-scenario Trusted Completion benchmark
  (`SCENARIOS`, `runBenchmark`) and `runTraceRefinementDemo`
  (Run 1 → trace → learn → Run 2).

## Env

`.env.d/personal-agents.env` (gitignored): `NOTTE_API_KEY`,
`SMOL_CLOUD_TOKEN`, `TRACEROOT_API_KEY`, `TRACEROOT_HOST_URL`,
`PRIMITIVE_API_KEY`, `PRIMITIVE_DOMAIN`, `PRIMITIVE_FROM_EMAIL`,
`PRIMITIVE_TEST_TO` (optional), `OPENAI_COMPAT_API_KEY`,
`OPENAI_COMPAT_BASE_URL` (default `https://api.tokenfactory.nebius.com/v1`),
`OPENAI_COMPAT_MODEL` (default `Qwen/Qwen3-30B-A3B-Instruct-2507`).

## Commands

```bash
pnpm run demo:personal-agents          # offline fixture, zero spend
pnpm run demo:personal-agents -- --live  # conservative 5-provider pass
```

Offline asserts `ligis.trustedCompletion === 1.0`,
`ligis > baseline`, and Run 2 improving over Run 1. Transcript:
`scripts/lastrun/personal-agents-demo.lastrun.txt`.

`--live` makes exactly: 1 Smol microVM (created + deleted), 1 Notte session
(parabank sandbox, stopped in `finally`), 1 Nebius chat call, 1 Primitive
`GET /v1/domains` + dry-run mail (real send only with `PRIMITIVE_TEST_TO`),
1 TraceRoot OTLP flush + readback.

## OpenAI credit conservation

All LLM calls go through Nebius Token Factory (`OPENAI_COMPAT_*`). Do not
wire `OPENAI_API_KEY` anywhere in this workstream; `NebiusClient` only reads
`OPENAI_COMPAT_API_KEY` / `NEBIUS_API_KEY`.
