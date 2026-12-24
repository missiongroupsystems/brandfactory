-- brandbase 1.43.0: insights (docs/completions/insights-phases-1-to-4.md). What each post, reel and
-- story did, the account's own figures day by day, and the team's tags on posts. The history comes
-- from BrandWatch (insight.import); the server's job reads the brand's Instagram from Meta, stories
-- included, before each story goes after 24 hours (insight.read). Kept apart from `posts`, which
-- the calendar loads whole: two and a half years of history must not. Additive.

-- A post's one key on a channel, whoever read it: an Instagram post by its address's shortcode
-- (BrandWatch, Make and Meta name it by three different ids), anything else by the platform's id.
CREATE FUNCTION brandbase.insight_key(channel text, external_id text, permalink text) RETURNS text
  LANGUAGE sql IMMUTABLE
  RETURN CASE WHEN channel = 'ig' THEN coalesce(brandbase.ig_shortcode(permalink), external_id)
    ELSE external_id END;

GRANT EXECUTE ON FUNCTION brandbase.insight_key(text, text, text) TO pack_runtime;

-- Newer counts over older ones, name by name. `engagements` is a total of the others: where the
-- newer read has some of those and no total (Make gives none), the older total goes, or a post's
-- first hours would stand against its later reach.
CREATE FUNCTION brandbase.insight_merge(older jsonb, newer jsonb) RETURNS jsonb
  LANGUAGE sql IMMUTABLE
  RETURN CASE WHEN jsonb_exists_any(newer, ARRAY['likes', 'comments', 'shares', 'saves'])
      AND NOT jsonb_exists(newer, 'engagements')
    THEN older - 'engagements' ELSE older END || newer;

GRANT EXECUTE ON FUNCTION brandbase.insight_merge(jsonb, jsonb) TO pack_runtime;

-- A post, reel or story with its counts as last read. A count the source did not give is not a
-- key of `metrics`, never a 0. `cover` is the picture as our own file: the platforms' own
-- addresses expire.
CREATE TABLE brandbase.insight_posts (
  brand_id text NOT NULL REFERENCES brandbase.brands (id) ON DELETE CASCADE,
  channel text NOT NULL CHECK (channel IN ('ig', 'fb', 'tt', 'li')),
  key text NOT NULL CHECK (length(key) BETWEEN 1 AND 200),
  external_id text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('photo', 'carousel', 'reel', 'video', 'story', 'text')),
  posted_at timestamp with time zone NOT NULL,
  caption text NOT NULL DEFAULT '',
  permalink text,
  cover text,
  metrics jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(metrics) = 'object'),
  measured_at timestamp with time zone NOT NULL,
  source text NOT NULL CHECK (source IN ('brandwatch', 'meta')),
  PRIMARY KEY (brand_id, channel, key)
);

CREATE INDEX insight_posts_when ON brandbase.insight_posts (brand_id, posted_at);

-- The account's own figures for one day: followers at its end, and what that day brought.
CREATE TABLE brandbase.insight_days (
  brand_id text NOT NULL REFERENCES brandbase.brands (id) ON DELETE CASCADE,
  channel text NOT NULL CHECK (channel IN ('ig', 'fb', 'tt', 'li')),
  day date NOT NULL,
  metrics jsonb NOT NULL CHECK (jsonb_typeof(metrics) = 'object'),
  read_at timestamp with time zone NOT NULL,
  PRIMARY KEY (brand_id, channel, day)
);

-- A tag the company puts on posts, in a group ("Content pillar"): one list for all its brands, so
-- brands compare. '' is no group.
CREATE TABLE brandbase.insight_labels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id text NOT NULL REFERENCES brandbase.organizations (id) ON DELETE CASCADE,
  grp text NOT NULL DEFAULT '' CHECK (length(grp) <= 60),
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 60),
  colour text CHECK (colour ~ '^#[0-9a-f]{6}$'),
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX insight_labels_name ON brandbase.insight_labels (org_id, lower(grp), lower(name));

-- A tag on a post, by the post's key, so it holds for a post Brand Base sent too. One a person
-- took off stays as `removed`: an import again never puts it back.
CREATE TABLE brandbase.insight_post_labels (
  brand_id text NOT NULL REFERENCES brandbase.brands (id) ON DELETE CASCADE,
  channel text NOT NULL CHECK (channel IN ('ig', 'fb', 'tt', 'li')),
  key text NOT NULL,
  label_id uuid NOT NULL REFERENCES brandbase.insight_labels (id) ON DELETE CASCADE,
  removed boolean NOT NULL DEFAULT false,
  PRIMARY KEY (brand_id, channel, key, label_id)
);

CREATE INDEX insight_post_labels_label ON brandbase.insight_post_labels (label_id);

ALTER TABLE brandbase.insight_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE brandbase.insight_posts FORCE ROW LEVEL SECURITY;
CREATE POLICY reach ON brandbase.insight_posts
  USING (brand_id = ANY ((SELECT brandbase.reached())::text[]))
  WITH CHECK (brand_id = ANY ((SELECT brandbase.reached())::text[]));

ALTER TABLE brandbase.insight_days ENABLE ROW LEVEL SECURITY;
ALTER TABLE brandbase.insight_days FORCE ROW LEVEL SECURITY;
CREATE POLICY reach ON brandbase.insight_days
  USING (brand_id = ANY ((SELECT brandbase.reached())::text[]))
  WITH CHECK (brand_id = ANY ((SELECT brandbase.reached())::text[]));

ALTER TABLE brandbase.insight_labels ENABLE ROW LEVEL SECURITY;
ALTER TABLE brandbase.insight_labels FORCE ROW LEVEL SECURITY;
CREATE POLICY reach ON brandbase.insight_labels
  USING (org_id = ANY ((SELECT brandbase.reached_orgs())::text[]))
  WITH CHECK (org_id = ANY ((SELECT brandbase.reached_orgs())::text[]));

ALTER TABLE brandbase.insight_post_labels ENABLE ROW LEVEL SECURITY;
ALTER TABLE brandbase.insight_post_labels FORCE ROW LEVEL SECURITY;
CREATE POLICY reach ON brandbase.insight_post_labels
  USING (brand_id = ANY ((SELECT brandbase.reached())::text[]))
  WITH CHECK (brand_id = ANY ((SELECT brandbase.reached())::text[]));

GRANT SELECT, INSERT, UPDATE ON brandbase.insight_posts, brandbase.insight_days,
  brandbase.insight_post_labels TO pack_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON brandbase.insight_labels TO pack_runtime;
