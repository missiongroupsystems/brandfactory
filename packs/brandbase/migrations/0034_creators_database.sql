-- brandbase 1.28.0: the Creators database (docs/completions/creators-database-phases-1-to-4.md).
-- The fields of the client's KOL Master Database that the roster lacked, a creator's engagements
-- and invitations as their own records, their contact details behind a person-only wall, the
-- monthly Instagram stats, and the accounts that are no creators. Additive: every new column has
-- a default or is null, and influencer_json gains keys.

-- What a creator makes content about, from the sheet's "Content categories", any number of them.
CREATE FUNCTION brandbase.creator_categories() RETURNS text[]
  LANGUAGE sql IMMUTABLE
  RETURN ARRAY['health-wellness', 'parenting', 'lifestyle', 'food-recommendations',
    'food-cooking', 'travel', 'beauty', 'fashion', 'comedy', 'creative', 'entrepreneur', 'dink'];

-- Web addresses of a creator's content: each https, at most 500 characters.
CREATE FUNCTION brandbase.links_ok(links text[]) RETURNS boolean
  LANGUAGE sql IMMUTABLE
  RETURN coalesce((SELECT bool_and(l ~ '^https://[^\s]+$' AND length(l) <= 500) FROM unnest(links) AS l), true);

GRANT EXECUTE ON FUNCTION brandbase.creator_categories(), brandbase.links_ok(text[]) TO pack_runtime;

ALTER TABLE brandbase.influencers
  ADD COLUMN categories text[] NOT NULL DEFAULT '{}'
    CHECK (categories <@ brandbase.creator_categories()),
  -- "Paid collab before?": null when no one said.
  ADD COLUMN paid_before boolean,
  -- "Fee / barter value": what they usually ask, as the team writes it ("$500", "dinner for two").
  ADD COLUMN rate text CHECK (length(rate) <= 200),
  ADD COLUMN performance text CHECK (performance IN ('strong', 'average', 'weak')),
  ADD COLUMN country text CHECK (length(country) <= 60),
  -- The sheet's own ID column, so a second import finds the row again.
  ADD COLUMN sheet_id text CHECK (length(sheet_id) BETWEEN 1 AND 60);

GRANT UPDATE (categories, paid_before, rate, performance, country, sheet_id)
  ON brandbase.influencers TO pack_runtime;

-- The old single category, where it says the same, as the new categories.
ALTER TABLE brandbase.influencers NO FORCE ROW LEVEL SECURITY;
UPDATE brandbase.influencers SET categories = ARRAY[CASE category
    WHEN 'beauty' THEN 'beauty' WHEN 'fashion' THEN 'fashion' WHEN 'food' THEN 'food-recommendations'
    WHEN 'fitness' THEN 'health-wellness' WHEN 'travel' THEN 'travel' WHEN 'home' THEN 'creative'
    WHEN 'parenting' THEN 'parenting' WHEN 'family' THEN 'parenting' END]
  WHERE category IN ('beauty', 'fashion', 'food', 'fitness', 'travel', 'home', 'parenting', 'family')
    AND categories = '{}';
ALTER TABLE brandbase.influencers FORCE ROW LEVEL SECURITY;

-- An account's stats: when the followers and the engagement rate were last set, and by whom
-- (`meta`: the monthly job; `manual`: a person in the sidebar; `sheet`: an import). The job's
-- last try, found or not, so an account Meta cannot read waits a week.
ALTER TABLE brandbase.influencer_accounts
  ADD COLUMN stats_at timestamp with time zone,
  ADD COLUMN stats_by text CHECK (stats_by IN ('meta', 'manual', 'sheet')),
  ADD COLUMN stats_tried_at timestamp with time zone;

GRANT UPDATE (stats_at, stats_by, stats_tried_at) ON brandbase.influencer_accounts TO pack_runtime;
GRANT DELETE ON brandbase.influencer_accounts TO pack_runtime;

-- A creator's personal data (PDPA): their email, phone, address and dietary needs. A table of its
-- own, so no list and no job reads it: only influencer.contact_read, which a person calls, never
-- an agent. The walls are the company's, as for the person.
CREATE TABLE brandbase.influencer_contacts (
  influencer_id uuid PRIMARY KEY,
  org_id text NOT NULL,
  email text CHECK (length(email) <= 200),
  phone text CHECK (length(phone) <= 60),
  address text CHECK (length(address) <= 500),
  dietary text CHECK (length(dietary) <= 500),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT influencer_contacts_person FOREIGN KEY (influencer_id, org_id)
    REFERENCES brandbase.influencers (id, org_id) ON UPDATE CASCADE ON DELETE CASCADE
);

ALTER TABLE brandbase.influencer_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE brandbase.influencer_contacts FORCE ROW LEVEL SECURITY;
CREATE POLICY reach ON brandbase.influencer_contacts
  USING (org_id = ANY ((SELECT brandbase.reached_orgs())::text[]))
  WITH CHECK (org_id = ANY ((SELECT brandbase.reached_orgs())::text[]));

GRANT SELECT, INSERT ON brandbase.influencer_contacts TO pack_runtime;
GRANT UPDATE (email, phone, address, dietary, updated_at) ON brandbase.influencer_contacts
  TO pack_runtime;

-- One engagement of a creator: an event invite, a gifting, a media tasting, a paid collab. The
-- invitation and its answer (rsvp) are on the same record, so the sidebar groups them by year.
-- The brand is one of the creator's company's; a brand that goes leaves the record, with no brand.
-- sheet_key: the import's own key for a row it made, so a second import writes over it.
CREATE TABLE brandbase.influencer_engagements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  influencer_id uuid NOT NULL,
  org_id text NOT NULL,
  brand_id text,
  name text NOT NULL DEFAULT '' CHECK (length(name) <= 200),
  kinds text[] NOT NULL DEFAULT '{}'
    CHECK (kinds <@ ARRAY['event', 'gifting', 'tasting', 'paid', 'other']),
  on_date date,
  rsvp text CHECK (rsvp IN ('invited', 'accepted', 'declined', 'backup', 'attended')),
  fee text CHECK (length(fee) <= 200),
  approved boolean,
  links text[] NOT NULL DEFAULT '{}' CHECK (cardinality(links) <= 10 AND brandbase.links_ok(links)),
  performance text CHECK (performance IN ('strong', 'average', 'weak')),
  notes text NOT NULL DEFAULT '' CHECK (length(notes) <= 2000),
  sheet_key text CHECK (length(sheet_key) BETWEEN 1 AND 64),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT influencer_engagements_id_org UNIQUE (id, org_id),
  CONSTRAINT influencer_engagements_sheet UNIQUE (influencer_id, sheet_key),
  CONSTRAINT influencer_engagements_person FOREIGN KEY (influencer_id, org_id)
    REFERENCES brandbase.influencers (id, org_id) ON UPDATE CASCADE ON DELETE CASCADE,
  -- A brand that goes sets brand_id null; the second key holds the brand to the creator's company
  -- and is checked at commit, after the null is set, whatever order the keys act in (a dump and
  -- restore makes them in name order). Two keys, as a column list on SET NULL needs Postgres 15.
  CONSTRAINT influencer_engagements_brand_gone FOREIGN KEY (brand_id)
    REFERENCES brandbase.brands (id) ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT influencer_engagements_brand FOREIGN KEY (brand_id, org_id)
    REFERENCES brandbase.brands (id, org_id) DEFERRABLE INITIALLY DEFERRED
);
CREATE INDEX influencer_engagements_person ON brandbase.influencer_engagements (influencer_id);
CREATE INDEX influencer_engagements_brand ON brandbase.influencer_engagements (brand_id);

ALTER TABLE brandbase.influencer_engagements ENABLE ROW LEVEL SECURITY;
ALTER TABLE brandbase.influencer_engagements FORCE ROW LEVEL SECURITY;
CREATE POLICY reach ON brandbase.influencer_engagements
  USING (org_id = ANY ((SELECT brandbase.reached_orgs())::text[]))
  WITH CHECK (org_id = ANY ((SELECT brandbase.reached_orgs())::text[]));

GRANT SELECT, INSERT, DELETE ON brandbase.influencer_engagements TO pack_runtime;
GRANT UPDATE (brand_id, name, kinds, on_date, rsvp, fee, approved, links, performance, notes,
  updated_at) ON brandbase.influencer_engagements TO pack_runtime;

-- An account the team marked "Not a creator": the Creators page hides it, the import never adds
-- it again, and no job reads it. One row per company, platform and handle.
CREATE TABLE brandbase.not_creators (
  org_id text NOT NULL REFERENCES brandbase.organizations (id) ON DELETE CASCADE,
  platform text NOT NULL CHECK (platform IN ('instagram', 'tiktok', 'youtube', 'xiaohongshu',
    'facebook', 'linkedin')),
  handle text NOT NULL CHECK (length(handle) BETWEEN 1 AND 100 AND handle = lower(handle)
    AND handle !~ '^@'),
  marked_by text,
  marked_at timestamp with time zone NOT NULL DEFAULT now(),
  PRIMARY KEY (org_id, platform, handle)
);

ALTER TABLE brandbase.not_creators ENABLE ROW LEVEL SECURITY;
ALTER TABLE brandbase.not_creators FORCE ROW LEVEL SECURITY;
CREATE POLICY reach ON brandbase.not_creators
  USING (org_id = ANY ((SELECT brandbase.reached_orgs())::text[]))
  WITH CHECK (org_id = ANY ((SELECT brandbase.reached_orgs())::text[]));

GRANT SELECT, INSERT, DELETE ON brandbase.not_creators TO pack_runtime;

-- The company's own accounts, which are never creators: each brand's handle (as Instagram), and
-- each Instagram and TikTok account linked to a brand. Read under the caller's walls.
CREATE FUNCTION brandbase.own_handles() RETURNS TABLE (org_id text, platform text, handle text)
  LANGUAGE sql STABLE
  AS $$
    SELECT b.org_id, 'instagram', lower(regexp_replace(btrim(b.handle), '^@+', ''))
    FROM brandbase.brands b WHERE b.org_id IS NOT NULL AND btrim(b.handle) <> ''
    UNION
    SELECT b.org_id, x.platform, lower(regexp_replace(btrim(x.username), '^@+', ''))
    FROM brandbase.accounts x JOIN brandbase.brands b ON b.id = x.brand_id
    WHERE x.platform IN ('instagram', 'tiktok') AND b.org_id IS NOT NULL AND btrim(x.username) <> ''
  $$;

-- Whether an account is no creator: marked so, or one of the company's own.
CREATE FUNCTION brandbase.not_creator(org text, platform text, handle text) RETURNS boolean
  LANGUAGE sql STABLE
  RETURN EXISTS (SELECT 1 FROM brandbase.not_creators n
      WHERE n.org_id = org AND n.platform = not_creator.platform AND n.handle = not_creator.handle)
    OR EXISTS (SELECT 1 FROM brandbase.own_handles() o
      WHERE o.org_id = org AND o.platform = not_creator.platform AND o.handle = not_creator.handle);

-- Whether a person on the roster is no creator: one of their accounts is.
CREATE FUNCTION brandbase.influencer_hidden(person uuid) RETURNS boolean
  LANGUAGE sql STABLE
  RETURN EXISTS (SELECT 1 FROM brandbase.influencer_accounts a
    WHERE a.influencer_id = person AND brandbase.not_creator(a.org_id, a.platform, a.handle));

GRANT EXECUTE ON FUNCTION brandbase.own_handles(), brandbase.not_creator(text, text, text),
  brandbase.influencer_hidden(uuid) TO pack_runtime;

-- The accounts the client named as none of their creators: the group itself and its other
-- restaurants, and each brand's own Instagram account (import/accounts.json), for the company that
-- holds the group's brands. A database without those brands gets no rows.
ALTER TABLE brandbase.not_creators NO FORCE ROW LEVEL SECURITY;
ALTER TABLE brandbase.brands NO FORCE ROW LEVEL SECURITY;
INSERT INTO brandbase.not_creators (org_id, platform, handle, marked_by)
  SELECT DISTINCT b.org_id, 'instagram', h.handle, 'migration 0034'
  FROM brandbase.brands b
  CROSS JOIN (VALUES ('thisismissiongroup'), ('casanostrasg'), ('labottegasg'), ('casavostrasg'),
    ('chinmeechin.sg'), ('temper.sg'), ('petra.singapore'), ('firebird.sg'),
    ('willow.restaurant')) AS h (handle)
  WHERE b.id IN ('casa-vostra', 'chin-mee-chin', 'temper', 'petra', 'firebird', 'willow')
    AND b.org_id IS NOT NULL
  ON CONFLICT DO NOTHING;
ALTER TABLE brandbase.brands FORCE ROW LEVEL SECURITY;
ALTER TABLE brandbase.not_creators FORCE ROW LEVEL SECURITY;

-- A creator's engagements, newest first (undated last), as the moves answer them.
CREATE FUNCTION brandbase.influencer_engagements_json(person uuid) RETURNS jsonb
  LANGUAGE sql STABLE
  RETURN coalesce((
    SELECT jsonb_agg(jsonb_build_object('id', e.id, 'brand', e.brand_id, 'name', e.name,
      'kinds', to_jsonb(e.kinds), 'date', e.on_date::text, 'rsvp', e.rsvp, 'fee', e.fee,
      'approved', e.approved, 'links', to_jsonb(e.links), 'performance', e.performance,
      'notes', e.notes) ORDER BY e.on_date DESC NULLS LAST, e.created_at DESC, e.id)
    FROM brandbase.influencer_engagements e WHERE e.influencer_id = person), '[]'::jsonb);

GRANT EXECUTE ON FUNCTION brandbase.influencer_engagements_json(uuid) TO pack_runtime;

-- One person as the moves answer them (0031), with the sheet's fields, each account's stats and
-- whether they are no creator.
CREATE OR REPLACE FUNCTION brandbase.influencer_json(person uuid) RETURNS jsonb
  LANGUAGE sql STABLE
  RETURN (
    SELECT jsonb_build_object(
      'id', i.id, 'orgId', i.org_id, 'slug', i.slug, 'name', i.name, 'category', i.category,
      'status', i.status, 'notes', i.notes, 'updatedAt', brandbase.iso(i.updated_at),
      'tags', brandbase.influencer_tags(i.tags_team, i.tags_ai),
      'categories', to_jsonb(i.categories), 'paidBefore', i.paid_before, 'rate', i.rate,
      'performance', i.performance, 'country', i.country, 'sheetId', i.sheet_id,
      'hidden', brandbase.influencer_hidden(i.id),
      'accounts', coalesce((
        SELECT jsonb_agg(jsonb_build_object('platform', a.platform, 'handle', a.handle,
          'followers', a.followers, 'engagement', a.engagement, 'url', a.url,
          'picture', a.picture, 'statsAt', brandbase.iso(a.stats_at), 'statsBy', a.stats_by)
          ORDER BY a.position)
        FROM brandbase.influencer_accounts a WHERE a.influencer_id = i.id), '[]'::jsonb),
      'brands', coalesce((
        SELECT jsonb_agg(l.brand_id ORDER BY l.brand_id)
        FROM brandbase.influencer_brands l WHERE l.influencer_id = i.id), '[]'::jsonb))
    FROM brandbase.influencers i WHERE i.id = person
  );
