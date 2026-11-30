# Brand edit: plan

Branch `feat/brand-edit`, from `main`. Pack brandbase 1.26.0, migration `0033_brand_logos.sql`
(other branches take 1.22.0 to 1.25.0 and `0032`, `0034`, `0035`; the core applies migrations by name, so the gap is safe). Completion document:
`docs/completions/brand-edit-phases-1-to-1.md`.

The client's notes on a brand's page (header "Petra", "Mediterranean-Levantine at Dempsey Hill"):

1. "Can we update / edit boilerplate here?"
2. "Logos - can we upload multiple files"

## What exists

- A brand has a `line` (the sentence under its name), set once by `brand.create`, and no other
  about text. The voice's summary is edited in the Voice section already. The runtime role may not
  update `line` (0013 revokes `UPDATE` on `brands` and grants columns one by one).
- The kit keeps one logo, `brand_kits.logo` (`{src, name}`), replaced by `kit.logo`. The page
  uploads one image (`accept="image/*"`) through `POST /brands/:id/media` (`media.create`, at most
  500 MB) and stores the file's address. Every screen reads the main logo through `BrandLogo`.
- The row rules: every member of a brand's company reads and changes its settings and its kit;
  only owners and admins add a brand.

## Phase 1 (one phase)

1. **Pack 1.26.0**, additive. `brand_kits.logos jsonb` (at most 20, `{id, src, name}`, in the
   order added); `logo` stays the main logo and gains its `id`. Backfill: a kit's logo becomes its
   first logo under the id `logo`. `GRANT UPDATE (line) ON brands`.
2. **Moves**, for every member of the brand's company (`brand.reachable`, the row rules):
   `brand.line` (at most 120 characters, no control characters, spaces collapsed);
   `kit.logo_add` (the client's id; a brand with no main logo gets this one; the same id again
   changes nothing; `TOO_MANY_LOGOS` at 20); `kit.logo_main` (`kit.logo_found`); `kit.logo_drop`
   (the main one hands over to the first of the others; idempotent). `kit.logo` replaces the main
   logo in its place. Every logo address starts with `http(s)://` or one `/`.
3. **Web.** The line is a field in place under the name (Enter or leaving saves, Escape puts it
   back), as the Creators sidebar edits a name. The Logo section becomes Logos: Upload takes several
   images, and so does a drop on the section; each tile has a menu with Make main logo, Download and
   Remove. Two looks behind `?look=a|b` for the owner to pick: A, equal tiles with a ring on the
   main one; B, the main one large and the others small (A picked; B removed). Images only, 20 MB each, 20 a brand, said in one line.
4. **Tests.** Pack cases (`tests/logos.json`), the 0033 backfill (`upgrade.test.ts`), routes, the
   store on the core (order of adds, a failed upload), the page (several at once, main, remove,
   line).
5. Playwright at 1440 px on the core with the demo data; full gate; adversarial review; changelog.

## Release (the owner)

1. Merge, then the Production workflow's `release` task with version 1.26.0, then `deploy`.
2. No agent loadout change is needed for the screens. An agent that should edit logos or the line
   needs `kit.logo_add kit.logo_main kit.logo_drop brand.line` in its loadout.
