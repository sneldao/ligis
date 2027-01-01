# BEYONDQUANTUM application draft — Ligis

> **Submitted registration copy.** The project was registered and accepted on
> 2026-12-24 23:44 UTC as
> <https://hackathon.parano1d.org/projects/ligis-becc7b17>. Keep this file as
> the source of truth when editing the application during the build window;
> character limits are from application schema version 6.
>
> **January 1 implementation note:** the adapter and playable INV-42 payment-memory
> retry desk now exist as January work, but the funded contract lifecycle,
> bypass outcome, recovery receipt and independent funded-chain verification do
> not. Final application edits must not turn the aspirational hard-boundary
> language below into a completed-chain claim.

## Project

### Project name — max 60

```text
Ligis
```

### One-line description — max 160

```text
Evidence-bound payment control for finance agents: Ligis checks what was authorized before money moves, while Parano1d enforces the hard mandate.
```

### Primary track

```text
finance
```

### Current stage

```text
live
```

## Product

### What problem are you solving? — 100–2000 chars

```text
Finance agents are being trusted with real purchasing authority, but most payment controls only answer whether an agent is inside a static limit or whether a supplier is broadly approved. They do not answer the question that causes expensive failures: is this exact payment still justified by what the business agreed to buy?

A supplier can send an invoice above the agreed price, change its payout destination, or bill the same order twice. An agent can retry a transfer whose first attempt is still unresolved. Every one of those payments can remain inside a card limit or treasury allowance and still be wrong. Teams then discover the loss after settlement or create manual approval queues that remove the benefit of automation.

The gap is order-bound authorization evidence. Businesses need a control layer that binds supplier identity, approved destination, agreed amount, payment history and mandate state to each attempted payment before money moves.
```

### Your solution — 100–4000 chars

```text
Ligis is evidence-based payment control for autonomous finance. A business records the purchase order or mandate: the supplier, approved payout destination, agreed price and tolerance, expiry and available budget. When an agent later asks to pay, Ligis evaluates that exact request against the order and its payment history with deterministic checks rather than a prompt. It returns GO, STOP or REVIEW with the evidence behind the verdict.

For BEYONDQUANTUM, Ligis adds a Parano1d enforcement and receipt layer beneath that decision. A funded period-budget or allowance object represents the monetary mandate. The agent receives bounded spending authority; the business retains recovery authority. Ligis decides whether a payment is justified. Parano1d independently bounds how much value the agent can move, where a fixed-recipient mandate may pay, and when the business can recover unused funds.

The user journey is:

1. Finance creates or selects an approved order in Ligis.
2. Ligis opens the corresponding Parano1d mandate terms and funds one instance.
3. An agent submits an invoice payment request. Ligis checks supplier destination, amount tolerance, duplicate invoice, unresolved retries and mandate state.
4. On GO, the operator executes the contract payment and Ligis links the decision to the Parano1d call and receipt.
5. On STOP, no payment is submitted. The evidence trail shows why.
6. A deliberate bypass path demonstrates the second layer: if the agent ignores Ligis and exceeds the mandate, the Parano1d contract remains the hard boundary.
7. Finance can recover the remaining funds at the recovery boundary and verify exported receipts independently.

The integration is honest about the security split. Parano1d does not know invoice semantics or supplier evidence; Ligis does. Ligis is not the hard monetary custody boundary; Parano1d is. Together they provide defense in depth rather than another policy dashboard.
```

### Who is it for? — 50–1200 chars

```text
The first users are platforms and finance teams deploying procurement, treasury or operations agents with bounded purchasing authority. They need agents to pay for software, data, logistics, inventory or services without manual review of every transaction.

It is also useful to agent-infrastructure builders embedding x402 or MCP payment capabilities. They can keep their preferred agent framework and settlement flow while adding a pre-payment evidence check and an independently enforceable Parano1d mandate.
```

### What makes your approach different? — 50–1500 chars

```text
Most agent-payment tools emphasize identity, spend limits or faster settlement. Ligis starts with the purchase evidence. It binds the original authorization to later invoices, retries and settlement outcomes, so a payment can be inside a limit and still be stopped because it is no longer justified.

The Parano1d integration makes that control physical rather than advisory. The same mandate is represented as a bounded native contract with separate spending and recovery authority. Ligis catches evidence failures before submission; Parano1d constrains value movement even if the agent or backend misbehaves. The result is a verifiable chain of evidence: order, decision, contract call, receipt and recovery.
```

### Existing progress and users — optional, max 1200

```text
Ligis is a public, live product surface with a stateless payment gate, order-bound procurement controller, credential evidence model, x402/MCP integration work and prior multi-chain proof deployments. The production gate is available at ligis.vercel.app/gate, and the source repository includes reproducible demos and evidence artifacts.

There are no claimed production customers or measured user volumes yet. Prior hackathon and builder-program work proved components across EVM, Casper, Monad, Pharos and Zcash; BEYONDQUANTUM is the first Parano1d integration.
```

### How will people discover and use it? — optional, max 1500

```text
The first distribution path is developer-led: public documentation, the live gate, reproducible demos and integrations for agent builders already experimenting with x402 and MCP. The hackathon demo is designed as a narrow vertical slice a finance-agent builder can copy: create mandate, bind order, gate invoice, execute inside a Parano1d budget, export receipts.

After the hackathon, the next validation step is direct outreach to teams building finance or procurement agents, using concrete loss scenarios rather than generic agent-payment messaging.
```

### Sustainability or business model — optional, max 1500

```text
The intended business model is usage-based payment-control infrastructure for platforms running finance agents: priced by controlled payment volume, number of active mandates, or enterprise evidence/audit requirements. Parano1d mandates can be the high-assurance deployment mode for customers that want bounded on-chain enforcement rather than policy-only authorization.
```

## Parano1d

### How will your project use Parano1d? — 80–2000 chars

```text
Ligis will use Parano1d ABI 3 allowance and period-budget objects as enforceable mandate containers. Each approved order or spending mandate maps to explicit public terms: agent spending authority, business recovery authority, optional fixed payout recipient, per-call ceiling, retained reserve, period budget, start/recovery heights and fee ceiling.

The integration will use the local JSON-RPC contract API to discover runtime availability, create openings, fund instances, watch terms, enumerate exact live instances, preview calls, submit reviewed calls, export contract receipts and verify those receipts independently. The TypeScript integration will preserve u64 values losslessly as bigint values in application code, serialize constructor/call amounts as JSON numbers for the source-checked RPC schema, and bind submission to the previewed transaction rather than blindly executing a call.

Parano1d is used for what consensus can actually enforce: authority separation, cumulative budget, payout ceiling, optional recipient restriction, fee discipline, recovery and verifiable inclusion. Ligis remains responsible for what consensus cannot know: order identity, invoice duplication, price tolerance, changed supplier details, retry ambiguity and decision evidence.
```

### Technical approach and stack — 20–1000 chars

```text
TypeScript/Node.js monorepo; a new event-scoped adapter package wraps Parano1d JSON-RPC contract methods. Ligis procurement and gate logic remain deterministic application code. A local or operator Parano1d node provides the owner-scope RPC endpoint; browser-facing surfaces never expose owner credentials. Receipts and mandate state are rendered through a small CLI/web evidence surface using the existing Ligis evidence model.
```

### What will you build January 1–14? — 100–2000 chars

```text
January 1–2: run the Parano1d feasibility path, select allowance versus period-budget terms, and lock the authority/recovery model.

January 3–6: implement the adapter: protocol discovery, opening creation, funding, exact-instance discovery, preview-bound contract calls, status reads and receipt export/verification.

January 7–9: connect the adapter to a narrow Ligis order/mandate flow. Record the Ligis decision evidence next to the opening, funding transaction, call, rejection or recovery evidence.

January 10–11: build the judge path: valid GO payment; duplicate/inflated/wrong-destination STOP before chain submission; agent bypass constrained by the contract; business recovery. Add setup instructions and negative-path tests.

January 12–13: deploy the public demo surface, produce the cover/demo polish, record the up-to-three-minute product video and independently verify receipts.

January 14: final documentation, disclosure of pre-existing work, repository cleanup and submission.

Deliverable: a working vertical slice, not a broad port of every existing Ligis chain adapter.
```

### What exists before the hackathon? — 20–2000 chars

```text
Ligis already exists as a public product and monorepo. Existing work includes the payment gate, deterministic order-bound procurement controller, evidence model, credential registry concepts, x402/MCP surfaces, web application, prior EVM/Casper/Monad/Pharos/Zcash adapters, demos and documentation. The live gate and several chain proof artifacts predate the hackathon.

No Parano1d adapter, mandate mapping, Parano1d contract integration, receipt workflow or Parano1d demo exists yet. Those will be built during January 1–14. Pre-existing components will be disclosed in the submission, and the demo will make clear which parts are new Parano1d work.
```

### What comes after the hackathon? — optional, max 1500

```text
The next milestones are a reusable Parano1d mandate adapter, a cleaner noncustodial browser signing/authority flow, independent receipt verification tooling, and customer-discovery pilots with finance-agent platforms. If the vertical slice proves useful, Parano1d can become a high-assurance mandate backend alongside existing Ligis evidence integrations rather than a one-off hackathon showcase.
```

## Team

### Team members and roles — 5–1500 chars

```text
papa / ligis — product, protocol integration and engineering — https://github.com/sneldao
```

### Relevant experience — 50–2000 chars

```text
Ligis has been built as a payment-control product across multiple hackathons and builder programs rather than as a one-off demo. The repository includes a live payment gate, deterministic procurement controller, credential evidence model, x402 and MCP integrations, and chain adapters/proof artifacts across EVM, Casper, Monad, Pharos and Zcash.

Recent work includes a credential-gated Pharos sponsor with live boundary tests and a real sponsored transaction, plus order-bound payment-control demos that prevent duplicate payment, changed-destination and price-tolerance failures. That delivery history is directly relevant: this entry applies the same evidence-first control model to Parano1d's native bounded-contract primitives.
```

### Contact email — private

```text
papaandthejimjams@gmail.com
```

### Discord, Telegram or X contact — optional/private

```text
papajams
```

### Country or time zone — optional/private

```text

```

## Media & links

### GitHub repository

```text
https://github.com/sneldao/ligis
```

### X (Twitter) account

```text
@papajimjams
```

### Project website or live product

```text
https://ligis.vercel.app
```

### Product demo video

```text

```

### Project presentation video — optional

```text

```

### Presentation or additional documentation — optional

```text

```

## Review notes before submission

- Confirm whether the team/X identity should remain `@papajimjams` or move to a project-specific account.
- Upload the 1600×900 cover and 512×512 logo generated for this entry.
- Connect GitHub before the registration deadline.
- Save the master secret offline; the browser password is only device protection.
- Do not submit until the final review page shows the public/private split correctly.
