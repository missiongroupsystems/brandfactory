# Google Reviews: implementation plan

The proposal is `google-reviews-proposal.md`. This plan covers phase 1; phase 2 is planned once
the owner has Business Profile API access.

## Phase 1: the Reviews page on demo data

1. `src/data/reviews.ts`: `Review` (`id`, `brandId`, `author`, `stars`, `text`, `minutes`,
   `status`, `drafts`, `reply`), seven or eight reviews per demo brand, `REVIEWS_BY_BRAND`.
2. `src/features/reviews/model.ts`: `statusOf`, `ordered`, `filtered`, `counts`, `average`,
   `googleAgo`. Tests in `model.test.ts`.
3. `src/features/reviews/reviews-store.ts`: `reviewsOf`, `allReviews`, `useWork`, `editDraft`,
   `writeDraft`, `regenerate`, `postReply`, `resetReviews`, `useToReply`; `reviews-all.ts` for the page's own
   All brands flag. Tests in `reviews-store.test.ts`.
4. `src/components/brand-switcher.tsx`: offer All brands on `/reviews`, with the page's flag.
5. `src/components/app-header.tsx` and `tab-bar.tsx`: a Reviews entry after Inbox; the header
   shows the count to reply to (every brand's on All brands), the tab bar shows none.
6. `src/app/reviews/page.tsx`; `src/features/reviews/reviews-page.tsx` holds the page's head and
   the All brands strip, `parts.tsx` the shared parts (stars, head, reply box, filters). Three
   looks went up behind `?look=a|b|c`: A, side by side; B, list and pane, as the Inbox; C, cards
   by status. The owner picked B: `list-and-pane.tsx` is the only layout, and A, C and the flag
   are deleted.
7. Tests in `reviews-page.test.tsx`: the page lists the brand's reviews, All brands marks each
   review with its brand, a draft edits, Regenerate writes the next draft, Post shows the posted
   reply, and the filters; in `reviews-remote.test.tsx`, the core shows no demo review.
8. Playwright screenshots of each look, then of B alone, at 1440x900, on a Pixel 7 and on an
   iPhone 15; comparison images of the three looks; a fresh review of the diff until one is clean.
9. Changelog entry and the completion document `docs/completions/google-reviews-phases-1-to-1.md`;
   this plan moves beside it.

