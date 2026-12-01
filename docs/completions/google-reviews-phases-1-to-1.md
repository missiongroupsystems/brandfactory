# Google Reviews: phases 1 to 1

Proposal: `google-reviews-proposal.md` (with the research on Google auth and what phase 2 needs).
Plan: `google-reviews-plan.md`.

## Phase 1: the Reviews page on demo data

**What shipped.** A Reviews page at `/reviews`, with a nav entry after Inbox (header and phone tab
bar, with a star glyph). It lists the brand's Google reviews with the reply to post beside each:
an AI draft in the brand's voice, edited in place, Regenerate for another, Post reply, and the
posted reply as Google shows it ("Posted on Google · Just now"). The header's brand switcher
offers All brands on this page, with the page's own flag (`features/reviews/reviews-all.ts`),
cleared when the person leaves, as Connections does. On All brands every review leads with its
brand's coin and name, and a strip above the list gives each brand's rating and what it has
left to reply to.

Three looks behind `?look=a|b|c`, for the owner to pick one:

- **A, side by side** (the default): one row per review, the review on the left and its reply on
  the right; on a phone the reply sits under its review.
- **B, list and pane**: a list on the left, the open review above its editable reply on the right,
  as the Inbox; on a phone a tapped review opens full screen.
- **C, by status**: one column of cards under Needs reply and Drafted, with Posted folded shut at
  the end. A card keeps the group it had when the page opened, so a draft or a post never moves it
  away from under the pointer; its mark says where it stands now.

**Data.** `src/data/reviews.ts`: 22 invented reviews (Casa Vostra 8, Temper 7, Carlitos 7), each
brand with reviews in all three states; two are ratings with no words (Casa Vostra, Temper). Each open review carries
two drafts written from the brand kit's voice (`src/data/brand-kit.ts`), the Inbox's pattern of
replies already written per message. A test checks that no draft uses a word the kit says to
avoid.

**Logic.** `src/features/reviews/model.ts`: `statusOf`, `draftOf`, `replyOf`, `ordered` (two
stars or fewer that need a reply first, then newest first, the posted last; a review posted in
this visit stays where it was), `filtered` (To reply, Posted, All; and 1 to 3 stars only),
`counts`, `average`, and `googleAgo` ("a week ago", as Google says it). `reviews-store.ts` holds
the work in memory, outside React, as the Inbox's store; the header's quiet count reads it.

**Filters.** Two only: the status tabs (A and B; C groups by status itself) and one "1–3 ★"
toggle for the critical ratings, which a team reads first.

**On the core.** `reviewsOf` reads the demo through `demoOf`, so a real brand shows no invented
review; the page says "No reviews yet." with "Google reviews arrive once Google Business Profile
is connected." (`reviews-remote.test.tsx`).

**Tests.** `model.test.ts` (21), `reviews-store.test.ts` (5), `reviews-page.test.tsx` (23: each
look lists worst first with the nav's count, drafts with the focus on the new draft,
regenerates, posts an edit, shows All brands with each review's brand and the nav's count for
every brand, leaves All brands for a picked brand and when the person leaves the page, and the
critical filter; the posted last on All; the tab counts under the filter and its empty state;
look C's groups), `reviews-remote.test.tsx` (1). 50 new tests.

**Review.** A fresh review of the diff (a separate cloud session) found: no changelog entry yet;
the keyboard focus lost after Draft reply and Regenerate (the box now stays mounted, read only
while the AI writes, and takes the focus after); the nav's count on All brands named one brand;
the empty state and the tab counts ignored the 1–3 star filter; the toggle's name; a "Writing"
status with no text; tests that did not check what they named; and plan and data figures in
these documents. Each is fixed.

**Visual check.** Playwright, at 1440 × 900 (Chromium), on a Pixel 7 (Chromium) and an iPhone 15
(WebKit), for each look: one brand, All brands, a review with its draft, after Post. Fixes made
from the screenshots: an empty reply box made "Draft reply" the one dark button (Post shows once
there is text), B's list rows show the status as a mark alone so the reviewer and age are not
cut, a status never wraps on a phone (the mark alone there), C keeps a drafted card in its
group, and C's page is as wide as its column.

**Not done.** No Google call, server, pack or migration (phase 2, in the proposal). Editing or
deleting a reply once posted. The owner picks a look; a follow-up ships that look only and
deletes the others.
