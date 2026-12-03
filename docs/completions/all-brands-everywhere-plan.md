# All brands everywhere — plan

Proposal: `docs/completions/all-brands-everywhere-proposal.md`. One phase.

## Phase 1

### The flag

1. `features/all-brands/all-brands.ts`: `allBrands()`, `setAllBrands()`, `useAllBrands()`,
   `restoreAllBrands()`. The flag lives in `sessionStorage` (`ALL_BRANDS_KEY` in `lib/remote.ts`)
   and mirrors into the calendar's place, so the calendar reads it unchanged.
2. `BrandProvider` restores it after mount (no hydration mismatch). `signOut()` clears it.
3. Delete `reviews-all.ts` and the flag in `connections-all.ts` (the Pinterest flow mark stays).
   The return pages (Pinterest, Google, TikTok, Meta) set the one flag.
4. The composer's and the TikTok inbox's links to Connections clear All brands first.

### The switcher

1. `pageKind(pathname)` sorts pages into many, one and item.
2. The switcher offers All brands on many and one pages. On an item page the pill names the
   item's brand and the flag stays underneath.
3. A brand picked from the menu ends All brands (`usePickBrand`).

### Writes go to the right brand

1. `posts-store.tsx`: every brand-bound write takes the brand (`movePostIn`, `planPostIn`, …);
   `build(id)` makes a `BrandValue` for any brand, with stable function identities.
2. `<BrandScope brandId>` re-provides the brand context, so a card inside reads and writes its own
   brand. `useClaimBrand()` makes the scope's brand the brand on screen before an item opens.
3. `RemoteSync` reloads every brand on an All brands page.

### Pages

1. Ideas: a merged grid of every brand's ideas, each with its logo, and a brand filter; "New idea"
   asks the brand. The moodboard on All brands takes picks from one brand at a time.
2. Creators: follows the switcher; the page's own brand dropdown is gone. "Import sheet" asks the
   company when there are several.
3. Bubbles: the chat says "all brands" to the agent; each card shows its brand's logo and opens on
   its brand; the moodboard tray has a brand row.
4. Feed, Brand kit: `<OneBrand>` in the route file shows a row per brand (the owner's pick, c,
   of three looks).

### Tests

- `features/all-brands/all-brands.test.tsx`: the rule across pages, item pages, the calendar
  mirror, per-tab restore and sign-out, page kinds, `BrandScope`.
- `features/all-brands/views.test.tsx`: Ideas, New idea picker, Plan it on the right brand, the
  one-brand moodboard selection, Creators, the Feed and Brand kit rows.
- `features/all-brands/scope-remote.test.tsx`: on the core, scoped writes go to the scope's brand.

### Check

Playwright on static data at 1440×900 and 393×852: the switcher menu on each page, Ideas,
Creators and Bubbles on All brands, the New idea picker, Feed and Brand kit.
