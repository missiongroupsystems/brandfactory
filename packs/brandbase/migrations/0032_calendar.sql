-- The team's own events on the calendar, and each person's calendar feed
-- (docs/completions/calendar-team-plan.md).

-- An event the team adds by hand to a brand's calendar, beside the ones Mission Events sends: a
-- name, the first and last day in the brand's zone, and an optional start and end time.
CREATE TABLE brandbase.team_events (
  id text PRIMARY KEY,
  brand_id text NOT NULL REFERENCES brandbase.brands (id) ON DELETE CASCADE,
  name text NOT NULL,
  day date NOT NULL,
  last_day date NOT NULL,
  start text,
  "end" text,
  created_by text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT team_events_days CHECK (last_day >= day AND last_day <= day + 366),
  -- An end needs a start; on one day it comes after the start.
  CONSTRAINT team_events_hours CHECK (
    ("end" IS NULL OR start IS NOT NULL) AND ("end" IS NULL OR last_day > day OR "end" > start))
);

CREATE INDEX team_events_brand_day ON brandbase.team_events (brand_id, day);

ALTER TABLE brandbase.team_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE brandbase.team_events FORCE ROW LEVEL SECURITY;
CREATE POLICY reach ON brandbase.team_events
  USING (brand_id = ANY ((SELECT brandbase.reached())::text[]))
  WITH CHECK (brand_id = ANY ((SELECT brandbase.reached())::text[]));

GRANT SELECT, INSERT, UPDATE, DELETE ON brandbase.team_events TO pack_runtime;

-- A person's calendar feed: the secret address a calendar app (Google, Lark) reads. Only the
-- token's hash is kept, so the address shows once, when it is made; a new one replaces it.
CREATE TABLE brandbase.calendar_feeds (
  user_id text PRIMARY KEY REFERENCES brandbase.users (id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

-- The hash a token is kept as: SHA-256, in hex.
CREATE FUNCTION brandbase.token_hash(token text) RETURNS text
  LANGUAGE sql STABLE
  RETURN encode(sha256(convert_to(token, 'UTF8')), 'hex');

GRANT EXECUTE ON FUNCTION brandbase.token_hash(text) TO pack_runtime;

ALTER TABLE brandbase.calendar_feeds ENABLE ROW LEVEL SECURITY;
ALTER TABLE brandbase.calendar_feeds FORCE ROW LEVEL SECURITY;
-- A person reads and replaces their own feed only.
CREATE POLICY self ON brandbase.calendar_feeds
  USING (user_id = (SELECT brandbase.caller()))
  WITH CHECK (user_id = (SELECT brandbase.caller()));
-- A guest (the calendar app) holding the token sees that one row: whose feed it is.
CREATE POLICY guest ON brandbase.calendar_feeds FOR SELECT
  USING (token_hash = (SELECT brandbase.token_hash(brandbase.capability())));

GRANT SELECT, INSERT, UPDATE ON brandbase.calendar_feeds TO pack_runtime;
