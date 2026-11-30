# The Creators database: phases 1 to 4

Proposal and plan: `docs/executing/creators-database-proposal.md` and `creators-database-plan.md`
(they move here once the code is on main). Branch `feat/creators-database`, release 2.81.0, pack
brandbase 1.28.0, migration `0034_creators_database.sql` (additive). Not merged, released or
deployed.

## Phase 1: the pack (1.28.0)

### Migration 0034

- `influencers` gains `categories` (the sheet's twelve content categories, any number),
  `paid_before`, `rate` (fee or barter value, as text), `performance` (strong, average, weak),
  `country` and `sheet_id`. Where the old single `category` says the same, it becomes a category
  (food → Food: recommendations, fitness → Health & Wellness, home → Art, home & living, family
  → Parenting); tech and motoring map to none. The tag job still reads `category`.
- `influencer_accounts` gains `stats_at` and `stats_by` (`meta`, `manual`, `sheet`): the sheet's
  "Stats last updated", per account. `stats_tried_at` is the stats job's last try.
- `influencer_contacts`: email, phone, address, dietary needs. Its own table, behind the
  company's walls. Only `influencer.contact_read` reads it, and its rule
  `influencer.by_a_person` refuses an agent (403 `PERSON_ONLY`). No list, no job and no other
  move answers it, so the tag job's model never gets it. The moves that write it mark those
  fields `secret`, so the call log keeps none of them.
- `influencer_engagements`: one engagement or invitation of a creator (two keys on the brand: one
  sets it null when the brand goes, on any Postgres; one, checked at commit, holds it to the
  creator's company): `name`, `kinds` (event,
  gifting, tasting, paid, other), `on_date`, `brand_id` (the creator's company's; a brand that goes
  leaves the record with no brand), `rsvp` (invited, accepted, declined, backup, attended), `fee`,
  `approved`, `links` (https only, at most 10), `performance`, `notes`, and `sheet_key` (the
  import's key, so a second import writes over its own record).
- `not_creators` (company, platform, handle): the accounts marked "Not a creator".
  `own_handles()` gives the company's own accounts (each brand's handle, and the Instagram and
  TikTok accounts linked to its brands); `not_creator()` is true for either, and
  `influencer_hidden()` for a person who holds one.
- The migration marks, for the company that holds the group's brands (`casa-vostra`,
  `chin-mee-chin`, `temper`, `petra`, `firebird`, `willow`): `thisismissiongroup`, `casanostrasg`,
  `labottegasg` and the brands' own Instagram accounts (`import/accounts.json`). Nothing is
  deleted: the accounts are hidden, and the mark can be taken back.
- `influencer_json` gains `categories`, `paidBefore`, `rate`, `performance`, `country`,
  `sheetId`, `hidden`, and each account's `statsAt` and `statsBy`.

### Moves

- `influencer.edit` takes the new fields. `influencer.list` and `influencer.read` count an
  engagement's brand among the person's brands; `influencer.read` answers the engagements (newest
  first, undated last).
- `influencer.contact_read`, `influencer.contact_edit`: a person of the company, never an agent.
- `influencer.account_save` (add an account, or set its followers and ER by hand; 409
  `HANDLE_TAKEN` for another person's handle, 409 `TOO_MANY_ACCOUNTS` past 10) and
  `influencer.account_drop` (never the last account: 409 `LAST_ACCOUNT`).
- `influencer.engagement_add`, `influencer.engagement_edit`, `influencer.engagement_drop`. A brand
  of another company is refused (409 `BRAND_ELSEWHERE`).
- `influencer.not_creator` (mark or take back; any member) and `influencer.hidden_list`.
- `influencer.sheet_row`: one creator of the sheet, for the import. Owners and admins, a person
  only. It finds the person by any of the row's accounts, else the sheet's ID, else (a row with
  neither) the same name, else adds them
  (status active, a free slug). A field the row gives is written; one left out stays. Accounts are
  added or their stats written (as of `stats_at`, never over newer stats; a row with no date only
  fills an account with no stats date and leaves the date empty, so the monthly read comes; at most 10 accounts a person); brands are
  linked for good; contact details are written; the row's notes are added after the team's,
  once; engagements are written by key, and what a row leaves empty stays as the team set it. A row one of whose accounts is no creator is refused (409
  `NOT_A_CREATOR`).
- Internal, for the stats job: `influencer.stats_due` and `influencer.stats_set`. The picture
  run's follower count fills only an account with no stats yet (`influencer.picture_set`).
- `influencer.import` (the old script's move) refuses an account that is no creator, so it never
  adds one again. `influencer.tag_due` and `influencer.picture_due` leave such accounts out.

### Tests

- `tests/creators.json`: 7 cases (fields, personal data and agents, accounts, engagements, not a
  creator, the sheet row, the stats moves).
- `upgrade.test.ts`: 0034 on a 1.21.0 database marks the named accounts for the group's company
  only, maps the old category, and hides a roster person who holds such an account.

## Phase 2: the monthly stats

- `creator-stats.ts`, started in `host.ts` when Meta is set up and a principal exists
  (`STATS_AS`, else `TAGS_AS`, else `META_WEBHOOK_AS`; `CREATOR_STATS=off` stops it). The first
  run is two minutes after the start, then one an hour: at most 25 accounts due, 3 s apart, the
  companies in turn. An account is due when its stats were never set or not for 30 days, and the
  job has not tried it for 7 days.
- One Business Discovery call each: `followers_count` and the last 12 posts' `like_count` and
  `comments_count`, from an Instagram account of the creator's own company linked through our Meta
  app. ER = mean (likes + comments) over posts whose likes Meta shows, over followers, in percent.
- `discovery.ts` counts every job's Business Discovery calls per reader account, in the process.
  The stats job makes at most 40 calls of its own an hour through each (Meta allows about 200,
  shared with the Inbox and the Feed). At Meta's rate limit every job on that account (pictures,
  tag bios, stats) waits an hour; at Meta's application limit (code 4) every account waits. The
  picture run and the tag job now count their calls and keep the pause too.
- A company with no reader, a sign-in to renew, Meta's "not found", and a failure for a moment
  count as a try (7 days). A rate limit and the job's share leave the accounts due. A read with
  no rate (hidden likes) keeps the rate known. The log has counts only.

## Phase 3: the page

- Filters: brand, niche (a category or a tag), followers (under 10K, 10K to 50K, 50K to 100K, 100K
  to 500K, 500K and more, by the creator's largest account), status (Active, Past, any, Not
  creators), and a sort by name, followers or engagement rate. Sorted by rate, the number column
  shows the rate; the rows are otherwise unchanged.
- The panel: tags and categories, status, paid before, fee or barter, performance, country; the
  accounts with followers, ER and when they were updated (the pencil edits them by hand and adds
  or removes an account); engagements by year, each one line (day, brand coin, name, RSVP), opened
  in place to edit, "+" adds one for today, invited; brands; contact (read on its own, a lock says
  it is private); notes; "Not a creator".
- "Not a creator" hides the person (all their accounts) or the saved handle at once, with an Undo
  for 7 seconds. "Not creators" in the status filter lists them, with "Show as a creator again".
  The company's own accounts stay hidden.
- Look A, the owner's pick of three (B, a filter menu and tabs, and C, a wide two-column panel,
  are gone, with `?look=`). On a laptop the search, the five menus (one width each) and "Import
  sheet" sit in one row; on a phone the search has its own line, the menus a row that scrolls
  sideways, and "Import sheet" sits by the title. The panel is one column: the name and tags, the
  status, categories and the sheet's fields (no title), accounts, engagements, brands, contact,
  notes. An empty field waits behind one "Add details" or "Add contact" line; a section with
  nothing (brands) is left out.

## Phase 4: the import

- "Import sheet" on the page opens a dialog: choose (or drop) a CSV or an XLSX of at most 5 MB.
  `sheet.ts` finds the header row (in the first ten), knows the master tab and the "Paid KOL
  Engagements" tab by their headers, and reads a workbook's tabs together: a paid row joins the
  master row of the same Instagram handle as an engagement.
- It reads the team's spellings: "41,200", "12K", "2.4%", "0.024", "1/10/2026" (day first),
  "1 Oct 2026", "Oct 2026", Excel's serial days, Y/N, handles as "@name" or profile addresses, and
  the brand codes (CV, TMP, CLT, CMC, WLW, FRB, PTA, MTN, CRL) or names. A category, a brand or a
  date it cannot read is shown on the row in the preview, and left out.
- The master tab's past campaigns and content links become one engagement (`sheet-summary`); each
  paid row is an engagement keyed by its brand, date, fee and link; its followers are not taken (the
  tab has no stats date). Two rows of one Instagram handle, in one tab or two, become one creator.
- The preview says, by handle: new, update (with what changes), no change, or not a creator (left
  out). Apply sends the rows one after the other and loads the roster again; a refusal is listed by
  name. `xlsx.ts` reads an XLSX with the browser's own `DecompressionStream`, no library; a cell
  formatted as a percent reads as "2.4%". A master row's fields win over a paid row's in either
  tab order; engagements of one key in a row get `-2`, `-3`.

## Checked

- Playwright, the demo on static data, in Chromium at 1440 x 900, Chromium as a Pixel 7 and
  WebKit as an iPhone 15: the list, the filters, the panel from top to bottom, an engagement added
  then edited, the import (pick, preview, apply), "Not a creator" with Undo. Screenshots in the
  session scratchpad, `creators-db/final/`.

## Gate

- Typecheck, lint and format pass. The web build passes.
- Tests: 1984 by count. 1688 pass and 296 are skipped without a Postgres server. In the full
  run, 8 connect tests ran past 30 s on a loaded machine; the connect package alone passes 224 of
  224.

## Review

A fresh reviewer session read the whole diff each round, and each confirmed finding was fixed.
Nineteen rounds ran. Round 18 found no confirmed defect; round 19, on the last changes, found a brand delete that could fail in one key order (the company key is now checked at commit) and a missing "Performance" title. Rounds 1 to 17 found, among others: an import refused on two engagements of one key, a company
whose reads wait filling every stats run, a refused add left on the screen, rates read 100 times
too large or small, the import past 10 accounts, a paid tab before the master tab winning, undated
stats over Meta's, personal data in the call log, the picture run blocking the stats job, and a
second import clearing the team's edits of an engagement.

## Release

1. The Production workflow's `release` task with 1.28.0, then `deploy`.
2. `agent-loadout` for the jobs' principal: add `influencer.stats_due influencer.stats_set` to its
   ops (it holds `brand.list account.meta_list` for the tag job already). An agent's loadout does
   not follow a release.
3. No new secret. Optional variables: `STATS_AS`, `CREATOR_STATS=off`.

## Known limits

- TikTok and Xiaohongshu stats are by hand or by the import only.
- Business Discovery reads only business and creator accounts; a personal account keeps its
  stats as set by hand. Hidden likes are left out of the ER.
- The call counts and the pause live in the process: a restart starts them at zero.
- Only the accounts the client named, and the brands' own, are hidden by the migration; other
  F&B accounts in the brands' saved collaborators (hotels, media) are for the team to mark.
- The import writes a row's fields over the stored ones (empty cells leave them); the creator's
  name in the app stays. A live Google Sheet link is out of scope.
- The tag job still tags from the old `category`, not from `categories`.
- A paid row's engagement is keyed by its brand, date, fee and first link: a row corrected in the
  sheet comes in as a second engagement, and the team removes the old one.
- An ER typed as a plain fraction (0.024 with no percent format) reads as 0.02%.
- When Meta finds an account but gives no rate (every recent post hides its likes, or no posts),
  the stats job keeps the last known ER under the new date.
