# A brand's calendar in Launchpad: phases 1 to 1

Plan: Launchpad's `docs/executing/shared-calendars-module-links-proposal.md` (repository
`missiongroupsystems/launchpad`), with this repository's answers to its questions in
`docs/executing/launchpad-calendar-answers.md` on `claude/clever-sagan-fyed6e`. Branch
`launchpad-calendar-link`; web 2.97.0, pack 1.40.0, migration
`0042_launchpad_calendar.sql` (additive).

## Phase 1

### What Launchpad sees and changes

- A Launchpad shared calendar links one brand. Launchpad's server reads the brand's posts with a
  day (one way), the team's own events and the shoots (both ways), as the person who linked it,
  under that person's row rules. Mission Events' events and the Google Calendar copies stay in
  BrandBase.
- The contract is Launchpad's `packages/shared/src/module-calendars.ts`; the answers here are its
  shapes, in its snake case. Times cross on the brand's wall clock (`brands.timezone`): a day, a
  last day and `HH:MM`, never an instant.
- An item's `path` is `/post/<id>?brand=<brand>`, `/shoot/<id>?brand=<brand>` or
  `/?brand=<brand>` for an event, and `open_url` is `LAUNCHPAD_WEB_URL` and the path. The web
  app takes `?brand=` once, opens that brand if the account reaches it, and takes the parameter
  out of the address (`posts-store.tsx`, `linkedBrand`).

### The pack

- `team_events.version`, bumped by `event.edit` and by Launchpad's writes, as a shoot's and a
  post's are. `crew.email` (one lower-case address, `crew_email`, refused as `BAD_EMAIL`).
  `shoots.invited_by` and `invited_by_email`, written by `shoot.invite`: the email is kept on the
  shoot because a reader of the shoot reads only their own `users` row. It is for Launchpad alone:
  `shoot_json` (redefined in 0042) and `brand.state` leave it out, so no screen shows a colleague's
  address, and `launchpad_item` answers it only while `invited_by` still names someone (a deleted
  inviter's `ON DELETE SET NULL` takes it out of the answer, since the core allows no trigger to
  clear it).
  `brands.launchpad_seen_at`, when Launchpad last read the brand.
- `brandbase.launchpad_item(brand, key)` is one item in Launchpad's shape, or the key marked
  deleted; `launchpad_window` is a page of a window in key order; `launchpad_fingerprint` is the
  md5 of every item of a window. All are plain invoker functions under the caller's row rules.
- No trigger keeps a change log: the core allows none (`noCodeRunsOnWrite`). Launchpad's place
  between reads is the fingerprint instead. The same fingerprint answers an empty page; another
  answers 410 `cursor_expired`, and Launchpad reads the window again, which also finds what was
  deleted. A quiet minute costs one read of the window inside the database and no transfer.
- Internal moves: `launchpad.person` (the active person with an email), `launchpad.calendars`,
  `launchpad.window`, `launchpad.fingerprint`, `launchpad.item`, `launchpad.seen`,
  `launchpad.event_write`, `launchpad.shoot_write`, `launchpad.event_drop`,
  `launchpad.shoot_drop` and `launchpad.reply`. Each write checks the version Launchpad saw twice:
  in its rule (`event.current_version`, `shoot.current_version`) and in its own `WHERE`, so two
  writes at one version cannot both pass under READ COMMITTED; the second answers `STALE`.
  `launchpad.shoot_hours` refuses a shoot that does not end after it starts, by 23:30 (422
  `SHAPE`). `launchpad.reply` keeps an answer for the people on the shoot with that email.
- `launchpad.person` reads `users` past the `self` policy only for an agent listed in
  `brandbase.launchpad_readers` (the `launchpad` policy on `users`).
- `shoot.invite` is a write, no longer a Lark effect: it marks the crew not invited yet as
  invited and the caller as the one who sent them, and needs `shoot.launchpad_linked` (a
  Launchpad read in the last day). Launchpad then makes a meeting in the inviter's name and sends
  each person with an email a Google Calendar invite; answers come back through
  `launchpad.reply`. `shoot.lark_linked` is gone. `shoot.add_crew` takes an optional email, and
  `shoot.crew_email` sets or clears one.

### The connect routes

- `packages/connect/src/brandbase/launchpad-calendar.ts`, mounted in `host.ts`:
  `GET /launchpad/calendars`, `GET /launchpad/items`, `POST /launchpad/items`,
  `POST /launchpad/items/remove`, `POST /launchpad/replies`. The key is `x-launchpad-secret`,
  compared with `sameKey`; the person is `?user=<email>`. 503 unset, 401 for a wrong key, 403 for
  an email no active person has.
- A refusal is in Launchpad's words: `brand.reachable` is 404 `calendar_gone`, a missing item 404
  `not_found`, a stale version 409 `stale` with the item as it now is (without it if that read
  fails), a shape BrandBase cannot hold 422 `shape`. Days are checked as real dates.
- The cursor is `w~<fingerprint>~<last key>` while a full read pages, then `f~<fingerprint>`.
- Every item is cut to Launchpad's caps by UTF-16 units before it goes (`fitted`): titles and
  details 300, names and roles 200, places 500, never inside a surrogate pair, trimmed as
  JavaScript trims, with the kind's word for a title left empty. Postgres counts characters, so
  one emoji past a cap would have refused Launchpad's whole page. A title Launchpad holds cut,
  sent back unchanged, keeps the whole title here.
- `launchpad.seen` is written at most once an hour, so a read every minute does not wake every
  open screen.

### The shoot screen

- Who comes takes an email per person (an email field beside the role, and a line under each name
  that adds or changes one). Before the invites go out, a person with no email shows a quiet
  "Add email" with the row's hover or a keyboard focus (always on a touch screen), as the remove
  mark does; nobody is called out before anything is sent. After them, a person left out reads
  "Not invited: no email".
- "Send invites" replaces "Send Lark invites", and "Connect Lark calendar" is gone. Without a
  Launchpad read in the last day, the line under the facts says to link the brand, and the button
  waits. The demo, with no Launchpad, counts every brand as linked.
- `core-routes.ts`: the invite no longer approves first; `PUT .../crew/<id>/email` is
  `shoot.crew_email`.
- Phone check (iPhone 17 Pro simulator, iOS 26.5, Safari, 2026-12-18): the page fits 393px with no
  sideways scroll, and the email keyboard keeps the field in sight. Three fixes followed. "Add
  email" and "Edit details" grow to a 44px target, and "Send invites" to 44px tall, on a touch screen without moving the rows. An
  empty email field closes when it is left. The body keeps clear of the screen's sides
  (`safe-area-inset-left/right`), because with `viewport-fit=cover` the Dynamic Island covered the
  logo and the crew's initials in landscape.
- A signed-out person who opens a Launchpad link now returns to that post or shoot after signing
  in (`lib/after-sign-in.ts`, a path on this site kept for the tab), not to the home page.

### Release

1. Production `release` 1.40.0, then `deploy`. People's loadouts follow the release.
2. The owner makes one key and keeps it in two places: the repository secret
   `LAUNCHPAD_CALENDAR_SECRET` here, and `BRANDBASE_CALENDAR_SECRET` on Launchpad's server.
3. Production `launchpad`. It makes a service person with no sign-in and an agent of theirs that
   holds only `launchpad.person`, lists the agent in `brandbase.launchpad_readers`
   (`packs/brandbase/demo/launchpad-setup.ts`), sets the server's `LAUNCHPAD_SECRET`,
   `LAUNCHPAD_AS` and `LAUNCHPAD_WEB_URL`, and checks the route. The `users` policy is scoped to a
   principal, not to a move, so the agent is not one a real person can start a session for. All
   three settings or none: none leaves the routes at 503.
4. Staging the same: the Staging task `launchpad`, with the secret
   `STAGING_LAUNCHPAD_CALENDAR_SECRET`, a key of staging's own.

Nobody links a brand by hand: Launchpad makes each brand's calendar and shares it with the people
who work on the brand (Launchpad's `modules/auto.ts`), so Send invites opens by itself.

### What is still owed

- **The inviter's address is a copy.** `invited_by_email` is taken when Send invites is pressed.
  If the inviter later changes their email in Brand Base, Launchpad keeps reading the old address
  until the next Send invites on that shoot, and makes the meeting with the link holder as
  organiser if the old address names nobody there.
- People whose Launchpad address is the other group domain (`@ebbflowgroup.com` for
  `@missiongroup.com`) are not found; the lookup matches one address.
- `users` has no index on `lower(email)`; the lookup scans, and two rows that differ only by case
  resolve by id.
- Launchpad may move a shoot into the past; `shoot.edit` refuses that here (`post.day_not_past`).
- A time zone Postgres takes and JavaScript's `Intl` does not (`posix/...`) would refuse
  Launchpad's list of calendars.
- Launchpad's writes are logged as the person; nothing marks them as from Launchpad.
- BrandBase's own Google Calendar read is not yet turned off for a linked brand, so a brand whose
  Launchpad calendar also links that Google calendar can show an item twice.
- A web edit of a team event sends no version, so it still overwrites a Launchpad edit made just
  before it.

## Phase 2 — post covers (2.98.0, pack 1.41.0)

Mission asked on 20 December that a post on Launchpad's calendar look like a post on the All
brands month page (a line with the brand's mark, the time and the title), not like an event box,
and that Launchpad get the post's picture.

- **What the pack sends.** `thumb` on a post: the storage key and kind of its first file that
  joins `brandbase.media` for the same brand. It is the key, not the address, on purpose: `src` is
  written by the post editor and its host is not checked, so an address taken from it could send
  every Launchpad reader's browser to any host. Connect signs the key with the core's own origin
  (`coverOf`).
- **What Launchpad does.** It keeps the address in `module_thumb` (its migration `0359`) and draws
  the post as a 22 px line led by the cover on the week board, a cover beside the title on the
  phone list, and a 4:5 cover in the Details card. A video's cover is its first frame.
- **Rejected.** A downscaled or expiring thumbnail. The core has no resize step, and an address that
  expires would change the fingerprint on every read, which is a full read of every window each
  minute.
- **Still owed.** The address is the file's lasting address, as on BrandBase's own screens: a
  reader of the Launchpad calendar can keep it after their access ends. Mission chose to keep
  covers on 20 December, knowing this.
- **Review.** Only a picture or a film the browser draws is a cover (`jpg`, `png`, `webp`, `gif`,
  `mp4`, `mov`, `webm`), in the pack and in connect. A route test now reads a post with a file and
  sees the core's own signed address, not the host the post names. The fingerprint hashes the key,
  not the address, so a change of `PUBLIC_URL` or `FILES_SECRET` leaves Launchpad with the old
  addresses until each post changes: after either change, relink the calendars or touch the posts.

