# Pharos Track 1 — funding email + final form drafts

> STATUS: **SUBMITTED 2026-12-16.** The final form was filed with the owner's
> explicit go-ahead (Google Forms confirmation: “Your response has been
> recorded.”; citing commit `394cd81622be37a54e61641acb4bd1672776d5c2`).
> Do not re-submit. This file is kept as the exact record of what was sent.
>
> UPDATE 2026-12-14: Pharos approved the payer (commit `9b4955f`) and locked
> 205 PROS; no payer allowlist required. A real sponsored `0x53` transaction
> landed (`0xf45547…5c9c`, block 34619299, sender delta 0) — the Track 1
> funding email is satisfied, and the form draft below now cites it.

- Pack: `cohort_118`
- Track 1 deadline (funding/allowlist email): 2026-12-16 23:59 UTC+8
- Final submission deadline: 2026-12-19 23:59 UTC+8
- Final form: https://forms.gle/MZh3wVj4VYKg8qb36
- Contact for pack verification: Telegram `@code_pharos`

## 1. Email draft (Track 1 funding / allowlist)

**To:** Code Cao (reply to the cohort_118 email) · optional Telegram ping
`@code_pharos` with pack ID `cohort_118`

**Subject:** Track 1 funding: LigisSponsor willPay policy (cohort_118)

**Body:**

> Hi Code,
>
> Track 1 (Custom willPay Policy Contract) for pack cohort_118 is deployed on
> Pharos Atlantic (chain 688689):
>
> - LigisSponsor: `0xa0AE63AA1528ED4d604a0997B1ff629f99Fa9855`
> - Deploy tx: `0xacb4e866190700804a8517856201e0f60481af45aab1c75888f2f08a43722499`
> - Deployer: `0xd21a4c7ab1a52a2Ab48A6f0271984d5c3D4027Ec`
> - Repo: https://github.com/sneldao/ligis —
>   `packages/contracts-evm/src/LigisSponsor.sol`,
>   `test/LigisSponsor.t.sol` (21 cases), `script/DeployLigisSponsor.s.sol`,
>   `scripts/pharos-gasless-driver.ts`, `SUBMISSION_PROOF.md`,
>   `docs/pharos-evidence/`
>
> The policy implements the real `willPay(PaymentContext)` interface
> (selector `0x1e0cf379`). It approves only a single call to
> `0x8C8bd92385A2945b1C9Dc3e6E33b4b24E09c0983` (`run(uint256)`,
> `0xa444f5e9`), value 0, gas limit ≤ 150,000, sender eligible per a
> `CredentialRegistry.isCapable` snapshot (`syncEligibility`), and a
> per-sender upfront budget reserve of `gasLimit × maxFeePerGas`. `willPay`
> makes no external calls and reads no timestamp/block state; it declines by
> returning `false`, never reverting, and writes only the caller's own budget
> slot.
>
> Evidence so far:
>
> - Step 2 katas passed on Atlantic against the challenge reference payer
>   `0xfa219F1493D5ee63cEbC266327E40F0A299D431B`:
>   C spoof `0x7e2065…c506d` (declined, sender paid), A tamper
>   `0x899be8…4884` (declined, sender paid), B control `0xd97907…e803`
>   (approved, sender delta 0, payer paid), A revert
>   `0x6f258b…7154` (approved, quota charged, sender delta 0), A direct call
>   `0xbe470e…a832` (sender self-paid, no budget touched). Full receipts:
>   `docs/pharos-evidence/challenge-01-isolation.json`,
>   `challenge-02-ledger-forensics.json`, `b-control.json`.
> - Our payer (`LigisSponsor`) now reads the live GO decision on-chain:
>   issued `kyc.basic` to sender `0xb7207d…63E3` (`0xa42bb7…8585`), set the
>   vault cap to 10 gwei (`0xd1cc93…a5e9`), synced eligibility
>   (`0xa98cc6…3423`), and granted a 0.01 PROS budget (`0xe85357…0bd6`).
>   `checkPayment` returns `Approved` (reserve 0.0006 PROS) and
>   `GasLimitTooHigh` / `WrongTarget` / `NotEligible` on the boundaries.
>   Receipts: `docs/pharos-evidence/go-leg.json`,
>   `gasless-driver-go.lastrun.json`.
>
> Request: please allowlist `0xa0AE63AA1528ED4d604a0997B1ff629f99Fa9855` as a
> payer on Atlantic and fund/lock its SponsorRegistry vault to the ~200 PROS
> water level at the 10 gwei cap already set (anyone can call
> `lockFor(0xa0AE63AA1528ED4d604a0997B1ff629f99Fa9855)`; the contract also
> exposes `setVaultMaxGasPrice` + `fundAndLock`). The vault is the only
> missing piece: once it is above water and the payer is allowlisted we will
> submit a real sponsored `run(uint256)` transaction, archive the receipt,
> and include it in the final submission by 19 Dec.
>
> Pack ID: cohort_118. Happy to answer anything or hop on Telegram.
>
> Thanks,
> papa / ligis — papaandthejimjams@gmail.com · Telegram papajams

## 2. Final form answers (draft)

**Track:** Custom willPay Policy Contract

**Project name:** LigisSponsor — credential-gated quota guard for `0x53`
sponsored transactions

**One-line summary:** A `willPay` policy that sponsors exactly one allowlisted
call for credentialed senders under a per-sender upfront gas budget.

**What it does (3 sentences):** `LigisSponsor` implements the real
`willPay(PaymentContext)` interface for 8-field type-`0x53` transactions. It
approves only a single zero-value call to the allowed target and selector,
within a 150,000 gas cap, for senders whose `CredentialRegistry.isCapable`
snapshot was synced, and only while the sender's reserved budget covers
`gasLimit × maxFeePerGas`. Approval debits the reservation up front; declines
return `false` so the sender pays; a target revert keeps the quota charged.

**Contract address:** `0xa0AE63AA1528ED4d604a0997B1ff629f99Fa9855`

**Deploy tx:** `0xacb4e866190700804a8517856201e0f60481af45aab1c75888f2f08a43722499`

**Chain:** Pharos Atlantic Testnet, 688689

**Repo / commit:** https://github.com/sneldao/ligis @ `394cd81622be37a54e61641acb4bd1672776d5c2`

**Files:**
`packages/contracts-evm/src/LigisSponsor.sol`,
`test/LigisSponsor.t.sol`, `script/DeployLigisSponsor.s.sol`,
`scripts/pharos-gasless-driver.ts`, `docs/pharos-evidence/`,
`docs/pharos-gasless.md`, `SUBMISSION_PROOF.md`.

**Boundary evidence:**

- C spoof (zero quota) declined, sender paid:
  `0x7e20655947d8021b365e2cee79f1a136113cbafb665c4700d41df046924c506d`
- A envelope tamper declined, sender paid:
  `0x899be8112fee8d51341935a2ce090e5697a1b3a6bc67b4a37ac80a5d33554884`
- A approved + target revert, quota charged, sender delta 0:
  `0x6f258b712dc194373d7bb6013e21e4301a8c662a80a92a1a54866ff042d47154`
- A direct `willPay` outside a `0x53` frame, self-paid:
  `0xbe470e6cda926b589c7ae35da637f28c25008b417fb89ad03bc0e833eaa9a832`
- Live GO decision on our payer: credential issue
  `0xa42bb7c6e7bf5a0a5581ba81a2fac01f7d94a99e2f5821e105e1b4dedf078585`,
  vault cap
  `0xd1cc930830121c55d7499e236071fc082ef44736ff1cdf68e7f953744780a5e9`,
  eligibility sync
  `0xa98cc6298eb2ad5c30a0872db5368507d987c00f7c8f12947dd91c4390a43423`,
  budget grant
  `0xe85357fa4f0f32336ee0a34d41f469ec6f1205ab17bf56859c4b8ce8695d0bd6`;
  `checkPayment` baseline `Approved`, boundaries
  `GasLimitTooHigh` / `WrongTarget` / `NotEligible`
  (`docs/pharos-evidence/go-leg.json`).

**Account B control:** `0xd97907f106ddb6985f78df54e5812457573cc0c3aebd03333330ee76551be803`
(status 1, sender balance delta 0, payer paid 34,266,000,000,000 wei; B quota
0.01 → 0.00946523 PROS).

**Live sponsored transaction (our payer):**
`0xf45547daf8156f28ddfbb1b632d4a8916543bbaf03842a7bf937edaf40745c9c`
(type `0x53`, block 34619299, status success; sender
`0xa7b439…d83d` balance delta 0; budget charged exactly 0.0002 PROS;
vault 205.0 → 204.999963356 PROS; receipt
`docs/pharos-evidence/sponsored-leg.json`).

**Reproducer:**

```bash
bash scripts/forge.sh test --match-contract LigisSponsor -vvv   # 21 pass
bash scripts/forge.sh test                                      # 86 pass
node_modules/.bin/tsx scripts/pharos-gasless-driver.ts
LIGIS_SPONSOR_ADDRESS=0xa0AE63AA1528ED4d604a0997B1ff629f99Fa9855 \
  node_modules/.bin/tsx scripts/pharos-gasless-driver.ts
```

**AI disclosure:** Built with AI coding assistance, submitted as our own
work.

**License / consent:** MIT (repo); artifact available under CC0 on request;
consent to publish code and tx hashes for judging/showcase.

## 3. Pre-send checklist

- [ ] Owner approves email text and recipient.
- [x] Owner approves form answers and the commit hash to cite
      (“looks good! submit it”, 2026-12-16).
- [ ] Confirm no keys or `.env` content in the repo/artifacts (scan done:
      3 pack keys checked, 0 matches; gitleaks on delta: no leaks).
- [x] Issue `kyc.basic`, sync eligibility, and grant budget on Atlantic
      (done 2026-12-13; `docs/pharos-evidence/go-leg.json`).
- [x] Payer approved by Pharos (2026-12-14); vault locked 205 PROS; no
      allowlist required.
- [x] Real sponsored `0x53` transaction submitted and captured:
      `0xf45547…5c9c`, sender delta 0 (`docs/pharos-evidence/sponsored-leg.json`).
- [x] Update `SUBMISSION_PROOF.md` + evidence with the sponsored receipt,
      then submit at the form URL before 2026-12-19 23:59 UTC+8
      (submitted 2026-12-16; confirmation: “Your response has been recorded.”).

## 4. Known gaps to state honestly

- The required Step 2 katas were run against the challenge's reference payer
  (`ChallengeSponsor`), not our contract; our contract has its own deploy,
  live GO decision, live STOP boundaries, and a live sponsored `0x53` leg.
- ~~Our payer's GO decision is live; a real sponsored transaction still needs
  the allowlist and vault water level~~ Resolved 2026-12-14: no allowlist
  needed; 205 PROS locked; sponsored tx `0xf45547…5c9c` landed.
- Earlier `0x413f9869E3830b9D930F9876907c25c63e3084C9` was a `sponsorCheck`
  preview, superseded by the v2 `willPay` contract; the docs no longer cite
  it as evidence.
