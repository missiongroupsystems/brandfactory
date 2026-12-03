# Creator panel — plan

Proposal: `docs/executing/creator-panel-proposal.md`. Branch `feat/creator-panel`.

## Phase 1 — the pack (1.34.0)

- `ops/influencer.list.json`, `ops/influencer.read.json`: add `keptBrands` (a `posted` link, a
  post that names the person's Instagram handle, an engagement's brand).
- `manifest.json`: version 1.34.0.
- `tests/influencers.json`: a case that links a brand, adds an engagement of another brand,
  reads `keptBrands`, unlinks both (the engagement's stays), marks a link `posted` (it stays),
  and reads another company's roster (no leak).
- Release: `release` 1.34.0, then `deploy`. No agent loadout changes: the moves are the person's.

## Phase 2 — the web app

- `data/roster.ts`: `keptBrands?` on `RosterPerson`.
- `lib/core-routes.ts`: the two brand routes; `core-routes.test.ts`.
- `roster/model.ts`: `keptBrandsOf(person, engagements)` (the core's, and the engagements'
  brands, so the demo and a just-added engagement count).
- `roster/roster-store.ts`: `linkBrand`, `unlinkBrand` (shown at once, sent behind; a refusal
  reloads the roster; a remove reloads it once the core answers).
- `roster/creator-panel.tsx`: the person's panel in looks a, b, c; `BrandAdd` (the menu),
  `StatusSwitch`, `Tags`.
- `roster/person-parts.tsx`: `AddButton`, `REMOVE_BADGE`, `REMOVE_INLINE`, `LookContext` for the
  section titles; every add control uses `AddButton`.
- `components/use-menu.ts`: arrows also step through `menuitemcheckbox` rows.

## Phase 3 — tests and the visual check

- `roster-page.test.tsx`: add and remove a brand in each look (menu, hover remove, kept brands),
  and a first brand for a creator with none.
- `roster-brands-remote.test.tsx`: on the core, through the real `request()` and the route table
  (only `fetch` is faked): the menu lists only the company's brands; the link and unlink moves are
  called with the right input; a kept brand cannot be removed; a refused link goes from the screen.
- Playwright on static data at 1440 × 900 and iPhone 15, each look: at rest, the menu open, after
  an add, after a remove, a creator with no brands; and the panel before the change.

## Phase 4 — the owner's pick

The owner picked look C's cards with look B's brand row (logo tiles, "Add" in the card's title
row). The other looks, `lookOf`, `LookContext` and `?look=` are gone. Next: move this plan and the
proposal to `docs/completions/` with a completion document once the code is merged.
