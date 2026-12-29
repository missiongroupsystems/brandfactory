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
- Posts and stories are counted apart, behind one switch. The period, what it is compared with, the
  channel and the switch are in the address (`address.ts`).
- `periods.ts` holds the days: a day, a week, a month or any dates, the twelve in the chart, and the
  dates compared with. The page asks the core for all of it up to today at once, from half a year, a
  year and a half or 800 days ago (`askFrom`), so a step to the period before seldom asks again. Dates
  older than 800 days, or still to come, say so.
- `board.ts` holds the comparison. An average is taken over the posts of the dates compared with, and
  is fair across lengths of time: a rate is all engagements ÷ all reach, a count is per post, and how
  often the brand posts is per week, each channel over the days it is known for. Nearer than 5% is
  "about average". Before `since` nobody knows whether anything went out: those days are in no average.
  A channel known for less than half of the dates compared with is not judged (`Board.left`), and
  the page says so; its posts are still shown.
- The engagement rate has one definition, `engagementRate` in `model.ts`: engagements ÷ accounts
  reached, reposts included where BrandWatch gives them (`interactions`), as its own rate does,
  unless the platform has since counted more. A story's
  exit rate is exits ÷ reach, which its own screens give.
- `cards.tsx` holds the four cards, each the answer to one question: better than average, which posts,
  which topics, which account. The number pressed in the first card is the one all of them read by.
- `range-picker.tsx` is the calendar: the first day on the left, the last on the right, exact days. The
  highlight glides to the right side after the first press; on a phone that side slides in.
- `phone.tsx` is the phone's page, not the laptop's in one column: the owner turned that down twice.
  Photos to swipe lead. There is no menu of settings, which the owner turned down: a choice opens from
  the words it changes (`Opens`, or the shared `Dropdown` with `bare`). The dates are the title and
  open the calendar; the chart opens from the answer, reads under a finger, and has the number it
  draws and the dates of its average. A finger pulls a sheet away (`components/finger.ts`). It keeps the plain surfaces and the bar of pages that the other pages
  have: a version in glass, over the colours of the front post, was turned down because it did not
  fit them. A number over a photo stands on a plain white panel.
- **Known and left.** The chart draws each period as it was, so the bars before a second account joined
  can stand higher or lower than those after. The average, and the darker bars that make it, start
  where all accounts share the days.
- On a laptop a person who hides the first card keeps the number last chosen in it until a reload; the
  other cards say which it is. On a phone that card stays.
- `arrange.tsx` keeps a person's order of the cards, and the hidden ones, in that browser.
- On All brands: each brand against its own average, then the best posts of them all.
- The demo's numbers are made by a seeded rule (`data/insights-demo.ts`) and are never shown on the
  core.

Several layouts came before this one and the owner turned them down (2026-12-24): what they missed was
the comparison, the size of the pictures and a reason for each number.

## Phase 4 — BrandWatch's history

The server takes it (`insight.import`). The export of 28 December 2026 has every post
and story of 11 Instagram accounts since 28 September 2024, the furthest back BrandWatch keeps; it gives
no replies to a story and no pictures. BrandWatch's labels carry a brand's prefix (`CLT_Food`); the import
drops the prefix, so each brand's Food is one tag. No BrandWatch data goes in this repository, which
is public.

It went live on 28 December 2026 for the eight brands BrandBase has: 8,208 posts, stories and videos,
4,620 pictures and the accounts' figures by day. Mission Group and Gaudí Room followed on 28 and 29 December (347 posts and stories, 203 pictures). Two in five have no picture, as BrandWatch keeps
none: a card then shows the post's first words, or the platform's mark.

## Phase 5 — a post left out

A test post counts as any other, and eleven of them halved Casa Vostra's reach per post for November.
"Hide from Insights" in a post's detail leaves it out of every number, for everyone; "N posts hidden"
under the page lists those of its dates, each with Show. Nothing is deleted: `insight_hidden` holds
only the post's key, as its tags do, so another import or reading leaves it hidden. `insight.list`
returns those posts apart (`hidden`), and `since` passes over them, so a platform whose posts are all
hidden is no choice any more.

A review of the page with the real history (the owner's "adv visual review loop") changed these:

- The platforms stand in one order, `CHANNELS`, whichever is chosen and whatever the dates.
- A post is compared with its own platform's posts, as the accounts card does. It had two scores.
- The number of a bar that ends just under the average stands in the bar, off the average's line.
- Topics with no tag takes one line, not half of a tall row, and a post says "Add a tag".
- On a phone a count says what it counts ("869 reach"), a post with no rate shows its likes, and the
  panel over a picture is solid.
- A card without a picture shows as many words as fit.

## Phase 6 — while the numbers load

Three dots stood on an empty page while a brand's numbers loaded, and on All brands the rows came one by
one: they changed places, and the title counted only the brands here so far ("2 of 2 brands").
`bones.tsx` now draws the same cards in grey, in the person's own order, with a light that passes over
them. They have the size of the cards that follow, so nothing jumps, and hold no number or word that
could be read as one. All brands shows its brands' names at once and brings their numbers in together;
one slower than five seconds comes in by itself. Older dates of a brand already on the page still dim
the cards that are there. With reduced motion the grey cards stand still.

## Phase 7 — what marketing asked for after a first week

- **The comparison can be turned off** (`with=none`): the × beside the dates, "Turn off" on a phone. The
  averages, arrows and badges go; the numbers stay.
- **When the numbers were read, and a press to read them now.** `insight.list` returns `updatedAt`, the
  newest reading of the brand. `POST /brands/:brand/insights/refresh` on connect reads the brand's
  Instagram account at once: its story and day figures and its 20 newest posts, never one read in the
  last five minutes, with at most 45 calls an hour of its own, and none once the account's jobs made 150.
  So the timed job, which goes round every 20 minutes, never misses a story's last hour because of a press.
  Only an account linked through our own Meta app can be read; without one the line links to Connections
  in place of a button that could do nothing.
- **Every number, not the rate alone.** The first card lists the rate, reach, views, engagements, likes
  and posts per week in one line each; every post has six numbers; a line over the posts adds them up.
  "By" sorts by rate, reach, views, engagements or likes. BrandWatch's Impressions equal its Views on all 8,441 posts imported, so
  Views stands for both.
- **Feed, Posts, Reels, Stories or All** (`show`). Feed is posts and reels, as before.
- **Export**: a PDF report through the browser's print dialogue, or a spreadsheet (CSV), with the parts
  and the numbers a person picks, for one brand or all. The choice is kept in that browser.
  It is of the topic, platform and kinds the page shows, and is judged as the page is: an account whose
  numbers start later is left out with a line that says so, and "From" says how many posts have a number.
  A phone may say it printed before its preview is drawn, so there the report stays until the next touch.
  A cell that starts as a formula is made text. A report of more than 120 posts lists them without pictures.

## Owed

- Facebook's history, from Meta Business Suite: the Pages were never in BrandWatch's export.
- `instagram_manage_insights` on the Meta app and a new sign-in for each brand, for stories to arrive.
- The job's principal needs the new moves (production's `agent-loadout` task).
