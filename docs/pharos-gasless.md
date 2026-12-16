# Build Gasless on Pharos — protocol notes and build log

> Status: 2026-12-16 — **final submission filed with Pharos** (Google Form,
> ahead of the 2026-12-19 deadline; §6). Supersedes the earlier
> `sponsorCheck` design. The
> `0x53` wire format below is verified against the v0.20.0 starter kit
> (`/tmp/pharos-kit-020`, commit `9e5d8d6`) and the Atlantics node.

## 1. Verified protocol facts

- **Chain:** Pharos Atlantic Testnet, chain ID **688689**
  (`assets/networks.json` → `atlantic-testnet`). RPC
  `https://atlantic.dplabs-internal.com`, explorer
  `https://atlantic.pharosscan.xyz`.
- **Transaction type:** sponsored transactions are **type `0x53`**. The legacy
  `sponsorshipHash` flow is not used.
- **Sponsor interface:** the node calls
  `willPay(PaymentContext)` (selector `0x1e0cf379`) as the recovered sender.
  `PaymentContext` has exactly 8 fields:

  ```
  (uint256 chainId, address sender, uint64 nonce, uint64 gasLimit,
   uint256 maxFeePerGas, uint256 effectivePriorityFeePerGas,
   Call[] calls, bytes payerData)
  Call = (address to, uint256 value, bytes data)
  ```

- **Fee semantics (observed on Atlantic, receipts in `docs/pharos-evidence/`):**
  - a declined sponsor returns `false`; the tx is included with status `0` and
    the **sender pays** (C spoof: 29,120 gas; A tamper: 27,399 gas);
  - an approved sponsor pays when the target call succeeds (B control:
    34,266 gas, sender delta 0), and **quota stays charged when the target
    reverts** (A revert: 150,000 gas reserved, sender delta 0);
  - a direct `willPay` call outside a `0x53` frame is an ordinary tx paid by
    the caller (A direct: type `0x2`, 29,950 gas, sender paid).
- **Reviewer rules for `willPay` policies:** return canonical `true` (32
  bytes), never revert to decline; no `block.timestamp`, `block.number`,
  `blockhash`, or external calls inside `willPay`; write only per-sender
  slots so parallel execution is safe; the registry read belongs in a
  separate sync step; approval charges the reserved worst case even if the
  target reverts.

## 2. Our policy — `LigisSponsor`

`packages/contracts-evm/src/LigisSponsor.sol` implements `ISponsor` and
`checkPayment` (read-only preview). Approval requires:

1. `ctx.sender == msg.sender`, `ctx.chainId == block.chainid`;
2. exactly one call, to `allowedTarget`, zero value, `allowedSelector`;
3. `ctx.gasLimit <= maxGasLimitPerTx`;
4. `eligible[ctx.sender]` (snapshot written by permissionless
   `syncEligibility`, which reads `CredentialRegistry.isCapable`);
5. `remainingBudgetWei[ctx.sender] >= gasLimit * maxFeePerGas`.

On approval it debits the caller's own budget slot and emits `Sponsored`.
Budgets are granted once by the operator (`grantBudget`), topped up/revoked by
the operator, and pause requires operator/owner while resume is owner-only.
`syncEligibility` is permissionless so a keeper can propagate a revocation in
one transaction.

Decision codes (`checkPayment`): `0 Approved · 1 Paused · 2 SenderMismatch ·
3 WrongChain · 4 NotSingleCall · 5 WrongTarget · 6 NonZeroValue ·
7 WrongSelector · 8 GasLimitTooHigh · 9 NotEligible · 10 InsufficientBudget`.

## 3. Deployment (Atlantic, 2026-12-13)

| Item                      | Value                                                                                           |
| ------------------------- | ----------------------------------------------------------------------------------------------- |
| `LigisSponsor`            | `0xa0AE63AA1528ED4d604a0997B1ff629f99Fa9855`                                                    |
| Deploy tx                 | `0xacb4e866190700804a8517856201e0f60481af45aab1c75888f2f08a43722499`                            |
| Deployer                  | `0xd21a4c7ab1a52a2Ab48A6f0271984d5c3D4027Ec`                                                    |
| Vault (`SponsorRegistry`) | `0x6971878D08a820dCd2ac83a879752788aDE4F6C5`                                                    |
| Credentials               | `0x9E6eC93200E185c11423eb3A5150449D49d3473A`                                                    |
| Allowed target            | ReferenceApp `0x8C8bd92385A2945b1C9Dc3e6E33b4b24E09c0983` (`run(uint256)`, `0xa444f5e9`)        |
| Max gas per tx            | `150000`                                                                                        |
| Required capability       | `keccak256("kyc.basic")` = `0x71389c3c607929c3bacb18fee6a304d8e2f68a55746507b46d1b9529064596d5` |

The earlier `0x413f9869E3830b9D930F9876907c25c63e3084C9` deployment is
**superseded**: it exposed `sponsorCheck` rather than the `0x53`
`willPay(PaymentContext)` interface, so the node cannot call it as a payer.
`assets/networks.json` now points `ligisSponsor` at the v2 address.

## 4. Evidence

### 4.1 Required katas — reference payer

Challenges 01 and 02 from the Step 2 guide were run against the challenge's
reference payer `ChallengeSponsor`
`0xfa219F1493D5ee63cEbC266327E40F0A299D431B`, as the guide specifies. Full
receipts: `docs/pharos-evidence/challenge-01-isolation.json`,
`challenge-02-ledger-forensics.json`, `b-control.json`.

Challenge 01 — isolation (all checks passed):

| Case                        | Tx                                                                   | Result                                                         |
| --------------------------- | -------------------------------------------------------------------- | -------------------------------------------------------------- |
| C spoof (zero-quota sender) | `0x7e20655947d8021b365e2cee79f1a136113cbafb665c4700d41df046924c506d` | status 0, sponsor declined, sender paid 29,120,000,000,000 wei |
| A tamper (wrong call)       | `0x899be8112fee8d51341935a2ce090e5697a1b3a6bc67b4a37ac80a5d33554884` | status 0, sponsor declined, sender paid 27,399,000,000,000 wei |
| B control (clean)           | `0xd97907f106ddb6985f78df54e5812457573cc0c3aebd03333330ee76551be803` | status 1, sender delta 0, payer paid 34,266,000,000,000 wei    |

Quota after the kata: A unchanged at 0.02 PROS; B 0.01 → 0.00946523 PROS.

Challenge 02 — ledger forensics (all checks passed):

| Case                          | Tx                                                                   | Result                                                                                    |
| ----------------------------- | -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| A approved, target reverts    | `0x6f258b712dc194373d7bb6013e21e4301a8c662a80a92a1a54866ff042d47154` | type `0x53`, status 0, sponsor approved, sender delta 0, 0.0015 PROS reserved and charged |
| A direct `willPay` (no frame) | `0xbe470e6cda926b589c7ae35da637f28c25008b417fb89ad03bc0e833eaa9a832` | type `0x2`, status 1, sender paid 29,950,000,000,000 wei, no budget touched               |

Quota after the kata: A 0.02 → 0.0185 PROS; B untouched.

### 4.2 Our payer — live boundary reads

`node_modules/.bin/tsx scripts/pharos-gasless-driver.ts` with
`LIGIS_SPONSOR_ADDRESS=0xa0AE63AA1528ED4d604a0997B1ff629f99Fa9855` exits 0
and records:

| Case                                        | `checkPayment` decision |
| ------------------------------------------- | ----------------------- |
| baseline (uncredentialed default sender)    | `NotEligible`           |
| gas limit above 150,000                     | `GasLimitTooHigh`       |
| call to `0x…dEaD` instead of allowed target | `WrongTarget`           |
| sender `0x…0001`                            | `NotEligible`           |

Receipt: `docs/pharos-evidence/gasless-driver-live.lastrun.{json,txt}`.

### 4.3 Our payer — live GO decision (2026-12-13)

Issued `kyc.basic` to demo sender
`0xb7207dF6c08188b7D228dD655b00a40ECEFf63E3`, synced eligibility, capped the
vault at 10 gwei, and granted a 0.01 PROS budget. All four writes succeeded:
credential issue `0xa42bb7…8585`, cap `0xd1cc93…a5e9`, sync `0xa98cc6…3423`,
grant `0xe85357…0bd6`.

The driver run with `LIGIS_SPONSOR_SENDER` set now reads:

| Case                                        | `checkPayment` decision                                   |
| ------------------------------------------- | --------------------------------------------------------- |
| baseline (credentialed, funded sender)      | **`Approved`** (reserve 0.0006 PROS, remaining 0.01 PROS) |
| gas limit above 150,000                     | `GasLimitTooHigh`                                         |
| call to `0x…dEaD` instead of allowed target | `WrongTarget`                                             |
| sender `0x…0001`                            | `NotEligible`                                             |

Receipts: `docs/pharos-evidence/go-leg.json` and
`gasless-driver-go.lastrun.{json,txt}`. This is the on-chain GO decision, not
a sponsored transaction — _as of 2026-12-13_: the vault was capped at 10 gwei
but held a zero locked balance. Resolved 2026-12-14 in §4.4 below (Pharos
locked 205 PROS; no allowlist needed).

### 4.4 Our payer — live sponsored `0x53` transaction (2026-12-14)

Pharos reviewed and approved the payer (commit `9b4955f`) and locked 205 PROS
into the SponsorRegistry vault (`0x2ce152…1542`, block 34598828). There is no
protocol-side payer allowlist: locking above the water level plus the 10 gwei
`maxGasPrice` cap activates the payer. The driver then broadcast a real
sponsored call:

| Field              | Value                                                               |
| ------------------ | ------------------------------------------------------------------- |
| Tx                 | `0xf45547…5c9c`, status success, block 34619299                     |
| Type               | `0x53`                                                              |
| Payer              | `0xa0AE63AA1528ED4d604a0997B1ff629f99Fa9855`, vault `0x697187…F6C5` |
| Target / selector  | `0x8C8bd…0983` / `run(uint256)` `0xa444f5e9`, arg 1                 |
| Sender             | `0xa7b439…d83d`, delta **0 wei** (19.79 PROS before and after)      |
| Budget charge      | `0.0002 PROS` upfront reserve, charged exactly (0.01 → 0.0098)      |
| Vault locked       | 205.0 → 204.999963356 PROS                                          |
| Tx cap / gas limit | maxFeePerGas 2 gwei (≤ 10 gwei cap), gas limit 100,000              |

Receipt: `docs/pharos-evidence/sponsored-leg.json` (includes the raw
`0x53` envelope). This completes the Track 1 paid-traffic evidence: a
credentialed sender's call is paid by LigisSponsor with zero sender cost.

## 5. Reproduce

```bash
# 21 LigisSponsor tests; full Foundry suite 86/86
bash scripts/forge.sh test --match-contract LigisSponsor -vvv
bash scripts/forge.sh test

# Offline 8-field context + selector check
node_modules/.bin/tsx scripts/pharos-gasless-driver.ts

# Live read-only boundary matrix
LIGIS_SPONSOR_ADDRESS=0xa0AE63AA1528ED4d604a0997B1ff629f99Fa9855 \
node_modules/.bin/tsx scripts/pharos-gasless-driver.ts

# Deploy (defaults target the live Atlantic contracts)
bash scripts/forge.sh script script/DeployLigisSponsor.s.sol \
  --rpc-url https://atlantic.dplabs-internal.com --broadcast
```

## 6. Open items

- ~~Fund/lock the SponsorRegistry vault and submit a real sponsored
  `run(uint256)` call~~ **Done 2026-12-14**: Pharos locked 205 PROS, no
  protocol allowlist needed; sponsored tx `0xf45547…5c9c` succeeded with
  sender delta 0 (§4.4). Keep the vault active until judging concludes;
  afterwards exit and return remaining PROS to the Event Treasury
  `0xAD03fE9B8b61a5b8a840F092E993370e214cEC6B`.
- Track 1 funding request **approved 2026-12-14** (Code Cao); original email
  due 2026-12-16 is satisfied.
- Final submission form due **2026-12-19 23:59 UTC+8**:
  https://forms.gle/MZh3wVj4VYKg8qb36. **Submitted 2026-12-16** (Google Forms
  confirmation: “Your response has been recorded.”), citing repo commit
  `394cd81622be37a54e61641acb4bd1672776d5c2`.
- Keys live in `.env.d/` (gitignored, mode 600) only; all artifacts here use
  public addresses and tx hashes.
