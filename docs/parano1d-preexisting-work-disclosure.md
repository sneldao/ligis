# BEYONDQUANTUM pre-existing-work disclosure — draft

> **Status:** draft prepared 2026-12-25 for the final January submission. It
> must be reviewed and corrected against the actual repository state before
> submission.

Ligis existed before the BEYONDQUANTUM build window. Main competition judging
should consider the substantive Parano1d work delivered during January 1–14,
2027, not the pre-existing product, documentation, research or prior chain
integrations.

## Existing before January 1, 2027

The following existed before the build window:

- the Ligis evidence-based payment-control concept and public repository;
- the stateless payment gate and existing evidence/decision model;
- procurement-controller and order/payment-matching work;
- x402, MCP and agent-payment integration work;
- prior EVM, Casper, Monad, Pharos and Zcash adapter or demo work;
- existing public web surfaces, including `https://ligis.vercel.app/` and its
  gate/demo pages;
- prior hackathon documentation, evidence artifacts and deployment scripts;
- existing procurement fixture cases and retry/ambiguity tests
  (`packages/procurement/test/procurement.test.ts`);
- BEYONDQUANTUM registration copy, cover artwork and logo;
- December 2026 positioning and planning material: the field/competition
  analysis, competitive positioning copy, demo storyboard, December 26
  public project update, UX review and unsent partner outreach drafts;
- read-only Parano1d feasibility research, public-source analysis, public API
  analysis, network-access research and documentation of test-environment
  constraints;
- December general website changes: credential wording, navigation, directory list, profile, issuer and developer layouts and replay of the pre-existing procurement controller with a synthetic supplier and in-memory fixture rail (not a Parano1d demo);
- December 26 payment scenarios: six simulated controller replays and three standalone policy exercises (late bank failure, human verification and conflicting records), illustrated pages, downloadable examples and offline tests. No bank or Parano1d integration, settlement evidence or live recovery;
- unmodified upstream Core v2.1.0 application tests run in Daytona on December 26 (offline, not Ligis integration);
- disposable environment probes used only to assess feasibility, with no Ligis
  production adapter or hackathon demo implementation.

No Parano1d adapter package, mandate-contract mapping, ABI 3 contract lifecycle
integration, Parano1d receipt workflow, judge demo flow or Parano1d-specific
product surface existed before the build window.

## Work intended for the January 1–14 build window

The final submission should clearly identify which of these were actually
completed during the build window:

- the event-scoped Parano1d adapter and protocol-discovery code;
- mapping from a narrow Ligis order/mandate flow to allowance or period-budget
  contract terms;
- object creation, funding, exact-instance discovery, preview-bound calls,
  status reads and receipt export/verification;
- the GO, unresolved-retry STOP, already-paid STOP, bypass-constraint and
  conditional recovery judge path;
- the public evidence surface used for the demo;
- setup instructions and negative-path tests specific to the Parano1d
  integration;
- the final product demo video and submission copy updates.

Any item not completed must be removed from the final build-period claims.

## Third-party components and services

The submission should distinguish Ligis work from third-party systems,
including:

- Parano1d Core, its contract templates, node, wallet, proof system and
  receipt format;
- Noidium public infrastructure, documentation and any test-network access or
  artifacts provided by the maintainers;
- Daytona or other infrastructure used for disposable development nodes;
- existing open-source dependencies already declared by the repository.

Use of those systems does not imply endorsement or custodial control by their
operators.

## Final submission checklist for this disclosure

Before submission, replace this draft with a concise final version that lists:

- exact pre-existing packages and surfaces used;
- exact new January packages, commits and evidence artifacts;
- any maintainer-provided artifacts or access;
- any reused demo material;
- any part of the originally planned integration that was not completed.
