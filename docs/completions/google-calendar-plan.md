# Google Calendar: implementation plan

The proposal is `google-calendar-proposal.md`. Branch `feat/google-calendar`. Pack 1.32.0,
migration `0038_google_calendar.sql`. No real Google call: every test uses a fake.

## Phase 1: Google Calendar into the calendar

1. **Pack.** Migration 0038 (0037 is left to the review templates, 1.31.0): `gcal` joins the accounts' platforms and may link to several brands;
   tables `gcal_calendars` (the brand's picked calendars, with the sync token and the read state)
   and `gcal_events`, each with forced row rules by brand. Moves (internal):
   `account.gcal_manager`, `account.gcal_pick`, `gcal.list`, `gcal.store`, `gcal.synced`.
   `account.*` take `gcal`; `account.link` with another account drops the brand's calendars;
   `account.forget` drops them. `brand.state` adds `googleCalendar` (the account's name and the
   calendars) and `googleEvents`. Tests in `tests/gcal.json`.
2. **Google app** (`google-calendar.ts`): the sign-in URL, a sealed state that starts with `cal.`,
   the code exchange (the ID token's subject names the sign-in, the primary calendar's name shows),
   the refresh, the calendar list and a page of events, each event as the pack keeps it.
3. **Routes** (`google-calendar-routes.ts`): `POST /brands/:b/gcal/connect`,
   `POST /gcal/connect-all`, `POST /gcal/callback`, `GET /brands/:b/gcal`,
   `PUT /brands/:b/gcal/calendars`, `DELETE /brands/:b/gcal`. `GET /platforms` says `gcal`.
4. **Job** (`google-calendar-sync.ts`): every 15 minutes; full read, incremental reads, 410, a
   daily full read, paging caps, backoff per calendar, counts in the log.
5. **Web.** `ACCOUNT_ROUTES` names the six routes. A Google Calendar row on Connections, a Google
   Calendar card on All brands, the calendar picker, `/connect/google` for both sign-ins. A
   sources store (`calendar-sources.ts`) holds each brand's Mission and Google events (the demo's
   on static data); `calendar-dedupe.ts` decides what shows; `withSources` puts the events on the
   weeks. `EventChip` colours each source by the look (`?look=b1|b2|b3`, refinements of the owner's pick B); a detail opens Mission and
   Google events. A "Google Calendar" layer in the filters.
6. **Demo data.** A few Google events per brand, one copy of a Mission event, one copy from our
   own feed.
7. **Verify.** Pack cases; route tests and job tests with a fake Google; dedupe tests with near
   misses; web tests through `request()` and `ACCOUNT_ROUTES`. Playwright screenshots at 1440x900,
   Pixel 7 and iPhone 15 for each look. Fresh reviews of the whole diff until one pass has no high
   or medium item.
8. Changelog entry; the completion document `google-calendar-phases-1-to-1.md`; this plan and the
   proposal move beside it.
