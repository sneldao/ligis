# BEYONDQUANTUM submission checklist

> **Status:** pre-build checklist, updated 2026-12-25.  
> **Rules version checked:** v1.4, updated 2026-12-14.  
> **Actual submission window:** 2027-01-01 through 2027-01-14 23:59 UTC.

The final **Submit project** action is part of the same accepted project form
and is not a December action. During January 1–14, the team updates the same
project page and chooses **Submit project** when the work is ready. After the
first submission, saved edits continue updating the same Submitted entry until
the deadline; the saved version at the deadline is retained for judging.

Public API/client evidence on 2026-12-25 confirms that Ligis is Accepted with
`final_submission=false`, the demo field is empty, and the application bundle
hides the final button until server time reaches 2027-01-01T00:00:00Z. See
[parano1d-evidence/submission-flow-2026-12-25.json](parano1d-evidence/submission-flow-2026-12-25.json).

## January 1 status update

The unfunded public slice now exists locally: `/parano1d`, the evidence-pack
API, deterministic invoice replay, mock-tested adapter/procurement rail,
successor-aware object selection, funding/call/recovery artifacts and the
`rehearsal:parano1d` runner. A synced mainnet node accepted the adapter's
constructor schema in a read-only probe. Nothing is funded or submitted on
chain. The checklist rows below remain accurate until the public deployment
and funded lifecycle evidence exist.

Custody/funding posture: wait for supported test access first. If a later
explicit decision uses mainnet, reconfirm the conditional cap recorded in
`docs/agent-notes/parano1d.md` before any acquisition or transaction.

## Current readiness

| Requirement                              | Current state  | Before-deadline action                                                                                                                             |
| ---------------------------------------- | -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Accepted project                         | Done           | Keep the entry eligible and accurate.                                                                                                              |
| Connected GitHub profile                 | Done           | Keep `sneldao` connected.                                                                                                                          |
| Public GitHub repository                 | Done           | Keep source, setup instructions and January evidence public.                                                                                       |
| Website or working live product          | Partial        | `https://ligis.vercel.app/` is linked; add the Parano1d demo surface.                                                                              |
| Team/author X link                       | Partial        | `@papajimjams` is linked; confirm final public team identity.                                                                                      |
| Product demo up to three minutes         | Missing        | Record after the January vertical slice works.                                                                                                     |
| Working product                          | Missing        | Build only inside January 1–14.                                                                                                                    |
| Parano1d integration explanation         | Drafted        | Update with exact implemented behavior and evidence.                                                                                               |
| Build-period work explanation            | Drafted        | Finalize with dated January commits and artifacts.                                                                                                 |
| Pre-existing-work disclosure             | Draft          | Review and correct `parano1d-preexisting-work-disclosure.md` against the actual repo state.                                                        |
| Attempt-trace and receipt verification   | Missing        | Before filming: confirm the trace shows no second submission while unresolved, the original's confirmation, and an independently verified receipt. |
| Setup instructions sufficient for judges | Partial        | Add the exact adapter/node/funding/receipt path after implementation.                                                                              |
| Public accessibility of all four links   | Not re-checked | Re-check in a clean browser immediately before submission.                                                                                         |

## Permissible December preparation

These are organization and eligibility tasks, not the judged implementation:

- finish the pre-existing-work disclosure draft;
- decide whether `@papajimjams` remains the public team identity;
- use [`parano1d-demo-storyboard.md`](parano1d-demo-storyboard.md) as the three-minute demo outline and evidence-capture checklist;
- follow [`parano1d-field-plan.md`](parano1d-field-plan.md) for community actions, dates and evidence criteria;
- prepare the repository hygiene checklist for January;
- resolve test-network access and funding policy;
- draft, but do not need to publish, short project updates;
- keep application copy accurate if facts change.

## Do not start before January 1

- production Parano1d adapter implementation;
- mandate/order mapping implementation;
- contract lifecycle demo implementation;
- Ligis UI or CLI integration for Parano1d receipts;
- deployment work for the Parano1d demo surface;
- any funded mainnet demonstration without explicit user approval.

## January submission sequence

1. Verify the working slice end to end and capture the evidence artifacts
   listed in `parano1d-beyondquantum.md`.
2. Update the public project copy so it describes what actually exists, not the
   original aspiration.
3. Finalize the pre-existing-work disclosure and the exact January build
   explanation.
4. Verify the four public links in a clean browser: website/live product,
   GitHub repository, team X and demo video.
5. Check setup instructions from a clean environment or fresh clone.
6. Save edits on the project form and choose **Submit project**.
7. Record the submission timestamp and a screenshot or export of the final
   review state in `docs/parano1d-evidence/`.
8. Continue only corrective edits before the deadline; every saved edit still
   updates the same Submitted entry.

## Optional public updates

Updates are optional and public: at most one 280-character update every 24
hours, never posted without explicit approval. The first-update draft, the
follow-up artifact order and the community-action calendar live in
[`parano1d-field-plan.md`](parano1d-field-plan.md). Each update should attach
one real artifact and drop any claim that is not yet proved.
