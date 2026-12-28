-- brandbase 1.44.0: a post a person leaves out of the insights, such as a test post
-- (docs/completions/insights-phases-1-to-5.md, phase 5). By the post's key, like its tags: it stays
-- hidden when it is read or imported again, and the post itself is untouched. Additive.
CREATE TABLE brandbase.insight_hidden (
  brand_id text NOT NULL REFERENCES brandbase.brands (id) ON DELETE CASCADE,
  channel text NOT NULL CHECK (channel IN ('ig', 'fb', 'tt', 'li')),
  key text NOT NULL CHECK (length(key) BETWEEN 1 AND 200),
  hidden_at timestamp with time zone NOT NULL DEFAULT now(),
  PRIMARY KEY (brand_id, channel, key)
);

ALTER TABLE brandbase.insight_hidden ENABLE ROW LEVEL SECURITY;
ALTER TABLE brandbase.insight_hidden FORCE ROW LEVEL SECURITY;
CREATE POLICY reach ON brandbase.insight_hidden
  USING (brand_id = ANY ((SELECT brandbase.reached())::text[]))
  WITH CHECK (brand_id = ANY ((SELECT brandbase.reached())::text[]));

GRANT SELECT, INSERT, DELETE ON brandbase.insight_hidden TO pack_runtime;
