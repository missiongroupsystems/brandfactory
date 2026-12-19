-- brandbase 1.40.0: a brand's calendar in Launchpad's shared calendars
-- (docs/completions/launchpad-calendar-phases-1-to-1.md). Launchpad reads each linked brand's
-- posts, team events and shoots through the connect routes (`launchpad-calendar.ts`), as the
-- person who linked it, under that person's row rules, and sends edits of team events and shoots
-- back. No trigger keeps a change log (the core allows none, `noCodeRunsOnWrite`): Launchpad's
-- place between reads is a fingerprint of the window, and a changed one is a full read. Shoot invites go out from Launchpad to Google, by email, so Lark is no longer asked.
-- Additive.

-- A team event's version, as a shoot's and a post's: an edit from Launchpad says which one it saw.
ALTER TABLE brandbase.team_events ADD COLUMN version integer NOT NULL DEFAULT 1;

-- Someone on a shoot may have an email: Launchpad invites them by it. Lower case, one address.
ALTER TABLE brandbase.crew ADD COLUMN email text;
ALTER TABLE brandbase.crew ADD CONSTRAINT crew_email
  CHECK (email IS NULL OR (email = lower(email) AND email ~ '^[^\s@]{1,64}@[^\s@]{1,255}$'));

-- Who last pressed Send invites on a shoot: Launchpad makes the meeting in their name.
ALTER TABLE brandbase.shoots ADD COLUMN invited_by text REFERENCES brandbase.users (id) ON DELETE SET NULL;
-- Their email as it was then: a reader of the shoot reads only their own users row, so the
-- address is kept on the shoot for Launchpad, which names the meeting's organiser by it.
ALTER TABLE brandbase.shoots ADD COLUMN invited_by_email text;

-- A shoot as the screens read it leaves the inviter's address out: a person reads only their own
-- users row, and the address kept on the shoot is for Launchpad alone (`launchpad_item`). As 0005's, but
-- without `invited_by_email`; the screens' other read, brand.state, drops it the same way.
CREATE OR REPLACE FUNCTION brandbase.shoot_json(s jsonb, people jsonb) RETURNS jsonb
  LANGUAGE sql STABLE
  RETURN brandbase.camel(s - 'invited_by_email') || jsonb_build_object(
    'createdAt', brandbase.iso((s ->> 'created_at')::timestamptz),
    'updatedAt', brandbase.iso((s ->> 'updated_at')::timestamptz),
    'crew', coalesce((
      SELECT jsonb_agg(brandbase.camel(c) ORDER BY (c ->> 'position')::integer)
      FROM jsonb_array_elements(people) c), '[]'));

-- When Launchpad last read the brand's calendar. A brand read in the last day is linked, and
-- Send invites is open on its shoots.
ALTER TABLE brandbase.brands ADD COLUMN launchpad_seen_at timestamp with time zone;
GRANT UPDATE (launchpad_seen_at) ON brandbase.brands TO pack_runtime;

-- A channel's name, as a person reads it.
CREATE FUNCTION brandbase.channel_name(c text) RETURNS text
  LANGUAGE sql IMMUTABLE
  RETURN CASE c WHEN 'ig' THEN 'Instagram' WHEN 'fb' THEN 'Facebook' WHEN 'tt' THEN 'TikTok'
    WHEN 'yt' THEN 'YouTube' WHEN 'li' THEN 'LinkedIn' WHEN 'pin' THEN 'Pinterest' ELSE c END;

-- One item of a brand's calendar in the shape Launchpad reads (`ModuleItem` in Launchpad's
-- packages/shared/src/module-calendars.ts), without `open_url`, which the connect route adds from
-- the web app's address. Text comes whole: the route cuts it to Launchpad's caps, which count
-- JavaScript's UTF-16 units, not Postgres's characters, and keeps the whole title for a write. A key that names nothing, or a post with no day, is a deleted item.
-- Read under the caller's row rules.
CREATE FUNCTION brandbase.launchpad_item(brand text, item text) RETURNS jsonb
  LANGUAGE sql STABLE
  RETURN coalesce(
    CASE split_part(item, ':', 1)
    WHEN 'shoot' THEN (
      SELECT jsonb_build_object('key', item, 'type', 'shoot', 'version', s.version, 'deleted', false,
        'title', coalesce(nullif(btrim(s.title), ''), 'Shoot'), 'detail', '',
        'all_day', false, 'day', s.day, 'last_day', s.day, 'start', s.start, 'end', s."end",
        'location', nullif(btrim(s.place), ''),
        'path', '/shoot/' || s.id || '?brand=' || s.brand_id,
        'people', coalesce((
          SELECT jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name,
            'role', c.role, 'email', c.email, 'invited_at', brandbase.iso(c.invited_at),
            'reply', c.reply) ORDER BY c.position)
          FROM (SELECT * FROM brandbase.crew c WHERE c.shoot_id = s.id ORDER BY c.position LIMIT 60) c),
          '[]'),
        'invited_by', CASE WHEN s.invited_by IS NOT NULL THEN lower(s.invited_by_email) END)
      FROM brandbase.shoots s WHERE s.brand_id = brand AND s.id = substr(item, 7))
    WHEN 'event' THEN (
      SELECT jsonb_build_object('key', item, 'type', 'event', 'version', e.version, 'deleted', false,
        'title', e.name, 'detail', '', 'all_day', e.start IS NULL, 'day', e.day,
        'last_day', e.last_day, 'start', e.start, 'end', CASE WHEN e.start IS NOT NULL THEN e."end" END,
        'location', null, 'path', '/?brand=' || e.brand_id, 'people', '[]'::jsonb, 'invited_by', null)
      FROM brandbase.team_events e WHERE e.brand_id = brand AND e.id = substr(item, 7))
    WHEN 'post' THEN (
      SELECT jsonb_build_object('key', item, 'type', 'post', 'version', p.version, 'deleted', false,
        'title', coalesce(nullif(btrim(p.hook), ''), initcap(p.format)),
        'detail', left(initcap(p.format) || coalesce(' · ' || nullif(array_to_string(array(
          SELECT brandbase.channel_name(c) FROM unnest(p.channels) c), ', '), ''), ''), 300),
        'all_day', p.time IS NULL OR p.time !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$', 'day', p.day, 'last_day', p.day,
        'start', CASE WHEN p.time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' THEN p.time END, 'end', null,
        'location', null, 'path', '/post/' || p.id || '?brand=' || p.brand_id, 'people', '[]'::jsonb,
        'invited_by', null)
      FROM brandbase.posts p WHERE p.brand_id = brand AND p.id = substr(item, 6) AND p.day IS NOT NULL)
    END,
    jsonb_build_object('key', item, 'type', split_part(item, ':', 1), 'version', 1, 'deleted', true));

-- Every item of a brand's calendar on days in [from_day, to_day], in key order after `after`, at most
-- `lim`. A full read, page by page.
CREATE FUNCTION brandbase.launchpad_window(brand text, from_day date, to_day date, after text, lim integer)
  RETURNS jsonb
  LANGUAGE sql STABLE
  RETURN coalesce((
    SELECT jsonb_agg(brandbase.launchpad_item(brand, k.key) ORDER BY k.key)
    FROM (
      SELECT k.key FROM (
        SELECT 'shoot:' || s.id AS key FROM brandbase.shoots s
          WHERE s.brand_id = brand AND s.day BETWEEN from_day AND to_day
        UNION ALL
        SELECT 'event:' || e.id FROM brandbase.team_events e
          WHERE e.brand_id = brand AND e.day <= to_day AND e.last_day >= from_day
        UNION ALL
        SELECT 'post:' || p.id FROM brandbase.posts p
          WHERE p.brand_id = brand AND p.day BETWEEN from_day AND to_day
      ) k
      WHERE after IS NULL OR k.key > after
      ORDER BY k.key LIMIT lim
    ) k), '[]');

-- A fingerprint of every item on the brand's calendar between two days: Launchpad's place
-- between reads. The same fingerprint means nothing on the calendar changed; another means
-- something did, and Launchpad reads the window again, which also finds what was deleted. Nothing
-- is written on a change, so no move has to remember to say so.
CREATE FUNCTION brandbase.launchpad_fingerprint(brand text, from_day date, to_day date) RETURNS text
  LANGUAGE sql STABLE
  RETURN md5(coalesce((
    SELECT string_agg(i::text, chr(10) ORDER BY i ->> 'key')
    FROM jsonb_array_elements(brandbase.launchpad_window(brand, from_day, to_day, NULL, 100000)) i), ''));

-- The person with an address, for Launchpad, which names people by email. Only an agent named in
-- `launchpad_readers` reads the addresses, and only an active person is found.
CREATE TABLE brandbase.launchpad_readers (
  agent text PRIMARY KEY
);
ALTER TABLE brandbase.launchpad_readers ENABLE ROW LEVEL SECURITY;
ALTER TABLE brandbase.launchpad_readers FORCE ROW LEVEL SECURITY;
CREATE POLICY self ON brandbase.launchpad_readers FOR SELECT
  USING (agent = (SELECT claims.agent_id()));
GRANT SELECT ON brandbase.launchpad_readers TO pack_runtime;

CREATE POLICY launchpad ON brandbase.users FOR SELECT
  USING (EXISTS (SELECT 1 FROM brandbase.launchpad_readers r WHERE r.agent = (SELECT claims.agent_id())));

GRANT EXECUTE ON FUNCTION brandbase.channel_name(text), brandbase.launchpad_item(text, text),
  brandbase.launchpad_window(text, date, date, text, integer),
  brandbase.launchpad_fingerprint(text, date, date) TO pack_runtime;
