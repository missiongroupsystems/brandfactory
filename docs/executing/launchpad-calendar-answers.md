# Launchpad calendar: answers from the BrandBase session

Answers to the Launchpad session's 38 questions. Paths are at `main` `55a550b` (2.95.0) unless
marked. "Don't know" means the repository and this session do not show it. No secret values are
in this file: names and places only.

## A. Where the real code is

1. **Deployed code.**
   - Production core (Fly `brandfactory`) and staging core (Fly `brandfactory-staging`) run
     `f5de7dc` (#76, 2.94.1). #77 (`55a550b`) changed only demo scripts and workflows, so the
     running code equals `main`.
   - Production web (Vercel `brandfactory-web`) builds from `main`. Staging web builds from the
     branch `staging`, which is at `f5de7dc`.
   - Unpushed work: none in this session. Other people's machines: don't know.
2. **Shoot screen.** `packages/web-next/src/features/shoot/shoot-page.tsx` ("Connect Lark
   calendar" :156-170, "Who comes" :383, "Send Lark invites" :415), store `shoots-store.ts`.
   - A crew row stores `id, shoot_id, brand_id, name, role, position, invited_at, reply`
     (`packs/brandbase/migrations/0000_futuristic_spencer_smythe.sql:55-63`, `0005_shoots.sql:56`).
   - No email and no user id, on any remote branch. If a screen shows a crew email, its code is
     not in this repository's remote refs: don't know where it is.
   - Lark is simulated. `shoot.invite` is an effect on connector `lark`
     (`ops/shoot.invite.json`), and `packages/core/src/server.ts:52-56` wires `lark` to
     `simulatedConnector` (`core/src/effects.ts:30-35`). Nothing leaves the server; only
     `crew.invited_at` is set. "Connect Lark calendar" only sets `connection.set` key `lark`. No
     Lark API code exists on any branch.
3. **Fork.** Yes: a fork of `philholke/brandfactory`. The real history is
   `missiongroupsystems/brandfactory`. The old server is on `archive/main-2026-10-07`.
4. **After 2.95.0.** Nothing. `55a550b` is the head of `main`.

## B. Calendar and shoots

5. **Shoot dates.** `day`, `start`, `end` are NOT NULL (`0000_…sql:190-197`). One day only; no
   last day. With no day, `shoot.create` picks the first free day in 60 days
   (`brandbase.free_shoot_day`, `0005_shoots.sql`). With no hours, 12:00-17:00. `hours_after`
   forces end > start, and `clock()` caps it at 23:30 (`0005_shoots.sql:7-25`). No midnight
   crossing, no open end. Team events differ: `day`..`last_day` up to 366 days, all-day allowed,
   start with no end allowed (`0032_calendar.sql:10-20`).
6. **Time zone.** The brand's: `brandbase.brands.timezone`, default `Asia/Singapore`
   (`0000_…sql:28`), checked by `rules/brand.timezone_known.json`. Read through
   `brandbase.instant(day, at, timezone)` (`0002_packs_access.sql:149-151`). Hard-coded Singapore:
   Mission Events windows (`ops/calendar.feed.json`, `ops/event.tick.json`) and the web fallback
   before the account loads (`lib/remote.ts:550-552`). No per-person zone.
7. **Who may edit.** Any active member of the brand's company, any role, for every `shoot.*` and
   `event.create|edit|drop`. Row walls: shoots `0013_companies.sql:162-164`, crew :183-187, team
   events `0032_calendar.sql:27-29`. No role check. Agents are further limited by their loadout.
   Share-link guests read one shoot only (`0007_share.sql:19-35`).
8. **Delete.** Hard, no undo, no tombstone. `ops/shoot.drop.json` and `ops/event.drop.json` are
   plain `delete`; crew cascades (`0005_shoots.sql:57-58`). A planned shoot is also deleted when
   its last idea leaves (`shoot.create` / `shoot.on_day`, CTE `emptied`). No screen calls
   `shoot.drop` today (route at `lib/core-routes.ts:225-227`). Team events are deleted from
   `team-events.ts:149`.
9. **Calendar items.** Layers `city | holiday | ours | shoot | google` (`data/demo.ts:15`).
   - Day cells: posts, idea tiles, story marks (`calendar-items.ts`).
   - Event rows: shoots, team events (`ours`), Mission Events (`ours`, `remote-calendar.ts:82`),
     Google events (`google`, `calendar-sources.ts:143`), city events and holidays.
   - Dedupe: `calendar-dedupe.ts` (Google copy of a Mission event, Google copy of our feed item by
     UID, `google-calendar.ts:102`).
10. **Post time.** Yes for a scheduled post: `post.schedule` sets `post_jobs.run_at =
    instant(day, time, brand tz)`, and `post.move` moves the jobs still `scheduled`. Exceptions:
    a posted post cannot move (`rules/post.not_posted.json`); imported or synced posts take the
    real post time; a TikTok send is a draft upload at once, so the day is only a plan
    (`0018_tiktok_inbox.sql:1-4`); a post with no time shows at 12:00. Make's own delay after
    `run_at`: don't know.
11. **iCalendar feed.** `GET /calendar/:file` (`packages/connect/src/brandbase/calendar-feed.ts:47-80`),
    no sign-in, hashed token, rate-limited failures. It runs `calendar.feed` as the feed owner and
    serves every brand that person reaches: shoots, team events, Mission events, scheduled or
    posted posts with a time; 93 days back, 3000 items (`ops/calendar.feed.json`). One row per
    user in `calendar_feeds` (`0032_calendar.sql:35-58`). Address made in `calendar-link.tsx:45`.

## C. Invitations and replies

12. **Lark or Google for invites.** Don't know. The owner said nothing on this in this session.
    The code has only the simulated Lark connector (see 2).
13. **Who sends.** In code, any company member who presses "Send Lark invites"; it needs their
    yes (`approveFirst: true`, `core-routes.ts:267-269`) and `connections.lark = connected`
    (`rules/shoot.lark_linked.json`). Who should send in practice: don't know.
14. **People on a shoot.** Free-text `name` and `role` rows (`data/shoots.ts:12-15`,
    `USUAL_CREW` :89). Not linked to accounts. No email.
15. **Declines and reschedules.** Nothing handles them. `crew.reply` exists but nothing sets it
    (see 16). A shoot move does not re-invite anyone.
16. **`shoot.reply`.** Route `PUT /brands/:b/shoots/:id/crew/:crewId/reply`
    (`core-routes.ts:261-264`), a normal member move. No caller: no screen, no Lark webhook, no
    public crew page. Replies are never set in production.

## D. Google Calendar

17. **Google read.** Live in production (`/platforms` reports `gcal` on). Job every 15 min, full
    read every 24 h (`google-calendar-sync.ts:26,31`), scope `calendar.readonly`
    (`google-calendar.ts:16-18`), as `GCAL_AS || REVIEWS_AS || META_WEBHOOK_AS` (:41). Stored per
    brand as `accounts.platform='gcal'` and `gcal_events` (`0038_google_calendar.sql`). Dani linked
    a Mission Group marketing Google account. Which brands and how many calendars: don't know
    (the production DB is not readable from this session).
18. **Retire the Google read.** Possible: set `GOOGLE_CALENDAR=off` (`google-calendar-sync.ts:39-41`)
    and remove the `google` layer. Whether the team still needs it: don't know.
19. **Google write.** Never built. No write scope or `events.insert` on any branch. Planned:
    don't know.

## E. People, identity and Launchpad

20. **Sign-in.** Supabase Auth ("Passport"), email and password, verified by JWKS
    (`packages/core/src/env.ts:53-66`). Staging uses the same production auth. An old sync
    consumer is on `feat/passport-sync` (August, 87 commits behind, built on the removed
    `packages/web`). A Launchpad bridge: don't know.
21. **Same emails as Launchpad.** Don't know.
22. **Brand mapping.** Production has 8 brands in 2 companies. No Launchpad id column exists. The
    mapping: don't know.

## F. Building the BrandBase side

23. **Inbound pattern.** Copy `POST /brands/:brand/make/readings`
    (`packages/connect/src/brandbase/readings.ts:167-229`): 503 when not set, constant-time header
    check (`sameKey`), 2 MB body limit, then the move runs as a set principal. Yes, a move can run
    as a person or an agent: `call(core, {as, internal: true, pack, op, input})`
    (`packages/core/src/run.ts:511-530`); it still passes the loadout check and that principal's
    row walls (:577-593).
24. **Outbound connector.** An op names it (`"connector": "launchpad"` plus `payload`). Register an
    implementation in `packages/core/src/server.ts:51-66` or `connect/src/brandbase/host.ts:91-98`.
    Interface `Connector` in `core/src/run.ts:36-52`; it runs only as an effect after a person's
    yes (`core/src/effects.ts:23-39`). Model: `feedConnector` for Mission Events
    (`core/src/feeds.ts`, env in `core/src/env.ts:116-122`). Connector secrets are Fly secrets.
    The test runner stubs any named connector (`core/src/runner.ts:296-309`).
25. **Change stream.** None usable. `GET /events/:pack` is SSE with `{pack, at}` only, one
    machine (`core/src/events.ts`). `packs.op_calls` logs calls, not row changes
    (`core/migrations/0001_registry.sql:140-152`). Deletes are hard. Shoots have `updated_at` and
    `version`; team events have `updated_at`; crew has none. A "since cursor" read is new work,
    and it needs tombstones for deletes.
26. **Shipping.** `production.yml` task `release` (:180-200): `core publish`, `core test`,
    `core migrate`, `loadouts.ts before`, `core promote`, `loadouts.ts after`; the version must
    equal the manifest's. People get new moves automatically; agents do not
    (`packages/core/scripts/loadouts.ts:1-10`). Task `agent-loadout` widens only the
    `META_WEBHOOK_AS` agent; any other agent needs a manual `core loadout`. Task `deploy` is
    `flyctl deploy -a brandfactory`. Staging: `staging.yml` (setup, release, seed, deploy; from
    `main` only).
27. **Staging.** Web `https://staging.brandbase.missionsystems.ai` and
    `https://brandbase-staging.vercel.app`; core `https://brandfactory-staging.fly.dev`; database
    a Supabase branch of the production project (ref in `vars.STAGING_SUPABASE_REF`). CORS allows
    only those two web origins (`fly.staging.toml:66`). A server-to-server HTTPS call from
    Launchpad staging needs no CORS; it reaches the core if Launchpad's network allows that host.
    Staging posts nothing to Google (409) and sign-in uses production accounts.
28. **In flight.** Open PR #37 only (stale, a workflow log tweak). GBP (reviews) linking waits on
    Dani. Nothing touches the calendar.

## G. Credentials and what runs unattended

29. **Credentials** (name, place, reader). "fly.toml comment" means listed in `fly.toml:6-38`.
    - Core (`packages/core/src/env.ts`): `DATABASE_URL` (Fly secret; staging set by
      `staging.yml`), `SUPABASE_JWKS_URL`, `SUPABASE_JWT_ISSUER`, `SUPABASE_URL`,
      `SUPABASE_SERVICE_KEY`, `FILES_BUCKET`, `FILES_SECRET`, `AGENT_SECRET`, `PUBLIC_URL`,
      `CORS_ALLOWED_ORIGINS`, `MISSION_EVENTS_URL`, `MISSION_EVENTS_SERVICE_KEY` (Fly secrets,
      fly.toml comment; staging uses `[env]` for the non-secret ones). `AUTH_PROVIDER`,
      `FILES_PROVIDER`, `CORE_ENVIRONMENT` in `[env]`.
    - Connect (`packages/connect/src/brandbase/`): `TOKEN_ENCRYPTION_KEY`, `PINTEREST_*`,
      `TIKTOK_*`, `MAKE_WEBHOOK_*`, `TAGS_OPENROUTER_API_KEY` (Fly secrets, fly.toml comment).
      Read by code but not in any deploy file (Fly secrets on `brandfactory`, set by hand):
      `MAKE_READINGS_SECRET`, `MAKE_READINGS_AS`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`,
      `GOOGLE_REDIRECT_URL`, `GCAL_AS`, `META_APP_*`, `META_CONFIG_ID`, `META_REDIRECT_URL`,
      `META_WEBHOOK_*`, `META_CAPTURE_*`, `META_POLL_DMS`, `STATS_AS`,
      `REVIEWS_OPENROUTER_API_KEY`. `REVIEWS_DAILY_USD` is `[env]`.
    - Bubbles (Fly `brandbase-bubbles`): `OPENROUTER_API_KEY` (Fly secret); the rest `[env]`.
    - Web (Vercel project): `NEXT_PUBLIC_CORE_URL`, `NEXT_PUBLIC_SUPABASE_URL`,
      `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_BUBBLES_URL`, `NEXT_PUBLIC_AUTH_PROVIDER`;
      staging adds `NEXT_PUBLIC_STAGING`.
    - GitHub secrets: `CORE_LOGIN_PASSWORD`, `CORE_MIGRATOR_PASSWORD`, `RELEASE_EMAIL`,
      `RELEASE_PASSWORD`, `FLY_API_TOKEN`, `FLY_STAGING_API_TOKEN`, `STAGING_DB_PASSWORD`,
      `SEED_MEMBERS`. GitHub variables: `SUPABASE_ANON_KEY`, `STAGING_SUPABASE_REF`,
      `STAGING_POOLER_HOST`.
    - Staging Fly secrets: `DATABASE_URL`, `FILES_SECRET`, `AGENT_SECRET`,
      `REVIEWS_OPENROUTER_API_KEY`.
    - Leftovers on production Fly that no current code reads: `LLM_MODEL`, `LLM_PROVIDER`,
      `REALTIME_PROVIDER`, `STORAGE_PROVIDER`, `RESEARCH_PROVIDER`, `EVENTS_PROVIDER`.
    - Apify: the macOS Keychain on a laptop (`packs/brandbase/import/run.ts:11,136`). Lark: none.
30. **.env files.** Only the committed examples `packages/connect/.env.example` and
    `packages/web-next/.env.example`. `.gitignore` covers `.env`, `.env.local`, `.env.*.local`.
    Files on people's machines: don't know.
31. **Unattended jobs.** All in the one `brandfactory` process (`host.ts:44-90`).
    - Core scheduler, 5 s (`core/src/scheduler.ts`): `post.publish_job` **posts outside**
      (Instagram, Facebook, Pinterest) at `run_at`; `event.tick` hourly then `event.pull` reads
      Mission Events and writes rows.
    - Meta poll (DMs 30 s, comments 60 s): reads Meta, writes inbox rows, sends nothing.
    - Creator tags (5 min): sends data to OpenRouter (paid), writes tags.
    - Creator stats (hourly): reads Meta, writes rows.
    - Google reviews (15 min): reads Google, writes reviews and drafts (OpenRouter, DeepSeek,
      $10/day cap, `fly.toml:76`). Does not post replies.
    - Google Calendar (15 min): read only.
    - GitHub Actions: no `schedule:` triggers.
32. **Jobs as a person.** Scheduled posts run as the person who pressed Schedule. `event.pull`
    runs as the owner or admin who called `event.feed`. `MAKE_READINGS_AS` is an agent of an
    owner (`<uid>/make`). `META_WEBHOOK_AS` and the other `*_AS` fall back to an agent. Google
    accounts are linked per brand (`accounts.connected_by`). The real uids are not in the
    repository: don't know. If that person leaves the company, their jobs lose reach (inferred
    from the walls in `0013_companies.sql:1-3`; not tested).
33. **This session and production.** It dispatches `production.yml` and `staging.yml` tasks
    (deploy, release, exports, seed) through `gh api`, because the project has no users yet. It
    used the owner's Mac CLIs (fly, vercel, supabase) while that Mac was attached. Production
    database reads and secret writes were refused by the session's guard; the owner ran those.
34. **OAuth tokens.** `brandbase.accounts.tokens`, one row per brand and platform
    (`0015_accounts.sql:6-18`), sealed with AES-256-GCM, key from `TOKEN_ENCRYPTION_KEY` by HKDF
    (`connect/src/brandbase/crypto.ts`), AAD `platform:brand:account`. Read only by internal moves
    (`ops/account.read.json`); a screen call gets 404 (`core/src/run.ts:589-591`). Make holds the
    Instagram and Facebook tokens for Make-linked accounts.
35. **Rotated or leaked.**
    - `REVIEWS_OPENROUTER_API_KEY` on production was once set empty by mistake, then set again.
      No value was exposed.
    - `RELEASE_EMAIL` (an address, not a password) was a GitHub variable and showed in public
      workflow logs; it is now a secret.
    - One staging credential is not unique to staging. Ask Pranav which, and rotate before
      Launchpad depends on staging.
    - The Supabase anon (public) key was once committed on staging work; it is public by design.
    - Other leaks: don't know.
36. **New Launchpad credentials.** Inbound: a `LAUNCHPAD_SECRET` and `LAUNCHPAD_AS` pair checked
    like `MAKE_READINGS_*` (`connect/src/brandbase/env.ts:55-63`, both or none, ≥32 chars), set in
    Fly secrets on `brandfactory` and separately on `brandfactory-staging`, and named in the
    `fly.toml` comment. Outbound: a URL and key pair like `MISSION_EVENTS_*`
    (`core/src/env.ts:116-122`). A browser origin goes in `CORS_ALLOWED_ORIGINS`. A new `*_AS`
    agent needs `core principal` and `core loadout` by hand (see 26). Values: set in Fly secrets by
    the owner.

## H. Anything else

37. **Owner statements not in the repository** (this session):
    - Drafts use DeepSeek only; any fallback is DeepSeek; no Claude or other expensive models.
    - Production drafts cap is $10 per day.
    - Voice rules apply on top of the templates (option A).
    - "No fly db": Supabase only.
    - TikTok: add the brands' accounts as Sandbox testers; it is for posting only.
    - Nothing was said about Lark, Launchpad or crew invites.
38. **Risks in the plan.**
    - Times are HH:MM with no zone; convert with the brand's `timezone`, not Singapore.
    - Crew has no email or user id; invites need a schema change first.
    - Lark looks live on screen but sends nothing; people may think invites went out.
    - Deletes are hard and there is no change log; a sync needs tombstones or a full compare.
    - Any team member may change shoots; there is no role check.
    - A Launchpad agent must run as a principal whose walls reach the brands, and it needs its
      loadout set again after each release that adds moves.
    - Staging shares production sign-in; test accounts there are real accounts.
