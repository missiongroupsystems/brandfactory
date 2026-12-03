# Inbox and Reviews in one: implementation plan

The proposal is `inbox-reviews-proposal.md`. One phase. Three looks were on trial; the owner
picked the split, which is now the only layout.

## Phase 1: one Inbox, the split, the red badge

1. **Pack 1.35.0** (`packs/brandbase`). Migration `0039_inbox_seen.sql` (additive): `inbox_seen`
   (`user_id`, `brand_id`, `item`, `seen_at`), forced row rules (the caller's own rows, on a brand
   they reach). Moves `inbox.seen` and `inbox.mark_seen`; rule `inbox.seen_by_a_person`. Cases in
   `tests/seen.json`: marks per person and brand, the replace (an item that left drops, a kept one
   keeps its time, an empty list clears), no one else's marks, a brand not reached, an agent, a
   caller with no account or a deactivated one, an item that names neither a message nor a review.
   The ontology names the table. The version follows 1.34.0 (#63, no migration); the migration
   number follows 0037 (#61) and 0038 (#62).
2. **Routes** (`src/lib/core-routes.ts`): `GET /inbox/seen` → `inbox.seen`;
   `PUT /brands/:b/inbox/seen` → `inbox.mark_seen`, the brand from the path.
3. **Stores.** `features/inbox/seen-store.ts`: the marks (the demo's in `localStorage`, the core's
   loaded once the account loads), `openKeys`, `unread`, `useUnread`, `markAllRead`, `badge`
   ("99+"). `inbox-store.ts`: `useInboxState`, `inboxStateOf`, `useWaiting(brandIds)`.
   `inbox-scope.ts`: the brands the Inbox shows. `inbox-view.ts`: the view in the address
   (`/inbox` for the reviews, `/inbox?view=dms` for the messages).
4. **Nav.** `app-header.tsx` and `tab-bar.tsx`: one Inbox item with the red badge; no Reviews
   item (and no star glyph). `brand-switcher.tsx`: All brands on `/inbox`, with the flag that was
   Reviews' (`reviews-all.ts`), cleared when the person leaves the Inbox.
5. **Routes of the app.** `app/inbox/page.tsx` reads `view`; `app/reviews/page.tsx` redirects to
   `/inbox`. The header is opaque (`app-header.tsx`).
6. **The page.** `inbox-page.tsx`: `InboxPage` follows the address and keeps the view in it,
   `MarkRead`, the thread (`Thread`). `combined.tsx`: the split (the picker, the filter row, the
   list, the open item) and the reply's sequence. `motion.tsx`: the timings and the curve,
   `HeightTween`, `DoneButton`, `CheckDot`, `SentPanel` and `BoxToPanel`. `reviews-page.tsx`:
   `useReviewsSource` and `ReviewsBody` (the empty, failed and unlinked states). `parts.tsx`: the
   review's reply box becomes the posted panel in place.
7. **Tests.** `inbox-split.test.tsx` (the nav, the badge and the brand switcher, Mark all as
   read, the picker and its counts, the filter row, Post reply and Send with their hold and
   leave, a click that ends the sequence, reduced motion, All brands), `seen-remote.test.tsx` (the marks on the core, a new message
   after Mark all as read), `reviews-redirect.test.tsx` (the redirect, "99+"), the route mapping
   in `core-routes.test.ts`; the Inbox and Reviews tests updated for one page.
8. **Visual check.** Playwright on static data, at 1440x900 and on an iPhone 15: the reviews with
   a draft open, the DMs, the filter menu, All brands, the phone. The reply's motion recorded
   (a video and a per-frame trace of the rows' and the card's boxes) to check it has no jump and
   no blank frame.
9. **Review.** Fresh adversarial reviews of the whole diff until a pass has no high or medium
   item; the full gate; a changelog entry with the test count.
