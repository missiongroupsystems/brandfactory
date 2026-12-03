-- brandbase 1.33.0: each person's read marks in the Inbox (docs/completions/inbox-reviews-plan.md).
-- "Mark all as read" keeps, per person and brand, the items that person has seen: the open
-- messages ('m:' and the message id) and the reviews still to reply to ('r:' and Google's id).
-- The Inbox's red badge counts what is open and not seen. A new item is not in the set, so it
-- counts again. A read mark changes nothing else: a review stays to reply to until a reply posts.
-- Additive.

CREATE TABLE brandbase.inbox_seen (
  user_id text NOT NULL REFERENCES brandbase.users (id) ON DELETE CASCADE,
  brand_id text NOT NULL REFERENCES brandbase.brands (id) ON DELETE CASCADE,
  item text NOT NULL CHECK (item ~ '^[mr]:\S+$' AND length(item) <= 402),
  seen_at timestamp with time zone NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, brand_id, item)
);

ALTER TABLE brandbase.inbox_seen ENABLE ROW LEVEL SECURITY;
ALTER TABLE brandbase.inbox_seen FORCE ROW LEVEL SECURITY;
-- A person reads and changes their own marks only, and only on a brand they reach.
CREATE POLICY self ON brandbase.inbox_seen
  USING (user_id = (SELECT brandbase.caller())
    AND brand_id = ANY ((SELECT brandbase.reached())::text[]))
  WITH CHECK (user_id = (SELECT brandbase.caller())
    AND brand_id = ANY ((SELECT brandbase.reached())::text[]));

GRANT SELECT, INSERT, DELETE ON brandbase.inbox_seen TO pack_runtime;
