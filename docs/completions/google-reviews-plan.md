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
6. `src/app/reviews/page.tsx` reads `?look=`; `src/features/reviews/reviews-page.tsx` holds the
   page's head and the All brands strip, `parts.tsx` the shared parts (stars, head, reply box,
   filters) and `looks.tsx` the three looks:
   - **A, side by side**: one row per review, the review on the left and its reply on the right.
   - **B, list and pane**: a list on the left, the open review above its editable reply on the
     right, as the Inbox; on a phone the review opens full screen.
   - **C, by status**: one column of cards under Needs reply, Drafted and Posted.
7. Tests in `reviews-page.test.tsx`: each look lists the brand's reviews, All brands marks each
   review with its brand, a draft edits, Regenerate writes the next draft, Post shows the posted
   reply, the filters, and the core shows no demo review.
8. Playwright screenshots of each look at 1440x900, on a Pixel 7 and on an iPhone 15; comparison
   images; a fresh review of the diff.
9. Changelog entry and the completion document `docs/completions/google-reviews-phases-1-to-1.md`;
   this plan moves beside it.

Once the owner picks a look, a follow-up ships that look only and deletes the others.
