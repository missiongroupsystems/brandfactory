-- Save accounts (docs/completions/save-accounts-plan.md): each company adds one or more of its own
-- Instagram accounts that take shared reels and posts, in place of the one account
-- META_CAPTURE_BRAND named. An account offers only its company's brands, and answers only the
-- people that company lists. Additive.

-- One save account: its Page (Instagram's DMs go through it) and the Page's sealed token. An
-- Instagram account saves for one company. `brand_id` set: everything shared to it goes to that
-- brand, with no question. It may also be a brand's own Instagram account (brandbase.accounts):
-- each row keeps its own token.
CREATE TABLE brandbase.capture_accounts (
  account_id text PRIMARY KEY CHECK (account_id ~ '^[0-9]{1,30}$'),
  org_id text NOT NULL REFERENCES brandbase.organizations (id) ON DELETE CASCADE,
  username text NOT NULL,
  page_id text NOT NULL CHECK (page_id ~ '^[0-9]{1,30}$'),
  tokens text NOT NULL,
  brand_id text,
  connected_by text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT capture_accounts_brand_org FOREIGN KEY (brand_id, org_id)
    REFERENCES brandbase.brands (id, org_id) ON DELETE SET NULL (brand_id)
);
CREATE INDEX capture_accounts_org ON brandbase.capture_accounts (org_id);

-- Who may save, by Instagram username, for every save account of the company. A row that is not
-- allowed is someone who shared a post to a save account and waits for a yes, or, with ignored_at, someone
-- the team ignored or took off (both kept 30 days after their last share).
-- `brands`: the only brands they may save to; null for every brand, one added later included.
CREATE TABLE brandbase.capture_people (
  org_id text NOT NULL REFERENCES brandbase.organizations (id) ON DELETE CASCADE,
  handle text NOT NULL CHECK (handle ~ '^[a-z0-9._]{1,30}$'),
  name text NOT NULL DEFAULT '',
  allowed boolean NOT NULL,
  brands text[] CHECK (cardinality(brands) > 0),
  added_by text,
  ignored_at timestamp with time zone,
  at timestamp with time zone NOT NULL DEFAULT now(),
  PRIMARY KEY (org_id, handle)
);

-- The start of the post's own caption, when Meta sends it: the tile's words, all the more when Meta
-- sends no picture.
ALTER TABLE brandbase.captures ADD COLUMN title text NOT NULL DEFAULT '';

-- The walls, each asked once per statement: a member reads their company's; its owners and admins
-- alone add, change or remove an account, and say who may save (`capture.manage` on the moves: the
-- webhook's agent, a member, writes who asked).
ALTER TABLE brandbase.capture_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE brandbase.capture_accounts FORCE ROW LEVEL SECURITY;
CREATE POLICY reach ON brandbase.capture_accounts FOR SELECT
  USING (org_id = ANY ((SELECT brandbase.reached_orgs())::text[]));
CREATE POLICY manage_add ON brandbase.capture_accounts FOR INSERT
  WITH CHECK (org_id = ANY ((SELECT brandbase.managed_orgs())::text[]));
CREATE POLICY manage_change ON brandbase.capture_accounts FOR UPDATE
  USING (org_id = ANY ((SELECT brandbase.managed_orgs())::text[]))
  WITH CHECK (org_id = ANY ((SELECT brandbase.managed_orgs())::text[]));
CREATE POLICY manage_drop ON brandbase.capture_accounts FOR DELETE
  USING (org_id = ANY ((SELECT brandbase.managed_orgs())::text[]));

ALTER TABLE brandbase.capture_people ENABLE ROW LEVEL SECURITY;
ALTER TABLE brandbase.capture_people FORCE ROW LEVEL SECURITY;
CREATE POLICY reach ON brandbase.capture_people
  USING (org_id = ANY ((SELECT brandbase.reached_orgs())::text[]))
  WITH CHECK (org_id = ANY ((SELECT brandbase.reached_orgs())::text[]));

GRANT SELECT, INSERT, UPDATE, DELETE ON brandbase.capture_accounts TO pack_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON brandbase.capture_people TO pack_runtime;

-- The accounts whose captures the caller reaches: their companies' save accounts, and, as before,
-- the Instagram accounts linked through Meta of their brands (Disconnect still forgets what the
-- one capture account of 0027 kept).
CREATE OR REPLACE FUNCTION brandbase.capture_reached() RETURNS text[]
  LANGUAGE sql STABLE
  RETURN ARRAY(
    SELECT c.account_id FROM brandbase.capture_accounts c
    UNION
    SELECT a.account_id FROM brandbase.accounts a
    WHERE a.platform = 'instagram' AND a.details ->> 'via' = 'meta'
  );
