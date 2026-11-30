# Calendar for the team: the plan

Status: built on `feat/calendar-team` (web 2.80.0, pack 1.27.0, migration `0032_calendar.sql`).
The completion record is `calendar-team-phases-1-to-1.md` beside this file.

## Why

The client's notes on the Schedule asked for four things:

1. "Would like an overview option to see all brands."
2. "Ability for us to add and edit events."
3. "Sync events / shoot / calendar to our own calendars (Launchpad / Google?)". Their reference
   is a Lark calendar.
4. "New shoot can come under '+ New' button instead of the '...' button."

## What existed

- One brand's calendar at a time, picked in the header's brand switcher.
- "Our events" came only from Mission Events (`event.feed`, `event.pull`, `event.tick`): read
  only, replaced window by window on each hourly pull. No move made, changed or removed an
  event of the team's own. The static demo drew its own "Our events" as labels.
- "New shoot" sat in the "…" menu, beside the stage and layer filters.

## Decisions

- **The team's own events are a table of their own** (`team_events`), not rows in `events`:
  `event.pull` deletes every event in its window that Mission Events no longer returns, so a
  row of the team's there would go at the next pull. Both show on the "Our events" row; only
  the team's open in the editor.
- **One feed per person**, not per company: it holds every brand the person reaches, in every
  company, and it follows their access live, since it reads as them.
- **The feed reads through two moves.** `calendar.feed_owner` is a guest move: its row rule
  matches the token's SHA-256 hash and answers whose feed it is. The server then runs the
  internal `calendar.feed` as that person (`as`), under their own row rules; its rule checks the
  token is still theirs. The core keeps no business words; the route and the iCalendar text are
  in `packages/connect`.
- **Only the hash is stored.** The address shows once, when it is made; the browser keeps it to
  show again. On another device a person makes a new link, which stops the old one.
- **The all-brands view is a wide screen's.** The phone's layout shows one brand, as before.
- **Three looks behind `?look=`**: a grid of days (a), a list by day (b), a row per brand (c).
  The owner picked a; the other two are gone.

## Phase 1

1. Pack 1.27.0, migration 0032: `team_events` and `calendar_feeds` with forced row rules;
   moves `event.create`, `event.edit`, `event.drop`, `calendar.link`, `calendar.link_reset`,
   `calendar.feed_owner` (guest) and `calendar.feed` (internal); `brand.state` answers
   `teamEvents`. Tests in `tests/calendar.json`.
2. `packages/connect`: `GET /calendar/<token>.ics` (`calendar-feed.ts`), the text in `ics.ts`.
3. Web: the team events store and editor, "Shoot" and "Event" in "+ New", "Calendar link" in
   "…", "All brands" in the brand switcher, and the all-brands view (three looks, then the one picked).
4. Visual test at 1440 px, the gate, an adversarial review until a pass is clean.
