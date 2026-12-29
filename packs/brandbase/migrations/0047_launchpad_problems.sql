-- brandbase 1.46.0: what Launchpad could not do for a shoot, told back to Brand Base
-- (docs/completions/launchpad-calendar-phases-1-to-1.md, "Problems told back"). Launchpad reads a
-- shoot and makes or updates its meeting, and sends the invites by Google, minutes after a person
-- here pressed Send invites or changed the shoot. Until now nothing came back but each person's
-- answer, so a meeting that could not be made, or invites Google refused, read as "No reply yet"
-- for good. Launchpad now sets one problem per shoot here, and clears it when it is mended.
--
-- By the item's key, not a foreign key to the shoot: a shoot deleted here whose cancellation
-- Launchpad could not send keeps its row, so the brand's calendar can say so, with the title and
-- day the shoot had. A person may dismiss a row. Additive.
CREATE TABLE brandbase.launchpad_problems (
  brand_id text NOT NULL REFERENCES brandbase.brands (id) ON DELETE CASCADE,
  item_key text NOT NULL CHECK (item_key ~ '^shoot:[A-Za-z0-9_-]{1,80}$'),
  problem text NOT NULL CHECK (problem IN ('not_made', 'no_google', 'google_refused', 'guests_off', 'meeting_deleted', 'cancel_stuck')),
  -- The Launchpad person who can mend it (the meeting's organiser), by name, or null.
  who text CHECK (who IS NULL OR length(who) BETWEEN 1 AND 120),
  -- The shoot as it was, for a shoot deleted here: the calendar names it by these.
  title text CHECK (title IS NULL OR length(title) <= 300),
  day date,
  -- Since when this problem has stood: a new problem moves it, the same one told again does not.
  since timestamp with time zone NOT NULL DEFAULT now(),
  PRIMARY KEY (brand_id, item_key)
);

ALTER TABLE brandbase.launchpad_problems ENABLE ROW LEVEL SECURITY;
ALTER TABLE brandbase.launchpad_problems FORCE ROW LEVEL SECURITY;
CREATE POLICY reach ON brandbase.launchpad_problems
  USING (brand_id = ANY ((SELECT brandbase.reached())::text[]))
  WITH CHECK (brand_id = ANY ((SELECT brandbase.reached())::text[]));

GRANT SELECT, INSERT, UPDATE, DELETE ON brandbase.launchpad_problems TO pack_runtime;
