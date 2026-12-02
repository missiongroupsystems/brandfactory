# Google Calendar: proposal

The owner asked for this on 2 December 2026: "Plan and implement the Google Calendar syncing to the
events. Color code it properly so that it's very clear which ones are the Mission events and which
ones are the users' events. We should also be able to deconflict: if they are syncing their Google
Calendar to the Mission events somehow also, we should recognize and deconflict them so we don't
list it twice."

## What the calendar has today

- **Mission Events**: the company's bookings, pulled every hour (`event.pull`, `event.tick`) into
  `brandbase.events`. An event carries Mission Events' own `id` (a UUID), a name, a status, a
  start, an end, an all-day flag (Singapore days), a room and a guest count. Mission Events sends
  no iCalendar UID, no URL and no description (`docs/refs/2026-09-30-mission-events-marketing-feed.md`
  on the archive branch: "Nothing else is returned").
- **The team's own events** (`team_events`), added by hand on the calendar.
- **City events and holidays**, the same for every brand.
- **The calendar feed out** (`calendar-link.tsx`, `ics.ts`): one iCalendar address per person,
  which Google Calendar can subscribe to ("From URL"). Each item's UID is
  `shoot-<id>@brandbase`, `team-<id>@brandbase`, `mission-<brand>-<id>@brandbase` or
  `post-<id>@brandbase`.

Today the Mission events and the team's events share one colour (the "Our events" green).

## Decisions

1. **Own grant.** Google Calendar is its own platform, `gcal`, beside `google` (reviews), so a
   brand can read the calendar of a different Google account. Scopes: `openid` and
   `https://www.googleapis.com/auth/calendar.readonly`. The same OAuth client and redirect
   (`/connect/google`); the state of a calendar sign-in starts with `cal.`, so the return page
   sends it to the calendar's callback. The consent screen is Internal, so the scope needs no
   verification by Google.
2. **One way, read only.** Google into Brand Base. Brand Base writes nothing to Google.
3. **Who picks.** Only the person who signed in, or an owner or admin of the brand's company,
   lists and picks the brand's calendars (`account.gcal_manager`, as `account.google_manager`).
   Anyone else on the brand sees the calendars' names only.
4. **Several calendars per brand**, at most 10, picked from the account's calendar list (reader
   access or more: a free/busy calendar has no events to read). Each keeps Google's name and
   colour.
5. **The sync** (every 15 minutes, as `GCAL_AS`, else `REVIEWS_AS`, else `META_WEBHOOK_AS`):
   - A full read: `events.list` with `singleEvents=true`, `timeMin` 60 days back and `timeMax` 180
     days ahead, 250 a page, at most 20 pages. Its last page gives `nextSyncToken`. Events not seen
     in a full read are removed.
   - Then incremental reads with `syncToken` alone (Google refuses `timeMin`, `timeMax` and
     `orderBy` with it). Cancelled events are removed. Events outside the window are left out.
   - **410 GONE**: the token is dropped and a full read runs at once.
   - A full read again once a day, so the window moves with the days (an incremental read only
     gives what changed).
   - Backoff as the reviews job: a limit (429, or 403 with Google's `rateLimitExceeded`), a server
     error or no answer waits 15 minutes, doubled, at most 6 hours; any other failure waits 6
     hours; a new sign-in clears the wait.
   - The log holds counts only. The events' words never go to the call log (`secret`).
6. **What is kept** per event: Google's id, the iCalendar UID, the title (or "Busy"), confirmed or
   tentative, the start and end (or the all-day days), the Google link, and the UUIDs in its
   description, location or source URL (only the UUIDs, never the text: they are the stable ids a
   copy of a Mission event can carry). Working-location, focus-time and birthday events are left
   out.
7. **Deconflict** (one pure module, `calendar-dedupe.ts`): each real event shows once.
   - A Google event whose UID is one of our feed's (`shoot-`, `team-`, `mission-`, `post-` ending
     `@brandbase`) is a copy of a Brand Base event: it is never shown (and the job does not keep it).
   - A Google event matches a Mission event by a stable id first: the Mission event's id is the
     Google UID or starts it (`<id>@…`); or it is one of the UUIDs in its text, with the same title
     or the very same start (another event may only link the Mission event). They share a day.
   - Else by the title and the time: the same normalised title (case, accents, punctuation and a
     "(tentative)" tail ignored) and a start within 15 minutes for timed events, or the same first
     day for all-day events. A timed event never matches an all-day one. No title match, no match.
   - On a match the Mission event shows, with "Also in Google Calendar" in its detail. The Google
     copy is not shown.
   - The same Google event in two picked calendars (the same UID and start) shows once.
8. **Colour.** Three sources must read at a glance: Mission Events, the team's own events and
   Google Calendar. Holidays and city events keep their colours. Three looks behind `?look=a|b|c`;
   the owner picks one and the others go.
   - **A, colour by source**: Mission rose, the team's green, Google white with a thin line; a small
     legend beside the title.
   - **B, edge and mark**: every event chip is quiet; a coloured left edge says the source, and a
     small mark leads it (Mission's M, Google's G).
   - **C, Google's own colours**: Mission solid dark, the team's green, each Google event in a tint
     of its Google calendar's own colour.
9. **Event detail.** A Mission or Google event now opens a small detail: its time and place, and
   for a Mission event matched to Google, "Also in Google Calendar". A Google event links to Google.

## The API calls (checked on developers.google.com, 2 December 2026)

- `GET https://www.googleapis.com/calendar/v3/users/me/calendarList` (`maxResults` up to 250,
  `minAccessRole=reader`): `id`, `summary`, `summaryOverride`, `backgroundColor`, `primary`.
- `GET https://www.googleapis.com/calendar/v3/calendars/{id}/events`: `maxResults` default 250,
  at most 2500; `singleEvents`; `syncToken` cannot go with `iCalUID`, `orderBy`, `q`, `timeMin`,
  `timeMax`, `updatedMin` and the extended properties; `showDeleted` cannot be false with it; an
  expired token is 410 GONE (clear and read in full). The last page has `nextSyncToken`, the
  others `nextPageToken`.
- Event: `id`, `iCalUID` (shared by the copies in other calendar systems), `status` (`confirmed`,
  `tentative`, `cancelled`), `summary`, `description`, `location`, `start`/`end` (`date` for all
  day, `end` exclusive; else `dateTime`), `htmlLink`, `eventType`, `source.url`.
- Quota: 10,000 requests a minute per project, 600 a minute per user; over it, 403 or 429
  (`usageLimits`), with exponential backoff.

## What the owner enables

1. The Google Calendar API in Google Cloud project `brandbase-512413`.
2. The scope `.../auth/calendar.readonly` on the consent screen (Internal: no review).
3. No new secret: the Google client of the reviews is reused. Optional: `GCAL_AS` for the job's
   principal, and `GOOGLE_CALENDAR=off` to stop the job.

## Not in this

Writing to Google. Push notifications (`events.watch`) in place of the 15-minute read. Matching a
team event to a Google event (the team's own events reach Google through the feed, whose copies
are skipped by UID).
