# Brand edit: phases 1 to 1

Plan: `brand-edit-plan.md`. Branch `feat/brand-edit`, release 2.79.0, pack brandbase 1.26.0,
migration `0033_brand_logos.sql`.

## Phase 1

### What changed

- **Pack 1.26.0** (additive). `brand_kits.logos` keeps up to 20 logo files, `{id, src, name}`, in
  the order added (a `CHECK` holds the limit). `brand_kits.logo` stays the main logo, the one every
  screen reads, and now carries its `id`. The migration makes each kit's logo its first logo
  under the id `logo`, under lifted row rules (as 0024), and can run again. Functions
  `logo_held(logos, id)` and `logos_less(logos, id)`. `GRANT UPDATE (line) ON brands`.
- **Moves.** All for every member of the brand's company (`brand.reachable` and the row rules),
  as its other settings; an outsider gets not-found.
  - `brand.line`: the line under the brand's name, at most 120 characters, no control
    characters (C0, DEL, C1) or line separators, spaces collapsed, blank allowed.
  - `kit.logo_add`: one more logo under the client's id, after the others. A brand with no main
    logo gets this one. The same id again with the same address changes nothing; with another
    address it is refused (`kit.logo_id_free`, 409 `ID_TAKEN`). At 20 the update itself answers
    `TOO_MANY_LOGOS` (409), so two adds at once cannot pass the limit.
  - `kit.logo_main`: makes one the main logo (`kit.logo_found`, 404).
  - `kit.logo_drop`: removes one; the main one hands over to the first of the others, or the brand
    has none. A logo already gone answers the kit as it is. The stored file stays.
  - `kit.logo` now replaces the main logo in its place among the logos; a brand with none gets it
    as its first.
  - Every logo address must start with `http://`, `https://` or a single `/`, and hold no
    control character. A `blob:`, `data:`, `javascript:`, `//host` or `/\host` address is
    refused (`kit.logo` refused only `blob:`).
- **Web.**
  - The line under the brand's name is a field in place, as the Creators sidebar edits a name.
    A press puts the cursor in it; Enter or leaving saves a line that changed; Escape puts the
    saved line back. It grows to two lines when long. The store (`setLine` in `posts-store.tsx`)
    saves through `PUT /brands/:id/line`, and the brand's state sets the line again after a refusal.
  - The Logo section is now Logos. Upload takes several images at once (`multiple`), and a drop of
    several files on the section does the same (the composer's `DropZone`, "Drop to add"). Each
    logo shows at once from the browser's copy, faded until it is stored (its menu then offers
    Remove only); the uploads run side by
    side and the kit adds them in the order picked. A file that does not upload goes, with one line.
    Only images, at most 20 MB each and 20 a brand; one line says what was left out. On the core
    an SVG is drawn once in the browser and stored as a PNG of the same shape (1024 px on its
    longest side, `raster.ts`): the core serves a stored SVG as a download, never as an image
    (an SVG can carry script), so an SVG kept as it is showed as a broken image everywhere.
  - Each tile has a menu at its top right, on hover or focus (always on a touch screen): Make main
    logo, Download, Remove. A tile still uploading offers Remove only.
  - The layout is the owner's pick of two looks (A, of A and B behind `?look=`; B and the flag are
    gone): equal 120 px tiles in the order added, the main one with a fine ring. A tile still
    uploading is dimmed and pulses softly (not with reduced motion).
  - A wide or tall main logo, such as a wordmark, shows whole on white in the round brand coins
    (the switcher, the share page, the posted page), where it was cut at the sides; a square
    logo fills the coin as before (`BrandLogo` reads the image's shape once it loads). An SVG that
    reports the browser's default 300 x 150 (or no size) is measured by the viewBox on its `<svg>`
    tag, read once per address and only from this app, the browser's copy, SVG data or the core's
    files; one that cannot be read, such as an SVG on another host, is shown whole.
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
  wordmark main, the header's switcher shows it whole). Screenshots under the session scratchpad
  `brand/`.

### Release

1. The Production workflow's `release` task with version 1.26.0, then `deploy`. Release the pack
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
   of a core before 1.26.0 gets the id `logo`, so its tile is the main one. `kit.logo` reads the
   kit `for update` (the lock `kit.found` takes already covers it).
3. Round 3: the backfill cleared an old address the moves now refuse, with no copy; it now keeps
   every address, and Download is offered only for a safe one. A step of the add queue that throws
   no longer stops the brand's later adds. `brand.line` collapses spaces before it trims, as the
   page does. A stray brand in the 0019 upgrade test is gone. Not changed: the release numbers
   (0033 and 2.79.0 were assigned beside other branches; the pack is 1.26.0, the next free version, as the coordinator asked); Enter and
   Escape leave the line field, as the Creators sidebar's fields do; any `http(s)://` host
   (a known limit).
4. Round 4: a control character pasted in the line was refused by the pack, now a space; Enter
   and Escape no longer take the cursor out of the line field. An upload that never ended held
   back the brand's later adds; see round 5.
5. Round 5: an upload that never ended held back the brand's later adds; a refused line was sent
   again on blur, now the stored line shows once the person has saved; the line field shows a
   focus ring for the keyboard.
6. Round 6: a 3-minute limit (round 5's first fix) hid an upload that was only slow; now Remove on
   a tile still uploading takes it away at once and frees the queue, with no limit. `kit.logo_add`
   with a held id and another address is refused (`ID_TAKEN`, rule `kit.logo_id_free`), never a
   silent success. The line refuses C1 control characters too. A focus and a blur with no typing
   save nothing.
7. Round 7: a logo removed after its upload ended, while it waited for an earlier one, was still
   added; now its turn adds nothing. A tile with an old address `next/image` cannot load (kept by
   the migration) draws nothing, so the page cannot break on it.
8. Round 8: a tile drew an old `//host` or `/\host` address, now nothing (as Download); the line
   field had a browser limit of 120 UTF-16 units, so 60 emoji filled it, now the 120 characters
   are cut by `lineOf` as the pack counts them; a removed id was kept in a set for good.
9. Round 9: a long paste was cut only on save, with no sign, now the field stops at 120
   characters as it is typed; the field fits its height again when the window's width changes;
   a step of the add queue that throws takes its tile away and says so; a screen reader read each
   logo's name twice, now once, from the image ("…, main logo" for the main one).
10. Round 10: a tab or a newline in a logo address passed the "this host" rule (a browser drops
    it, so `/<tab>/host` is `//host`), now refused by the moves and drawn by no tile; typing not
    yet saved when another brand was picked was lost, now saved; a long paste with runs of spaces
    stopped early. Not changed: two `kit.logo_add` calls with one id and two addresses at once,
    since `kit.found` locks the kit first and they run one after the other.
11. Round 11: a key typed in the middle of a full line took the last character off, now a key
    past 120 characters adds nothing; the save on a brand switch went out with no change, now
    only for a changed line; the line refuses U+2028 and U+2029 too; one address rule for tiles
    and Download. Not changed: a stuck upload holds back later adds until Remove on its tile (a
    known limit).
12. Round 12: the field took 119 characters, not 120, and refused a long paste into a full
    field, now 120 fit and a paste is cut at 120. The plan went straight to `docs/completions/`
    with the code, on one branch, and not through `docs/executing/` first.
13. Round 13: no new defect. It named the stuck upload (a known limit), two adds of one id at
    once (`kit.found` locks the kit first, so the second sees the first and is refused), spaces
    outside ASCII that the pack may keep from a caller other than the page, and the two looks
    that waited for the owner's pick (look A since, the other gone).
14. After look A: fresh reviews of the later commits. The pulse showed (dim and pulse on two
    elements); the "+" tile went; the coin's shape tests prove the load ran (`data-shape`); an
    SVG at 300 x 150 is read only from this app, by its own `<svg>` tag, once; an uploaded SVG is
    stored as a PNG. Its drawing: `width` never matches `stroke-width`, a comment's `<svg` is
    skipped, an extreme shape keeps a side of 1 px, and the SVG is drawn with its width and
    height set to the canvas, so it is never squashed and draws in Firefox and Safari. Checked in
    Chromium, Firefox and WebKit with three SVGs (only a viewBox; only a width and a height; a
    size that differs from its viewBox): each gives a 1024 x 341 PNG of the whole drawing. An SVG
    with only a size in px gets that size as its viewBox, so it scales; a root tag is read past a
    ">" inside a quoted value; a prefixed `<svg:svg>` is drawn in the shape the browser gives it. Then the root is the
    first element after the prolog, its attributes are parsed as pairs (a name inside another
    value is never read), and a size in cm, mm, in, pt or pc counts in px; a size in %, em or
    ex gives no shape, and such an SVG is drawn as the browser sizes it. `viewBox` is read by its
    exact name and never written twice. Checked again in the three browsers, with a fourth SVG
    sized in cm.

### Known limits

- An SVG logo is kept as a PNG (1024 px on its longest side), not as the vector file. An SVG with
  no viewBox and no fixed size (none, or one in %) has no scale of its own: it is drawn at its own
  units in the browser's 300 x 150 box, small in the corner in Chromium and Firefox, larger in
  WebKit. Checked in all three; none comes out blank.

- The phone previews of a post show the main logo as the platforms do, cut to a circle.
- A removed logo’s stored file stays in storage.
- A logo may still come from any `http(s)://` host, as before; the moves do not check that the
  address is one of our stored files.
- Before 1.26.0 a kit logo could hold any address but `blob:`. The migration keeps such an
  address as it is; the page offers Download only for `http(s)://`, a path on this host, `blob:`
  or `data:image/`.
- Logos have no names past their file names, and no order of their own past the order added.
- An upload has no time limit. A slow one keeps its tile faded and holds back the brand's later
  adds; Remove on that tile frees them. A file removed while it uploads may still reach storage.
