# Google Reviews: implementation plan

The proposal is `google-reviews-proposal.md`. Phase 1 shipped in 2.83.0. Phase 2 is built before
the owner has Business Profile API access, against a fake Google, so it is ready when access
comes.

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
9. Changelog entry and the completion document (now `docs/completions/google-reviews-phases-1-to-2.md`);
   this plan moves beside it.

## Phase 2: Google Business Profile for real

Branch `feat/google-reviews`. Pack 1.30.0, migration `0036_google_reviews.sql`. No real Google or
OpenRouter call: every test uses a fake.

1. **Pack.** Migration 0036: `google` joins the accounts' platforms and may link to several
   brands; tables `reviews`, `review_drafts`, `review_replies`, `review_syncs`, each with
   row-level security by brand. Moves: `review.list` (the page), internal `account.google_list`,
   `account.google_location`, `review.sync_due`, `review.upsert`, `review.synced`,
   `review.draft_due`, `review.voice`, `review.draft_add`, `review.spend_today`,
   `review.reply_claim`, `review.reply_done`. `account.*` take `google`; `account.forget` drops
   the brand's reviews with it. Tests in `tests/reviews.json`.
2. **Google app** (`google.ts`): sign-in URL, sealed state, the code exchange (tokens and the
   person's account), refresh, every account's locations, a page of reviews, the reply. Errors as
   `GoogleReconnect` (401, `invalid_grant`), `GoogleLimited` (429), `GoogleRefused` (403) and
   `GoogleError` (others), each with Google's status word only.
3. **Routes** (`google-routes.ts`): `POST /brands/:b/google/connect`, `POST /google/connect-all`,
   `POST /google/callback`, `GET /brands/:b/google` (the account, its location and the
   locations to pick from), `PUT /brands/:b/google/location`, `DELETE /brands/:b/google`,
   `POST /brands/:b/reviews/:id/reply`, `POST /brands/:b/reviews/:id/draft`. `GET /platforms`
   says `gbp` and `reviewDrafts`. `env.ts` reads `GOOGLE_*` (all three or none).
4. **Sync and drafts** (`google-reviews.ts`): every 15 minutes as `REVIEWS_AS` (else
   `META_WEBHOOK_AS`); one location at a time, 1 s between calls, at most 10 pages on a first
   sync and 3 after; backoff per brand on 429 and 5xx (15 minutes, doubled, at most 6 hours);
   counts only in the log. Then drafts for new reviews: OpenRouter, the brand kit's voice, a daily
   cap (`REVIEWS_DAILY_USD`, default 1, counted from the stored drafts' cost after a restart) and
   a per-review cap (`REVIEWS_DRAFTS_PER_REVIEW`, default 5).
5. **Web.** `core-routes.ts` maps `GET /brands/:b/reviews` to `review.list`, and
   `ACCOUNT_ROUTES` names the eight Google routes (a test for each). The reviews store loads
   from the core; Draft reply and Regenerate call the server; Post reply waits for Google and
   shows a short reason with Retry on a failure. The phase 1 layout stays. A brand with no
   location shows "Connect Google Business Profile" with a link to Connections. Connections: a
   Google Business Profile row (Connect, then the location picker; Change location, Disconnect),
   and a Google section on All brands (one sign-in, then a location for each brand, with a
   suggested match by name). `/connect/google` is the return page.
6. **Production check.** A read-only `reviews` task in `.github/workflows/production.yml`: per
   brand, linked or not, the review count, the last sync and the last error code.
7. **Verify.** Tests with a fake Google for every route, the sync, the reply and the refresh;
   the moves' tests; web tests through `request()` and `ACCOUNT_ROUTES`. Playwright screenshots at
   1440x900, Pixel 7 (Chromium) and iPhone 15 (WebKit). Fresh reviews of the whole diff until one
   pass is clean.
8. Changelog 2.85.0; the completion document is `google-reviews-phases-1-to-2.md`, and the
   proposal and this plan move beside it.

