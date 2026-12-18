-- brandbase 1.37.0: several Google Business Profile locations per brand
-- (docs/completions/gbp-multi-location-plan.md). A brand's Google account keeps a list of the
-- locations its reviews come from, details.locations, in place of 0036's one details.location.
-- Google Business Profile is connected while the list is not empty. The reading of each location
-- has its own row in `review_syncs`. Additive: no row is lost.
--
-- The new key of review_syncs breaks 1.36.0's review.synced (on conflict (brand_id)): it fails
-- from this migration until 1.37.0 is promoted, and a rollback to 1.36.0 breaks it. The release
-- task runs migrate and promote back to back.

-- The old key still counts: between this migration and the promote, 1.36.0's
-- account.google_location is live and writes only that key. 1.37.0's account.google_location
-- always removes it.
CREATE OR REPLACE FUNCTION brandbase.account_keys(platform text, details jsonb)
  RETURNS TABLE (key text, linked boolean)
  LANGUAGE sql STABLE
  AS 'SELECT x.key, x.linked FROM (VALUES
    (''pinterest'', ''pinterest'',
      coalesce(jsonb_array_length(details -> ''boards''), 0) > 0 OR details ->> ''board'' IS NOT NULL),
    (''google'', ''gbp'',
      coalesce(jsonb_array_length(details -> ''locations''), 0) > 0
        OR details -> ''location'' ->> ''id'' IS NOT NULL)
  ) AS x (platform, key, linked) WHERE x.platform = account_keys.platform';

-- The location picked before this version becomes the list's one location. The old key stays
-- until the next pick, so a server still on the old code reads and replies to that location until
-- it is deployed. The connection keeps its status: one location before is one location now. The
-- forced row rules hold the table's owner too, so they are lifted for this statement and forced
-- again (as in 0019).
ALTER TABLE brandbase.accounts NO FORCE ROW LEVEL SECURITY;
UPDATE brandbase.accounts
  SET details = details || jsonb_build_object('locations', jsonb_build_array(details -> 'location'))
  WHERE platform = 'google' AND details -> 'location' ->> 'id' IS NOT NULL
    AND NOT details ? 'locations';
ALTER TABLE brandbase.accounts FORCE ROW LEVEL SECURITY;

-- One read state per location: a brand's row before this version is its one location's row.
ALTER TABLE brandbase.review_syncs DROP CONSTRAINT review_syncs_pkey;
ALTER TABLE brandbase.review_syncs ADD PRIMARY KEY (brand_id, location);
