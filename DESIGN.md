# My Wedding Planner Design Direction

## Identity & Purpose
- **Product**: My Wedding Planner
- **Purpose**: Personal wedding planning, guest and gift ledger (USD & KHR), budget tracker, venue comparison, and account registration workspace for engaged couples.
- **Mood**: Editorial Ivory & Burgundy wedding stationery. Warm, celebratory, calm, and legible like heirloom letterpress stationery.
- **Dial**: `ENERGY 2 / RHYTHM 2 / MOTION 2`

## Palette (2 Core + 1 Accent + Warm Neutrals)
- **Core 1: Primary Burgundy (Claret)**:
  - Light: `#7C2D3E` (hover `#652231`, subtle tint `#F7ECEF`)
  - Dark: `#9A3B4F` fill with white text, `#E07A8E` text/accent on dark cards
  - Reason: Deep claret evokes classic wax seals and formal wedding invitations while providing high contrast against warm ivory.
- **Core 2: Warm Stationery Neutrals**:
  - Light: Canvas `#FAF7F2`, Card `#FFFFFF`, Parchment surface `#F3EDE4`, Hairline border `#E5DDD1`, Primary Ink `#261E1B`, Muted Ink `#5C504A`
  - Dark (Evening Velvet): Canvas `#161213`, Card `#211B1D`, Elevated surface `#2B2326`, Border `#3B3034`, Ivory text `#F5EFE6`, Muted text `#B8ABA4`
  - Reason: Warm linen and evening velvet replace sterile grey defaults so financial tables and forms feel restful during long planning sessions.
- **Deliberate Accent: Antique Gold**:
  - Light: `#9A7336` (subtle tint `#F8F2E6`)
  - Dark: `#D4AF6A`
  - Reason: Reserved sparingly for hairline rules, selected-venue tags, and progress indicators so emphasis lands at key milestones.
- **Harmonized Semantic Status**:
  - Paid / Received / Approved: Olive Sage (`#2E6B4E` on `#EDF5F0`; dark `#78C7A0` on `#1E3329`)
  - Pending / Caution: Warm Ochre (`#8F5B14` on `#FBF3E4`; dark `#E4B363` on `#332716`)
  - Over-capacity / Deficit / Destructive: Deep Claret (`#9E2A3B` on `#FBECEF`; dark `#F08A98` on `#3A1C22`)

## Typography
- **Display / Headings**: `Playfair Display` (500, 600, 700, italic): editorial serif voice for titles and key financial figures.
- **Body / UI / Tables**: `Plus Jakarta Sans` (400, 500, 600, 700): clean humanist sans-serif for legibility in dense tables and forms, paired with `tabular-nums` for aligned currency columns.
- **Khmer Support**: `Noto Sans Khmer` (400, 500, 600, 700): powers full bilingual English and Khmer UI switching as well as Khmer guest names, ceremony titles, and the Riel (`៛`) symbol.

## Surfaces, Radius & Motion
- **Radius Hierarchy**: `rounded-2xl` (16px) for cards and modals, `rounded-lg` (8px) for inputs and buttons, `rounded-md` (6px) for compact status tags.
- **Elevation & Glass**: Hairline borders (`1px`) by default; shadows reserved for floating modals, popovers, and mobile action controls; backdrop blur restricted to the sticky header and venue photo scrim.
- **Iconography**: `lucide-vue-next` at `stroke-width="1.75"` plus a bespoke minimal double-ring SVG monogram. No decorative emojis.
- **Motion**: `MOTION 2`: Hover transitions, subtle 180ms route cross-fade, clean modal transitions, and continuous directional sheen/ambient wave animations across all progress indicators (including `0%` idle tracks, active partial fills, loading ribbons, and `100%` complete states) to signal live real-time ledger readiness while respecting `prefers-reduced-motion: reduce`.
