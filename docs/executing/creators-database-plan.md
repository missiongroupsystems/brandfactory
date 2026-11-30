# The Creators database: plan

Proposal: `creators-database-proposal.md`. One branch, `feat/creators-database`, one PR, four
phases. Pack brandbase 1.28.0, migration `0034_creators_database.sql` (additive). Other work holds
0032/1.22.0, 0033/1.23.0, 0035/1.25.0 (Pinterest, PR #54), 1.26.0 (PR #51) and 1.27.0 (the calendar): this branch takes 0034 and 1.28.0, and a later phase takes 0036 onward.

## Phase 1: the pack

- Migration 0034: `influencers` gains `categories`, `paid_before`, `rate`, `performance`,
  `country`, `sheet_id` (the old `category` maps to `categories` where it says the same).
  `influencer_accounts` gains `stats_at`, `stats_by`, `stats_tried_at`. New tables
  `influencer_contacts` (email, phone, address, dietary), `influencer_engagements` and
  `not_creators`, each behind the company's walls. Functions `own_handles()`, `not_creator()`,
  `influencer_hidden()`, `influencer_engagements_json()`; `influencer_json` gains the new keys.
  The accounts the client named, and the group's brands' own, are marked for the company that
  holds those brands.
- Moves: `influencer.edit` (the new fields), `contact_read` and `contact_edit` (a person only),
  `account_save` and `account_drop`, `engagement_add`, `engagement_edit`, `engagement_drop`,
  `not_creator`, `hidden_list`, `sheet_row` (owners and admins, a person only), and internal
  `stats_due` and `stats_set`. `list` and `read` add an engagement's brand to the brands; `read`
  answers the engagements. `import` refuses an account that is no creator; `tag_due` and
  `picture_due` leave such accounts out.
- Tests: `tests/creators.json`, and an upgrade test of 0034 on a 1.21.0 database.

## Phase 2: the monthly stats

- `packages/connect/src/brandbase/creator-stats.ts`, started in `host.ts` when Meta is set up and
  a principal exists (`STATS_AS`, else `TAGS_AS`, else `META_WEBHOOK_AS`; `CREATOR_STATS=off`
  stops it). Hourly, 25 accounts at most, 3 s apart.
- `discovery.ts`: one Business Discovery counter for the picture run, the tag job and the stats
  job: a share of 40 calls an hour per reader account for the stats job, and an hour's pause for
  every job after Meta's rate limit.

## Phase 3: the page

- Filters (niche, followers) and the sort by engagement rate; "Not creators" as the status
  filter's last choice; the count leaves hidden accounts out.
- The panel: profile (status, categories, the sheet's fields), accounts with stats and a manual
  edit, engagements by year (add and edit in place), brands, contact (read on its own), notes,
  and "Not a creator" with an Undo.
- Three looks behind `?look=`: `a` one column, `b` a filter menu and tabs, `c` a wide two-column
  panel.

## Phase 4: the import

- `sheet.ts` reads the sheet (CSV, both tabs' headers, the team's spellings of numbers, rates,
  dates, yes and no, brand codes) into `influencer.sheet_row` inputs; `xlsx.ts` reads an XLSX in
  the browser. `import-sheet.tsx` shows the preview and applies it.

## Release

1. The Production workflow's `release` task with 1.28.0, then `deploy`.
2. `agent-loadout` for the job principal with `influencer.stats_due influencer.stats_set brand.list
   account.meta_list`, plus the tag job's ops if it is the same principal.
3. No new secret. Optional: `STATS_AS`, `CREATOR_STATS=off`.
