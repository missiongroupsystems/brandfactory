# Old reviews come in as read — phases 1 to 1

Release 2.96.1, pack 1.38.0, migration `0041_reviews_read_on_arrival.sql`.

## Phase 1 — the mark, the backfill and the badge

**Problem.** The first read of a Google location brings every review Google lists for it, some
of them years old. Each one came in unread, so production showed 1,541 old reviews as unread under
"To reply", and the Inbox badge said 99+. A person's read marks (`inbox_seen`, pack 1.35.0) are
per person and brand, so no mark of theirs could cover reviews that had not loaded yet, and Mark
all as read saves at most 1,000 items per brand.

**Rule.** A review that a location's first good read adds is read on arrival, for every person.
The first good read is the read before the location has a `review_syncs` row with `synced_at` set.
A first read that failed part way is still the first read, so the next run's reviews of that
location also come in as read. A later read adds a new review unread, as before. A change on
Google keeps the mark as it was. "To reply" does not change: an old review with no reply stays in
it. Only its unread dot and its count on the badge go.

**Pack.**

- `reviews.read_on_arrival boolean NOT NULL DEFAULT false` (0041, additive).
- `review.upsert` sets it on insert: true while the location has no good read.
- `review.list` answers it as `read` on each review.
- The backfill: no row records when a location was first read. 0041 takes the first read as the
  earliest `reviews.synced_at` of that brand and location, and marks every review written before
  it. A review changed on Google later has a later `synced_at`, but its `created_at` stays before
  the first read, so it is marked too.

**Limits of the backfill.**

- If every review of a first read changed on Google later, the estimate of the first read moves
  later. A review that a later read added before that time is then marked read too.
- The backfill decides by when a review was written; the live rule decides by the read that
  added it. A review written before the first read but added by a later read (an old review that
  Google showed late, for example after its moderation, or one the first read's page limit left
  out) is marked read by the backfill, but a later read adds such a review unread. Production has
  no row that tells these reviews apart, and the owner's rule names this fallback ("written before its
  location was linked, or before the release").

**Web.** `readOnArrival` on a review from the core. `openKeys` (the items that can be unread: the
badge, Mark all as read and the 1,000 limit) leaves such a review out, and the Inbox row shows no
unread dot for it.

**Tests.**

- Pack: "the reviews a location's first read brings come in as read…" (`tests/reviews.json`):
  the first read, a first read that failed part way, a second location, a change that keeps a
  read mark and a change that keeps an unread one.
- Upgrade: the 0041 backfill on a 1.37.0 database (`upgrade.test.ts`).
- Connect: the reviews job's first read and a first read that stopped part way
  (`google-reviews.test.ts`).
- Web: the badge count and Mark all as read's keys, the 1,000 limit with old reviews
  (`reviews-google-remote.test.tsx`), and the Inbox row with no unread dot
  (`seen-remote.test.tsx`).

**Release.** Run the `release` task for pack 1.38.0 (migrate 0041, then promote). The order with
the web deploy does not matter: a 1.37.0 server writes no mark (its new reviews come in unread, as
now), and a web app on a 1.37.0 core gets no `read` and counts as before. The server code is not
changed.

**Rollback.** A rollback of the web app or the pack to 1.37.0 is safe to run, but it has a cost.
On 1.38.0, Mark all as read saves no mark for a review that came in as read, and it drops a stored
mark of such a review (`seen-store.ts`, `merged`: a known item that is not open drops away). After a
rollback the core gives no `read`, so those reviews are unread again for each person who pressed
Mark all as read on 1.38.0: the badge can show 99+ again until they press it once more (at most
1,000 items per brand). Migration 0041 is additive: its column stays and does no harm on 1.37.0.
