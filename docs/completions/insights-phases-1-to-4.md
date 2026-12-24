# Insights — phases 1 to 4

A page of its own for how a brand's posts and stories did, in place of the dashboard the marketing
team keeps in BrandWatch. The team cannot leave BrandWatch without it (the meeting of December 2026).
What they use there: the engagement rate of each post, the key numbers of each account for a period
they switch (last seven days, last week, last month), a tag on each post and the month's split across
the tags. What BrandWatch does not give them: numbers for stories.

## Phase 1 — The data (pack 1.43.0, migration `0045_insights.sql`, additive)

- `insight_posts`: one row for a post, reel or story on a channel, by a stable key. On Instagram the
  key is the shortcode in the post's address (`brandbase.insight_key`), so the same post brought in
  from BrandWatch, read from Meta and read back through Make is one post, with the newer counts.
- `insight_days`: the account's own figures by day (followers above all).
- `insight_labels` and `insight_post_labels`: tags belong to the company, so its brands compare. A
  tag a person took off a post stays off when an import names it again.
- Moves: `insight.import` (an owner or admin; at most 100 posts and 400 days a call),
  `insight.read` and `insight.cover` (the job's), `insight.list` (at most 800 days),
  `insight.label_save`, `insight.label_drop` and `insight.label_set`.
- A count a platform did not give is absent, never 0. A null in an import is dropped.

## Phase 2 — Reading Meta (`packages/connect/src/brandbase/insights-job.ts`)

Every 20 minutes, for each Instagram account linked by our own Meta app: its stories, its newest
posts and its own day. Instagram gives a story's counts only for the 24 hours it is up, so a story is
read each hour and once more in its last 25 minutes. A post is read hourly for three days, then daily
for a month. At most 90 calls an hour an account. Covers are kept in our own storage, since Meta's
addresses expire.

It reads only accounts linked with `instagram_manage_insights`. Accounts that post through Make have
no such sign-in: their posts still show, with the counts Make reads back, and no stories.

## Phase 3 — The page (`packages/web-next/src/features/insights/`)

- `/insights`, in the header and the phone's tab bar after Feed. Before this, `/insights` redirected
  to `/feed`, which held three rows under the grid (Overview, Sentiment, Creators) on invented demo
  figures that no brand on the core ever had. Those rows and `data/insights-hub.ts` are deleted; git
  has them. `data/insights.ts` stays: the composer's suggestions and the demo's calendar read it.
- Posts and stories are counted apart, behind one switch. The period, the channel and the switch are
  in the address (`address.ts`).
- The engagement rate has one definition, `engagementRate` in `model.ts`: engagements ÷ accounts
  reached; over several posts, all their engagements ÷ all their reach. **To confirm against
  BrandWatch's own formula** when its dashboard can be read.
- Each number is compared with the time before it: as many days, or the calendar month before. Where
  the record does not reach back that far nothing is compared, since every number would look like a
  rise: `since` holds the first day per channel, for posts and for stories.
- The page reads as BrandWatch does, the key numbers, the tags, then each post or story, and shows
  little at first: a post is one line with its main number, and a press opens the rest. The other
  numbers and the table of tags open with *More numbers*. A story's exit rate is exits ÷ reach, which its own screens give.
- A press on a tag shows that tag everywhere on the page. A post's tags change in place.
- On All brands: a row for all of them together, then a row per brand.
- The demo's numbers are made by a seeded rule (`data/insights-demo.ts`) and are never shown on the
  core.

Three fuller layouts were drawn first; the owner turned them down (2026-12-24) for BrandWatch's
hierarchy. Marketing's own dashboard could not be read yet: the order follows BrandWatch's templates.

## Phase 4 — BrandWatch's history

The server takes it (`insight.import`). The export waits for access to marketing's dashboards: the
technical account sees none. BrandWatch's labels carry a brand's prefix (`CLT_Food`); the import
drops the prefix, so each brand's Food is one tag. No BrandWatch data goes in this repository, which
is public.

## Owed

- The layout the owner picks; the other two deleted.
- BrandWatch's formulas, periods and history (phase 4).
- `instagram_manage_insights` on the Meta app and a new sign-in for each brand, for stories to arrive.
- The job's principal needs the new moves (production's `agent-loadout` task).
