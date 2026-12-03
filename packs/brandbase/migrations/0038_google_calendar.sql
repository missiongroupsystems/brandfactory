-- brandbase 1.32.0: Google Calendar into the calendar (docs/completions/google-calendar-plan.md).
-- Each brand links a Google account for its calendar through its own Google sign-in (platform
-- 'gcal', apart from the reviews' 'google', so it may be another account), which may link to
-- several brands. The brand picks one or more of the account's calendars (`gcal_calendars`, with
-- the read state of each), and a server job reads their events into `gcal_events`. Read only:
-- nothing goes back to Google. Additive.

ALTER TABLE brandbase.accounts DROP CONSTRAINT accounts_platform_check;
ALTER TABLE brandbase.accounts ADD CONSTRAINT accounts_platform_check
  CHECK (platform IN ('pinterest', 'meta', 'tiktok', 'instagram', 'facebook', 'google', 'gcal'));

-- A Google account may link to several brands, each in its own row with its own sealed tokens.
DROP INDEX brandbase.accounts_platform_account;
CREATE UNIQUE INDEX accounts_platform_account ON brandbase.accounts (platform, account_id)
  WHERE platform NOT IN ('pinterest', 'google', 'gcal');

-- A calendar the brand reads: Google's id, its name and colour as Google gave them when it was
-- picked, and how the reading stands: the sync token of the last read, when the last read and
-- the last full read ended well, and after a failure its code, the failures in a row and when
-- the next try may run.
CREATE TABLE brandbase.gcal_calendars (
  brand_id text NOT NULL REFERENCES brandbase.brands (id) ON DELETE CASCADE,
  calendar_id text NOT NULL,
  name text NOT NULL,
  colour text,
  position integer NOT NULL DEFAULT 0,
  sync_token text,
  synced_at timestamp with time zone,
  full_at timestamp with time zone,
  error text,
  failures integer NOT NULL DEFAULT 0,
  next_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  PRIMARY KEY (brand_id, calendar_id),
  CONSTRAINT gcal_calendars_colour CHECK (colour IS NULL OR colour ~ '^#[0-9a-f]{6}$')
);

-- An event as the calendar draws it: Google's id, the iCalendar UID its copies share, the title,
-- confirmed or tentative, the time (an instant for a timed event; the first and last day for an
-- all-day one), the link to it on Google, and the UUIDs its text held (never the text): the
-- stable ids a Mission event can leave in a Google event. `seen_at` is the last read that saw it.
CREATE TABLE brandbase.gcal_events (
  brand_id text NOT NULL,
  calendar_id text NOT NULL,
  event_id text NOT NULL,
  uid text,
  title text NOT NULL,
  status text NOT NULL CHECK (status IN ('confirmed', 'tentative')),
  all_day boolean NOT NULL,
  starts_at timestamp with time zone,
  ends_at timestamp with time zone,
  day date,
  last_day date,
  link text,
  refs text[] NOT NULL DEFAULT '{}',
  seen_at timestamp with time zone NOT NULL,
  PRIMARY KEY (brand_id, calendar_id, event_id),
  FOREIGN KEY (brand_id, calendar_id) REFERENCES brandbase.gcal_calendars (brand_id, calendar_id)
    ON DELETE CASCADE,
  CONSTRAINT gcal_events_time CHECK (
    (all_day AND day IS NOT NULL AND last_day >= day AND starts_at IS NULL)
    OR (NOT all_day AND starts_at IS NOT NULL AND ends_at >= starts_at AND day IS NULL))
);

CREATE INDEX gcal_events_brand ON brandbase.gcal_events (brand_id, starts_at, day);

ALTER TABLE brandbase.gcal_calendars ENABLE ROW LEVEL SECURITY;
ALTER TABLE brandbase.gcal_calendars FORCE ROW LEVEL SECURITY;
CREATE POLICY reach ON brandbase.gcal_calendars
  USING (brand_id = ANY ((SELECT brandbase.reached())::text[]))
  WITH CHECK (brand_id = ANY ((SELECT brandbase.reached())::text[]));

ALTER TABLE brandbase.gcal_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE brandbase.gcal_events FORCE ROW LEVEL SECURITY;
CREATE POLICY reach ON brandbase.gcal_events
  USING (brand_id = ANY ((SELECT brandbase.reached())::text[]))
  WITH CHECK (brand_id = ANY ((SELECT brandbase.reached())::text[]));

GRANT SELECT, INSERT, UPDATE, DELETE ON brandbase.gcal_calendars, brandbase.gcal_events
  TO pack_runtime;
