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

**The layout: list and pane.** Three looks went up behind `?look=a|b|c`: A, side by side (one
row per review, its reply on the right); B, list and pane; C, cards grouped by status. The owner
picked **B**, and A, C and the `?look=` flag are gone (`list-and-pane.tsx`, `ListAndPane`). A list
on the left, worst first; the open review on the right, its reply under it, as the Inbox. A desktop
always shows one open (the first, until the person picks another); a phone shows the list first
and opens a tapped review full screen, with "Reviews" to go back. A review posted in this visit
stays in "To reply", ticked, until the view changes.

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

**Filters.** Two only: the status tabs (To reply, Posted, All) and one "1–3 ★"
toggle for the critical ratings, which a team reads first.

**On the core.** `reviewsOf` reads the demo through `demoOf`, so a real brand shows no invented
review; the page says "No reviews yet." with "Google reviews arrive once Google Business Profile
is connected." (`reviews-remote.test.tsx`).

**Tests.** `model.test.ts` (21), `reviews-store.test.ts` (6, with Regenerate after the team's own
words), `reviews-page.test.tsx` (14: the list worst first with the first review open and the
nav's count, a picked review opens, a draft with the focus on it, Regenerate, an edit posted,
All brands with each review's brand and the nav's count for every brand, leaving All brands for
a picked brand and when the person leaves the page, the critical filter, the posted last on All,
the tab counts under the filter and its empty state, a review posted here kept in view, and a
phone's list then full screen with the focus and closed on Escape, the focus kept where the person went while the AI
writes, and the mean rating read as its figure), `reviews-remote.test.tsx` (1). 42 new tests.

**Review.** A fresh review of the diff (a separate cloud session) found: no changelog entry yet;
the keyboard focus lost after Draft reply and Regenerate (the box now stays mounted, read only
while the AI writes, and takes the focus after); the nav's count on All brands named one brand;
the empty state and the tab counts ignored the 1–3 star filter; the toggle's name; a "Writing"
status with no text; tests that did not check what they named; and plan and data figures in
these documents. Each is fixed. A second review found three low items: the changelog's "two
drafts each" (only open reviews carry drafts), look C's group counts (gone with C), and
Regenerate after the team's own words skipping the first AI draft (`ReviewWork.shown` now
records an AI draft on screen; a test fails without it). A third review, of the B-only diff,
found: the focus lost after Post reply (the posted reply now takes it), the phone's full screen
not taking the focus (it is now a dialog that focuses Back, makes the page under it inert and gives
the focus back to the row), the empty text under "1–3 ★" on All, and two stale lines in these
documents. Each is fixed, with tests. A fourth review found two low items: the new draft took the
focus back from wherever the person had gone meanwhile (it now takes it only from the button
pressed), and the mean rating's stars read as a rounded figure (they now read "3.6 out of 5
stars"). Both are fixed, with tests. A fifth review found that Escape did not close the phone's
full screen; it does now, with a test.

**Visual check.** Playwright, at 1440 × 900 (Chromium), on a Pixel 7 (Chromium) and an iPhone 15
(WebKit), for each look and then again for B alone: one brand, All brands, a review with its
draft, after Post. Fixes made from the screenshots: an empty reply box made "Draft reply" the one
dark button (Post shows once there is text), the list rows show the status as a mark alone so the
reviewer and age are not cut, a status never wraps on a phone, the phone list lines up with the
page edge, the open review names its status in words, and seven nav items fit at 800 px.

**Not done.** No Google call, server, pack or migration (phase 2, in the proposal). Editing or
deleting a reply once posted.
