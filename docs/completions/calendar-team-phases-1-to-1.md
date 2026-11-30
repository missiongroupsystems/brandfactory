# Calendar for the team: phases 1 to 1

Plan: `calendar-team-plan.md` beside this file. Branch `feat/calendar-team`; web 2.80.0, pack
1.27.0, migration `0032_calendar.sql` (additive).

## Phase 1

### All brands on one calendar

- The brand switcher offers **All brands** first, on the calendar of a wide screen, when the
  person reaches more than one brand (`components/brand-switcher.tsx`). The pill then reads
  "All brands" with the brands' logos stacked. Picking a brand leaves the view.
- `features/schedule/all-brands.tsx` draws every brand's posts, ideas, shoots and events for the
  month, week or day shown. Each item carries its brand's logo (`BrandMark`). A row of brand
  toggles above the calendar hides and shows a brand; the stage filter and the layers in "…"
  apply as before. City events and holidays are the same for every brand and show once.
- A post or a shoot opens on its own brand: the press switches the brand, then opens the page.
- The place (`all`, `hidden`) lives in `calendar-view.ts`, so it stays while a post is open.
- The owner picked look a of three (a grid of days; a list by day; a row per brand): a week or a
  month is a grid of days, a week's titles on two lines and a month's on one with the full title
  on hover; the day view is one list. The other two looks and `?look=` are gone.
- The phone keeps its one-brand layout.

### The team's own events

- Pack: `team_events` (row rules by brand, as `events`), moves `event.create`, `event.edit` and
  `event.drop` for any member of the brand's company. Constraints refuse a last day before the
  first or over a year after it (`BAD_DAYS`) and an end time with no start, or before the start
  on one day (`BAD_HOURS`). `brand.state` answers `teamEvents` from 93 days back.
- The events from Mission Events stay in `events`: `event.pull` replaces its window, so the
  team's rows could not live there.
- Web: `team-events.ts` holds them per brand (the demo's own "Our events" become editable
  events); `withTeamEvents` puts them on the "Our events" row, cut to each week. An event of the
  team's is a button that opens `EventEditor` (`event-form.tsx`): name, day, an end day, and a
  start and an end time, or all day. Save, and Delete for one that exists. A dialog on a wide
  screen, a sheet on a phone.

### The calendar link

- Pack: `calendar_feeds` holds one row per person: the SHA-256 hash of the token, never the
  token. `calendar.link` says when it was made; `calendar.link_reset` makes a new token, answers
  it once and replaces the hash, so the old address stops at once (a person only, not an agent).
- `calendar.feed_owner` is a guest move: the row rule matches the hash of the token and answers
  whose feed it is. `calendar.feed` is internal, run as that person: it checks the token is still
  theirs, then reads the shoots, the team's events, the events from Mission Events and the
  scheduled and posted posts of every brand the person reaches, from 93 days back, at most 3000.
- `packages/connect/src/brandbase/calendar-feed.ts` serves `GET /calendar/<token>.ics` (mounted
  in `host.ts`). Every refusal is a plain 404; too many requests from one address a 429.
  `ics.ts` writes RFC 5545: CRLF lines folded at 75 octets, escaped text, UTC times, all-day
  events as dates with the day after the last as the end, 30 minutes for a post, an hour for a
  time with no sensible end.
- Web: "…" ends with **Calendar link**: the address to copy, and Reset link (with a confirm).
  The browser keeps the address it made, by person; on another device the dialog says the link
  was made elsewhere and offers a new one. The static demo makes a local address only.

### New shoot under "+ New"

- "+ New" lists Post, Reel, Story, then Shoot and Event. Shoot opens the shoot form in a dialog
  (a sheet on a phone). "…" no longer holds New shoot.

### Review

Ten passes by fresh sessions, with the diff only; the tenth found nothing confirmed. Fixed: a one-day event's end before its start,
a multi-day event with a start and no end in the feed, months the brands' runs of weeks do not
reach, a failed load that offered a reset, the other brands not reloading on a change, a last day
over a year out, focus into and back out of the dialogs, the token of `calendar.feed_owner` in
the log of a signed-in call, the address left in the browser after sign-out, and feed reads that spent one address's guest allowance (now counted per feed), and guessed tokens, now refused per address after 60 a minute.

### Known limits

- A feed answers 30 reads a minute; more get a 429. The count is per feed, not per address, so
  a calendar server that reads many feeds never spends one person's reads, nor share links'.
- "+ New" in the all-brands view makes a post, a shoot or an event for the brand picked before; the
  menu and the event form name that brand.
- The dialog moves the focus in and back but does not trap Tab.
- The static demo's calendar link is local only: no server makes or serves it.

### Checked

- Pack tests (`tests/calendar.json`): create, edit (a new first day keeps the length, a null
  start clears both times), drop, another company refused, an event of another brand not found,
  the days and hours refused, a link made with its hash only, the old token dead after a reset,
  the token kept out of the log, the feed's items for exactly the brands the person reaches, an
  agent refused, a stranger and a deactivated account refused.
- Connect tests (`calendar-feed.test.ts`): the text unfolded and parsed, the route over HTTP, the
  old address 404 after a reset, a deactivated person 404.
- A smoke run served the feed from a test core over HTTP; `ical.js` 2.1.0 and `node-ical` 0.20.1
  both parsed its four events with the right times, the escaped commas and semicolons and the
  folded long summary. A wrong token answered 404.
- Playwright, Chromium at 1440 px, on the static demo: + New and its five rows, the new shoot
  dialog, "…" with Calendar link, made, copied (clipboard read back) and reset asked, an event
  added with a time, edited with an end day, saved, deleted, the switcher's All brands, and each
  look in week, month (with Temper hidden) and day. No page errors. After the pick, the one look
  again, and the phone views in Chromium (Pixel 7) and WebKit (iPhone 15).
