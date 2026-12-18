-- brandbase 1.38.0: old reviews come in as read (docs/completions/reviews-read-on-arrival-phases-1-to-1.md).
-- The first good read of a location brings every review Google lists for it, some of them years
-- old. Each review that read adds is marked read on arrival, for every person: it does not count
-- on the Inbox's red badge and shows no unread dot. A later read adds a new review unread, as
-- before. The mark changes nothing else: a review with no reply stays in To reply.
--
-- review.upsert sets the mark from 1.38.0 on. Additive: a server on 1.37.0 between this migration
-- and the promote writes no mark, and its new reviews arrive unread, as on 1.37.0.

ALTER TABLE brandbase.reviews ADD COLUMN read_on_arrival boolean NOT NULL DEFAULT false;

-- The reviews kept before this version. No row says when a location was first read, so the first
-- read is taken as the earliest time a review of that location was kept (reviews.synced_at). Every
-- review written before it came in on that first read. A review changed on Google later has a
-- later synced_at, but its created_at stays before the first read, so it is marked too. The
-- forced row rules hold the table's owner too, so they are lifted for this statement and forced
-- again (as in 0019 and 0040).
ALTER TABLE brandbase.reviews NO FORCE ROW LEVEL SECURITY;
UPDATE brandbase.reviews r
  SET read_on_arrival = true
  FROM (
    SELECT brand_id, location, min(synced_at) AS first_read
    FROM brandbase.reviews
    GROUP BY brand_id, location
  ) f
  WHERE f.brand_id = r.brand_id AND f.location = r.location AND r.created_at < f.first_read;
ALTER TABLE brandbase.reviews FORCE ROW LEVEL SECURITY;
