# Lotmark — front-end

Decoupled Next.js (App Router, TypeScript, Tailwind) front-end for the Lotmark healthcare
inventory system. It talks **only** to the BFF `/api/v1` contract — in demo mode those routes
are served in-process; in production point `NEXT_PUBLIC_API_BASE` at the real BFF (no component
changes — the swap seam). See `../BUILD_AND_DEMO_PLAN.md` Part 0 §0.3 (D-1/D-2/D-8) and Part 3.

## Run

```bash
npm install
npm run dev        # http://localhost:3000  → redirects to /point-of-care
```

`npm run build` · `npm run typecheck` · `npm run lint`

## The point-of-care flow (the hero, fully working)

1. **Scan** — the field is prefilled with a GS1 barcode; press **Scan** (or Enter).
   → `POST /api/v1/scans` resolves the lot from fixtures.
2. **Verify** — the resolved card shows product + lot + expiry + FEFO bin + funding; a near-expiry
   guard appears. A recalled/expired lot is **blocked** (try lot `T036410`).
3. **Patient & eligibility** — prefilled demo context; VFC eligibility drives the funding bin.
4. **Administer** — `POST /api/v1/administrations` decrements stock and starts the write-backs.
5. **Write-back** — the client polls `GET /api/v1/administrations/:id`; the EHR (HL7 v2 VXU) and
   state IIS (VXU^V04) targets resolve **pending → ack** independently, mirroring the async bus.
   Simulated integrations carry a `SIM` badge.

## Layout

```
app/
  globals.css              design tokens (mirrors ../design/globals.css) + Tailwind layers
  layout.tsx               root; applies saved theme before paint
  (app)/                   app shell (sidebar + top bar); every product screen
    point-of-care/         ← the hero, fully implemented
    dashboard/             light real stub; others are Placeholders
  api/v1/                  DEMO-MODE BFF: scans, administrations[, /:id]
components/ui              primitives (Button, StatusPill, Stepper, Card, …) — tokens only, no hex
components/shell           Sidebar, Topbar, ThemeToggle
lib/api                    types (the contract) + client
lib/demo                   fixtures (seed lots + GS1 parser) + in-memory admin store
```

## Fonts

Self-host Hanken Grotesk + IBM Plex Sans/Mono as subset `.woff2` in `public/fonts/`
(see `public/fonts/README.md`). Until then the UI falls back to the system stack — the palette,
density, and radius discipline carry the look. No external font CDN (CSP + offline).

## Design guardrails (must stay true)

Cold-Chain Teal is the only brand hue · neutrals are hue-biased (never pure grey) · data cells 0px
radius / buttons 3px / pills only round · tabular numerals everywhere · borders over shadows ·
one monoline icon family (Lucide) · no emoji in-UI · status = semantic color, category = tint.
Run the "does-NOT-look-AI" checklist (plan Part 3 §8) on every screen.
