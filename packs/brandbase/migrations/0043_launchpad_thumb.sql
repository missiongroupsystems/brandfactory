-- brandbase 1.41.0: a post carries its cover to Launchpad, which draws a post as BrandBase's month
-- page does, with the picture in front. `thumb` is the storage key and kind of the post's first
-- file that is one of the brand's own files on the core (`brandbase/<uuid>.jpg#photo`, or
-- `#video`): a demo path, a blob or an address from anywhere else is null. The address itself is
-- made by connect, which signs the key with the core's own origin, so the host a post's media
-- names is never sent on (an edited `src` could name any host). Additive: the fingerprint is a hash
-- of the items, so every linked calendar reads its window once again, and nothing else changes.

-- The storage key and kind of the first of a post's files that is one of the brand's files on the core, else null.
-- Only a picture or a film the browser draws: a key the core made for an svg or a pdf is never a cover.
CREATE FUNCTION brandbase.launchpad_thumb(brand text, media jsonb) RETURNS text
  LANGUAGE sql STABLE
  RETURN (
    SELECT m.storage_key || '#' || m.kind
    FROM jsonb_array_elements(CASE WHEN jsonb_typeof(media) = 'array' THEN media ELSE '[]' END)
      WITH ORDINALITY AS e (item, n)
    JOIN brandbase.media m ON m.brand_id = brand AND m.kind IN ('photo', 'video')
      AND m.storage_key = substring(e.item ->> 'src'
        FROM '^https://[^/?#\s]+/files/[A-Za-z0-9_-]{43}/(brandbase/[0-9a-f-]{36}\.(?:jpg|png|webp|gif|mp4|mov|webm))(?:#video|#photo)?$')
    WHERE length(e.item ->> 'src') <= 2048
    ORDER BY e.n LIMIT 1);

CREATE OR REPLACE FUNCTION brandbase.launchpad_item(brand text, item text) RETURNS jsonb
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
        'invited_by', null, 'thumb', brandbase.launchpad_thumb(p.brand_id, p.media))
      FROM brandbase.posts p WHERE p.brand_id = brand AND p.id = substr(item, 6) AND p.day IS NOT NULL)
    END,
    jsonb_build_object('key', item, 'type', split_part(item, ':', 1), 'version', 1, 'deleted', true));
