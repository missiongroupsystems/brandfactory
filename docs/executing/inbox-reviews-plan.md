# Inbox and Reviews in one: implementation plan

The proposal is `inbox-reviews-proposal.md`. One phase; the owner then picks a look.

## Phase 1: one Inbox, three looks, the red badge

1. **Pack 1.33.0** (`packs/brandbase`). Migration `0039_inbox_seen.sql` (additive): `inbox_seen`
   (`user_id`, `brand_id`, `item`, `seen_at`), forced row rules (the caller's own rows, on a brand
   they reach). Moves `inbox.seen` and `inbox.mark_seen`; rule `inbox.seen_by_a_person`. Cases in
   `tests/seen.json`: marks per person and brand, the replace (an item that left drops, a kept one
   keeps its time, an empty list clears), no one else's marks, a brand not reached, an agent, a
   caller with no account or a deactivated one, an item that names neither a message nor a review.
   The ontology names the table. The version follows 1.31.0 (#61) and 1.32.0 (#62); the migration
   number follows their 0037 and 0038.
2. **Routes** (`src/lib/core-routes.ts`): `GET /inbox/seen` → `inbox.seen`;
   `PUT /brands/:b/inbox/seen` → `inbox.mark_seen`, the brand from the path.
3. **Stores.** `features/inbox/seen-store.ts`: the marks (the demo's in `localStorage`, the core's
   loaded once the account loads), `openKeys`, `unread`, `useUnread`, `markAllRead`, `badge`
   ("99+"). `inbox-store.ts`: `useInboxState`, `inboxStateOf`, `useWaiting(brandIds)`.
   `inbox-scope.ts`: the brands the Inbox shows. `inbox-view.ts`: the look and the view in the
   address, the look kept for the session.
4. **Nav.** `app-header.tsx` and `tab-bar.tsx`: one Inbox item with the red badge; no Reviews
   item (and no star glyph). `brand-switcher.tsx`: All brands on `/inbox`, with the flag that was
   Reviews' (`reviews-all.ts`), cleared when the person leaves the Inbox.
5. **Routes of the app.** `app/inbox/page.tsx` reads `view` and `look`; `app/reviews/page.tsx`
   redirects to `/inbox?view=reviews`.
6. **The page.** `inbox-page.tsx`: `InboxPage` chooses the look and follows the address; look A's
   switch (`Segments`) and `MarkRead`; the messages' body takes the shared head (`page-head.tsx`).
   `reviews-page.tsx`: `Reviews` (look A's reviews), `useReviewsSource` and `ReviewsBody` (the
   empty, failed, unlinked and All brands states) for reuse. `combined.tsx`: looks B and C, and
   look A's messages on All brands.
7. **Tests.** `inbox-looks.test.tsx` (the nav, the badge and the brand switcher, Mark all as
   read, each look, All brands), `seen-remote.test.tsx` (the marks on the core, a new message
   after Mark all as read), `reviews-redirect.test.tsx` (the redirect, "99+"), the route mapping
   in `core-routes.test.ts`; the Inbox and Reviews tests updated for one page.
8. **Visual check.** Playwright on static data, at 1440x900 and on an iPhone 15, for each look:
   the top bar with the badge, the messages, the reviews with a draft open, All brands, Mark all
   as read, the phone's tab bar and an open review.
9. **Review.** Fresh adversarial reviews of the whole diff until a pass has no high or medium
   item; the full gate; a changelog entry with the test count.
