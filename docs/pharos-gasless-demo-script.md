# Build Gasless — demo video script + storyboard (for submission extra + socials)

> Tag: `BUILD-GASLESS` · Team papa / ligis · Chain: Pharos Atlantic 688689
> Full cut: ~90s. Social cuts: 30s (gasless onboarding) + 15s (Account B
> control fee math).
> Never show private keys, `.env.d/` contents, or signing popups with keys.
> Explorer + terminal only.

## Shot list

### Shot 1 — Hook (0–10s)

- **Visual:** terminal running the gate driver; highlight
  `checkPayment[gas-limit-too-high] GasLimitTooHigh` and
  `checkPayment[wrong-target] WrongTarget`; wipe to the explorer page of
  `LigisSponsor` `0xa0AE63AA1528ED4d604a0997B1ff629f99Fa9855`.
- **VO:** "Agents shouldn't need gas to onboard. We built a `willPay` policy
  so sponsors can cover fees without getting drained."
- **Overlay:** `LigisSponsor — one call · gas cap · credential gate ·
per-sender reserve`.

### Shot 2 — Policy path, GO preview (10–40s)

- **Visual:** show the 8-field `PaymentContext` and selector `0x1e0cf379`;
  read `allowedTarget`, `allowedSelector`, `maxGasLimitPerTx`,
  `requiredCapability`; `checkPayment[baseline]` decision.
- **VO:** "The node hands us the real 8-field context. We check exactly one
  call, the allowed target and selector, the gas cap, the sender's synced
  credential, and its reserved budget. No timestamp, no external calls inside
  `willPay`."
- **Overlay:** `8 fields · 0x53 · selector 0x1e0cf379 · approve or decline
with false`.

### Shot 3 — STOP boundaries (40–65s)

- **Visual:** three fast terminal cuts: `GasLimitTooHigh` (150,001 gas),
  `WrongTarget` (`0x…dEaD`), `NotEligible` (uncredentialed sender); then the
  21-test Foundry summary line.
- **VO:** "Over the gas cap, wrong target, or no credential: STOP. The policy
  declines and the sender pays — the sponsor is untouched."
- **Overlay:** `21 Foundry tests · declines return false, never revert`.

### Shot 4 — Account B control, fee math (65–80s)

- **Visual:** split screen — left: approved `0x53` call, sender balance
  unchanged, payer paid; right: B self-paid direct call. Cite the recorded
  katas: B control `0xd97907…e803` (sender delta 0, payer paid
  34,266,000,000,000 wei) vs A direct `0xbe470e…a832` (sender paid
  29,950,000,000,000 wei).
- **VO:** "Same target, unsponsored: the sender pays its own fee. That's the
  control that proves the sponsor actually sponsored."
- **Overlay:** `34,266 × 1 gwei = 34,266,000,000,000 wei · sender Δ 0`.

### Shot 5 — End card (80–90s)

- **Visual:** repo URL, `SUBMISSION_PROOF.md`, explorer links scrolling;
  `BUILD-GASLESS` tag.
- **VO:** "LigisSponsor — a reusable credential-gated quota policy for
  gasless onboarding on Pharos. Links below."
- **Overlay:** `github.com/sneldao/ligis · SUBMISSION_PROOF.md ·
atlantic.pharosscan.xyz`.

## Recording notes

- 1080p terminal (font 16+, high contrast), hide prompt hostname;
  `export PS1="$ "` before recording.
- Film explorer at 125% zoom; hover each tx hash long enough to read.
- Record the driver with `LIGIS_SPONSOR_ADDRESS` set; keep one continuous
  take per shot, edit cuts between.
- Social 30s = shots 1+3+5. Social 15s = shot 4 only with the fee-math
  overlay.

## Status

- Script updated 2026-12-13 for the v2 `willPay` contract. Track 1 activation
  resolved 2026-12-14: Pharos locked 205 PROS, no payer allowlist was required,
  and the live sponsored `0x53` transaction landed (`0xf45547…5c9c`, sender
  delta 0). Filming can now show the complete funded path; update the end-card
  links to cite `docs/pharos-evidence/sponsored-leg.json` alongside the kata
  receipts.
