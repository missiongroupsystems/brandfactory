# Brand edit: phases 1 to 1

Plan: `brand-edit-plan.md`. Branch `feat/brand-edit`, release 2.79.0, pack brandbase 1.23.0,
migration `0033_brand_logos.sql`.

## Phase 1

### What changed

- **Pack 1.23.0** (additive). `brand_kits.logos` keeps up to 20 logo files, `{id, src, name}`, in
  the order added (a `CHECK` holds the limit). `brand_kits.logo` stays the main logo, the one every
  screen reads, and now carries its `id`. The migration makes each kit's logo its first logo
  under the id `logo`, under lifted row rules (as 0024), and can run again. Functions
  `logo_held(logos, id)` and `logos_less(logos, id)`. `GRANT UPDATE (line) ON brands`.
- **Moves.** All for every member of the brand's company (`brand.reachable` and the row rules),
  as its other settings; an outsider gets not-found.
  - `brand.line`: the line under the brand's name, at most 120 characters, no control
    characters, spaces collapsed, blank allowed.
  - `kit.logo_add`: one more logo under the client's id, after the others. A brand with no main
    logo gets this one. The same id again changes nothing. At 20 the update itself answers
    `TOO_MANY_LOGOS` (409), so two adds at once cannot pass the limit.
  - `kit.logo_main`: makes one the main logo (`kit.logo_found`, 404).
  - `kit.logo_drop`: removes one; the main one hands over to the first of the others, or the brand
    has none. A logo already gone answers the kit as it is. The stored file stays.
  - `kit.logo` now replaces the main logo in its place among the logos; a brand with none gets it
    as its first.
  - Every logo address must start with `http://`, `https://` or a single `/`. A `blob:`,
    `data:`, `javascript:` or `//host` address is refused (`kit.logo` refused only `blob:`).
- **Web.**
  - The line under the brand's name is a field in place, as the Creators sidebar edits a name.
    A press puts the cursor in it; Enter or leaving saves a line that changed; Escape puts the
    saved line back. It grows to two lines when long. The store (`setLine` in `posts-store.tsx`)
    saves through `PUT /brands/:id/line`, and the brand's state sets the line again after a refusal.
  - The Logo section is now Logos. Upload takes several images at once (`multiple`), and a drop of
    several files on the section does the same (the composer's `DropZone`, "Drop to add"). Each
    logo shows at once from the browser's copy, faded until it is stored; the uploads run side by
    side and the kit adds them in the order picked. A file that does not upload goes, with one line.
    Only images, at most 20 MB each and 20 a brand; one line says what was left out.
  - Each tile has a menu at its top right, on hover or focus (always on a touch screen): Make main
    logo, Download, Remove. A tile still uploading has no menu.
  - Two looks behind `?look=a|b`. **A** (the default): equal 120 px tiles, the main one with a ring.
    **B**: the main logo large (152 px) and the others small (72 px) beside it.
  - The new-brand form puts its logo on the kit through `kit.logo`, as before.
  - Routes `POST /brands/:id/kit/logos`, `PUT /brands/:id/kit/logos/:logo/main`,
    `DELETE /brands/:id/kit/logos/:logo`, `PUT /brands/:id/line`. Bubbles draws a logo card for the
    new logo moves.
- **Demo seed.** Each demo kit's logo is its first logo, as the migration makes it.

### Not changed

- The brand has no about text past its line, so there is nothing more to edit in the header. The
  voice's summary stays in the Voice section. The brand's name is not editable.

### Checked

- Playwright, Chromium at 1440 x 900, on a local core with the demo data (`demo/web.sh` on a
  throwaway Postgres 16 cluster) and `pnpm dev` with `NEXT_PUBLIC_CORE_URL`. Steps: edit the line,
  Enter, reload (the new line is kept); upload two logos at once (faded, then stored); drop one more
  file on the section; make the wordmark the main logo; remove one; reload (three logos, the
  wordmark main, the header's switcher shows it); look B. Screenshots under the session scratchpad
  `brand/` (01 to 18).

### Release

1. The Production workflow's `release` task with version 1.23.0, then `deploy`. Release the pack
   before the web deploy: an older core refuses the new routes, and the page then shows what is
   stored.
2. No agent loadout change is needed for the screens. An agent that should edit logos or the
   line needs `kit.logo_add kit.logo_main kit.logo_drop brand.line` in its loadout.

### Review

Fresh reviewer sessions read the whole diff, with no word of what was found before.

1. Round 1: `/\host` passed the address pattern (a browser reads it as `//host`), now refused;
   `kit.logo_main` now checks the logo in its own update (404, never a 500); the line no longer
   resets while a person types in it, and Enter while an input method composes picks the word;
   the line is cut by whole characters; Download opens a file on another host in a new tab;
   Remove puts the focus on Upload.
2. Round 2: two picks in a row could reach the core out of order (each had its own queue), now
   one queue per brand; a failed upload is handled at once, never left unhandled; the backfill
   keeps only an address the new moves take; Make main logo puts the focus on Upload; the logo
   of a core before 1.23.0 gets the id `logo`, so its tile is the main one. `kit.logo` reads the
   kit `for update` (the lock `kit.found` takes already covers it).

### Known limits

- The main logo shows as a round avatar across the app, so a wide wordmark as the main logo is cut
  at the sides there.
- A removed logo’s stored file stays in storage.
- Before 1.23.0 a kit logo could hold any address but `blob:`; the migration drops one that is not `http(s)://` or a path on this host, so that brand shows its initials.
- Logos have no names past their file names, and no order of their own past the order added.
