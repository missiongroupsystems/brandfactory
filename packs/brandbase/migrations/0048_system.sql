-- brandbase 1.47.0: "BrandBase system" (docs/completions/brandbase-system-phases-1-to-1.md). The
-- server's own work (Meta's comments and messages, the Insights, creators, Google reviews and
-- calendar jobs) ran as an agent of one of our people, so it reached only that person's companies
-- and would stop with their account. It gets a name of its own: an account nobody can sign in to,
-- a member of no company, which reaches the brands of every company, a new one from its first
-- moment. What it may do there is its loadout's few moves (demo/system-setup.ts).

-- Every call reads these three. Taken first, and `users` before the others: a call's first rule reads
-- `users` alone, so one on its way makes this wait while it holds nothing that call still needs.
LOCK TABLE brandbase.users, brandbase.org_members, brandbase.organizations IN ACCESS EXCLUSIVE MODE;

-- Its account. The id is no Supabase id, so no sign-in can prove it, and the email is no address.
-- The table's owner is held to the row rules too: lifted for this one row, then forced again.
ALTER TABLE brandbase.users NO FORCE ROW LEVEL SECURITY;
INSERT INTO brandbase.users (id, email, name)
  VALUES ('brandbase-system', 'brandbase-system', 'BrandBase system');
ALTER TABLE brandbase.users FORCE ROW LEVEL SECURITY;

-- Whether the caller is that account, and it is active.
CREATE FUNCTION brandbase.is_system() RETURNS boolean
  LANGUAGE sql STABLE
  RETURN brandbase.caller() = 'brandbase-system' AND EXISTS (
    SELECT 1 FROM brandbase.users u
    WHERE u.id = 'brandbase-system' AND u.deactivated_at IS NULL
  );

-- The companies the caller, if active, is a member of: what reached_orgs() was.
CREATE FUNCTION brandbase.member_orgs() RETURNS text[]
  LANGUAGE sql STABLE
  RETURN ARRAY(
    SELECT m.org_id FROM brandbase.org_members m JOIN brandbase.users u ON u.id = m.user_id
    WHERE u.id = brandbase.caller() AND u.deactivated_at IS NULL
  );

GRANT EXECUTE ON FUNCTION brandbase.is_system(), brandbase.member_orgs() TO pack_runtime;

-- A person sees the companies they are an active member of; BrandBase system sees them all. The
-- wall asks member_orgs(), not reached_orgs(), which reads this table below: nothing loops.
ALTER POLICY self ON brandbase.organizations
  USING (id = ANY ((SELECT brandbase.member_orgs())::text[]) OR (SELECT brandbase.is_system()));

-- The companies the caller reaches: those they see under that wall. For a person it is what it was.
-- Every other wall asks this, so each follows. managed_orgs() stays: the system manages none.
CREATE OR REPLACE FUNCTION brandbase.reached_orgs() RETURNS text[]
  LANGUAGE sql STABLE
  RETURN ARRAY(SELECT o.id FROM brandbase.organizations o);
