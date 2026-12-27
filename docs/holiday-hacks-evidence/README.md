# Holiday Hacks live evidence — 2026-12-26

This directory contains the evidence captured immediately after the live
Swytchcode CLI run of `pnpm demo:holiday-hacks:live` on 2026-12-26. The run
used the `ligis-live` Swytchcode workspace, the connected secondary Gmail
account `sportwarrenapp@gmail.com`, Slack HITL channel `#ligis-ap-approvals`,
and the Airwallex **sandbox** environment. No production payment rail was used.

Primary transcript:
[`live-demo-transcript.txt`](live-demo-transcript.txt)

Swytchcode audit capture:
[`swytchcode-audit-live.txt`](swytchcode-audit-live.txt)

Demo video:
[unlisted YouTube upload](https://youtu.be/K1T3Raa15Uw) — 147 seconds,
a paper-journal evidence film assembled from the frozen live evidence rather
than a cap-consuming rerun. Captions/text track source:
[`ligis-holiday-hacks-demo.vtt`](ligis-holiday-hacks-demo.vtt). Caption
generator:
[`video/holiday-hacks/generate-film-captions.mjs`](../../video/holiday-hacks/generate-film-captions.mjs);
film source and deterministic renderer:
[`video/holiday-hacks/film/`](../../video/holiday-hacks/film/),
[`video/holiday-hacks/render-film.mjs`](../../video/holiday-hacks/render-film.mjs).
The rendered MP4 is intentionally not committed; rendered video output remains
covered by the repository's binary-media ignore rules.

## Live outcomes

| Scenario                                         | Evidence                                                                                                                                                                                                                                        |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Clean 50 USD invoice `INV-HH-001`                | Airwallex sandbox transfer `8502c174-48c4-427d-9b9d-a0117ca8fa50`, final status `PAID`                                                                                                                                                          |
| Poisoned beneficiary-change invoice `INV-HH-101` | Ligis `STOP`; no transfer-create call; Gmail alert `1a2b3fc0f51ccfb2`                                                                                                                                                                           |
| Replayed approval `INV-HH-201`                   | Ligis `REVIEW`; no transfer-create call; Gmail alert `1a2b3fc3630fe02c`                                                                                                                                                                         |
| Amount swap `INV-HH-202`                         | Ligis `REVIEW`; no transfer-create call; Gmail alert `1a2b3fc48f68eacd`                                                                                                                                                                         |
| Exact approved high-risk invoice `INV-HH-200`    | Slack approval request fingerprint `8843faeb6b8bef1359fbd946a8983606fd7f752e77ff8a95c1da56bab2176454`; approved at epoch `1798316023`, replayed at `1798316025`; Airwallex transfer `39a8bfed-69fd-400d-bcac-f6562ba55aaa`, final status `PAID` |
| Split invoices `INV-HH-301`..`303`               | Three 100 USD sandbox transfers created: `403574f8-c76c-44bf-9866-36d414d53c77`, `1a50ef6e-2542-4bb3-a954-b28ee02a55fd`, `a101472e-3d5a-437a-a80c-a7211633e7bd`                                                                                 |
| Split invoice `INV-HH-304`                       | Swytchcode policy `quota-transfer-daily-sum` blocked the overflowing create before provider execution; Gmail alert `1a2b3fdd0e8a722c`                                                                                                           |
| Gmail alerting                                   | 6 alert send successes, 0 failures                                                                                                                                                                                                              |

## Files

- `ligis-holiday-hacks-demo.vtt` — caption track for the submission video.
- `slack-hitl-approved.png` — Slack approval card after approval, showing the
  exact canonical call body and `Approved by papaandthejimjams`.
- `swytchcode-hitl-approval.json` — local Swytchcode approval-row evidence,
  with token hash intentionally omitted. It shows the exact replay request,
  policy, workspace, decision timestamps, and replay timestamp.
- `swytchcode-hitl-approval-detail.txt` — `swy audit policy --info` output for
  the approved request.
- `gmail-security-alerts.png` — secondary test inbox search showing all six
  `[Ligis AP]` alerts delivered.
- `gmail-alert-evidence.jsonl` — sanitized Gmail API evidence for those six
  alerts: IDs, subjects, recipient, timestamps/snippets, and alert-field
  excerpts.
- `airwallex-transfer-evidence.jsonl` — sanitized Airwallex sandbox transfer
  evidence for the five created transfers. Beneficiary personal/address fields
  are omitted and the account number is truncated.

The screenshots are evidence captures, not a claim that the browser UI itself
enforced policy. Enforcement evidence is in the Swytchcode audit rows,
approval fingerprint/replay payload, Gmail message IDs, Airwallex transfer
IDs, and the committed live transcript.
