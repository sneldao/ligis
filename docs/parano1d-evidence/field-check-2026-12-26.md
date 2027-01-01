# December 26 field check: who can verify a payment?

Research only, 2026-12-26 UTC. No partner commitments, new network tests,
funding, integration or outreach. This supplements the December 25 snapshot.

## Who to ask, and what to offer

I paged the [official catalogue](https://hackathon.parano1d.org/projects)
via `GET /api/projects?page=N` (pages 1-7, non-illustrative). All 77 slugs
were unique and matched `total`. Of 72 records with `accepted: true`, 19
were tools, 17 finance including Ligis, 13 infrastructure, 12 apps and 11
gaming. These are listings, not distinct teams, working products or finalists.
I read the descriptions of all accepted entries, checked selected detail
records and inspected the two most relevant public repositories, not their
running applications. The Grid lookup failed at TLS; no identity matching
or independent adoption data is assumed.

1. **[Clause](https://hackathon.parano1d.org/projects/clause-d2d818c6) first for receipt interoperability.**
   Its [RPC client at 1e1160c](https://github.com/mykelbwan/clause/blob/1e1160c0688151983d762b63832fd0b914a8dc6a/apps/web/src/lib/rpc.ts)
   distinguishes ordinary and contract verification methods and accepts
   a receipt kind hint. The January test: give a second operator one public
   contract call receipt and expected transaction ID, not Ligis's verdict.
   Compare their result with Core, including what they see if verification
   cannot run. A parser accepting input is not verification.
2. **[Pruv Studio](https://hackathon.parano1d.org/projects/pruv-studio-00cec17b) for fee and recovery examples.**
   Its [SpendingCap fixture](https://github.com/majorlabs/pruvstudio/blob/a5f479d1a10c8c3b2e9dcafa098bead4d7457c73/scenarios/fixtures/spending_cap.pruv)
   subtracts payout plus fee, fixes a shop and separates guardian recovery.
   Offer a plain-language example where a payment fits until the fee is
   included. The team lists node and receipt checks as planned, not live.
   A compiler report cannot establish settlement.
3. **[LastCall](https://hackathon.parano1d.org/projects/lastcall-09812000) for a workflow critique.**
   The proposal has a backup claimant. Offer the missing-confirmation case:
   what does the backup know if the first helper went offline immediately
   after submitting? This is an idea-stage conversation, not an integration.

Don't depend on [Testbed1d](https://hackathon.parano1d.org/projects/testbed1d-f1ca0ff7)
for receipts: the entry explicitly excludes them and the linked repository
returned 404 publicly. [NOID Receipt Lens](https://hackathon.parano1d.org/projects/noid-receipt-lens-017958a2)
targets ordinary payment receipts, potentially useful for a deposit but not
evidence of a subsequent contract call.

## First decision: how to get an independently checkable call

**Ask the organizer for a supported environment now.** [Noidium](https://docs.noidium.com/)
documents test coins by request. Its test docs and test API OpenAPI URL both
redirected to Cloudflare Access (302). The [public API schema](https://api.noidium.com/v1/openapi.json)
has 95 paths, none named for contracts or objects. Its `/v1/receipts/verify`
lists GET only; it does not document accepting a Core contract receipt file.
This does not rule out other supported routes. Do not depend on a website's
internal wallet API or assume mainnet and test access are interchangeable.

**Isolated fallback:** [Core v2.1.0](https://github.com/ignotusnemo/parano1d/releases/tag/v2.1.0)
lists history packs, but none explicitly labelled for the early isolated
schedule. The [testing guide](https://docs.parano1d.org/developers/testing)
requires a matching bank. Get a trusted source, matching binaries and version
pins before attempting any run. The earlier Linux namespace check alone does
not establish host compatibility. No current sandbox was available to verify it.

Two different upstream routes, pinned to `848209d5`:

- [Base contract scenario](https://github.com/ignotusnemo/parano1d/blob/848209d5db75137483cb41a94b310ad11463473f/scripts/live_v2_contract_scenario.py):
  starts from genesis in a fresh loopback-only namespace. It needs the isolated
  node, CLI and miner, CPU IDs 0-11 available for fixed affinity, a user systemd
  manager and cgroup controls (receiver quota four CPUs, 8 GiB, no swap).
  It exports and verifies calls on two nodes. A stopped source fixture is not
  a prerequisite for this script. These are script constraints, not minimum
  requirements for every Parano1d node.
- [Boundary scenario](https://github.com/ignotusnemo/parano1d/blob/848209d5db75137483cb41a94b310ad11463473f/scripts/live_v2_boundary_reorg_scenario.py)
  can produce the stopped, passed branch-a/branch-b fixture for the
  [Pruv scenario](https://github.com/ignotusnemo/parano1d/blob/848209d5db75137483cb41a94b310ad11463473f/scripts/live_pruv_contract_scenario.py).
  That route also pins CPU IDs 0-11 and needs Pruv and Z3. Prefer a supported
  fixture over recreating it. Neither route is a Ligis result or proves v2.1
  runtime parity. No upstream live scenario was run in this check.

**January 2 decision:** use a supported test environment if it can fund,
call, export and independently verify; otherwise use the matched isolated
environment if available. If neither is viable, report the gap. Mainnet
requires a separate decision on custody, source, exact funding, maximum total
fees, recovery height and residual funds before any transaction. No fallback
converts a simulation into a live payment.

## What a second operator should be able to report

Follow the [contract API](https://docs.parano1d.org/contracts/api) and
[receipt guide](https://docs.parano1d.org/contracts/receipts-and-recovery).
Use a synchronized local node on the same network with the required owner
scope. Keep RPC local. An observer needs no payer secret or shared RPC token.

1. Identify the artifact. An ordinary deposit receipt does not prove a
   payout. Export a contract call using its original opening and confirmed
   transaction ID. Preserve that opening even on close.
2. Verify read-only with `parano1d-cli contract verify <file>` or
   `verifyObjectReceipt`, not `verifyReceipt` or an import. Compare the
   transaction ID, original terms, authority, height, payout, fee, retained
   value and successor or close against expectations. Record unavailable
   evidence separately from an invalid result. Check canonical inclusion
   against the selected chain, not just presence in a journal.
3. Check current state separately using the relevant opening and slot,
   comparing `creation_id` as well. A past call does not prove today's
   spendable balance. Neither receipt proves the invoice was justified:
   preserve the separate order, invoice and attempt log for that claim.
4. Show the reviewer which evidence supports a retry hold and which supports
   a monetary limit. A local preview refusal is not a mined rejection. A
   contract cap by itself cannot prevent every unjustified in-budget payout.
