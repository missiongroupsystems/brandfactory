-- brandbase 1.23.0: several logos per brand, and the brand's line edited on its page
-- (docs/completions/brand-edit-phases-1-to-1.md). Additive.
--
-- A brand's kit keeps up to 20 logo files (logos), each {id, src, name}, in the order they were
-- added. One is the main logo: `logo` holds it again, with its id, so every screen that reads
-- the main logo reads it as before. A kit with a main logo has it in `logos`; a kit with none
-- (src null) has no logos. Every member of the brand's company adds, picks and removes them
-- (kit.logo_add, kit.logo_main, kit.logo_drop), under the kit's row rule.
ALTER TABLE brandbase.brand_kits ADD COLUMN IF NOT EXISTS logos jsonb NOT NULL DEFAULT '[]'
  CONSTRAINT brand_kits_logos_list
  CHECK (jsonb_typeof(logos) = 'array' AND jsonb_array_length(logos) <= 20);

-- True when a kit's logos hold one under this id.
CREATE OR REPLACE FUNCTION brandbase.logo_held(logos jsonb, id text) RETURNS boolean
  LANGUAGE sql IMMUTABLE
  RETURN coalesce(logos @> jsonb_build_array(jsonb_build_object('id', id)), false);

-- The logos less the one under this id, in their order.
CREATE OR REPLACE FUNCTION brandbase.logos_less(logos jsonb, id text) RETURNS jsonb
  LANGUAGE sql IMMUTABLE
  RETURN coalesce((SELECT jsonb_agg(l ORDER BY n) FROM jsonb_array_elements(logos) WITH ORDINALITY AS t (l, n)
    WHERE l ->> 'id' IS DISTINCT FROM id), '[]');

GRANT EXECUTE ON FUNCTION brandbase.logo_held(jsonb, text), brandbase.logos_less(jsonb, text)
  TO pack_runtime;

-- The brand's line, the one sentence its page shows under its name: every member of its company
-- edits it (brand.line), under the brand's update rule, as they edit its locations.
GRANT UPDATE (line) ON brandbase.brands TO pack_runtime;

-- A kit's logo becomes its first logo, under the id "logo". Only an address the logo moves take
-- now is kept (http, https, or a path on this host); any other (kit.logo refused only blob:
-- before) leaves the kit with no logo. The forced row rules hold the table's owner too, so they
-- are lifted for these statements and forced again (as in 0024). A kit that has logos already is
-- left as it is, so the statements can run again.
ALTER TABLE brandbase.brand_kits NO FORCE ROW LEVEL SECURITY;
UPDATE brandbase.brand_kits
  SET logo = '{"src": null, "name": null}'
  WHERE logo ->> 'src' IS NOT NULL AND logos = '[]' AND logo ->> 'src' !~ '^(https?://|/[^/\\])';
UPDATE brandbase.brand_kits
  SET logo = logo || '{"id": "logo"}', logos = jsonb_build_array(logo || '{"id": "logo"}')
  WHERE logo ->> 'src' IS NOT NULL AND logos = '[]';
ALTER TABLE brandbase.brand_kits FORCE ROW LEVEL SECURITY;
