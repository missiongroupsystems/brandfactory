-- brandbase 1.30.0: Google reviews (docs/completions/google-reviews-plan.md, phase 2). Each brand
-- links one Google Business Profile location through a Google sign-in (platform 'google', which
-- may link to several brands, as Pinterest: one Google account usually manages every profile).
-- A server job reads the location's reviews into `reviews`; an AI draft per review is kept in
-- `review_drafts` with what it cost; a person's Post reply is a job in `review_replies`; and
-- `review_syncs` says, per brand, when the last read ran and how it ended. Additive.

ALTER TABLE brandbase.accounts DROP CONSTRAINT accounts_platform_check;
ALTER TABLE brandbase.accounts ADD CONSTRAINT accounts_platform_check
  CHECK (platform IN ('pinterest', 'meta', 'tiktok', 'instagram', 'facebook', 'google'));

-- A Google account may link to several brands, each in its own row with its own sealed tokens.
DROP INDEX brandbase.accounts_platform_account;
CREATE UNIQUE INDEX accounts_platform_account ON brandbase.accounts (platform, account_id)
  WHERE platform NOT IN ('pinterest', 'google');

-- The connection a Google account turns on: Google Business Profile, once a location is picked.
CREATE OR REPLACE FUNCTION brandbase.account_keys(platform text, details jsonb)
  RETURNS TABLE (key text, linked boolean)
  LANGUAGE sql STABLE
  AS 'SELECT x.key, x.linked FROM (VALUES
    (''pinterest'', ''pinterest'',
      coalesce(jsonb_array_length(details -> ''boards''), 0) > 0 OR details ->> ''board'' IS NOT NULL),
    (''google'', ''gbp'', details -> ''location'' ->> ''id'' IS NOT NULL)
  ) AS x (platform, key, linked) WHERE x.platform = account_keys.platform';

-- A review as Google lists it, for the brand's linked location. Google's own id; the stars 1 to
-- 5; the reviewer's name (Google's word for an anonymous one); the words, empty for stars only;
-- and the brand's reply on Google with its time and Google's moderation state.
CREATE TABLE brandbase.reviews (
  brand_id text NOT NULL REFERENCES brandbase.brands (id) ON DELETE CASCADE,
  review_id text NOT NULL,
  location text NOT NULL,
  stars smallint NOT NULL CHECK (stars BETWEEN 1 AND 5),
  author text NOT NULL,
  anonymous boolean NOT NULL DEFAULT false,
  text text NOT NULL DEFAULT '',
  created_at timestamp with time zone NOT NULL,
  updated_at timestamp with time zone NOT NULL,
  reply_text text,
  reply_at timestamp with time zone,
  reply_state text CHECK (reply_state IN ('PENDING', 'REJECTED', 'APPROVED')),
  synced_at timestamp with time zone NOT NULL DEFAULT now(),
  PRIMARY KEY (brand_id, review_id)
);

CREATE INDEX reviews_brand_created ON brandbase.reviews (brand_id, created_at DESC);

-- Each AI draft of a review's reply, numbered from 1, with what OpenRouter said it cost.
CREATE TABLE brandbase.review_drafts (
  brand_id text NOT NULL,
  review_id text NOT NULL,
  n integer NOT NULL CHECK (n >= 1),
  text text NOT NULL,
  cost_usd numeric(12, 6) NOT NULL DEFAULT 0 CHECK (cost_usd >= 0),
  made_by text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  PRIMARY KEY (brand_id, review_id, n),
  FOREIGN KEY (brand_id, review_id) REFERENCES brandbase.reviews (brand_id, review_id)
    ON DELETE CASCADE
);

CREATE INDEX review_drafts_day ON brandbase.review_drafts (created_at);

-- A person's Post reply: claimed as sending before it goes to Google, then sent or failed with a
-- short reason code. One row per review: a Retry or an edit claims it again.
CREATE TABLE brandbase.review_replies (
  brand_id text NOT NULL,
  review_id text NOT NULL,
  text text NOT NULL,
  status text NOT NULL CHECK (status IN ('sending', 'sent', 'failed')),
  reason text,
  sent_by text NOT NULL,
  claimed_at timestamp with time zone NOT NULL,
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  PRIMARY KEY (brand_id, review_id),
  FOREIGN KEY (brand_id, review_id) REFERENCES brandbase.reviews (brand_id, review_id)
    ON DELETE CASCADE
);

-- How the reading of a brand's location stands: the last good read, Google's own count and
-- mean, and after a failure its code, the failures in a row and when the next try may run.
CREATE TABLE brandbase.review_syncs (
  brand_id text PRIMARY KEY REFERENCES brandbase.brands (id) ON DELETE CASCADE,
  location text NOT NULL,
  synced_at timestamp with time zone,
  total integer,
  average numeric(3, 2),
  error text,
  failures integer NOT NULL DEFAULT 0,
  next_at timestamp with time zone,
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- What each model call for an AI draft cost, a draft kept or not. Not tied to the review, so a
-- Disconnect or a new location keeps it: the day's caps count from it after a restart.
CREATE TABLE brandbase.review_spend (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_id text NOT NULL REFERENCES brandbase.brands (id) ON DELETE CASCADE,
  usd numeric(12, 6) NOT NULL CHECK (usd >= 0 AND usd <= 1),
  at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE INDEX review_spend_at ON brandbase.review_spend (at);

ALTER TABLE brandbase.review_spend ENABLE ROW LEVEL SECURITY;
ALTER TABLE brandbase.review_spend FORCE ROW LEVEL SECURITY;
CREATE POLICY reach ON brandbase.review_spend
  USING (brand_id = ANY ((SELECT brandbase.reached())::text[]))
  WITH CHECK (brand_id = ANY ((SELECT brandbase.reached())::text[]));

-- A spend is kept as it was: never changed, never removed by a move.
GRANT SELECT, INSERT ON brandbase.review_spend TO pack_runtime;

ALTER TABLE brandbase.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE brandbase.reviews FORCE ROW LEVEL SECURITY;
CREATE POLICY reach ON brandbase.reviews
  USING (brand_id = ANY ((SELECT brandbase.reached())::text[]))
  WITH CHECK (brand_id = ANY ((SELECT brandbase.reached())::text[]));

ALTER TABLE brandbase.review_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE brandbase.review_drafts FORCE ROW LEVEL SECURITY;
CREATE POLICY reach ON brandbase.review_drafts
  USING (brand_id = ANY ((SELECT brandbase.reached())::text[]))
  WITH CHECK (brand_id = ANY ((SELECT brandbase.reached())::text[]));

ALTER TABLE brandbase.review_replies ENABLE ROW LEVEL SECURITY;
ALTER TABLE brandbase.review_replies FORCE ROW LEVEL SECURITY;
CREATE POLICY reach ON brandbase.review_replies
  USING (brand_id = ANY ((SELECT brandbase.reached())::text[]))
  WITH CHECK (brand_id = ANY ((SELECT brandbase.reached())::text[]));

ALTER TABLE brandbase.review_syncs ENABLE ROW LEVEL SECURITY;
ALTER TABLE brandbase.review_syncs FORCE ROW LEVEL SECURITY;
CREATE POLICY reach ON brandbase.review_syncs
  USING (brand_id = ANY ((SELECT brandbase.reached())::text[]))
  WITH CHECK (brand_id = ANY ((SELECT brandbase.reached())::text[]));

GRANT SELECT, INSERT, UPDATE, DELETE ON brandbase.reviews TO pack_runtime;
-- A draft is kept as written: never changed, gone only with its review.
GRANT SELECT, INSERT ON brandbase.review_drafts TO pack_runtime;
GRANT SELECT, INSERT, UPDATE ON brandbase.review_replies TO pack_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON brandbase.review_syncs TO pack_runtime;
