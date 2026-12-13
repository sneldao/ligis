# @ligis/contracts-evm

Solidity contracts for Ligis — Pharos and any EVM-compatible chain.

## Contracts (`src/`)

| Contract                 | Role                                                                                      | Touch?                            |
| ------------------------ | ----------------------------------------------------------------------------------------- | --------------------------------- |
| `PharosAgentID.sol`      | Soulbound agent identity (ERC-721, `mintSelf`/`rotate`/`revoke`)                          | Deployed — do not modify          |
| `CredentialRegistry.sol` | EIP-712 verifiable credentials, `isCapable` reads                                         | Deployed — do not modify          |
| `LigisSponsor.sol`       | **Build Gasless entry:** type-`0x53` `willPay` quota guard gated by a on-chain credential | New — extend here                 |
| `PasskeyIssuer.sol`      | ERC-1271 contract issuer (Monad P256)                                                     | Deployed on Monad — do not modify |

Live Atlantic deployment (`assets/networks.json` → `atlantic-testnet`, chain ID
**688689**, RPC `https://atlantic.dplabs-internal.com`, explorer
`https://atlantic.pharosscan.xyz`):

- `PharosAgentID` `0xbd163Be6882CF6DE54bA10d726F4f619Bdc28a89`
- `CredentialRegistry` `0x9E6eC93200E185c11423eb3A5150449D49d3473A`
- `LigisSponsor` `0xa0AE63AA1528ED4d604a0997B1ff629f99Fa9855`
  (deploy tx `0xacb4e866190700804a8517856201e0f60481af45aab1c75888f2f08a43722499`,
  deployer `0xd21a4c7ab1a52a2Ab48A6f0271984d5c3D4027Ec`)
- Constructor args: vault `SponsorRegistry`
  `0x6971878D08a820dCd2ac83a879752788aDE4F6C5`, credentials above, target
  ReferenceApp `0x8C8bd92385A2945b1C9Dc3e6E33b4b24E09c0983` (`run(uint256)`,
  selector `0xa444f5e9`), `maxGasLimitPerTx` 150000, capability
  `keccak256("kyc.basic")` =
  `0x71389c3c607929c3bacb18fee6a304d8e2f68a55746507b46d1b9529064596d5`.

## How `willPay` works

Pharos sponsored transactions are type `0x53`. The node builds the 8-field
`PaymentContext` from the signed envelope and calls `willPay(ctx)` as the
recovered sender:

```
(uint256 chainId, address sender, uint64 nonce, uint64 gasLimit,
 uint256 maxFeePerGas, uint256 effectivePriorityFeePerGas,
 Call[] calls, bytes payerData)
```

`LigisSponsor` returns `true` only when all of the following hold, and returns
`false` (never reverts) otherwise:

1. `ctx.sender == msg.sender` and `ctx.chainId == block.chainid`;
2. exactly one call, to `allowedTarget`, with zero value and `allowedSelector`;
3. `ctx.gasLimit <= maxGasLimitPerTx`;
4. `eligible[ctx.sender]` is true (snapshot written by `syncEligibility`);
5. `remainingBudgetWei[ctx.sender] >= gasLimit * maxFeePerGas`.

On approval it debits the reservation, emits `Sponsored`, and returns `true`;
if the target call later reverts the quota stays charged (upfront reservation).
Reviewer-safety invariants: `willPay` performs no external calls and reads no
`block.timestamp` / `block.number` / `blockhash`, and writes only the caller's
own budget slot.

`checkPayment(ctx)` is a read-only preview returning
`(Decision decision, uint256 reserveWei, uint256 remainingWei)` with the enum:

```
0 Approved · 1 Paused · 2 SenderMismatch · 3 WrongChain · 4 NotSingleCall
5 WrongTarget · 6 NonZeroValue · 7 WrongSelector · 8 GasLimitTooHigh
9 NotEligible · 10 InsufficientBudget
```

`syncEligibility(account)` is permissionless and re-reads
`CredentialRegistry.isCapable`; a keeper can propagate a revocation in one
transaction. `grantBudget` is once-per-account; `topUp` and `revokeBudget`
are operator calls; pause is operator/owner, resume is owner-only.

## Build Gasless quickstart

```bash
# 1. Contract tests (21 LigisSponsor cases: GO, not-eligible, revoke→sync,
#    paused, sender mismatch, wrong chain, multi-call, wrong target/value/
#    selector, gas cap, zero/insufficient budget, second reserve, exhausted,
#    grant-once, topUp/revoke, preview, permissionless sync, access control)
bash scripts/forge.sh test --match-contract LigisSponsor -vvv

# 2. Gate rehearsal — offline 8-field context + willPay selector (no funds)
node_modules/.bin/tsx scripts/pharos-gasless-driver.ts

# 3. Gate rehearsal — live read-only checkPayment against Atlantic
LIGIS_SPONSOR_ADDRESS=0xa0AE63AA1528ED4d604a0997B1ff629f99Fa9855 \
node_modules/.bin/tsx scripts/pharos-gasless-driver.ts

# 4. Full suite (must stay green)
bash scripts/forge.sh test
```

Expected live decisions on the deployed contract with an uncredentialed
sender: `baseline NotEligible`, `gas-limit-too-high GasLimitTooHigh`,
`wrong-target WrongTarget`, `not-eligible NotEligible` (exit 0; STOP is the
expected answer for boundary cases).

Env keys: `LIGIS_NETWORK` (default `atlantic-testnet`), `LIGIS_RPC_URL` /
`PHAROS_RPC_URL` (RPC override), `PRIVATE_KEY` (only for live writes),
`LIGIS_SPONSOR_ADDRESS`, `LIGIS_SPONSOR_SENDER`, `LIGIS_SPONSOR_CAPABILITY`
(default `kyc.basic`).

Driver exit codes: `0` ok · `2` config · `3` RPC/chain · `4` policy. Receipts
land in `scripts/lastrun/pharos-gasless-driver.lastrun.{json,txt}`; the live
run is archived at `docs/pharos-evidence/`.

## Evidence

`docs/pharos-evidence/` holds the public artifacts for the Build Gasless
submission:

- `challenge-01-isolation.json` — C spoof and A tamper declined (sender pays),
  B control approved (sender pays 0).
- `challenge-02-ledger-forensics.json` — A approved-then-reverted call charges
  quota; direct `willPay` call is paid by the sender; B ledger untouched.
- `b-control.json` — clean unsponsored control transaction.
- `deployment-ligissponsor.json` — v2 deploy manifest.
- `gasless-driver-live.lastrun.{json,txt}` — live boundary read receipt.

## Reproducing with fresh accounts

1. Get pre-activated accounts A (sponsor owner), B (control sender), C (test
   agent) per the challenge instructions. Keys live in `.env.d/` only.
2. Deploy `LigisSponsor` (`script/DeployLigisSponsor.s.sol`, constructor args
   above), then set the vault gas-price cap and fund/lock the vault.
3. Grant budget (`grantBudget`) to the sponsored sender and call
   `syncEligibility` after a valid credential exists; confirm the driver's
   baseline reads `Approved`.
4. Run the driver with `LIGIS_SPONSOR_ADDRESS` set; confirm over-cap and
   wrong-target read STOP while a credentialed, budgeted sender reads GO.
5. Account B control: submit the same target call unsponsored and show the
   sender paying its own fee (see `challenge-01` / `b-control.json`).
