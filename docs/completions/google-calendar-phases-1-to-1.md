# Google Calendar: phase 1

Proposal: `google-calendar-proposal.md` (the API facts checked on developers.google.com on 2
December 2026). Plan: `google-calendar-plan.md`.

## Phase 1: Google Calendar into the calendar

**What shipped.** Each brand links a Google account for its calendar through its own Google
sign-in (platform `gcal`, apart from the reviews' `google`, so it may be another account), picks
one to ten of the account's calendars, and their events show on the brand's calendar beside the
Mission events and the team's own, each real event once. One way, read only: Brand Base writes
nothing to Google. Built and tested against a fake Google: no real call was made.

**Pack 1.32.0, migration `0038_google_calendar.sql`** (additive; 0037 is left to the review
templates, 1.31.0, which must keep `gcal` in the accounts' platform check if it rebuilds it). `gcal` joins the accounts' platforms and may link to several brands. Tables,
each with forced row rules by brand: `gcal_calendars` (the picked calendars, Google's name and
colour, the sync token, the last read and full read, the last error, the failures and the wait)
and `gcal_events` (Google's id, the UID, the title, confirmed or tentative, an instant or the
all-day days, the Google link, the UUIDs of the text, and when a read last saw it). Moves, all
internal: `account.gcal_manager` (rule `account.gcal_manager`: the person who signed in, or an
owner or admin of the brand's company), `account.gcal_pick`, `gcal.list`, `gcal.store` (its items
are `secret`), `gcal.synced` (its token is `secret`). `account.*` take `gcal`; `account.link` with
another account drops the brand's calendars and events, and with the same one clears their wait,
as `account.retoken` with `fresh` does for the other brands of a new sign-in;
`account.forget` drops them. `brand.state` adds `googleCalendar` (the account's name and the
calendars, with each one's last read and error) and `googleEvents` (in the brand's days and
times, at most 3000: the coming ones first, then the latest past). Tests: `packs/brandbase/tests/gcal.json` (10 cases).

**Server** (`packages/connect/src/brandbase/`). `google-calendar.ts`: the sign-in URL (`openid` and
`calendar.readonly`, offline, consent), a sealed state that starts with `cal.`, the code exchange
(the ID token's subject names the sign-in; the primary calendar's address shows), the refresh,
the calendar list (`minAccessRole=reader`) and a page of events, each event as the pack keeps it
(`eventOf`). `google.ts` now shares its OAuth calls (`googleTokens`) with it. Routes
(`google-calendar-routes.ts`): `POST /brands/:b/gcal/connect`, `POST /gcal/connect-all`,
`POST /gcal/callback`, `GET /brands/:b/gcal`, `PUT /brands/:b/gcal/calendars`,
`DELETE /brands/:b/gcal`; `GET /platforms` says `gcal`. The job (`google-calendar-sync.ts`): every
15 minutes as `GCAL_AS`, else `REVIEWS_AS`, else `META_WEBHOOK_AS` (off with
`GOOGLE_CALENDAR=off`); a full read (60 days back, 180 ahead, `singleEvents`, 250 a page, at most
20 pages) when there is no sync token or the last full read is a day old, else the changes since
the sync token (at most 10 pages); Google's 410 or too many changes reads in full at once; a full
read removes what it did not see; 250 ms between calls; backoff as the reviews job (a limit,
including a 403 `rateLimitExceeded`, a server error or no answer: 15 minutes doubled, at most 6
hours; any other failure: 6 hours; a new sign-in clears it); counts and codes only in the log.

**Deconflict** (`packages/web-next/src/features/schedule/calendar-dedupe.ts`, pure, 16 tests):

1. A Google event with one of our feed's UIDs (`team-`, `mission-`, `shoot-`, `post-` …
   `@brandbase`) is a copy of a Brand Base event: never shown (the job does not keep it either).
2. A Google event matches a Mission event by its id: the Google UID is the id or starts with
   `<id>@`; or the id is one of the UUIDs in the Google event's description, location or source
   address and the two have the same title or the very same start (another event may link the
   Mission event: a briefing before the dinner). Either way they share a day.
3. Else by the same normalised title (case, accents, punctuation, `&`, a "(tentative)" tail do not
   count) and a start within 15 minutes, or the same first day for all-day events. A timed event
   never matches an all-day one. No title match, no match.
4. On a match the Mission event shows, and its detail says "Also in Google Calendar".
5. One Google event in two picked calendars (one UID, one day and time) shows once.

Mission Events gives no UID, URL or description (the feed's spec on the archive branch), so rule 2
works only when the person who copies an event to Google keeps the Mission id in it; rule 3 is the
common one.

**Web.** `ACCOUNT_ROUTES` names the six routes (tested). `schedule/calendar-sources.ts` holds each
brand's Mission and Google events and the Google account and calendars, from each brand's state
(the demo's own in the static demo, `data/calendar-sources.ts`); `withSources` puts them on the
weeks. `EventChip` colours each source by the look; a Mission or Google event opens a detail
(`event-detail.tsx`: source, time, room and guests, "Also in Google Calendar", "Open in Google
Calendar"). A "Google Calendar" layer in the filters. Connections: a Google Calendar row (Connect,
Pick calendars; Change calendars, Use another account, Disconnect) and, on All brands, a Google
Calendar card (one sign-in, then each brand's calendars as chips). `/connect/google` serves both
sign-ins and tells them apart by the state. The demo's Connect is a pretend sign-in with the
demo's calendars.

**The look** (`schedule/calendar-look.tsx`). The owner picked B (a quiet chip and a mark) from
three looks, then B2 from three refinements of it, and asked for it to be clearer to a new person.
The other looks and the `?look=` flag are gone. Every source's chip is white with a hairline, and a
mark leads its name: 12 px in the week grid, 14 to 16 px elsewhere.

- **Mission Events**: a rose tile with a white M. Mission Events has no logo of its own (the
  archive has only Mission Branding's); a real mark can replace the tile.
- **The team's own events**: the brand's logo, as in the brand switcher. On All brands each row
  already leads with its brand's logo, so a team event there has no second mark.
- **Google Calendar**: Google's G, in blue.

Holidays, city events and shoots keep their colours. A legend (12.5 px, the marks and the names)
shows when two sources or more are on screen: beside the title, above All brands, and once above
the phone's list; the team's entry names the brand, or shows the brands' logos on All brands. A
hover on a chip names its source: "Mission Events", "Google Calendar · <calendar>", or the brand.

**All brands, as one brand.** All brands draws an event as the one-brand calendar does: a white
chip on one line with an ellipsis, led by its mark (the brand's logo for the team's own event; it
had a thin bar and wrapped to two lines). Its hover adds the brand ("Mission Events · Casa
Vostra"), and so does its detail. The row of brands above the grid is quiet (no fills) and starts
on the grid's left edge.

**The week's height.** A week's day is at least 180 px tall (about three rows) and grows with what
it holds, on one brand and on All brands alike (`WEEK_DAY_MIN` in `week-grid.tsx`). Before, All
brands kept every week at 420 px even with two events, and an empty week on one brand was 146 px.
The month already follows its content, and the phone is a list.

**Visual check.** Playwright on the dev server with the static demo, at 1440 × 900 (Chromium), on a
Pixel 7 (Chromium) and an iPhone 15 (WebKit): each first look's week, the next week (all three sources),
a Mission event's detail with "Also in Google Calendar", a Google event's detail, the day view and
All brands; Connections with the row, its menu, the picker, a brand with no calendar, Connect, and
All brands with its picker. Fixes from the screenshots: a Google calendar in green read as the
team's green in look C (Google's G now leads each Google event in C), a Mission event on All brands
had no time, All brands and the phone had no legend, and no demo week showed all three sources.

The final look went through the same check at 1440 × 900 and on an iPhone 15 (the week, a
detail, the day, All brands and the phone's legend), with a crop of three chips at twice the
pixels. Fixes from the screenshots: a green dot for the team read as a post's stage dot (now the
brand's logo), and on All brands a team event showed its brand's logo twice (now once). Both
heights were measured in the browser before and after the change.

**Release** (the owner's steps; the core shows nothing new until a brand connects):

1. Enable the Google Calendar API in Google Cloud project `brandbase-512413`.
2. Add the scope `https://www.googleapis.com/auth/calendar.readonly` to the OAuth consent screen
   (Internal: no Google review).
3. No new secret: the reviews' Google client (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`,
   `GOOGLE_REDIRECT_URL`) is reused.
4. Run the Production workflow's `release` task with version 1.32.0, then `deploy`.
5. Run `agent-loadout` with `gcal.list gcal.store gcal.synced account.retoken`: without it the job
   is refused. A `GCAL_AS` of another principal needs its loadout set by hand.

**Review.** A fresh review of the whole diff (a separate cloud session) found no high item and
three medium ones, each fixed with a test that failed first: a title or a calendar name cut in the
middle of an emoji left half a character, which Postgres refuses as JSON, so a calendar never read
again (now cut on whole characters); a Mission id in another event's text hid that event (a prep
call that links the dinner; an id in the text now also needs the same title or the same start);
and a private or confidential Google event showed its title to the whole brand (it is now "Busy",
with no ids from its text). Low items fixed, with tests: a calendar hidden in Google's list could
not be picked again (the list now asks for hidden calendars too); a new sign-in left the last
error on the calendars; All brands read a Google event's time from its chip text (a title ending
"· 10:00", and every day of a long event). Known limits, written down here:

- A calendar with more than 5,000 events in the window (20 pages) is not read in full: it shows
  what the read reached, keeps the error `GCAL_TOO_MANY` and tries again in 6 hours.
- An owner or admin of the company may list the signed-in account's calendars, as for the
  reviews' locations (`account.gcal_manager`).
- A recurring series deleted in Google may stay until the next full read (a day at most) if Google
  reports it as one cancelled entry and not one per instance.

A second fresh review found one medium item and four low ones. Medium: the state held the 3000
oldest events, so a busy calendar lost its coming ones (it now keeps the coming ones first; a test
failed first). Low, fixed with tests that failed first: an id in the text with a start 15 minutes
apart still hid a briefing that links its dinner (an id in the text now needs the same title or
the very same start); on the core a pick could show the demo's account name for a moment. Low,
written down as known limits:

- An event whose visibility is the calendar's default, on a calendar whose default is private,
  shows its title: Google's calendar list does not say a calendar's default visibility.
- Any member who reaches a brand may connect another Google account for its calendar, or
  disconnect it, as for the reviews' Google sign-in; only the pick of calendars is limited.

A third fresh review found one medium item and three low ones, each fixed with a test that failed
first (one by reading only). Medium: a new sign-in cleared the wait after failures only on the
brands it linked, not on the other brands that took its tokens (`account.retoken` now takes
`fresh`, which a new sign-in sets and a refresh never does). Low: a 410 on a full read waited 6
hours (`GOOGLE_GONE` is now a failure that may pass); each page of a read asked for its own window
as the clock moved (one window for a whole read now); and the state's 3000 events told the coming
from the past in UTC, not in the brand's zone (read only; fixed).

A fourth fresh review found two medium items and two low ones, each fixed with a test that failed
first. Medium: the All brands picker listed the first brand's Google account's calendars for every
brand, though each brand may link its own account (each brand now has its own list, and a brand
the person may not pick for says so); and after 1024 failures in a row the backoff's power of two
overflowed, so the calendar was tried every 15 minutes with no error kept (the doubling now stops
at 6 hours and the count at 1000). Low: a brand left with no calendar ticked kept its calendars with
no word (the picker now says to disconnect to read none), and a save lost the order the person
picked (it keeps it now). The reviews' own `review.synced` has the same power of two; it is not
changed here.

A fifth fresh review found two medium items and three low ones; each fixed with a test that failed
first, but the last. Medium: on All brands one brand whose Google account failed hid the picker for
every brand (each brand now reads on its own and shows its own failure); and a calendar Google
stopped reading said nothing on Connections (the row now says "Connect Google Calendar again" with
Reconnect, or which calendar was not read and why). Low: a failure with no words left the picker on
"Reading…" (it shows a plain line now); with Our events filtered out, a Mission event with a Google
copy showed neither (the copy shows then); and the order of the migrations: 0038 lands while 0037
is held for the review templates (1.31.0), and the migrator applies a missing migration in name
order, so **0037 must keep `gcal` if it rebuilds `accounts_platform_check` or the
`accounts_platform_account` index**.

A sixth fresh review found one medium item and two low ones. Medium, fixed with a test that failed
first: a picked calendar Google no longer lists stayed ticked out of sight, so a save could send
an empty list (the picker now ticks only calendars the account lists, and never saves an empty
list). Low, fixed with tests: a calendar that needs a new sign-in hid Disconnect (the row's menu
now stays beside Reconnect), and one limit or a server error showed at once on Connections (only
a failure that does not pass on its own shows now).

A seventh fresh review found **no high or medium item**, and two low ones, each fixed with a test
(the first failed before the fix): a daily Google event gave its chips one React key on every day
(Google's id is now in the key), and Google's `dailyLimitExceeded` read as a refusal (it is a limit
now).

**Not done.** Writing to Google. Google's push notifications (`events.watch`) in place of the
15-minute read. Matching the team's own events to Google events (they reach Google through the
feed, whose copies are skipped by UID). A production check task.
