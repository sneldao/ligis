# Build Gasless on Pharos — SUBMISSION_PROOF.md

> Tag: `BUILD-GASLESS`
> Team: papa / ligis · papaandthejimjams@gmail.com · Discord/Telegram: papajams
> Repo: https://github.com/sneldao/ligis
> Track: **Custom willPay Policy Contract**
> Submitted: **2026-12-16** via the challenge Google Form (deadline
> 2026-12-19 23:59 UTC+8), citing the commit in [Commit](#commit) below.
> Confirmation: “Your response has been recorded.” Do not re-submit.

## What we built (2–3 sentences)

`LigisSponsor` (`packages/contracts-evm/src/LigisSponsor.sol`) is a credential-gated sponsor for Pharos type-`0x53` transactions: it implements `willPay(PaymentContext)` for the real 8-field context, allows exactly one call to an allowlisted target/selector, caps gas, requires a synced `CredentialRegistry.isCapable` snapshot, and reserves each sender's gas budget up front. `checkPayment` previews the same decision read-only. A gate driver (`scripts/pharos-gasless-driver.ts`) validates the envelope offline and rehearses the decision matrix against the live Atlantic deployment.

## Live deployment (Pharos Atlantic Testnet, chain ID 688689)

- RPC: `https://atlantic.dplabs-internal.com`
- Explorer: `https://atlantic.pharosscan.xyz/tx/<hash>`
- `PharosAgentID`: `0xbd163Be6882CF6DE54bA10d726F4f619Bdc28a89` (pre-existing, untouched)
- `CredentialRegistry`: `0x9E6eC93200E185c11423eb3A5150449D49d3473A` (pre-existing, untouched)
- `LigisSponsor` (v2, `willPay`): `0xa0AE63AA1528ED4d604a0997B1ff629f99Fa9855`
- Deploy tx: `0xacb4e866190700804a8517856201e0f60481af45aab1c75888f2f08a43722499`
- Deployer: `0xd21a4c7ab1a52a2Ab48A6f0271984d5c3D4027Ec`
- Constructor args: vault `0x6971878D08a820dCd2ac83a879752788aDE4F6C5`, credentials above, target `0x8C8bd92385A2945b1C9Dc3e6E33b4b24E09c0983` (`run(uint256)` = `0xa444f5e9`), max gas `150000`, required capability `0x71389c3c607929c3bacb18fee6a304d8e2f68a55746507b46d1b9529064596d5` (`keccak256("kyc.basic")`)

## On-chain proof (all hashes verifiable on atlantic.pharosscan.xyz)

### Required boundary katas — reference payer `ChallengeSponsor` `0xfa219F1493D5ee63cEbC266327E40F0A299D431B`

| #   | Evidence                                                                                                                                       | Tx                                                                   |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| 1   | **Sender isolation** — C (zero quota) spoof declined; tx included status 0, sponsor quota untouched, **sender paid 29,120,000,000,000 wei**    | `0x7e20655947d8021b365e2cee79f1a136113cbafb665c4700d41df046924c506d` |
| 2   | **Envelope tamper** — A wrong-call attempt declined; status 0, **sender paid 27,399,000,000,000 wei**                                          | `0x899be8112fee8d51341935a2ce090e5697a1b3a6bc67b4a37ac80a5d33554884` |
| 3   | **Account B control** — clean approved call; status 1, **sender delta 0**, payer paid 34,266,000,000,000 wei; B quota 0.01 → 0.00946523 PROS   | `0xd97907f106ddb6985f78df54e5812457573cc0c3aebd03333330ee76551be803` |
| 4   | **Revert still charges quota** — A approved, target call reverts; type `0x53`, status 0, sender delta 0, **0.0015 PROS reserved and charged**  | `0x6f258b712dc194373d7bb6013e21e4301a8c662a80a92a1a54866ff042d47154` |
| 5   | **Direct call is self-paid** — A calls `willPay` outside a `0x53` frame; type `0x2`, **sender paid 29,950,000,000,000 wei**, no budget touched | `0xbe470e6cda926b589c7ae35da637f28c25008b417fb89ad03bc0e833eaa9a832` |

Quota after both katas: A 0.02 → 0.0185 PROS; B 0.01 → 0.00946523 PROS; C 0.
Full receipts: `docs/pharos-evidence/challenge-01-isolation.json`,
`challenge-02-ledger-forensics.json`, `b-control.json`.

### Our payer — live GO decision and boundaries

Issued `kyc.basic` to demo sender
`0xb7207dF6c08188b7D228dD655b00a40ECEFf63E3`
(`0xa42bb7c6e7bf5a0a5581ba81a2fac01f7d94a99e2f5821e105e1b4dedf078585`),
capped the vault at 10 gwei
(`0xd1cc930830121c55d7499e236071fc082ef44736ff1cdf68e7f953744780a5e9`),
synced eligibility
(`0xa98cc6298eb2ad5c30a0872db5368507d987c00f7c8f12947dd91c4390a43423`),
and granted a 0.01 PROS budget
(`0xe85357fa4f0f32336ee0a34d41f469ec6f1205ab17bf56859c4b8ce8695d0bd6`).

With `LIGIS_SPONSOR_SENDER` set, the driver exits 0 and reads **`Approved`**
on the baseline (reserve 0.0006 PROS, remaining 0.01 PROS), then
`GasLimitTooHigh` (gas limit 150,001), `WrongTarget` (`0x…dEaD`), and
`NotEligible` (`0x…0001`). Receipts:
`docs/pharos-evidence/go-leg.json`,
`gasless-driver-go.lastrun.{json,txt}`. The earlier uncredentialed boundary
run remains at `gasless-driver-live.lastrun.{json,txt}`.

This is the on-chain GO decision, not yet a sponsored transaction. The
sponsored leg landed separately on 2026-12-14: Pharos approved the payer
(commit `9b4955f`) and locked 205 PROS; there is no protocol-side payer
allowlist. The driver then broadcast a real `0x53` call paid by our payer:
tx `0xf45547daf8156f28ddfbb1b632d4a8916543bbaf03842a7bf937edaf40745c9c`
(block 34619299, status success): type `0x53`, sender
`0xa7b439…d83d` balance delta 0, budget charged exactly 0.0002 PROS
(0.01 → 0.0098), vault 205.0 → 204.999963356 PROS. Receipt:
`docs/pharos-evidence/sponsored-leg.json` (raw envelope included).

Further boundaries are covered by 21 Foundry tests: paused, sender mismatch,
wrong chain, multi-call, non-zero value, wrong selector, zero/insufficient
budget, second reservation, exhausted budget, grant-once, top-up/revoke,
permissionless eligibility sync, pause/resume semantics, and access control.

## Reproducer

```bash
# 21 LigisSponsor tests + full suite 86/86
bash scripts/forge.sh test --match-contract LigisSponsor -vvv
bash scripts/forge.sh test

# Offline 8-field PaymentContext + selector 0x1e0cf379
node_modules/.bin/tsx scripts/pharos-gasless-driver.ts

# Live read-only boundary matrix
LIGIS_SPONSOR_ADDRESS=0xa0AE63AA1528ED4d604a0997B1ff629f99Fa9855 \
node_modules/.bin/tsx scripts/pharos-gasless-driver.ts

# Live GO leg (after the sender holds a synced credential and budget)
LIGIS_SPONSOR_ADDRESS=0xa0AE63AA1528ED4d604a0997B1ff629f99Fa9855 \
LIGIS_SPONSOR_SENDER=0xb7207dF6c08188b7D228dD655b00a40ECEFf63E3 \
node_modules/.bin/tsx scripts/pharos-gasless-driver.ts
```

Deploy script (existing `Deploy.s.sol` untouched):
`script/DeployLigisSponsor.s.sol`. Fresh-account reproduction:
`packages/contracts-evm/README.md`; protocol notes:
`docs/pharos-gasless.md`.

## Confirmations

- Repo contains zero private keys or `.env` files (keys live in `.env.d/`,
  gitignored, never committed). Evidence artifacts contain only public
  addresses, tx hashes, and on-chain receipts.
- If accepted, Pharos may merge this code into PharosNetwork/examples with
  credit.
- License: `LigisSponsor.sol` MIT (repo license); submission artifact
  available under CC0 on request.
- AI disclosure: built with AI coding assistance, submitted as our own work.
- Novelty vs reuse: sponsor contract, tests, driver, and deploy script are
  new for this challenge; `PharosAgentID` / `CredentialRegistry` / adapter are
  pre-existing upstream libraries, untouched.
- The required katas were run against the challenge's reference payer
  (`ChallengeSponsor`) exactly as the Step 2 guide specifies; our own
  `LigisSponsor` is the Track 1 deliverable and has its own deploy, live GO
  decision, and live STOP boundaries.

## Commit

https://github.com/sneldao/ligis @ `394cd81622be37a54e61641acb4bd1672776d5c2`
(the commit immediately prior to this citation). Work developed on top of
`e7c3474`; the Build Gasless delta is this file, `docs/pharos-gasless.md`,
`docs/pharos-evidence/`, `LigisSponsor.sol`, `LigisSponsor.t.sol`, the
driver, `DeployLigisSponsor.s.sol`, `packages/contracts-evm/README.md`, and
`assets/networks.json`.
