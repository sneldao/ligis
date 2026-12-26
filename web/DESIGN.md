# Ligis web — design system

Read this before generating UI. The rules below exist to protect Ligis from
defaulting to the AI-slop aesthetic (card-heavy dashboards, Inter on white,
purple gradients, shadow chrome). Direction is **curated catalog** — agents
and credentials presented like featured objects in a refined collection, not
tiles on a SaaS dashboard.

**Enforced in CI:** `pnpm lint:design` (`scripts/lint-design.mjs`) fails the
build on `text-[9px]`/`text-[10px]`, box/drop shadows, `rounded-sm|md|lg|…`
outside the dock, Tailwind arbitrary hex colours, "Return to the index",
Escrow in `GlobalDock` NAV, user-facing "capable / not capable" copy, app
routes missing `route-shell` / `Ligis ·` eyebrow, and hand-rolled `live-dot`
class names (use `<LiveDot />`).

## Banned

The following words and patterns must not appear in component names, CSS, or
visual treatment. If a feature seems to need one, the design is wrong — pause
and reach for typography, whitespace, and hairlines instead.

- `card`, `tile`, `panel`, `widget`, `dashboard` — banned as component names
- `box-shadow`, `drop-shadow` — banned globally on UI surfaces
- `bg-gradient-*`, `linear-gradient`, `radial-gradient` — banned outside the
  generative-portrait component, where it is the point
- `Inter`, `Geist Sans`, `Roboto`, `Arial`, `Helvetica` — banned as UI faces
- Stat tiles, feature grids, hero gradients, "Get started" buttons that look
  like every other landing page — banned as compositions

## Required

- **Containment** is done by hairlines (`<Rule />`), whitespace, and
  typography hierarchy. Not by enclosed boxes.
- **Typography**: Hanken Grotesk (UI), Fraunces (editorial display), JetBrains
  Mono (hashes, addresses, capability names). These faces are self-hosted in
  `web/app/fonts`; do not replace them with runtime Google Font requests. All
  hashes and addresses use `tabular-nums` and the `··` mid-glyph for
  truncation, never `…`.
- **Palette**: warm paper background, deep graphite ink, terracotta as the
  single ceremonial accent (never used for chrome). One dominant tone per
  surface. Colors carry fixed meanings — do not overload them:
  - `sage` — good: valid, held, funded, ready
  - `sky` — in progress: connected but not yet ready, awaiting funding
  - `terra` — ceremony and action: the accent, CTAs, active nav
  - `revoke` — loss and attention: revoked, errors, hard stops
  - `ink-quiet` — inactive: not held, expired, secondary metadata
    Terra is tuned to pass WCAG AA (≥4.5:1) on paper at body sizes; do not
    lighten it without re-checking contrast. Sage, ink-quiet, sky and terra
    are tuned to ≥4.5:1 on both paper and paper-deep.
- **Corners**: surfaces are square. The single sanctioned exception is the
  global dock (fully-rounded pill, rounded mobile drawer) — it is floating
  chrome, not a content surface. No other component may round its corners.
  `rounded-full` on a CTA is banned: night-themed hero and arena CTAs are
  square (filled `bg-fog` for primary) or terra-underlined text links for
  secondary actions. `rounded-full` is allowed only as a status dot or a
  status pill inside a verdict primitive (`scripts/lint-design.mjs`
  enforces this).
- **Motion**: at most one staggered reveal per page load (home uses
  `.landing-cascade`). Hovers shift colour or underline, never scale or
  translate. Accordion panels expand via `grid-template-rows` (not translate).
  Live registry pulse via `.live-dot`. All transitions honour
  `prefers-reduced-motion`.
- **Generative portraits**: deterministic, seeded by the agent address. The
  aesthetic target is risograph / art-print, not banknote / guilloché / seal.
  Crypto signalling is the failure mode — refuse it.

## Composition rules

- The home page is editorial, not a dashboard. Stats appear inline as numerals
  in prose ("1,247 agents minted on Pharos Atlantic"), not as tiles.
- **Home-page hierarchy**: illustrated hero story → one action index —
  three plain-language task rows (payee check, payment terms, developer
  tools) that reveal one tool at a time → quiet footer. Moat routes (CROO,
  compose, issuers, steward) are links inside the developer row, never
  essays on the landing. The home page is a product loop, not a manifesto.
  On the homepage, Gate and Evidence, network and wallet controls live in the menu. Reuse Spot drawings and disclosure rows. Put the submit action after the request; show results only for unchanged inputs. The
  illustrated invoice responds to the outcome, with a static equivalent for
  reduced motion. Plain-language task rows reveal one tool at a time.
- **Three modes, never one scrolling page**: Ligis is landing, field, and app.
  They do not share a surface or an input model.
  - **Landing (`/`)**: editorial paper. Trust decision first. A framed
    specimen texture invites _Enter the field_ — it is not a live WebGL
    world, and the wheel never zooms a camera.
  - **Field (`/field`)**: the immersive registry. Full-bleed canvas, no
    competing page scroll. Esc and the Ligis mark leave to `/`. Wheel and
    pinch zoom the camera; they never scroll the document.
  - **App** (`/gate` and the moat routes): quiet paper, shared route shell.
    The dock names only the verb and the directory; everything else is ⌘K.
- **Dock inventory**: on compact surfaces (home, `/gate`, `/proofs`, the
  payee directory, profiles, issuer and developer pages) the dock shows
  `Check payee` and `Directory`, and chain plus wallet live in the menu.
  `Directory` links `/field?view=list` — the accessible list — while `/field`
  without the param stays the immersive map and keeps its old full dock.
  On the map the dock hides `Gate`: Ligis is leave, Field is you-are-here.
  Steward, capabilities, issuers, embed, and CROO must not appear in the dock
  or in the landing hero. They are command-palette destinations and quiet
  landing-footer links. Promoting the moat as peer products is a design
  error.
- **Field chrome**: one instruction line (controls + esc). No second title
  competing with the dock, no ⌘K hint, no stacked leave buttons. The Ligis
  mark leaves; Esc leaves. Opening a specimen keeps the camera; returning to
  `/field` restores it. Only _Enter the field_ from landing resets the view.
- **Mobile home**: content begins immediately beneath the dock. The landing
  invite is a static specimen texture; it must not reserve a viewport of live
  WebGL or show desktop-only camera hints. `/field` is an explicit opt-in: on
  that route, capable devices may load WebGL even below the desktop
  breakpoint. Reduced-motion still gets the static field.
- **Moat routes**: back-link copy is `← Home`, never `Index`. The route
  eyebrow names the room (`Ligis · Steward`, `Ligis · Gate`).
- **Reference and operational routes**: begin below the fixed dock using the
  shared route shell; never make a route header compete with global chrome on a
  phone. Keep a reading-width introduction, but let ledgers, diagrams, and
  live tools use the wider editorial frame on desktop. Core state is visible
  immediately; hashes, CLI instructions, protocol narratives, and embed code
  are disclosed on intent.
- **Wallet control**: the dock owns the persistent, chain-aware account
  control. Public reads never ask for a connection. On Pharos it connects an
  injected EVM wallet and validates the active network; on Casper it opens the
  local secp256k1 wallet flow. A route may repeat the action only when setup
  context is essential (the Steward loop), never as competing global chrome.
- **Agent field**: `/field` is a dedicated map of the registry, not a
  home-page background and not global chrome. It never appears behind ledger,
  reference, embed, or Steward surfaces. Landing may _picture_ the field;
  only `/field` _is_ the field.
- **Field population**: live specimens come from `listAgents` /
  `GET /api/field/agents` (EVM `ownerOf(1..supply)`; Casper deployer +
  `LIGIS_FIELD_AGENTS`). Ambient phantoms add density only — they are not
  dossiers. Click focuses in place; “Open dossier” / gate only for LIVE
  (terra ring) agents. Seed density with `pnpm seed:field` when supply is thin.
- **Semantic zoom**: zooming out is a map, never an erasure. Close in, agents
  are specimen documents. Pulled back, they persist as markers — the field
  answers “how big is this trust layer?” Fade and fog are LOD transitions
  onto that map, not culling to empty paper. Distance fade is planar (XY),
  not camera-Z; camera-Z selects the LOD. Chunk radius expands as the camera
  recedes so the frustum stays populated.
- **Progressive enhancement**: the live field loads only on capable clients
  that have not requested reduced motion. WebGL errors must leave landing and
  app routes fully usable; `/field` falls back to the static specimen field
  with a way back to `/`.
- Agent pages are full-bleed identity documents, not cards in a feed.
- Credential lists are ledger rows: columnar layout with hairlines between
  rows. No pills, no chips, no rounded containers.
- **Small screens**: preserve the ledger’s information order, but collapse
  secondary columns into labelled lines below the primary identifier. Never
  force horizontal scrolling for core credential, issuer, or history data.
- Architecture diagrams are hand-typeset SVG with proper labels, never the
  output of an auto-layout tool.
- **The wedge and its verb**: the product's differentiated wedge is _the gate_
  — the pre-payment decision service an autonomous wallet calls the instant
  before money moves to a stranger. The product owns one verb, "gate the
  payment," not a category ("verifiable credentials"). Identity, credentials,
  the Steward loop, cross-chain portability, and CROO are the _moat_ that
  feeds one of the gate's four signals, not competing products. Surfaces
  frame themselves around the decision moment, never around the architecture.
  The decision is built from intent signals (right payee, right amount, in
  scope) plus a chain-agnostic credential read (verified payee), evaluated
  concurrently and reported as one `Decision`. The credential read is
  chain-agnostic by default — a payee resolves across every registry it
  could live on (union semantics: a credential recorded on any registry is
  a valid credential), and the chain appears as _provenance_ under the
  verdict, not as input. An explicit `?chain=` scopes the read for demos
  and debugging. Concretely: the gate is served at `/gate` (the verb in
  the URL); the moat surfaces — `/steward`, `/capabilities`, `/issuers`,
  `/embed`, the CROO risk check, the agent dossiers — exist to feed the
  gate, and must never be promoted as competing products in nav, hero, or
  section headers. The field is a demonstration of the live registry — a
  proof of the primitive — not a competing product and not the wedge.
  See `docs/positioning.md` for the source of truth on signals, glossary,
  and claims.
- **Verdict vocabulary**: A credential lookup shows Verified or Not verified, never a payment GO. Profiles, the directory and the issuer desk describe permissions as recorded or not found — credentials are never presented as approvals. Full decisions use GO, STOP or UNKNOWN with the evaluated scope and skipped checks. Authorization, submission and settlement are separate facts. The order example shows the first authorization and blocked retry on demand, even without motion.

## Composition primitives

Only these compose surfaces:

| Primitive                                                         | What it is                                                                                                                           |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `Rule`                                                            | hairline (0.5px) or edge (1px), tone default or soft                                                                                 |
| `AddressDisplay`                                                  | mono address, optional link to explorer, optional copy                                                                               |
| `CopyButton`                                                      | quiet tracked-uppercase action, no border                                                                                            |
| `GateVerdict`                                                     | credential lookup only (verified / not verified) — left rule in tone, display verdict, plain-language reason, provenance line        |
| `DecisionVerdict`                                                 | the four-signal decision in plain language — ✓/✗ verdict + headline, why, “Next ·” action, one ledger row per check as its question  |
| `ZkCredential` / `Term`                                           | private-proof result explained before hashes; inline glossary disclosure (button + aria-expanded), never a hover-only tooltip        |
| `SituationCast`                                                   | exclusive moment accordion — Blind↔Gated flip, keys 1–5; `link` or `sync` mode                                                       |
| `LandingGate`                                                     | home action index — named-disclosure task rows (payee check, payment terms, developer tools) with spot illustrations                 |
| `GateStates`                                                      | three-branch x402 toggle (401 / 402 / 200) with path line + status numeral                                                           |
| `LiveDot` / `ChainBadge`                                          | living registry pulse + chain chip — the only “live” chrome                                                                          |
| `SignalStack`                                                     | the trust signal ledger — Rule-delimited rows of risk/capability/identity/policy signals with verdict, confidence, and measured cost |
| `TrustReceipt`                                                    | the final trust ledger — decision, signal stack, incumbent-vs-measured cost comparison, anchored manifest hash                       |
| CSS: `landing-cascade`, `moment-panel`, `sync-flash`              | page entrance, accordion expand, cross-control sync cue                                                                              |
| typography classes (`display`, `eyebrow`, `font-mono`, `tabular`) | hierarchy                                                                                                                            |
| layout: `route-shell` + `route-header`                            | every app/moat page — room eyebrow `Ligis · {Room}`, back link `← Home`                                                              |

New compositions extend these. If a new feature truly needs a new primitive,
it gets added here **and** as a working specimen on `/styleguide` first.

## Interaction checklist (every new surface)

Before shipping a route or interactive block:

1. **Compose, don't invent** — verdict → `GateVerdict`; moments → `SituationCast`;
   branch walk → `GateStates`; live pulse → `LiveDot` / `ChainBadge`.
2. **Route shell** — app pages use `route-shell` + `route-header` with
   `Ligis · {Room}` and `← Home` (never “Index”). Landing `/` and `/field` are
   the only full-bleed exceptions.
3. **Verb** — frame around “gate the payment,” not architecture tourism.
4. **Motion** — one cascade max per load; hover = colour/underline only;
   honour `prefers-reduced-motion`.
5. **Keyboard** — if the control is a list of ≤9 moments, support digit keys
   (SituationCast already does).
6. **Styleguide** — if you added a primitive, show it on `/styleguide` in the
   same PR.

## Tooling guardrails

- The `frontend-design` and `emil-design-eng` skills are invoked before
  generating any new surface.
- The `/styleguide` route is the source of truth. Features compose from it.
- Production builds use webpack (`next build --webpack`) until the local
  Next 16 Turbopack build no longer stalls during optimized compilation. When
  revisiting this, verify `pnpm --filter @ligis/web build` and a direct
  `next build --turbopack` run before switching the script back.
- Pull requests that introduce a banned word or break a required rule are
  rejected.

## Inspirations to match

- Aesop, A.P.C. archive, MAAP, On Running product pages — restraint, calm,
  considered
- It's Nice That, Are.na — editorial typography
- Robin Rendle's site, Linear's detail pages — quiet craft
- Field guides, museum specimen pages — labelled object presentation

## Inspirations to refuse

- shadcn template gallery, Vercel template gallery — the slop floor
- "SaaS dashboard" Dribbble shots — banned vocabulary
- Any landing page with a hero gradient and a feature grid
- Web3 dApp dashboards — Ligis is for agents; the UI is for humans curating
  the collection. It must not read as Web3 chrome.
