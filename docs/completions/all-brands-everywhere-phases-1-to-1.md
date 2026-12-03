# All brands everywhere — phases 1 to 1

Proposal: `all-brands-everywhere-proposal.md`. Plan: `all-brands-everywhere-plan.md`.
Branch: `feat/all-brands-everywhere`. Changelog: 2.88.0.

## Phase 1

### What landed

- **One flag.** `features/all-brands/all-brands.ts` holds All brands in session storage
  (`brandbase.all`), per tab. The calendar's place follows it. `reviews-all.ts` and the flag in
  `connections-all.ts` are gone. The return pages (Pinterest, Google, TikTok, Meta) set it.
- **Page kinds.** `features/all-brands/pages.ts`: many (Schedule, Ideas, Creators, Bubbles,
  Reviews, Connections), one (Feed, Brand kit), item (everything else, the Inbox included until
  the Inbox + Reviews work gives it an All brands view).
- **Switcher.** All brands on many and one pages; on an item page the pill names the item's
  brand and the flag waits underneath. A brand picked anywhere ends it.
- **Route rules.** `useAllBrandsRoutes()` in `RemoteSync`: Connections opened from an item page is
  that page's brand; the sign-in page ends All brands. The composer's and the TikTok inbox's
  Connect links pick their brand first.
- **Writes.** `posts-store.tsx` binds every brand-bound write to its brand. `<BrandScope>` gives a
  card its own brand. A scope for a brand the account does not have takes no write and shows no
  other brand's name.
- **Ideas.** Every brand's ideas in one grid, each with its logo; a brand filter on the view row,
  forgotten when All brands ends; New idea asks the brand; the moodboard takes picks from one brand
  at a time and plans the idea on that brand.
- **Creators.** Follows the switcher; its own brand menu is gone. Import asks the brand when the
  brands belong to several companies, and offers only brands with a company. An account of one
  brand sees every creator.
- **Bubbles.** The chat says "all brands"; a question with moodboard posts names their brand; each
  card shows its brand's logo and opens on its brand.
- **Feed and Brand kit.** `<OneBrand>` shows a row per brand: the owner's pick (c) of three looks.
  Looks a and b and the `?look=` flag are gone.

### Tests

- `features/all-brands/all-brands.test.tsx`: the rule across pages, item pages, Connections from
  an item page and from Ideas, the calendar mirror, per-tab restore and sign-out, page kinds,
  `BrandScope` and an unknown brand.
- `features/all-brands/views.test.tsx`: Ideas on All brands, the filter forgotten when All brands
  ends, the New idea picker, Plan it on the card's brand, the one-brand moodboard selection,
  Creators, the Feed and Brand kit rows.
- `features/all-brands/scope-remote.test.tsx`: on the core, scoped writes go to the scope's
  brand, and a scope for an unknown brand sends nothing.
- `features/roster/roster-one-brand.test.tsx`, `features/bubbles/chat-store.test.ts`: the account
  of one brand, and the brand of attached moodboard posts.

### Visual check

Playwright on static data, 1440×900 and 393×852: the switcher menu on each page, Ideas,
Creators and Bubbles on All brands, the New idea picker, the Feed and Brand kit rows, the Inbox
naming its brand.

### Left

- The Inbox's All brands view belongs to the Inbox + Reviews work. Until then the Inbox is an item
  page, and its tab count is the brand on screen's.
- The calendar's New menu on All brands still adds to the brand last picked, as before (the
  calendar grid is PR #62's).
- A pick from the Feed or Brand kit rows can draw the old brand's page for one frame while the
  brand cross-fades.
