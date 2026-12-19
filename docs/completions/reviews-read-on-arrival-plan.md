# Old reviews come in as read — plan

Release 2.96.1, pack 1.38.0. Completion: `reviews-read-on-arrival-phases-1-to-1.md`.

## Problem

Production shows 1,541 old Google reviews as unread under "To reply", some of them years old, and
the Inbox badge says 99+. A location's first read brings every review Google lists, and each one
arrives unread. The read marks (`inbox_seen`, pack 1.35.0) are per person and brand, and Mark all
as read saves at most 1,000 items per brand, so a person cannot clear them.

## Rule (the owner's)

- When a location is read for the first time (no good read in `review_syncs` yet), each review it
  adds is already read, for everyone.
- Later reads add new reviews unread, as now.
- "To reply" does not change: an old review with no reply stays in it. Only its unread mark and
  its count on the badge change.
- Fix production's data in the same release: mark as read every review that came on the first
  read of its location; with no such marker, every review written before its location was linked,
  or before the release.

## Steps

1. Migration 0041: `reviews.read_on_arrival`, additive, and the backfill. No row records the first
   read, so it is taken as the earliest `reviews.synced_at` of the brand and location.
2. `review.upsert` sets the mark on insert while the location has no good read; `review.list`
   answers it as `read`. Pack 1.38.0 (main is at 1.37.0 and 0040).
3. Web: the review's `readOnArrival`; `openKeys` leaves it out (the badge, Mark all as read, the
   1,000 limit), and the Inbox row shows no unread dot.
4. Tests: a pack case, an upgrade test, the connect job, and web tests for the badge, the limit
   and the row.
5. Release: the `release` task for 1.38.0, then the web deploy, in either order.
