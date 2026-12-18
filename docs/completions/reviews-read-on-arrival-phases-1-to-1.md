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
  the first read, so it is marked too. The limit: if every review of a first read changed later,
  the estimate moves later, and a review that a later read added before that time is marked read
  too.

**Web.** `readOnArrival` on a review from the core. `openKeys` (the items that can be unread: the
badge, Mark all as read and the 1,000 limit) leaves such a review out, and the Inbox row shows no
unread dot for it.

**Tests.** The pack case "the reviews a location's first read brings come in as read…"
(`tests/reviews.json`), the 0041 upgrade test (`upgrade.test.ts`), the connect reviews job's
first read and part-way first read (`google-reviews.test.ts`), and the web badge count
(`reviews-google-remote.test.tsx`).

**Release.** Run the `release` task for pack 1.38.0 (migrate 0041, then promote). The order with
the web deploy does not matter: a 1.37.0 server writes no mark (its new reviews come in unread, as
now), and a web app on a 1.37.0 core gets no `read` and counts as before. The server code is not
changed.
