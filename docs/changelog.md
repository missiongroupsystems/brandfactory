# Changelog

Latest releases at the top. Each version has a one-line entry in the index below, with full detail further down.

## Index

One line each — full write-ups are under the matching `##` heading further down.

- **2.113.1** — 2026-12-29 — `claude/project-thread-7bvzop`: Ideas reads the newest 250 pins of each Pinterest board, so a brand with several boards shows all its sections. No pack change.
- **2.113.0** — 2026-12-29 — `claude/project-thread-7bvzop`: a Pinterest board split into sections (Interior, Food, Beverage) shows them as filters in Ideas. No pack change.
- **2.112.0** — 2026-12-29 — `claude/project-thread-siya56`: marketing's Insights feedback: the comparison can be turned off, the numbers say when they were read and can be refreshed, every number is on the page, and a report exports as PDF or spreadsheet (pack 1.50.0, no migration).
- **2.111.0** — 2026-12-29 — `claude/project-thread-pz2c6m`: a creator's or collaborator's Instagram picture comes by itself after they are added, in every company, and shows on what is picked in New post, in the preview and on Save by DM (pack 1.49.0, no migration).
- **2.110.0** — 2026-12-29 — `claude/project-thread-hf8fut`: Connections has one Meta row that opens on the linked Instagram account and Facebook Page, with their pictures. No pack change.
- **2.109.0** — 2026-12-29 — `claude/project-thread-f2h0e7`: the server's own work (Meta's messages, Insights, creators, reviews) runs as "BrandBase system", not as one person's login (pack 1.48.0, migration `0049_system.sql`).
- **2.108.0** — 2026-12-29 — `claude/project-thread-z5p1e8`: each company adds its own Instagram save accounts, one or several, on a Save by DM page, and says who may save to which brands; a shared reel now saves when Meta sends only its address (pack 1.47.0, migration `0048_capture_accounts.sql`, additive).
- **2.107.0** — 2026-12-29 — `feat/shoot-launchpad-problems`: a shoot's page says when Launchpad could not do its part, and the calendar lists deleted shoots whose people were not told (pack 1.46.0, migration `0047_launchpad_problems.sql`, additive).
- **2.106.3** — 2026-12-29 — `claude/project-thread-mzrnoq`: Meta's reviewer signs in to Test Company 1, with Brand A and Brand B.
- **2.106.2** — 2026-12-29 — `claude/project-thread-mzrnoq`: the post preview names the linked Instagram account and Page, and Bubbles' brief names no company.
- **2.106.1** — 2026-12-29 — `claude/project-thread-mzrnoq`: Review A and Review B show to Meta's reviewer only, not beside our own brands.
- **2.106.0** — 2026-12-29 — `claude/project-thread-mzrnoq`: a workflow task, `review-company`, makes the company Meta's app reviewers sign in to (Review A, Review B), and the privacy page says what Insights, creators and the AI features keep and send. No pack change.
- **2.105.0** — 2026-12-29 — `claude/project-thread-siya56`: Insights shows grey cards with a passing light while its numbers load, in place of three dots, and All brands brings its brands in together. No pack change.
- **2.104.0** — 2026-12-28 — `claude/project-thread-z0qvt5`: a shoot can be deleted from its page and from the calendar, after one question that says who is told, and one with people on it no longer goes by accident (pack 1.45.0, no migration).
- **2.103.0** — 2026-12-28 — `claude/project-thread-siya56`: a post can be hidden from Insights and shown again (pack 1.44.0, migration `0046_insight_hidden.sql`, additive), the platforms keep one order, and a visual review with the real history fixed fifteen things.
- **2.102.7** — 2026-12-28 — `claude/project-thread-siya56`: Insights is ready for BrandWatch's history: its engagement rate counts reposts as marketing's does, and a best topic is the first row or none. No pack change.
- **2.102.6** — 2026-12-26 — `claude/project-thread-siya56`: four small findings of the seventh Insights review: tiny rates say "<0.1%", and a best topic is named only when it does better than the others. No pack change.
- **2.102.5** — 2026-12-24 — `claude/project-thread-siya56`: Insights shows an average below 10 with its tenth, so 0.2 engagements per post no longer reads as 0. No pack change.
- **2.102.4** — 2026-12-24 — `claude/project-thread-siya56`: Insights is cards around one comparison: a day, week, month or any dates against the average of the posts from any other dates, picked on a calendar. The four best posts stand large with their numbers under them; topics and accounts show as bars against the average; a person moves or hides the cards. A phone has a page of its own: photos to swipe, one answer, and each choice behind the words it changes. No pack or server change. The page's 69 tests pass.
- **2.102.3** — 2026-12-24 — `claude/project-thread-z0qvt5`: the late review of 2.101.1 to 2.102.2: a cancelled test shoot is dropped, one key can't serve staging and production, and Edit details keeps one line on a phone.
- **2.102.2** — 2026-12-24 — `claude/project-thread-z0qvt5`: a Staging workflow task, `launchpad-shoot`, sends a made-up shoot through Launchpad and drops it. No pack or app change.
- **2.102.1** — 2026-12-24 — `claude/project-thread-z0qvt5`: the `launchpad` workflow task passes only when the finder ran and found nobody, not on any 403. No pack or app change.
- **2.102.0** — 2026-12-24 — `claude/project-thread-siya56`: an Insights page (`/insights`, in the nav after Feed): each post's engagement rate and counts, the company's tags with their share and rate, a chart, a period with the one before it, stories day by day with where people left, and a row per brand on All brands (pack 1.43.0, migration `0045_insights.sql`, additive). A job reads stories, posts and followers from Meta every 20 minutes. Feed loses its three rows on invented figures. 2833 tests by count: 2446 pass, 387 skipped without a Postgres server.
- **2.101.1** — 2026-12-24 — `claude/project-thread-z0qvt5`: one workflow task, `launchpad`, sets up Launchpad's shared calendars on production or staging, which no one had done, so Send invites was shut for every brand. No pack change. One new test; the full count is in CI.
- **2.101.0** — 2026-12-22 — `claude/autosave-draft`: the composer saves a new post or a draft by itself, as a draft: 2 s after the last change, when the tab is hidden or closed, when the network comes back, and when the person leaves the page by any way in the app (a header link, ← Schedule, the browser's Back, a brand switch). A new post becomes one draft and later saves update it; an empty or unchanged post saves nothing; a scheduled, failed or posted post is never changed unasked. A save on leave says "Draft saved" once; a background save says nothing, and a failed one tries again. The browser keeps a copy of unsaved work per account, brand and post, brings it back when the composer opens unless the post's version moved on, and a sign-out clears it; an auto-save names the post's version and stops once the post changed elsewhere. No pack or server change. Web tests pass (1,322).
- **2.100.0** — 2026-12-22 — `claude/jpeg-on-add`: New post turns each photo that is not JPEG (PNG, WebP, GIF, AVIF, BMP, and HEIC where the browser reads it) into a JPEG in the browser as it is added, so "Instagram takes JPEG photos only." no longer shows for a photo the page can convert. Meanwhile the photo's tile shows it with a thin ring in its corner that draws as it converts, turns into a check and goes (the look the owner picked of three), the preview shows a small turning ring, and the send and Save draft wait; files convert one at a time and go in in the order they were added; a photo the browser cannot read is added as it is, its tile says "Can’t read this photo. Save it as JPEG and add it again.", and the JPEG rule stays. No pack or server change. Web tests pass (1,292).
- **2.99.4** — 2026-12-22 — `claude/google-g-calendar`: Google Calendar events in the calendar (week, month, day, All brands and the event card) show Google's four-colour "G" in place of the one-colour blue mark; the unused `--src-google` token is removed. No pack or server change. Schedule tests pass (167).
- **2.99.3** — 2026-12-22 — `claude/set-up-publishing`: New post with no Instagram or Facebook linked shows a "Set up publishing" link to Connections in place of the amber "Not available yet", for an owner or admin of the brand's company when the server takes one of the brand's own platforms; otherwise the amber note says "Publishing not set up" and who sets it up. A failed reload of `/platforms` keeps the last answer. The composer's Instagram-only details (Collaborators, Tag people) carry a small Instagram logo ("Instagram only"). No pack or server change. Web-next tests pass (1,274); the web build passes.
- **2.99.2** — 2026-12-21 — `claude/ideas-empty-state`: Ideas says "No ideas yet" when a moodboard with a source on has no pins (one brand or All brands) and when Current ideas has none; with Pinterest linked its one button is "Pick boards"; an empty folder chip says "Nothing in <folder>"; the Inbox's full-tab empty states stand in the middle of the page. No pack or server change. Web tests pass (1,269)
- **2.99.1** — 2026-12-21 — `claude/google-g-color`: the open review's link to Google shows Google's own four-colour "G" (blue, red, yellow, green) in place of the one-colour mark; same size, link, hover lift and arrow. No pack or server change. Reviews and inbox tests pass (147).
- **2.99.0** — 2026-12-21 — `claude/review-google-link`: the open review links to its outlet's reviews on Google (Google's logo beside the reviewer's name; on hover it lifts and an arrow shows), each review shows its reviewer's Google photo (initials when there is none or it does not load), and the open review's head loses its tags ("Draft ready", the template's name). Pack 1.42.0, migration `0044_review_photos_links.sql`, additive; the job reads each old location in full once so old reviews get their photos. 2711 tests by count (2333 pass, 378 skipped without a Postgres server).
- **2.98.0** — 2026-12-20 — `launchpad-post-covers`: a post carries its cover to Launchpad, which draws posts as the All brands month page does, a line led by the picture (pack 1.41.0, migration `0043_launchpad_thumb.sql`, additive). The pack names the key of the post's first file on the core; connect signs the address with the core's own origin. 2699 tests by count (2323 pass, 375 skipped without a Postgres server, 1 fails only on Node 22: `text.test.ts`).
- **2.97.0** — 2026-12-18 — `launchpad-calendar-link`: a brand's calendar in Launchpad's shared calendars (pack 1.40.0, migration `0042_launchpad_calendar.sql`, additive). Launchpad reads a linked brand's posts one way and its team events and shoots both ways, as the person who linked it, through new connect routes (`/launchpad/*`, its own key); Send invites on a shoot now goes out from Launchpad to Google by each person's email, and Lark is no longer asked. 2650 tests by count (2279 pass, 370 skipped without a Postgres server, 1 fails only on Node 22: `text.test.ts`).
- **2.96.2** — 2026-12-18 — `claude/review-drafts-now`: a one-off run drafts every Google review that waits for a first AI draft, of any age, at once (pack 1.39.0, no migration: `review.draft_due` takes `all`, which drops the job's 30-day window), in place of the job's 10 a run. The production task `review-drafts` starts it on the server (`POST /reviews/drafts-now`, a company's owner or admin) with the reviews job's own drafter and principal: DeepSeek only, the same lock on a review (one the job or a person drafts now is skipped) and the same day's count and ledger, so the job and Regenerate see the run's spend after it. Four drafts at a time; the run's cap `max_usd` (default $10, at most $20) holds the dearest answer so far for each request out; neither the day's cap nor a brand's half stops it. It stops when no review is due, at its cap, or when OpenRouter or the ledger is down, and prints one line of counts and dollars. The job and the run share one step (`draftOne`). Release 1.39.0, deploy, then dispatch. 10 new tests and a pack case; `review-drafts-now.test.ts` (10), `google-reviews.test.ts` (29) and the pack tests pass.
- **2.96.1** — 2026-12-18 — `claude/review-polish`: old Google reviews come in as read, and five small fixes the owner saw on production. A review that a location's first good read adds is read on arrival for everyone: no unread dot, and the Inbox badge does not count it; a later read adds a new review unread, and "To reply" is unchanged (pack 1.38.0, migration `0041_reviews_read_on_arrival.sql`, additive, with a backfill that marks every review written before its location's first read). Connections: the Google row says "Pick locations" (not "Pick a location"); the All brands Pinterest card says "Change" once any brand holds an account, as the Google cards do; a brand whose Google account lists no location at all shows a grey "No location" (still a button to the picker) in place of a red "Pick locations"; an account that lists locations under other names keeps the red call. The Inbox's Reviews tab asks a brand connected to Google with no location to "Pick its Google location", not to connect (on All brands, only when every brand holds an account). The open review's meta line shows the template's name only (the brand's name moves to the tooltip), and the outlet shows once, under the reviewer's name, with the time always in view. 2660 tests by count: 2278 pass and 368 are skipped without a Postgres server; the other 14 are in `google-calendar.test.ts`, whose worker was killed for lack of memory part way, and that file passes alone (31, 17 of them counted in the 2278). Typecheck, lint and format:check pass; the web-next build cannot download Google Fonts here.
- **2.96.0** — 2026-12-18 — `claude/gbp-multi-location`: a brand reads the Google reviews of several locations (its outlets), not one (pack 1.37.0, migration `0040_google_locations.sql`, additive). The location dialog lists checkboxes: the brand's locations start ticked, else every location named for the brand (Casa Vostra's four outlets); on All brands a row per brand opens the same list, and a brand's red "Pick locations" (and "Pick calendars") on Connections opens its picker. Each review keeps its outlet, the Inbox names it where a brand reads several, and Post reply goes to the review's own location, and a review whose location the brand no longer reads is refused (`GOOGLE_NOT_LINKED`, with `NO_LOCATION` as a guard behind it). A one-location body from an old tab is refused (`SEVERAL_LOCATIONS`) when the brand reads several. The dialog ticks at most 50 per brand and says so, and on All brands it names a brand with none ticked, which Save leaves as it is. Staging links one location per outlet of a brand's guide. A read-only production task `google-locations` lists each brand's locations by name. 2650 tests by count (2645 in the full run and 5 new after it): 2250 pass, 367 skipped without a Postgres server; three test workers crashed under load in the full run, and their two files (57 tests) pass alone.
- **2.95.1** — 2026-12-18 — `fix/visual-polish`: a visual pass of every page on All brands, most of all the linking flows on Connections (Pinterest, Google Business Profile, Google Calendar, their Replace dialogs and pickers), at 1440, 1280 and 390 px, in the demo and on a local core in each state (none, part and all linked, a Google error, no location, a member who cannot pick). Four small fixes: the switcher's "Add brand" row lines up with the brands (28 px box, the same gap, radius and padding), the "All brands" logo stack sits centred in its 28 px box, the Replace dialog is as wide as the pickers in the same flow (440 px), and the Pinterest rows cut an account at 50% as the Google rows do. The location picker's native arrow and missing focus ring are left to `claude/gbp-multi-location`. No pack or server change. The web-next tests pass (1239, 156 files); typecheck, lint, format:check and the web-next build pass.
- **2.95.0** — 2026-12-08 — `feat/staging-prod-brands`: staging can show production's brands and their setup, so the team tries the review drafts on the real brand kits. A read-only production task `export-brands` reads, as each active person reads under the row rules, the companies, the people's places, the brands, their kits (voice and its versions, colours, logo addresses) and their guides for review replies with every template and outlet email (the Google Doc) and their versions, and the Google reviews with their drafts; never an account, token, sign-in, connection, feed, post, idea, file or spend. It seals the file as `export-users` does (artifact `production-brands`, one day, counts only in the log). The staging `seed` takes `brands_run`: it upserts by id, maps the people by the ids of `users_run`, removes the demo brands production does not have, fills a guide from the repository's copy of the doc for a brand with none, and links each brand to a staging-only Google account with no tokens, named for an outlet of its guide so the outlet's email is used. A demo brand whose id production has is cleared and written afresh. A failed script prints only an error's code, table, column and constraint; each export has its own seal keys; the seed checks each run id is a successful Production run of the right task on main. No pack change. 2615 tests by count (2604 and 11 new); only the affected files ran here: `staging-brands.test.ts` (11) and `staging.test.ts` (14) pass.
- **2.94.1** — 2026-12-08 — `fix/staging-warm`: the staging core keeps its one machine running (`auto_stop_machines = "off"`, `min_machines_running = 1`), so the first sign-in on staging no longer waits about 10 s for a cold start. Config only; no test change.
- **2.94.0** — 2026-12-07 — `feat/voice-in-template-drafts`: a brand with a guide for review replies now sends its Brand Kit voice to the model with the templates. The template stays the backbone; the voice's explicit rules (a sign-off, a phrase to always write, a word never to use, a word to use in place of another) apply on top, and nothing else is reworded for the voice (the owner's option A). The rules on placeholders, emails, invented facts and offers stay above the voice. The free template for a rating with no words still asks no model. Production's `fly.toml` sets `REVIEWS_DAILY_USD = "10"` (the owner's $10 a day, the OpenRouter key's own limit); staging stays at $1. Only DeepSeek models: `REVIEWS_MODEL`, `TAGS_MODEL` and `BUBBLES_MODEL` must be `deepseek/<id>` in lower case with no `:suffix` or the server does not start (Bubbles too, at boot), and Bubbles' gateway sends OpenRouter only its own DeepSeek model, never the runtime's model, a `models` list or `route`. No pack change. 2604 tests by count: 2240 pass, 364 skipped without a Postgres server.
- **2.93.1** — 2026-12-07 — `fix/staging-review`: review fixes for staging. The staging web (`NEXT_PUBLIC_STAGING=1`) never changes a production Supabase account: no password screen on a first sign-in, the profile page shows the name and email to read with one line to change them on https://branding.missionsystems.ai, and `setPassword` and `saveName` refuse with no request. `fly.staging.toml` allows https://staging.brandbase.missionsystems.ai and https://brandbase-staging.vercel.app and sends files to the staging branch's own Storage address, never production's. The Staging workflow runs from `main` only; both workflows mask `RELEASE_EMAIL` first. The database is a Supabase branch of the production project: never merge it into production. No pack change. 2602 tests by count: 2238 pass, 364 skipped without a Postgres server (two connect tests timed out at 30 s in the full run under load and pass alone).
- **2.93.0** — 2026-12-05 — `feat/staging-core`: a staging core for https://brandbase-staging.vercel.app: the Fly app `brandfactory-staging` (sin) on its own Supabase project, with sign-in by production's Passport accounts. `REVIEWS_DEMO=on` (connect) builds the AI drafter with no Google client, says `reviewDrafts` on `/platforms`, runs no reviews job, and makes Post reply say "Staging does not post to Google."; the server allows it only with `CORE_ENVIRONMENT=staging` and never beside `GOOGLE_CLIENT_ID`. A staging seed (`demo/staging.ts`) adds a Google account and location per demo brand, the demo's 22 reviews, the people who sign in and the drafts' ledger person, idempotent. A read-only `export-users` production task that seals its file before the upload (the repository is public), and a Staging workflow (setup, release, seed, deploy) for which the owner sets four values in web dashboards. No pack change. 2594 tests by count: 2230 pass, 364 skipped without a Postgres server.
- **2.92.1** — 2026-12-03 — `fix/feed-no-posts`: on Feed with All brands, a brand with no posts shows "No posts yet" in place of five blank tiles, and a brand with fewer than five posts shows no blank tiles. No pack or server change. The all-brands tests pass (24).
- **2.92.0** — 2026-12-03 — `feat/brand-nav-replies`: the brand page gets a sticky section nav on the left (Voice, Review replies, Colours, Logos, Files) whose ink bar slides to the section in view, and real section headings in sentence case with Edit and Upload as clear buttons; the small grey mono caps labels are gone. Review replies: a search over the templates' names and words (Escape clears it), sentiment groups that fold with a count, rows with a name and a line of the words, a set height (at most 560 px) in which the list and the open template scroll on their own, the open template at 16 px, and the page's own dropdowns in place of native selects. A new template opens a form with Name, Sentiment, the words with one-press placeholder chips from the brand's own templates, a live preview and plain error messages, and is picked after its save (the owner's pick of two looks: look A's groups; look B and `?look=` are gone). No pack or server change. 1179 web-next tests pass (148 files; only web-next ran, as no other package changed); the next build did not run here (the sandbox cannot reach Google Fonts).
- **2.91.0** — 2026-12-03 — `feat/auto-draft`: every Google review to reply to shows its AI draft with no click; the "Draft reply" button is gone. In the demo a review shows its first draft at once, in the list's status, the open review and the counts. On the core a review that opens with no draft asks the server for one by itself, once in a visit, with "Writing a draft" meanwhile; never over the team's own words, never for a review with a reply or a reply job, and the server's daily cap holds. The ask is a first-draft ask (`{ first: true }` on the draft route): the server gives back a draft the job already wrote, so a stale list pays for no second one. A refusal for every review (the day's cap, the brand's half, no AI) is said once and stops the asks for the visit. Regenerate stays; with no AI key the box stays a plain "Write a reply". No pack change. Typecheck, lint and format:check pass; the web-next reviews and Inbox tests and connect's review tests pass. The full test run was stopped at the owner's request, and the web build cannot download Google Fonts here.
- **2.90.1** — 2026-12-03 — `fix/pasted-link`: a link pasted onto the moodboard (Ideas, Shared) made an empty grey card with "instagram.com" under it and no way to open the post. The paste never read the post: it kept the site's name and no picture, and dropped the link. Now the card keeps the post's own address and opens it, names the account when the address does, and says "No preview from Instagram" (or TikTok) in a short tile; text that is no Instagram or TikTok link stays in the field with a one-line reason (pack 1.36.0, no migration: `pasted.add` takes `link`). A picture needs Meta's oEmbed approval. 2509 tests by count: 2150 pass, 359 skipped without a Postgres server.
- **2.90.0** — 2026-12-03 — `feat/inbox-reviews`: one Inbox for the comments, DMs and Google reviews (pack 1.35.0, migration `0039_inbox_seen.sql`, additive). The nav has one Inbox with one red badge of what the person has not marked as read; `/inbox` opens on the reviews, `/inbox?view=dms` on the messages, and `/reviews` redirects to `/inbox`. The owner's split: a picker (Reviews first), one filter row, quiet rows, the open item beside them, "Inbox" with Mark all as read, an opaque header. A reply confirms ("Posted" or "Sent" with a green check), holds and folds away on one curve; reduced motion is instant. 2487 tests by count: 2125 pass, 362 skipped without a Postgres server.
- **2.89.0** — 2026-12-03 — `feat/creator-panel`: the creator panel shows the creator's brands under the head, added from one "Add brand" menu of the company's brands (with logos) and removed on hover or in the menu (pack 1.34.0, no migration: `influencer.list` and `influencer.read` also answer `keptBrands`). The panel is cards: the head, the brands as logo tiles with "Add" in the card's title row, and "About" (the owner's pick: look C's cards with look B's brand row; `?look=` and the other looks are gone). 2326 tests by count: 1978 pass, 348 skipped without a Postgres server.
- **2.88.0** — 2026-12-03 — `feat/all-brands-everywhere`: All brands is one choice in the header's switcher that holds on every page until a brand is picked, kept per tab. Ideas, Creators and Bubbles show every brand on it, each item with its brand's logo; "New idea" and a Creators import ask which brand. Feed and Brand kit ask which brand instead of switching in silence: a row per brand (the owner's pick of three looks). Every write from an All brands view goes to its item's own brand. The calendar's, Connections' and Reviews' own flags are gone. No pack or server change. 2472 tests by count after the merge of 2.87.0: 2115 pass, 357 skipped without a Postgres server.
- **2.87.1** — 2026-12-03 — `feat/pinterest-board-match`: the Pinterest board picker ticks the boards named for the brand when none is linked yet by whole words ("Casa Vostra" ticks "casa vostra", "Firebird by Suetomi" ticks "firebird"; case, accents and marks such as "temper." do not count; "Petra" never ticks "Carpet rack", nor "Chin Mee Chin" a board "Chin"), and lists them first. An account with one board ticks it. Else a brand with no board of its name gets no tick: the old guess, the first board with pins, ticked another brand's board. No pack or server change. The ideate tests pass (62); the full gate runs in CI.
- **2.87.0** — 2026-12-02 — `feat/google-calendar`: Google Calendar into the calendar (pack 1.32.0, migration `0038_google_calendar.sql`, additive). Each brand links a Google account for its calendar by its own sign-in (`calendar.readonly`; one brand, or every brand from All brands) and picks up to ten calendars; a server job reads their events every 15 minutes, one way, with a sync token, a full read on Google's 410 and once a day, and backoff. Each real event shows once: our own feed's copies are skipped, and a Google copy of a Mission event (by its id, or by its title and start) shows as the Mission event with "Also in Google Calendar" in its new detail. Each source's event is a white chip led by its mark (Mission's M, the brand's logo, Google's G), the owner's pick, with a legend and the source on hover; All brands draws events the same way, and a week's height follows what it holds (at least 180 px), on one brand and on All brands. No real Google call. 2389 tests by count: 2039 pass, 350 skipped without a Postgres server.
- **2.86.0** — 2026-12-02 — `feat/review-templates`: the AI drafts of Google review replies follow each brand's own reply templates, from the client's doc "Brand Autoreply Templates - Google Reviews" (pack 1.31.0, migration `0037_review_guides.sql`, additive, with a seed). A guide per brand on the Brand Kit, versioned as the voice: the tone, ways to adopt and to avoid, a default email and one per outlet, and templates by sentiment. The model picks the closest template and fills only its placeholders from the review; the email is the outlet's, from the guide only; a rating with no words takes its template with the name and the email, with no model call. Each draft names its template beside "Draft ready". The Brand Kit's "Review replies" is an index of the templates beside the one picked (the owner's pick of three looks; A, B and `?look=` are gone). 2347 tests by count: 2000 pass, 347 skipped without a Postgres server.
- **2.85.0** — 2026-12-01 — `feat/google-reviews`: Google reviews for real (pack 1.30.0, migration `0036_google_reviews.sql`, additive). Each brand links one Google Business Profile location through a Google sign-in (one brand, or every brand from All brands, then a location picker that suggests the closest name); a server job reads each location's reviews every 15 minutes within Google's quota, with backoff; each new review gets an AI draft in the brand's Brand Kit voice through OpenRouter, under a daily and a per-review cap; Post reply sends a person's reply to Google, with a short reason and Retry on a failure, and Edit replaces it. The Reviews page keeps phase 1's layout and shows "Connect Google Business Profile" for a brand with no location. The API facts are checked against Google's documentation. A read-only `reviews` production task. No real Google or OpenRouter call. 2292 tests by count: 1952 pass, 340 skipped without a Postgres server.
- **2.84.0** — 2026-12-01 — `feat/event-time-picker`: the New event dialog's Time field is a pill that opens two short lists, Start and End, every quarter hour, inside the dialog, on the next hour, never on 00:00 (the owner's pick of three looks; the native select is gone). An end the person cleared stays cleared, and a start at 23:59 takes no end. No pack or server change. 2162 tests by count: 1849 pass, 313 skipped without a Postgres server.
- **2.83.0** — 2026-12-01 — `feat/reviews`: a Reviews page (`/reviews`, in the nav after Inbox) on demo data: every brand's Google reviews with an AI draft in the brand's voice beside each, edited in place, Regenerate, Post reply and the posted reply as Google shows it. All brands from the header's switcher, each review led by its brand's coin and name, with a strip of each brand's rating and what it has left. A list and the open review beside it, as the Inbox (the owner's pick of three looks; A and C and the `?look=` flag are gone). The proposal holds the research for phase 2 (Google Business Profile API). No pack or server change. 2139 tests by count: 1826 pass, 313 skipped without a Postgres server.
- **2.82.1** — 2026-12-01 — `fix/pinterest-connect-all-route`: three fixes to Connect on All brands. It failed in production with "No move on the core for POST /pinterest/connect-all" (the web app's list of account routes did not name the route). The calendar's All brands no longer carries over to Connections: Connections keeps its own All brands, which clears when the person leaves it, so a "Connect" link from one brand's post shows that brand's accounts. A cancelled or failed Connect on All brands leads back to Connections, not to one brand's moodboard. No pack or server change. 2097 tests by count: 1784 pass, 313 skipped without a Postgres server.
- **2.82.0** — 2026-12-01 — `feat/pinterest-all-brands`: one Pinterest account for every brand, connected in one sign-in from All brands on Connections (pack 1.29.0, no migration; a new internal move `account.holders`). When a brand holds an account, a dialog names each such brand with its logo and account first (Cancel, "Replace on N brands"); another account clears its boards. Each brand keeps its own sealed copy of the tokens, a refresh keeps the new tokens for every brand of the sign-in, and a single brand still changes its own account. The demo shows the same flow. 2092 tests by count: 1779 pass, 313 skipped without a Postgres server.
- **2.81.1** — 2026-11-30 — `fix/visual-pass`: a visual pass of Schedule, Ideas, Creators, the brand page, Feed, Inbox and Connections at 1440 and 1024 px, on a Pixel 7 and an iPhone 15. Eight small fixes: the Inbox on a phone opens on its list (a message the person opened stays open), a moodboard pin's and an idea card's last line wraps instead of cutting the day, the engagement's Brand menu has the app's chevron, the Creators filters on a phone are as wide as their text, one logo alone has no main-logo ring, the all-brands day view's events are as wide as their name, the calendar link ends in an ellipsis, and Delete lines up with the form. No pack or server change. 2073 tests by count: 1761 pass, 312 skipped without a Postgres server.
- **2.81.0** — 2026-11-30 — `feat/creators-database`: the Creators database (pack 1.28.0, migration `0034_creators_database.sql`, additive): the KOL sheet's fields, engagements and RSVPs as records by year, contact details for the company's people only, filters by niche and followers and a sort by engagement rate, a monthly Instagram stats job, "Not a creator" (the group's own and named F&B accounts hidden), and a CSV/XLSX import with a preview. 2068 tests by count: 1756 pass, 312 skipped without a Postgres server.
- **2.80.0** — 2026-11-30 — `feat/calendar-team`: the calendar shows all brands at once ("All brands" in the brand switcher; the owner's pick of three looks: a grid of days), the team adds, edits and deletes its own events, each person copies a private calendar link (iCalendar) that Google Calendar and Lark subscribe to, and "+ New" holds Shoot and Event (pack 1.27.0, migration `0032_calendar.sql`, additive). 2025 tests by count: 1720 pass, 305 skipped without a Postgres server.
- **2.79.0** — 2026-11-30 — `feat/brand-edit`: on a brand's page every member of its company edits the line under its name in place, and the brand keeps up to 20 logos, one of them the main logo every screen shows (pack 1.26.0, migration `0033_brand_logos.sql`, additive). Upload and a drop take several images at once; each logo's menu makes it the main logo, downloads it or removes it; a wordmark as the main logo shows whole in the brand's coin. 1992 tests by count: 1692 pass, 300 skipped without a Postgres server (CI, with the web build).
- **2.78.0** — 2026-11-30 — `fix/pinterest-connect`: one Pinterest account may link to several brands (pack 1.25.0, migration `0035_pinterest_shared.sql`); Instagram, Facebook and TikTok keep one account to one brand. When Pinterest refuses an account (production: a 403 on one brand's boards read), the board picker says so, with Try again and Connect Pinterest again, and the log keeps Pinterest's own code. 1941 tests by count: 1652 pass, 289 skipped without a Postgres server.
- **2.77.0** — 2026-11-24 — `feat/creator-tags`: creators get short topic tags (pack 1.21.0, migration `0031_influencer_tags.sql`, additive). The Creators sidebar shows them as chips to remove and add, the search finds creators by tag, and a server job asks OpenRouter (`deepseek/deepseek-v4.1-flash`) for at most six from the notes, the category and the Instagram bio, reusing the company's tags, never against a person's edit; off without `TAGS_OPENROUTER_API_KEY`, capped at `TAGS_DAILY_USD` (default $1). 1935 tests by count: 1646 pass, 289 skipped without a Postgres server.
- **2.76.2** — 2026-11-24 — `feat/creators-list`: the Creators page is a list at every width (look A's rows; the cards are gone), with followers and brands in their own columns on a wide screen. The status filter opens on Active; saved collaborators count as active. No pack or server change. 883 web tests pass.
- **2.76.1** — 2026-11-24 — `fix/creators-all-open`: every card and row on the Creators page opens the sidebar. A saved collaborator no one on the roster holds opened an in-place name field instead, so some cards seemed not to work; its name is now edited in its sidebar, which also shows its Instagram account and the brands that saved it. The status filter and the sidebar offer Active and Past only; a prospect from the old roster counts as active, its stored status unchanged. The brand logos on cards and rows are larger (20 and 18 px). A sort, by name or by followers. Each account in the sidebar is a link card to the creator's page on its platform. No pack or server change. 882 web tests pass.
- **2.76.0** — 2026-11-24 — `feat/creators-page`: the Creators page is back, at the team's request: the roster as cards on a laptop (look B, the owner's pick) and as rows on a phone, with a Creators tab on the phone. Search, two filters and a side panel that edits a name, a status and the notes; brands there are read only, as they follow the brand's posts. Cards rise in and lift, the panel slides in and out. Notes are read on their own (`GET /roster/:id`, `influencer.read`), so the panel never saves over notes it has not read. No pack or server change. 1892 tests by count: 1611 pass, 281 skipped without a Postgres server.
- **2.75.2** — 2026-11-21 — `fix/facebook-source-review`: review fixes for Facebook's uncut photo (no pack change). A save that asks no new yes adds no source and changes no file, so no yes already given stops matching; Facebook gets the cut for a source over Meta's 10 MB, of a size not known, or of a type Meta does not list (WebP, HEIC); a video never swaps. 1880 tests by count: 1599 pass, 281 skipped without a Postgres server.
- **2.75.1** — 2026-11-21 — `fix/facebook-uncut`: Facebook gets the whole photo (or the person's own crop), never the cut the post makes by itself to the part Instagram shows; Instagram keeps that cut, which its tags are fractions of (pack 1.20.0, migration `0030_post_file_source.sql`, additive). 1873 tests by count: 1592 pass, 281 skipped without a Postgres server.
- **2.75.0** — 2026-11-21 — `fix/tag-crop`: the tag editor, the phone preview and the photos a post sends show the same frame, the one Instagram shows: a feed photo between 4:5 and 1.91:1 whole, one outside it as its centred part in the nearest of those shapes (sent as that cut), and in a carousel every slide in the first slide's shape (believed, not verified: `CAROUSEL_TAKES_FIRST_SHAPE`). Tags stay on their spot of the photo when the frame changes; a tag the new frame leaves out is removed, with one quiet line. A tag's arrow points at its spot. No server or pack change. 1862 tests by count: 1582 pass, 280 skipped without a Postgres server.
- **2.74.2** — 2026-11-21 — `fix/list-cap`: the post page (new and edit) is on the app's own white (`--page`), as the Schedule behind it, where it was on the warmer `--surface-2`; its header matches. The cards keep their hairline edge and their grey fields. The suggestion lists (Collaborators, Tag people, and every list of the same kind) end on a whole row, with a soft fade on an edge that has more rows past it. No server or pack change. 1847 tests by count: 1567 pass, 280 skipped without a Postgres server.
- **2.74.1** — 2026-11-20 — `fix/people-picker`: the post page's people pickers, after a live check. Avatars are kept as 160px WebP thumbnails (a few KB, not Meta's 1080px originals), start loading before the list opens, are cached by the browser for an hour, and show the initials until they load. The Tag people list stays inside its dialog, clear of Done; Collaborators opens down (the page scrolls to make room, for this field only) and turns up only when nothing makes room; a shut More options is hidden and inert, and keeps what was typed in it. No pack change. 1844 tests by count: 1564 pass, 280 skipped without a Postgres server.
- **2.74.0** — 2026-11-20 — `feat/influencers`: the company's influencer roster is back on the core (pack 1.19.0, migration `0029_influencers.sql`, additive): 146 people and 216 accounts from the old BrandFactory, imported from its own CSV exports (`import-roster`), with brand links, notes, names for the brands' saved collaborators, and a server job for Instagram profile pictures; the post page's Collaborators and Tag people suggest the brand's linked people first, search the whole roster, and fix any row's name from a pencil. No roster page. 1823 tests by count: 1543 pass, 280 skipped without a Postgres server.
- **2.73.0** — 2026-11-18 — `feat/capture-simple`: capture with no LINK code (pack 1.18.0, migration `0028_capture_open.sql`, additive). Anyone who DMs a reel or a post to the capture account taps a brand of the capture brand's company and it lands under Shared, "Added by @handle"; the tile opens the post on Instagram, or our copy when Meta gives no address. `META_CAPTURE_SENDERS` optionally limits who is captured. 1792 tests by count: 1520 pass, 272 skipped without a Postgres server.
- **2.72.0** — 2026-11-18 — `feat/failed-clear`: "N failed" on the calendar always opens its list (one failure too); each row shows a quiet × on hover or keyboard focus (always on touch) that takes the post to drafts without posting it, as the post page's "Move to drafts" does, and the row folds away. A long list scrolls inside the menu with faded edges. No server or pack change. 1741 tests by count: 1473 pass, 266 skipped without a Postgres server.
- **2.71.0** — 2026-11-18 — `feat/meta-capture`: a reel or a post DM'd to the capture account (the Instagram account of the brand `META_CAPTURE_BRAND` names) lands in the sender's chosen brand's Ideas, under Shared (pack 1.17.0, migration `0027_capture.sql`). A person links their Instagram once with "Add from Instagram" on the Ideas page (`LINK <code>`, 10 minutes, single use); the account asks which brand with quick replies and saves a copy of the media to our files. Shared is always on, on the live app. Instagram comments are read once a minute, and DMs every 30 seconds while the Meta app is in Development mode (`META_POLL_DMS`; switch it off once webhooks arrive). 1801 tests by count: 1522 pass, 279 skipped without a Postgres server.
- **2.70.0** — 2026-11-18 — `feat/meta-inbox-fixes`: the Inbox is live: a DM or comment that comes through Meta shows within about a second, with no reload (the core's change signal, and a 5-second check on the Inbox when it is down). A DM with no text says what it holds ("Shared a reel"), and the sender's name and @handle are read once; the server logs each delivery by counts and each refused signature; the sign-in names the permissions Facebook did not give; a refused Instagram account and a reply Meta refused are shown; the capture Page keeps its webhooks; the Inbox no longer crashes on a complaint on the core. No pack change. 1758 tests by count: 1491 pass, 266 skipped without a Postgres server, and one Make test that ran past 30 s under load passes alone.
- **2.69.1** — 2026-11-18 — `fix/views-label`: a post's views on the Feed say "views" (or "view" for one) beside the number, where a bare number showed before. 1737 tests by count: 1471 pass, 266 skipped without a Postgres server.
- **2.69.0** — 2026-11-16 — `feat/post-now`: the live post page can post at once, from a quiet "Post now" button beside Schedule; the page then follows the post's real jobs until each account answers, and says why one failed in plain words, with a link to Connections. A failed post clears to drafts in one press, and "N failed" on the calendar opens the post. No server or pack change. 1736 tests by count: 1470 pass, 266 skipped without a Postgres server.
- **2.68.0** — 2026-11-15 — `feat/tag-account-check`: the post page says when Instagram may not reach an account typed as a tag or a collaborator ("We could not confirm @name is public"), read live from Business Discovery as the brand's account; a post Meta refuses for such an account says what to do. No pack change. 1717 tests by count: 1451 pass, 266 skipped without a Postgres server (726 of 726 core tests on Postgres 16).
- **2.67.0** — 2026-11-15 — `claude/clever-sagan-fyed6e`: every option on the post page reaches Meta or is hidden. Instagram gets the collaborators, each photo's tags and the first comment (pack 1.16.0, no migration; a new internal move `post.ig_media`, so loadouts need setting again); the posted view shows where each collaborator's invite stands, read live; a crop goes out as cut; Save on a scheduled post sends its waiting jobs again with a new yes (a plain Save was refused at its time); Location, the AI label and Facebook's audience are hidden on the live app. 1705 tests by count (1438 pass, 266 skipped without a Postgres server, 1 fails only on Node 22: `text.test.ts`, pinned to Node 24.13.0).
- **2.66.6** — 2026-11-08 — `feat/meta-direct`: the second Meta review's fixes. Instagram's server errors (-1, -2) say a post or reply may have gone, not that nothing went. The webhook answers Meta 200 for a batch Postgres refuses as data (`BAD_INPUT`, `CONFLICT`). A Page whose new Instagram account is refused still gets its webhooks. Server only, no pack change. 1425 tests (264 skipped).
- **2.66.5** — 2026-11-07 — `feat/meta-direct`: a Meta test that ran past CI's 30-second limit is now five tests; no production code changes. 1424 tests by count (264 skipped).
- **2.66.4** — 2026-11-07 — `feat/meta-direct`: the review's fixes before real Meta use. Facebook's sign-in link asks for a code outright (`override_default_response_type`). A cut emoji or a NUL in a message no longer fails a delivery, and a batch that can never be stored no longer holds back the rest. A Page's webhooks turn on only when a delivery could be kept, and the person is told if not. Comments, DMs and replies stay out of the call log (pack 1.15.1), so Disconnect deletes them as the privacy page says. The composer holds a Story to one file, and JPEG on Instagram. 1420 tests (264 skipped without a Postgres server).
- **2.66.3** — 2026-11-06 — `feat/meta-direct`: `core migrate` runs on Supabase again. Its check for roles that can call `pg_reload_conf` counted Supabase's own manage-only grant of each pack role to `postgres`, which cannot act as the role; it now counts only members that can. Production: three install-time grants to `postgres` were taken back. 1412 tests (264 skipped without a Postgres server; 38 of 38 on Postgres 17).
- **2.66.2** — 2026-11-06 — `feat/meta-direct`: the `core` command line runs against the Supabase database again. It read the server's settings to check a sign-in, and on a remote database those demand the files and agent secrets; it now reads only the sign-in and the live pointer (`loadCliEnv`), and still refuses the dev sign-in there. 458 core tests (264 skipped without a Postgres server).
- **2.66.1** — 2026-11-03 — `feat/meta-direct`: the final review's fixes. A reply Meta answered with its own "unknown" or "try again" no longer comes back to be sent twice; who may link Meta is checked before Facebook's dialog (`account.meta_check`); deleted Facebook comments and Instagram DMs are deleted here, and switching Page deletes the old Page's messages; the screens no longer see senders' ids; Instagram may take 150 s to process a video; the upload and every read end inside the core's limit; a Reel to a Page says it is public; `publish_video` is not asked for. Pack 1.15.0. 1409 tests (264 skipped without a Postgres server).
- **2.66.0** — 2026-11-03 — `feat/meta-direct`: the Feed's Instagram and Facebook tabs, for an account linked through our own Meta app, show its newest 20 posts with views, likes, comments and shares read live from Meta and never stored, in place of Make's read-back. No pack change. 1402 tests (264 skipped without a Postgres server).
- **2.65.0** — 2026-11-03 — `feat/meta-direct`: comments and DMs from the brand's Page and Instagram account, through Meta's webhook, land in the Inbox (migration `0026_meta_inbox.sql`, pack 1.15.0, not applied to production); the team answers them there (a DM within Meta's 24-hour window) and hides a comment. 1396 tests (264 skipped without a Postgres server).
- **2.64.0** — 2026-11-03 — `feat/meta-direct`: a due Instagram or Facebook job whose account was linked through our own Meta app posts through the Graph API: Instagram photo, carousel, Reel and story; Facebook photo, several photos, Reel and story. Make keeps the accounts linked through it. The composer schedules a Story to the accounts that post one. The core tells a connector whose call a send is. Pack 1.15.0 (the payload names `via`). 1384 tests (262 skipped without a Postgres server).
- **2.63.0** — 2026-11-03 — `feat/meta-direct`: each brand links its Facebook Page and the Page's Instagram account by Facebook Login for Business (our own Meta app), on Connections and the new `/connect/meta` page; the Page token is sealed to each row, the Page's webhooks turn on, and Disconnect turns them off and forgets both. Owners and admins of a company on the operator's list only. Make stays the path without `META_*`. Pack 1.15.0 (the state says how an account is linked). Not for release without 2.64.0. 1371 tests (262 skipped without a Postgres server).
- **2.62.5** — 2026-11-03 — `fix/legal-gaps`: Terms say brand base is for business use by people 18 or older, limit liability, and are governed by Singapore law; both pages say how changes are announced; Privacy names Vercel (it serves the website and sees visitors' IP addresses) and says the browser keeps only the sign-in and two choices, with no advertising or tracking cookies. Text only. 757 web tests pass.
- **2.62.4** — 2026-11-03 — `fix/landing-team-line`: the home page's team section has its line back, "Email us to set up your brand. Free to start.", so Get started says how to get access; "Mission Group" in the footer links to https://www.missiongroup.com. 757 web tests pass.
- **2.62.3** — 2026-11-03 — `fix/landing-copy-short`: the public home page cut to short lines: the hero says Instagram, Facebook and TikTok on one calendar; each card and TikTok step fits on one phone line; the team section keeps its heading and Get started only. The TikTok facts stay: see the account's videos and stats, send as a draft, post in TikTok, we never post for you, disconnect to delete the tokens. Text only. 757 web tests pass; typecheck, lint and format pass.
- **2.62.2** — 2026-11-03 — `fix/landing-copy`: the public home page's copy is shorter and plainer, with no sentence that starts with the lowercase wordmark. Every TikTok fact stays: TikTok's own sign-in, name and picture, the Feed's public videos and counts, Send to TikTok inbox as a draft, the creator posts in the TikTok app, brand base never posts by itself, disconnecting deletes the tokens; free to start, Get started, Terms and Privacy kept. Text only. 1616 tests: 1354 pass and 262 real-Postgres tests skip on PGlite.
- **2.62.1** — 2026-11-03 — `fix/tiktok-token-rotation`: TikTok's token rules of 2 Nov (access 2 hours, refresh 180 days, a new refresh token on every refresh): a token store that fails after a refresh is tried once more, and if that fails too the request goes on with the new token kept in memory (tested both ways); comments and README corrected. Privacy also names each inbox send's status and TikTok's reference, kept with the post. From an Opus review against TikTok's guidelines. 1614 tests: 1350 pass and 262 real-Postgres tests skip on PGlite; the full run's two failures were 30 s timeouts under load, and both files pass alone.
- **2.62.0** — 2026-11-03 — `feat/meta-direct`: Meta's webhook on the server, `GET|POST /webhooks/meta`, so the Meta app's Webhooks settings can be saved. The check answers with `META_WEBHOOK_VERIFY_TOKEN` alone; deliveries need `META_APP_SECRET` too (503 until it is set) and a valid `X-Hub-Signature-256` over the raw body. Nothing is stored yet. No pack change. 1352 tests (262 skipped without a Postgres server).
- **2.61.5** — 2026-11-03 — `fix/tiktok-review-ui`: what a TikTok reviewer sees signed in, on the core, and the Display API scope `video.list`. The TikTok sign-in asks for `video.list` too, and the Feed's TikTok tab shows the connected account's public videos with their views, likes, comments and shares, read live from `GET /brands/:brand/tiktok/videos` and never stored; with no TikTok account connected, the rail has no TikTok tab; an account connected before this asks to connect again. The home page, Terms and Privacy say so. The Feed's empty rows name Instagram and Facebook; a posted post shows no TikTok analytics card; a preview shows no invented likes or comments. 1605 tests: 1343 pass and 262 real-Postgres tests skip on PGlite.
- **2.61.4** — 2026-11-03 — `fix/tiktok-site-copy`: the public pages before TikTok's review. The home page says brand base is for any brand and free to start, with Get started (no "by invitation"); Terms say how to get an account; Privacy says sign-in, brand data and files are kept with Supabase (since 2.61.2) and the server runs on Fly.io, how long TikTok tokens are kept, that disconnecting asks TikTok to withdraw access and deletes our tokens either way, and how a TikTok creator outside the team asks for deletion; the contact is tech@missiongroup.com. 1598 tests: 1335 pass and 262 real-Postgres tests skip on PGlite; the full run's one failure was a 30 s timeout under load in a pack test this release does not touch, which passes alone.
- **2.61.3** — 2026-11-03 — `feat/core-no-superuser`: the database is across the internet now, so the pool gives up on a connect that gets no answer after 10 s and probes a quiet connection after 30 s (before, a connect that got no answer waited for ever; reproduced, with a test). The review before destroying `brandbase-db` (Opus and Sonnet), its live checks and its open item (Supabase network restrictions, for R1) are in `docs/executing/supabase-move-plan.md`. 1598 tests: 1336 pass and 262 real-Postgres tests skip on PGlite.
- **2.61.2** — 2026-11-03 — `feat/core-no-superuser`: the core's data moved from Fly's `brandbase-db` to the Supabase project BrandBase (Postgres 17.11); the server stays on Fly and reaches it on the direct host, checking its certificate against Supabase's root (`packages/core/supabase-ca.crt`, put on the machine by `fly.toml`). All 42 tables the same on both sides, row for row; the start check passes; signed-in pages work. `brandbase-db` stopped, kept to 17 Nov. `docs/executing/supabase-move-plan.md`. 1597 tests: 1335 pass and 262 real-Postgres tests skip on PGlite; those ran on Postgres 17.11 (490 tests in their two files, all pass).
- **2.61.1** — 2026-11-02 — `feat/core-no-superuser`: the review before merge. The core no longer ends its process when a database connection drops, idle (a restart, a failover) or during a call (a network or proxy reset); both reproduced, each with a test. The owner's Fly steps say main is not deployed until they are done, and the script asks about 0011 to 0014, not 0013. A rehearsal on a restored copy of production: the upgrade, the new code, the old code on the migrated copy, and 262 cross-company checks by 12 real people with 0 leaks before and after. 1597 tests, none skipped (Postgres 18 in Docker).
- **2.61.0** — 2026-11-02 — `feat/core-no-superuser`: the final review's fixes. A pack's migrations run from their own login (`core setup-migrator`, `MIGRATOR_DATABASE_URL`, core migration `0014_migrator_login.sql`, not applied to production): on Supabase SQL in a migration could leave `pack_migrator` for the installer's session and act as the core's owner, past every text check (reproduced). `core migrate` installs on Supabase (it refused every Supabase database over `postgres`'s own `pg_reload_conf`). The owner's Fly steps stage the new secret just before the deploy, not before the migration. The demo scripts run again (broken since 2.58.0). Run on a local Supabase (Postgres 17.6): install, the brandbase pack, calls and 20 escapes, all as planned. 1595 tests, none skipped (Postgres 18 in Docker).
- **2.60.0** — 2026-11-02 — `feat/core-no-superuser`: the owner's upgrade of Fly's brandbase-db, as a script (`packages/core/scripts/fly-no-superuser.sh`: prepare, check, secret, migrate) and a test that runs it on a Postgres made the old way, with the old code's data and the old code working between the migration and the deploy; `core check-login` runs the server's start check from the CLI. Nothing applied. 1595 tests, none skipped (Postgres 18 in Docker).
- **2.59.0** — 2026-11-02 — `feat/core-no-superuser`: nothing a call leaves on its pooled connection reaches the next caller. After each commit or rollback the server cleans the connection (role, settings, temporary tables, held cursors, sequence values, listens, advisory locks) and checks that every statement it runs by name is still the one it made, dropping the connection if not; an idle connection shows the clean in `pg_stat_activity`, not the last call's input. Phase 4 of `docs/executing/core-no-superuser-plan.md`. 1594 tests, none skipped (Postgres 18 in Docker).
- **2.58.0** — 2026-11-02 — `feat/core-no-superuser`: the server's login reaches the core only as one call may, and the core installs without a superuser (core migration `0013_server_role.sql`, not applied to production). The login holds `pack_runtime` and a new `pack_server` only, owns nothing and has no right on a core table; the core's functions run with the installer's rights. `core setup-login` and `core migrate` no longer need a superuser; the server refuses to start on any other login; a call may leave no large object, role setting or default privilege. `fly.toml` has no release step: the owner migrates by hand (the steps are in the plan). Phase 3 of `docs/executing/core-no-superuser-plan.md`. 1594 tests, none skipped (Postgres 18 in Docker).
- **2.57.0** — 2026-11-02 — `feat/core-no-superuser`: the server reaches the core's own tables only through functions (core migration `0012_call_functions.sql`, not applied to production). Server-only ones (who may call, the live version, the scheduler's loop, agents, events, a send's outcome) refuse inside a call; per-call ones (idempotency keys, the log, timed calls, approvals, the first-trip check) act only for the principal and pack in the call's claims, and scheduling or using a yes needs the move. Every function searches `pg_catalog, pg_temp` only. Phase 2 of `docs/executing/core-no-superuser-plan.md`. 1592 tests, none skipped (Postgres 18 in Docker).
- **2.56.0** — 2026-11-02 — `feat/core-no-superuser`: a call's claims are written once and never removed while it runs (core migration `0011_claims_once.sql`, not applied to production). Any role could fire the deferred trigger that deleted the row at commit (`SET CONSTRAINTS ALL IMMEDIATE`), leaving the transaction with no caller. Now `claims.open` and `claims.open_principal` write the row once (the same claims again change nothing, others are refused), the row names the pack and whether the principal exists, and the scheduler's loop purges finished transactions' rows. Phase 1 of `docs/executing/core-no-superuser-plan.md`. 1573 tests, none skipped (Postgres 18 in Docker).
- **2.55.0** — 2026-11-02 — `feat/core-no-superuser`: a pack migration can no longer hide SQL from the core's checks. It could write a function body in `E'…'` escapes (or turn `standard_conforming_strings` off in a function's SET clause) so the text check missed `RESET ROLE`, and the function then left `pack_runtime` for the login role, on Fly too. `E'…'` strings, the two decoding settings and `OWNER TO` are refused; after every statement of a pack migration the core checks the role and reads Postgres's stored, decoded definition of everything the migrator owns. Phase 0 of `docs/executing/core-no-superuser-plan.md`. 1568 tests, none skipped (a throwaway Postgres 18 in Docker).
- **2.54.2** — 2026-11-02 — `design/phone-calendar`: the server sends the public home page at `/` (TikTok's checker and readers with no script saw a loading spinner); on the live app TikTok's row on a post says it goes as a draft, with no posting controls that never reach TikTok; wording for TikTok's private-use rule; privacy says what disconnecting deletes. 1295 tests (259 skipped without a Postgres server).
- **2.54.1** — 2026-11-01 — `design/phone-calendar`: Terms, Privacy and the home page describe brand base as a workspace for brands and their marketing teams, opening to more teams with a free plan (accounts by invitation for now), not an internal tool. 1294 tests (259 skipped without a Postgres server).
- **2.54.0** — 2026-11-01 — `design/phone-calendar`: the app's address shows a public home page to a visitor with no sign-in (what brand base is, how it uses TikTok, Sign in, Terms and Privacy in the header), for TikTok's app review; TikTok shows again on the live Connections page. 1294 tests (259 skipped without a Postgres server).
- **2.53.4** — 2026-11-01 — `design/phone-calendar`: a story's photo sits in the middle of its ring, on the phone calendar and on Posted. 1292 tests (259 skipped without a Postgres server).
- **2.53.3** — 2026-11-01 — `design/phone-calendar`: a reload keeps the brand that was open (kept in the browser; the account's first brand when it no longer reaches it). The live app hides what is not ready: Connections lists Instagram, Facebook and Pinterest only, and the moodboard offers Pinterest only (TikTok, Instagram DMs, Google Drive, Lark and the Insights sources stay in the code, listed in the handoff doc's "Hidden until ready"). The moodboard's source buttons lift on hover. The brand menu's logos are one size, cropped inside their rim, each with a fine ring. No pack change, no migration. 1292 tests (259 skipped without a Postgres server).
- **2.53.2** — 2026-11-01 — `design/phone-calendar`: the moodboard's drawn cards are bolder and each its own shape: a terracotta quarter circle under an ochre sun, a solid green arch, blue bands cut by a white disc, a lavender four-petal flower, each with the logo's dot or ring. Same colours as 2.53.1. No pack change, no migration. 1289 tests (259 skipped without a Postgres server).
- **2.53.1** — 2026-11-01 — `design/phone-calendar`: the moodboard's empty state fans out four drawn cards, not four photos of one brand's food: the logo's ring and dot played four ways in the calendar's colours (terracotta and ochre, green arches, a blue orbit, a lavender horizon). Every brand without boards, and every new brand, has them; a brand's own board covers still take their place. No pack change, no migration. 1289 tests (259 skipped without a Postgres server).
- **2.53.0** — 2026-11-01 — `design/phone-calendar`: the Schedule on a phone is an agenda. The week is one list, a day after a day, each post a row with its photo, its words, its time, stage and accounts; a day's events, stories and ideas sit with it. The week strip and the grid of small photos go: seven dots down the right edge are the week, the day being read is a short bar, and a finger drawn along them runs through the days with a tick on a phone that has one (Android; iOS has none) and the day's name beside the finger. A swipe on the list steps the week; the title switches to the whole month. The desktop is unchanged. No pack change, no migration. 1289 tests (259 skipped without a Postgres server).
- **2.52.0** — 2026-11-01 — `feat/brand-collaborators`: a post's Location and Collaborators are menus of what the brand keeps on the core for every member (pack 1.14.0, migrations `0024_brand_locations.sql` and `0025_brand_collaborators.sql`, not applied to production). Location: the brand's saved places, one picked. Collaborators: the Instagram accounts the brand works with, up to three ticked, the menu open while they are picked. Each menu adds one for the whole brand and removes one in two presses, asked in its own row. The six production brands start with their known venues and with the accounts seen working with them, per platform (Instagram, TikTok, Facebook). 1286 tests (259 skipped without a Postgres server).
- **2.51.0** — 2026-11-01 — `design/post-page-polish`: the new post page, calmer. The accounts sit above the card again and the send under the preview (2.46.0's places), so the sticky bar that cut off More options is gone. Under the preview: the coming week as days, the time to type over and the brand's hours as bars, always in view (the calendar icon opens any other day). Location and Collaborators sit in their own card under the caption; More options keeps the rest. No media yet: one soft panel to drop on, with Upload and Google Drive as links, and the preview is a dashed place to drop a file, with no phone or accounts until there is something to show. The phone has a bezel and a status bar, and each app's screen is drawn as the app draws it (Instagram's and Facebook's bars, tab bars and counts; the reels above their tab bars). The idea chips and the demo's photo library go. No pack change, no migration. 1260 tests (251 skipped without a Postgres server).
- **2.50.1** — 2026-10-31 — `fix/feed-url`: the Feed page lives at `/feed` (`/insights` and `/posted` redirect, keeping the view and platform); the phone tab bar's Feed icon is a grid; the platform stack is one Tab stop with arrow keys; an opened row no longer pulls back a reader who scrolls. 1259 tests (251 skipped without a Postgres server).
- **2.50.0** — 2026-10-31 — `design/feed-options`: Insights becomes Feed, and the feed is the page. `/insights` opens the brand's grid; the platforms are a stack of round logos beside the profile's name (the one on show in ink; hover spreads the stack; on a phone one disc with a chevron opens a menu of them); Overview, Sentiment and Creators are three rows under the grid that fold open in place (`?view=sentiment&on=fb`; `?view=feed&on=fb` and `/posted` still land on the feed). The two bars above the profile (the view switch and the platform pills) go, and so do "as of" on the figures line (the hover keeps it) and the period above the title (it sits inside the open Overview row); on a phone the figures line is one line without the stories figure. Small motion: the stack spreads and the ink moves to the picked logo, the figures count from one platform's to the next, the covers rise in one after the other, a cover lifts on hover, the rows ease open with a chevron turn and rise to the top of the window; none of it when the system asks for less motion. 1256 tests (251 skipped without a Postgres server).
- **2.48.1** — 2026-10-31 — `fix/menu-keys`: the New and sort menus take the keys (the focus on the first row, Up and Down round the ends, Escape back to the button), and the feed's sort sits beside the profile's name. 1252 tests (251 skipped without a Postgres server).
- **2.48.0** — 2026-10-31 — `fix/keep-new-post`: six review comments from the product lead, and nothing else. Posted becomes "Feed", a view of Insights (Overview, Sentiment, Creators, Feed; `/insights?view=feed&on=ig`, `/posted` redirects there; on the core Insights opens on Feed; the view follows the address). The feed's sort is one icon with a menu, Newest or Most engaging. The feed on the core shows only what the core can check: a post with a live job, one the read-back synced (`syncedAt`), or one marked posted by hand; a scraped import never read back stays out. The header stays at the top on a desktop (`--header`, 80px; the sticky rails, the inbox thread and the composer preview sit under it; a phone keeps its tab bar). The composer offers only the accounts that post the format: a planned-only account (TikTok beside Make) and one that cannot take the format (TikTok for a Story) are not shown, and never ticked (a saved post's own accounts stay, so they can be unticked); with no account that posts, the row plans on every account as before. "New post" becomes "New", a menu of Post, Reel and Story with the accounts that post each; a format nothing posts (a Story on the core) is greyed "Plan only"; `/post/new?format=post|reel|story` starts the composer in that format. The phone's "+" offers Post, Reel, Story and Shoot. No pack change, no migration. 1251 tests (251 skipped without a Postgres server).
- **2.47.0** — 2026-10-31 — `fix/keep-new-post`: the new post page from the 30 Oct rework, and nothing else from it (the owner kept this page and the week view's post times, and turned down the rest). One card holds the format, the photos and the caption; More options holds the rest; the account chips, the date chip and one main button stick to the foot of the window. New posts tick only accounts that post (the brand's last ones), take the brand's next best slot by its own clock, and follow the first file's format; the When dialog has Today, Tomorrow and best-day picks, a 24h time field and an hour chart. A scheduled post saves, saves and sends (an account added) or reschedules (moved); its "…" menu unschedules or deletes. A send goes back to the calendar with the date, once, after the core stored it. On the week view, post times are 13px. Every other page is as in 2.46.0 (checked pixel by pixel against it). No pack change, no migration. 1240 tests (251 skipped without a Postgres server).
- **2.46.0** — 2026-10-29 — `fix/posted-handle`: every post has its own link and counts on each account it went to, and the post page is calmer (brandbase 1.13.1, migration 0023, not applied to production). Migration 0023 keeps the address on each reading and on each job (the link Make answers when it posts); a post's JSON carries `readings`, its latest counts, read time and link per channel; a link Make answers for a second account no longer becomes the post's own. The post page from Posted: the cover and its slides stay on the left; on the right one meta line (the account's mark when it went to one), a shorter title, the caption without its repeated first line, folded after three lines; one card for the account on show, with a switch of platform marks when the post went to more than one, an "Open on Instagram ↗" pill and the counts with one "as of"; the analytics card as before, its "Preview" tag and helper sentences gone. "Cover only" goes, and the back link says "Posted", and a post's meta line drops "Post ·". A post opened from Posted highlights Posted in the header. The Posted page's Facebook tab shows Facebook's own counts. The header shows the account linked on each platform (Instagram's handle, the Facebook Page's name, the TikTok account, else the brand's name or handle). 1449 tests, all run on a throwaway Postgres 18.
- **2.45.1** — 2026-10-29 — `feat/posted-profile`: the Posted page reads as the account's profile (design option A, polished). The platforms stay a quiet rail on the left (glyph and name; pill tabs on a phone). On the right: the brand's avatar and handle, the last 30 days as inline totals with one small "as of" (the window and "x of y with numbers" on hover), the stories as rings (green while up, hours left on hover; grey for one gone in the last week), and the posts as a 3-column grid of 4:5 covers. A cover shows one count (views on a reel, likes on the rest, else the first count it has) and a reel's length or a carousel mark; hover or focus shows the hook, the kind and day, and every count. A cover opens its poster, which links back. Newest or Top is a two-icon toggle. Gone: the "Posted · brand" eyebrow, the platform title, the month headings, the "Last 30 days" sentence, "as of" on every row, the Newest and Top words and the "Most engaging" and "No numbers yet" headings, each row's caption line. No pack change, no migration. 1425 tests (249 skipped without a Postgres server).
- **2.45.0** — 2026-10-29 — `feat/post-sync`: the core's side of the Posted page's sync, phase 2 of `docs/executing/posted-page-plan.md` (brandbase 1.13.0, migration 0022, not applied to production). A new server route, `POST /brands/:brand/make/readings`, takes what a Make scenario (phase 3, not built) reads back from a brand's Instagram account or Facebook Page: posts and stories with their counts. It checks its own key (`MAKE_READINGS_SECRET`) and runs as an agent of a Mission Group owner (`MAKE_READINGS_AS`), so the company walls still hold, and the pack takes readings only for the account the brand linked through Make. `post.sync` finds a post Brand Base sent by its job's id and gives it only its counts (its first account's) and its address, never its caption or media; a post made outside Brand Base, or one the Apify import brought in, becomes or stays a posted post with its counts, address and "as of"; a story ends when Meta says or after 24 hours and keeps its last counts. Each reading is kept in `post_readings` for a later "reach, by day"; counts Meta did not give are left out; the same batch twice changes nothing. Covers are copied from Meta's image hosts into the core's storage, at most 8 per request; a failed copy keeps the post as it was and is tried again next run. After review: a Facebook reel is matched by its video id, an import after the sync is refused (`ALREADY_SYNCED`), a newer reading refreshes a caption without counts, two readings of one post in a batch no longer fail it, an impossible date is a 400, and a cover is streamed, checked by its bytes and skipped for a gone story. The Posted page shows a synced story's own end, and drops a summary figure that is 0 ("0 stories"). 1419 tests, all run on a throwaway Postgres 18.
- **2.44.0** — 2026-10-29 — `feat/posted-page`: a Posted page, phase 1 of `docs/executing/posted-page-plan.md`. `/posted` shows what went out on one platform at a time: an accounts rail (Instagram, Facebook, TikTok; those with posts or a linked account), the platform as the title, the last 30 days in one line (posts, stories, reach or views and likes, "x of y with numbers" when only some have them, "as of"), and a ledger of posts and stories, newest first, each with its counts as last read. A story is a row of 9:16 frames, live with the hours left or gone after 24 hours. A post opens its poster, which links back to Posted. "Top" ranks by likes, comments, shares and saves; posts with no numbers wait apart. Insights loses its Posts view with its reach and engagement-% ranking, average line, pillar and comment mood (Overview, Sentiment and Creators stay). Only data the web app already has: a post lists on the accounts whose job went live, or on all its accounts when imported or marked posted by hand; a post Brand Base sent shows no counts; Facebook stories are not listed; the demo's archive counts are invented, in the demo only. Posted is in the header and the phone's tab bar. No pack change, no migration. 1382 tests (237 skipped without a Postgres server).
- **2.43.8** — 2026-10-29 — `fix/photo-files`: a photo post goes out (brandbase 1.12.1, migration 0021, not applied to production). The web app uploads a photo with its kind in the address (`…jpg#photo`, as a video carries `#video`); 0020's `post_files` took only `#video`, so every uploaded photo read as a sample and the first scheduled test post failed with "Upload this post's photos and videos again: some are only samples." 0021 takes either. The pack test now uses the address the web app writes (it used a bare `.jpg`, which hid the bug). Production: `core publish`, `core test brandbase 1.12.1`, `core migrate`, `core promote`; no server or web deploy. 1347 tests, all run on a throwaway Postgres 18.
- **2.43.7** — 2026-10-29 — `fix/schedule-today`: a post can be scheduled for later today. The composer's day grid greyed out today as well as the past, so on the core nothing could go out before tomorrow. Today is open. A time that has gone, or comes within two minutes, in the brand's own timezone and on its own today (`timezoneOf`, from the core's brand list; `clockToday(now, zone)`) says "Pick a time ahead.": it would go out at once. The composer redraws every 30 seconds and checks the clock again when Schedule is pressed, so a time that passes while it stays open is not sent; the hour chart greys the hours gone. The demo's fixed today is left alone. The core takes today already (`post.send_day_not_past`); it does not yet refuse a time gone (follow-up: a before-rule; the calendar's own today is still the last brand loaded). No pack change, no migration. 1347 tests (237 skipped without a Postgres server).
- **2.43.6** — 2026-10-29 — `fix/pinterest-board-picker`: the loading dots are lighter and bounce. One `LoadingDots` (three 5 px dots, `bg-ink-3`, `bb-bounce`: each rises 4 px and brightens in turn, 1.2 s, eased) replaces 2.43.5's thicker pulsing dots on the page while the app loads and on the moodboard while the pins load. With reduced motion the dots rest at 60% (a looping animation shortened to 1 ms would flicker). No pack change, no migration. 1343 tests (237 skipped without a Postgres server).
- **2.43.5** — 2026-10-29 — `fix/pinterest-board-picker`: no blank screen while the app loads. On the core, the whole page showed nothing until the account and every brand had loaded (after a sign-in, a Pinterest connect, a reload); it now shows three pulsing dots, the inbox's own. The moodboard shows the same dots while Pinterest's pins are on their way, and the board picker's placeholder rows pulse in turn. No pack change, no migration. 1343 tests (237 skipped without a Postgres server).
- **2.43.4** — 2026-10-29 — `fix/pinterest-board-picker`: saving the board picker no longer reloads the moodboard. The pins on screen stay until the new list arrives (one Pinterest read), then new pins grow in, leaving ones shrink away and the rest glide into place, as a removal does. The picker opens on the boards it read last, refreshing them behind; the first read starts when the pointer reaches the "+", and rows the shape of the boards stand in for "Loading…". Only connecting Pinterest or turning it off loads the brand again. No pack change, no migration. 1343 tests (237 skipped without a Postgres server).
- **2.43.3** — 2026-10-29 — `fix/pinterest-board-picker`: a board chip at rest is centred again. 2.43.2's `overflow-clip` on the hidden × kept its grid column at the ×'s width (about 30 px), since `overflow-clip`, unlike a scroll container, does not let a `0fr` column shrink below its content; `min-w-0` lets it close. Measured in a browser: each chip as wide as its label at rest. No pack change, no migration. 1343 tests (237 skipped without a Postgres server).
- **2.43.2** — 2026-10-29 — `fix/pinterest-board-picker`: removing a board no longer reloads the moodboard. Its pins leave at once and the other boards keep theirs, with no new read from Pinterest; where the browser has view transitions, the board's pins shrink away and the rest glide into place. A removal the core refuses puts the board back. A board chip is centred at rest and widens to show its × on hover. No pack change, no migration. 1343 tests (237 skipped without a Postgres server).
- **2.43.1** — 2026-10-29 — `fix/pinterest-board-picker`: a board chip's × removes the board in one click, with no "Remove {board}?" step; the "+" picker adds it back. The board picker lists the boards on the moodboard first, under "On the moodboard", then "Other boards", and gets a search field once an account has more than six boards (Escape clears it first). The list is shorter (about four rows) and scrolls. The Drive picker's search icon moves to the shared icons. No pack change, no migration. 1343 tests (237 skipped without a Postgres server).
- **2.43.0** — 2026-10-29 — `feat/make-publishing`: Instagram and Facebook post through Make (make.com) until our own Meta app passes review (brandbase 1.12.0, migration 0020, not applied to production; released together with 2.42.0 on `release/pinterest-make`: 1.11.0 is never promoted on its own, so production goes from 1.10.0 to 1.12.0 in one migrate, 0019 then 0020). An owner or admin of a company on the operator's list (Mission Group) enters the brand's Instagram account id and Page id on Connections; at a post's time the scheduler sends the job to a Make custom webhook (`MAKE_WEBHOOK_URL`, key in `x-make-apikey`), the scenario posts with Make's modules and answers in the same request. Photo, carousel and reel; Stories stay planned only, TikTok stays planned only beside them. The core runs up to ten sends at once and keeps a connector's own words. 1328 tests, all run on a throwaway Postgres 18.
- **2.42.0** — 2026-10-29 — `feat/pinterest-boards`: a moodboard reads several Pinterest boards (brandbase 1.11.0, migration 0019, not applied to production). Each board is a chip: a × on hover asks "Remove {board}?" and a ✓ removes it. The "+" opens the board picker with the boards read now ticked, to add or change them, and a ↗ on each row opens the board on Pinterest (its pinterest.com address). The chip row scrolls sideways and never wraps. Removing the last board turns Pinterest off and keeps the account. An existing board carries over. The core needs a deploy. 1305 tests, all run on a throwaway Postgres; `core test brandbase 1.11.0` 197/197.
- **2.41.0** — 2026-10-23 — `feat/tiktok-upload`: TikTok, upload only (brandbase 1.10.0, migration 0018, not applied to production). A brand connects its own TikTok account on Connections (Login Kit, scopes `user.info.basic` and `video.upload` only), which then shows the account's name and picture; a planned TikTok video post has a "Send to TikTok inbox" card: the video goes to the account's TikTok inbox as a draft, and the team finishes the post in the TikTok app. Nothing is posted from Brand Base; Instagram and Facebook stay "Unavailable" and the composer still plans only. The core needs a deploy and the `TIKTOK_*` settings. 1288 tests, all run on a throwaway Postgres; `core test brandbase 1.10.0` 193/193.
- **2.40.3** — 2026-10-23 — `fix/counts-as-of`: on a posted post's page the real counts end with "as of 22 Oct", the day the core read them (the post's `measuredAt`, from migration 0014's `measured_at`, in Singapore; the year only when it is not this one). The counts are a snapshot from the import, not live. Nothing shows without counts or without a date, so the static demo is unchanged. The core's `measuredAt` now reaches the web app. No pack change, no migration. 1247 tests (220 skipped without a Postgres server).
- **2.40.2** — 2026-10-23 — `fix/profile-photo-edit`: on `/profile` the zoomed crop pans again. The browser's own image drag took the press and cancelled the pan; no image in the app is a drag source of its own now (a CSS rule, and one `dragstart` handler for Firefox), while a calendar tile, an idea's reference or a storyboard shot still drags by its photo. The photo controls are a small pencil on the photo: View photo (a lightbox, also on a click on the photo), Change photo and Remove photo. No pack change, no migration. 1244 tests (220 skipped without a Postgres server).
- **2.40.1** — 2026-10-23 — `fix/unavailable-label`: the amber pill for a service the core cannot reach yet (Instagram, TikTok, Facebook, Pinterest, Google Drive, Lark, Insights sources, a posted post's Analytics) says "Unavailable" instead of "Not connected"; Bubbles' connection card says the same. Its hover line ("… isn’t connected yet.") is unchanged. Text only, no migration. 1236 tests (220 skipped without a Postgres server).
- **2.40.0** — 2026-10-23 — `feat/profile-picture`: a person adds their own profile picture on `/profile` (brandbase 1.9.0, migration 0017, not applied to production). Upload photo opens a square crop (drag, zoom) that saves a 512×512 JPEG to storage; Remove photo takes it away; the header's avatar shows the photo, else the initials. Only the person sets their own picture: no admin, no agent, and only an address the core issued for that person's upload. The static demo is unchanged. 1236 tests, all run on a throwaway Postgres; `core test brandbase 1.9.0` 185/185.
- **2.39.0** — 2026-10-23 — `feat/posted-post-poster`: a posted post, imported or sent, opens as a poster: the cover first, large and sticky (a carousel's other slides under it; a video's cover marked "Cover only"), then the account chips, the format and the day, the title, the real counts (views first, no number invented), the caption folded after six lines with More, the facts it has, "Open on TikTok" or "Open on Instagram" from the post's permalink, and an Analytics section with the amber "Not connected" pill and a preview of what arrives, drawn with no figures. Replaces the old posted page (the composer's cards with a phone preview). The core's `permalink` now reaches the web app. The static demo keeps its two posted posts. No migration. 1197 tests (211 skipped without a Postgres server).
- **2.38.5** — 2026-10-23 — `feat/calendar-year-picker`: on the core the calendar never shows the static demo's dates, posts or shoots: before a brand's state arrives, or when it does not, today is the device's date in Singapore and the weeks are open. The calendar title opens a month picker (a year stepper over twelve months, from the year of the brand's first post to next year) that jumps the Month, Week or Day view there, on the desktop and in the phone's view menu. The core's run of weeks now covers whole months, so a month reached from an early post shows every week its title names. No pack change, no migration. 1166 tests (211 skipped without a Postgres server).
- **2.38.4** — 2026-10-23 — `fix/bubbles-max-tokens`: Bubbles answers questions about a brand with history. The runtime was told the model has a 65,536-token window; a brand's whole state (`brand.state`) took the prompt past it, so the runtime asked for one token and the turn ended on `max-tokens` with no answer. It is now told 262,144 (the model has a million on every host). A turn cut off now says so after any words it wrote, and a turn that ends with nothing said says so too. No migration; Bubbles only, web-next unchanged. 1162 tests, all run on a throwaway Postgres.
- **2.38.3** — 2026-10-23 — `fix/moodboard-placeholders`: the fan of four photos above "Bring in your moodboard" is back on the core, the same four for every brand, as decoration only. 2.35.2 took it away with the demo moodboard. The static demo is unchanged. No migration. 1171 tests (211 skipped without a Postgres server).
- **2.38.2** — 2026-10-23 — `fix/sign-out`: on the core, New post's amber pill beside the platforms says "Not available yet", with "Publishing isn’t set up yet." The old line, "Posts go out once accounts are connected.", promised that a planned post goes out by itself later; it does not. No migration. 1169 tests (211 skipped without a Postgres server).
- **2.38.1** — 2026-10-23 — `fix/sign-out`: sign out, and a profile, on the core. The header's avatar shows the signed-in person's initials (first name and last name) and opens a menu with their name, email, Edit profile and Sign out. `/profile` edits the first and last name (saved on the person's Supabase account) and changes the password. The core's users table keeps the name an admin gave. The static demo keeps its avatar, with no menu and no profile page. No pack change, no migration. 1169 tests (211 skipped without a Postgres server).
- **2.38.0** — 2026-10-22 — `feat/mission-events`: the company's own events from Mission Events on the calendar's "Our events" row (brandbase 1.8.0: 2.37.0's migration 0015, then 0016; released with 2.37.0 from `feat/pinterest-and-events`, live in production since 22 Oct). An owner names a brand's Mission Events outlet (`event.feed`); every hour the core pulls that outlet's events for 14 days back to 78 days ahead through a read-only `mission_events` connector (`MISSION_EVENTS_URL`, `MISSION_EVENTS_SERVICE_KEY`) and replaces the window, so a deleted event goes at the next pull. The archive's mapping, time rules and feed spec are ported. Only companies the operator lists (`event_orgs`, Mission Group) may have a feed. 1158 tests with 2.37.0, all run on a throwaway Postgres; `core test brandbase 1.8.0` 176/176.
- **2.37.0** — 2026-10-22 — `feat/pinterest-connect`: the real Pinterest connection (migration 0015; it reaches production inside brandbase 1.8.0 with 2.38.0, and 1.7.0 is never published). A brand links its own Pinterest account and picks one board; the moodboard reads its pins live. The server is the core with `packages/connect`'s account routes beside it (`host.ts`, the image's entry), and `GET /platforms` tells the web app Pinterest is set up, so only Pinterest leaves the amber "Not connected"; Instagram, TikTok and Facebook keep it. Core: internal moves and secret input fields. Ported from `feat/real-publishing` without Meta, TikTok or posting. 1113 tests, all run on a local Postgres.
- **2.36.0** — 2026-10-22 — `feat/bubbles-deploy`: Bubbles deployed (22 Oct, Fly app `brandbase-bubbles`). Its own Fly app `brandbase-bubbles` in sin (`packages/bubbles/fly.toml`, a Debian `Dockerfile` with the runtime from the pinned wheel, checked by digest), and a daily spend cap in the gateway (`BUBBLES_DAILY_USD`, default $5, by OpenRouter's own cost) after which the page says Bubbles is back tomorrow. Checked end to end on this machine: the real runtime, a local core with the demo data and a scripted model. No migration. 1091 tests (196 skipped without a Postgres server).
- **2.35.7** — 2026-10-22 — `feat/best-time`: on the core, the best time to post comes from the brand's own posts that went out with numbers (the imported Instagram and TikTok posts), once there are twenty: the Day view's band, the phone Day view, New post's default time, hour chart, "best hour" and best time, and the idea page's day picker. Fewer than twenty: no best time, as before. The static demo is unchanged. No pack change, no migration. Also from the 2.35.6 merge review: a posted post with no caption shows none (the title no longer stands in), a TikTok row that still needs an answer is left off the read-only page, and a planned post says "Nothing is sent yet." A post after midnight counts toward the evening, and the idea page can mark 09:00. 1087 tests (196 skipped without a Postgres server).
- **2.35.6** — 2026-10-22 — `fix/onboarding-polish`: a posted post (brought in or sent from Brand base) opens on the post page's own cards, every field as plain text and no empty field: Posted to with its platforms and format, the media and caption, Details, and the preview. On the core a posted reel or TikTok video shows its cover with an amber "Cover only" and why. Every amber notice is shorter and names what is missing: "Not connected", "Won't publish", "Planned only", each with one short line. No migration. 1076 tests (196 skipped without a Postgres server).
- **2.35.5** — 2026-10-22 — `fix/onboarding-polish`: public Terms of Service (`/terms`) and Privacy Policy (`/privacy`) pages for TikTok's app form, open with no sign-in on the core, linked quietly from the sign-in page; and TikTok's site-verification file. No migration. 1073 tests (196 skipped without a Postgres server).
- **2.35.4** — 2026-10-22 — `fix/onboarding-polish`: review fixes. On the core the result after Schedule says "Planned for <day>, <time>. Nothing is sent until the accounts are set up." with "Planned" pills; a failed post is planned again instead of asking for a reconnect; a scheduled post cannot lose its last platform; a post's YouTube or LinkedIn stay on every save. The static demo's earlier-month posts preview again. A publishing hand-off note: planned posts have no job. No migration. 1071 tests (196 skipped without a Postgres server).
- **2.35.3** — 2026-10-22 — `fix/onboarding-polish`: on the core a post is planned without a connected account. New post picks the brand's own platforms, previews the post on the one picked, and Schedule puts it on the calendar as Scheduled (`post.mark`), with the amber note that it will not publish until the account is set up. Nothing is sent: no job, so nothing turns Failed at its time. No pack change, no migration. 1067 tests (196 skipped without a Postgres server).
- **2.35.2** — 2026-10-22 — `fix/onboarding-polish`: review fixes. New shoot and Plan shoot no longer throw for a brand outside the demo, and on the core no brand gets the demo's outlets, crew, past places, Drive, voice samples, story titles, moodboard, venue or inbox people. A posted post prints only its own counts on every app's screen, asks for no photo, opens on its own first account and draws itself once in the grid. No false "connected" on the core: Instagram, TikTok, Facebook, Pinterest, Google Drive, Lark and the Insights sources show a calm amber "Not available yet" with the reason on hover or tap, and the pretend sign-in does not run for them. No migration. 1062 tests (196 skipped without a Postgres server).
- **2.35.1** — 2026-10-22 — `fix/onboarding-polish`: the QA pass before the marketing team's first day on production. A posted post (brought in or sent from Brand base) is shown as it went out: its own account's preview with its real counts, a "Posted on" line, and nothing to edit. On the core: no best-time band, no demo voice history, events, ideas, library or caption drafts for a brand that shares a demo id; Insights and the inbox say what is missing; a link to Connections where no account is linked. The calendar title names the year outside this one. Smaller: one cover is not numbered, Ideate is "Ideas", Select hides with no ideas, the kit's "Saved" waits for a save, Add brand waits for a name. No migration. 1037 tests (196 skipped without a Postgres server).
- **2.35.0** — 2026-10-22 — `feat/first-sign-in`: the first sign-in. An admin makes each account in the Supabase dashboard; the person's first sign-in asks for a password of their own, draws one check mark, then opens the dashboard; later sign-ins go straight in. A person the core has no place for yet sees "Not in a company yet" with their email and Sign out instead of a refusal on the sign-in page. No public sign-up, no email. No move or migration; adding a member is still by hand (steps in `docs/completions/first-sign-in-plan.md`). Sign-in and sign-out load the page afresh, so nothing of one account stays for the next, and one brand refused no longer reads as "Not in a company yet". 1025 tests (196 skipped without a Postgres server).
- **2.34.2** — 2026-10-22 — `feat/real-brand-posts`: on the core, the post and idea pages offer none of the demo's data for a brand that shares a demo id: no demo best hour or hour chart, no demo creators, tags, places, labels, hashtags, venue or caption drafts. One helper, `demoOf`, reads a static demo table in the static demo only. 1004 tests.
- **2.34.1** — 2026-10-22 — `feat/real-brand-posts`: a test scrape of the six brands, checked against the live accounts. The import keeps only the brand's own posts (not creators' collabs), hooks read styled letters as plain ones, the post preview prints a real post's own counts, a second Instagram cover host, and the scrape prints its cost and its caps (the most Apify can charge) and refuses caps over a budget. 999 tests.
- **2.34.0** — 2026-10-22 — `feat/real-brand-posts`: the brands' own posts (brandbase 1.6.0, migration 0014, not applied to production). `post.import` brings in a post already out on the brand's Instagram or TikTok as posted, with its address and counts; a second import refreshes the counts. A script runs Apify's scrapers (cost first, capped) and loads a scrape through the core as the signed-in person. The post page no longer throws for a brand outside the demo's data. 991 tests.
- **2.33.1** — 2026-10-22 — `fix/real-brand-insights`: on the core, no brand shows the demo's invented figures. Production's casa-vostra and temper share ids with demo brands, so Insights showed the demo's reach, followers, posts and creators for them, the calendar shaded the demo's best hour, and the inbox showed the demo's messages and count. Insights now shows its empty state, the calendar shades the evening hour, and the inbox shows only the messages the server holds. The static demo is unchanged. No migration. 782 tests (191 more skipped without a Postgres server).
- **2.33.0** — 2026-10-22 — `feat/company-access`: access by company (brandbase 1.5.0, migration 0013, not applied to production). Every active member of a company reaches all its brands; owners and admins add brands with `brand.create`; brands already in the database go to one company, Mission Group. web-next gets an Add brand page. 966 tests.
- **2.32.0** — 2026-10-22 — `fix/core-migrations-supabase`: the core refuses to install as a login that is not a superuser, before it changes anything, and fails any database whose runtime role can call a function migration 0001 takes away. On Supabase (and Fly Managed Postgres) migration 0001 cannot take `set_config` and the other risky functions from the runtime role, and a pack's SQL could then reach `set_config('role', …)` through `ts_stat` or `query_to_xml` and leave the runtime role. A new `core setup-login` makes the login a deployed core runs as (no superuser, the pack roles, the core's schemas, `set_config` only), core migrations 0009 and 0010 take back what 0001 gave to roles that existed before the install (its functions from every pack role; the superuser's own server file and reload functions from every other role), and a new core migration waits for the superuser. The database moves to a self-managed Postgres on Fly; sign-in stays on Supabase (Passport). 925 tests.
- **2.31.0** — 2026-10-21 — `perf/core-plan-once`: fewer trips per call. The core no longer reads the whole pack version on each call and folds its first steps into one trip; with `DATABASE_PREPARE` on it keeps each move's plan per connection; a read sends its check, rules and move in one trip and the log with the commit in a second (core migration 0008, not applied to production). Every check is kept, the database judges each call before its move runs, and a pack statement that leaves a quote open is refused. Fly to Supabase Singapore, a read went from 55–99 ms on `main` to 10–47 ms with saved plans, 10–60 ms without (a traditional single query: 4–30 ms). 916 tests with a local Postgres.
- **2.30.0** — 2026-10-21 — `perf/pack-walls-once`: the brand walls ask who the caller is once per statement, not once per row, and the post lists read their jobs in one join (brandbase 1.4.0, migration 0012, not applied to production). The same answers for every caller; list posts and load brand about a third faster on `main`'s core, and with saved plans list posts 3 times and load brand about 2 times faster. 865 tests.
- **2.29.0** — 2026-10-20 — `feat/moodboard-in-chat`: moodboard picks in Bubbles. The moodboard moves into the core (brandbase 1.3.0, migrations 0010 and 0011, not applied to production); Bubbles suggests posts on a card the person ticks and saves to the idea, and a tray beside the chat box attaches posts to a question. A post with nothing to show on the calendar shows its words. 859 tests.
- **2.28.0** — 2026-10-20 — `feat/client-feedback-ui`: Nat's first round. The address field lists the brand's outlets first; the sharpened hook sits in a field the team edits from; "Shots" is "Storyboard" on the idea page and the call sheet; the Shoot capture stage goes and every format takes one final edit in the Post stage, then its date, and brandbase 1.2.0 keeps the final edit as a list (migration 0009); a collab post in Insights names the creators it is shared with. 815 tests.
- **2.27.1** — 2026-10-19 — `feat/packs-core`: ready for main. The Bubbles link shows in the header and the tab bar only where Bubbles is connected, so the static demo has no dead tab; CLAUDE.md no longer calls the core "this branch only". No migration. 806 tests.
- **2.27.0** — 2026-10-19 — `feat/packs-core`: the caller in a table, for Supabase. Row rules read who is calling from `claims.calls`, which only the core writes, one row per transaction, gone at commit; no longer from settings that `set_config` can change where the database lets the runtime role call it. Core migration 0007, brandbase 1.1.0 with migration 0008. 804 tests.
- **2.26.3** — 2026-10-19 — `feat/packs-core`: a Bubbles card for a thing with no picture shows its kind's icon (Reel, Carousel, Story, or the platform for a moodboard link) in the middle of the grey tile, not an empty square. No migration. 803 tests.
- **2.26.2** — 2026-10-19 — `feat/packs-core`: one Node version, 24.13.0, for CI (`.nvmrc`), the core's image and local work. CI on Node 20 failed the text migration check, which compares the migration with what this Node's Unicode tables give. No migration. 803 tests.
- **2.26.1** — 2026-10-19 — `feat/packs-core`: Bubbles after the live card check. The answer is only what Bubbles wrote after its last move; its earlier lines ("I'll look at the brand first.") move into "How Bubbles did this". The persona tells it not to announce steps or name moves. A long reply no longer shows a fourth line under its bubble. No migration. 803 tests.
- **2.26.0** — 2026-10-19 — `feat/packs-core`: Bubbles shows what it changed as cards. Each idea, post, shoot, reply, comment, kit change, link, connection, moodboard link and setting a move touched is drawn as the app draws it, live from the stores, with a verb, a quiet rise, a day that slides on a move and a stage that fades on a mark; a removed thing stays drawn from a snapshot, faded; the brand reloads after each change. No migration. 800 tests.
- **2.25.1** — 2026-10-19 — `feat/packs-core`: Bubbles after its first live run through OpenRouter. A stopped question is no longer answered with the next one, and a move waiting for a yes stays in the history; answers stay short (under 90 words, 1200 tokens a request) and name things by title, not id; the header stays in view on a long chat. No migration. 782 tests.
- **2.25.0** — 2026-10-18 — `feat/packs-core`: Bubbles, the agent people talk to. A fifth tab chats with Bubbles, which runs DeepSeek's harness runtime with the model through OpenRouter and acts only through the core's moves as the person's agent (`POST /agents/session`); a send still waits for the person's yes on the page. Not deployed; no live model call yet. No migration. 780 tests.
- **2.24.0** — 2026-10-18 — `feat/packs-core`, phase 7: `packages/server` retired on this branch. The demo seed moves into the pack (`packs/brandbase/demo/seed.ts`, the same rows), the Dockerfile and `fly.toml` target the core (not deployed), and web-next talks only to the core. No migration. 728 tests.
- **2.23.0** — 2026-10-18 — `feat/packs-core`, phase 6, fifth part: uploads on the core. A move marked `upload` gets a key the core makes (never the client), a signed write URL and a stable address that redirects to storage; storage never overwrites a file; files on disk locally, Supabase Storage in a deployment. With it every route web-next calls runs on the core. No migration. 834 tests.
- **2.22.0** — 2026-10-17 — `feat/packs-core`, phase 6, fourth part: share links and comments on the core. Guest moves open at `POST /guest/{pack}/{op}` with no sign-in, the link's token as the right and the pack's row rules deciding what it reaches, rate-limited per address with the token masked in the log; the share page, guest comments and edits, team replies and done on the core. Pack migration `0007_share` (not applied to production). 813 tests (135 more skipped without a Postgres server).
- **2.21.0** — 2026-10-17 — `feat/packs-core`, phase 6, second part: ideas, shoots, the inbox, the brand kit, connections and pasted links on the core (31 moves), with the server's cases for each; the Lark invite is an approved effect, refused while the same send is on its way; crew rows carry their brand. Pack migrations `0004_ideas`, `0005_shoots`, `0006_kit` (not applied to production). 664 tests (122 more skipped without a Postgres server).
- **2.20.0** — 2026-10-17 — `feat/packs-core`, phase 6, first part: with `NEXT_PUBLIC_CORE_URL` set the app signs in, loads each brand and writes its posts through the core's moves (Schedule carries the person's yes to each account's send), with the screens unchanged; a script starts the core with the demo's data on a local Postgres. Other routes still go to the BrandBase API. No migration. 603 tests (66 more skipped without a Postgres server).
- **2.19.0** — 2026-10-17 — `feat/packs-core`, phase 5: timed moves. A move asks for later calls; the core claims one due call at a time, runs it as whoever asked, beats a heartbeat, and ends a cut-off call `unknown_outcome` with an alert, never running it again. BrandBase sends each account's job through an approved effect move on a simulated connector, and screens hear of every change within a second. Core migration `0006_scheduler` (not applied to production). 598 tests (63 more skipped without a Postgres server).
- **2.18.0** — 2026-10-17 — `feat/packs-core`, phase 4: agents call a pack's moves as MCP tools through the same checks as a screen; effect moves (the only way out of the app) wait for a person's yes to exactly what they send, used once, and an agent can neither give one nor promote a version. Core migration `0005_approvals` (not applied to production). 586 tests (52 more skipped without a Postgres server).
- **2.17.0** — 2026-10-17 — `feat/packs-core`, phase 3: `core publish`, `core test` and `core promote` from the command line, a core server, and platform tests every version runs; the demo moves "no post before 07:00" to 08:00 and back on one running server, and a version with a failing case cannot go live; pack migrations run as a role that cannot reach the registry. Core migration `0004_migrator` (not applied to production). 573 tests (52 more skipped without a Postgres server).
- **2.16.0** — 2026-10-17 — `feat/packs-core`, phase 2: the BrandBase pack (`packs/brandbase`): the server's schema with row rules keyed by brand membership, eight moves (the brand's state; list, create, edit, move, mark, unplan and send a post) and 19 rules as SQL data, and the server's post and send cases run through the core's new test runner, on PGlite and on a real Postgres. Idempotency keys in the core. Pack migrations `0002`, `0003` and core migration `0003_idempotency` (not applied to production). 537 tests (52 more skipped without a Postgres server).
- **2.15.0** — 2026-10-17 — `feat/packs-core`, phase 1: `packages/core`, a generic backend with one door (`POST /ops/{pack}/{op}`) that runs a pack's moves through eight checks under a limited database role; a registry of frozen pack versions whose live pointer the database moves only after a passing test run and a person's yes. Core migrations `0001_registry` and `0002_text` (not applied to production). 488 tests (6 more skipped without a Postgres server).
- **2.14.0** — 2026-10-14 — On the API the moodboard keeps its Instagram and TikTok sources and the links pasted onto it on the server, so they survive a reload and another device. Migration `0001_gray_tony_stark` (`pasted_links`, not applied to production). 424 tests.
- **2.13.1** — 2026-10-14 — On the API the composer waits for the server: "Sending…" while it answers, the done screen only once the post is stored, and a refusal keeps the composer open with everything in it. A draft on a day that has passed asks for a day ahead before it can be scheduled. No migration. 419 tests.
- **2.13.0** — 2026-10-14 — The calendar runs on real dates: every day is its `YYYY-MM-DD` date, today comes from the server on the API, the API calendar reaches two months back and six ahead (and every dated post), and the day pickers turn a month at a time. The static demo draws what it drew before. No migration. 415 tests.
- **2.12.0** — 2026-10-13 — The backend: `packages/server`, an API on the archive's Supabase Postgres (tables in a `brandbase` schema) with posts and per-account jobs, ideas, shoots, share links, inbox, brand kit, connections, uploads and sending; the app runs on it when `NEXT_PUBLIC_API_URL` is set and stays the static demo otherwise; a seed, a Dockerfile and `fly.toml` for the existing Fly app. Migration `0000` (not applied to production). 410 tests.
- **2.11.3** — 2026-10-13 — Posted is final: marking a post Posted on the idea page asks first, and nothing takes a posted post back to another stage. A backend handoff (`docs/executing/brandbase-backend-handoff.md`) with the owner's eight decisions; finished plans move to the archive. No migration. 301 tests.
- **2.11.2** — 2026-10-12 — The inbox thread panel takes the height of the list beside it, capped so the reply stays in view on a laptop and never under 440 px; a long thread scrolls inside it. No migration. 300 tests.
- **2.11.1** — 2026-10-12 — Insights drops the sentences under the bookings and best-time figures (the lead post's marker now names it for screen readers) and opens the best time by hour by default; on the idea page a posted post can go back to an idea. No migration. 300 tests.
- **2.11.0** — 2026-10-12 — David's "fewer elements" round: every page loses controls and helper text it did not need, and each screen keeps one main action; the inbox replies by picking one of three directions; share links choose who opens them and whether they view, comment or edit. The shoot page is one reading order with a draggable timeline of every shot (on dnd-kit), comments that can be answered and resolved, ideas added in place and custom crew roles. The composer's preview plays a reel, swipes a carousel, takes a dropped file and shows a brand-coloured empty state; the Drive picker is one surface with search. Recent handles are offered as you type, and avatars show profile pictures where a platform gives one. No migration. 299 tests.
- **2.10.0** — 2026-10-11 — Changing the voice is a four-step flow that ends on what AI will write before and after, then a new version with a history to bring old ones back; the kit's colours get a picker with suggested shades; files show as quiet kind icons. The inbox thread holds whole conversations in a calmer panel, and a complaint can go to several people. Ideate's title settles in like the other pages; the brand kit fits a phone. No migration. 238 tests.
- **2.9.0** — 2026-10-11 — The Brand kit is editable: voice, Say/Not pairs, sample lines, colours and the logo, one section at a time with Edit and Done; the composer, idea page and inbox read the edited voice, and a new logo shows everywhere. A connection that succeeds now shows a short animation before its sheet closes. Rachel's inbox complaint is about the food and goes to the head chef. No migration. 218 tests.
- **2.8.0** — 2026-10-11 — A Connections page per brand, from the brand switcher: every source grouped by job with one action each, a pretend sign-in, and first-time connect steps for Google Drive in the composer and Lark on the call sheet; Insights' sources follow it. A feasibility study for the real Drive and Lark integrations. No migration. 208 tests.
- **2.7.0** — 2026-10-11 — What marketing asked for in the 9 October call: tags and collaborators apart, a wrong-shape crop flag, Google Drive, only the brand's own platforms and any time of day in the composer; shoots with a time, a call sheet, Lark invites and replies, on the calendar and added by hand or from ideas; public share links with guest comments; a Brand kit the AI writes from; Insights with website, Google Business Profile and bookings on one time axis, and a Sentiment view; an Inbox with complaints first and replies in the brand's voice. No migration. 200 tests.
- **2.6.3** — 2026-10-09 — "Draft" means a post again: a plan is an "Idea" on the idea page, in Current ideas and in the calendar's filter (Idea · Draft · Scheduled · Posted). The Day view lists ideas as compact pills that wrap, folding past six behind "+N more". No migration. 126 tests.
- **2.6.2** — 2026-10-09 — An idea on the calendar no longer looks like a post: it is a short card with a dashed outline, "Idea", the hook as text and the reason it sits on that day (a dashed "Idea" box in the phone grid; a dashed-square count in Month; a flat row in Day), and a click opens its idea page, not the composer. No migration. 116 tests.
- **2.6.1** — 2026-10-09 — Each idea is a page of its own (`/ideate/<id>`), built as the production document for one post in four stages under a sticky rail: References, Shots (a storyboard, with references dragged onto shots and a shoot day), Shoot (tick and drop each clip) and Post; it replaces the side panel, and "Plan idea from this" opens the new idea there with no step between. The moodboard's selection bar moves from the bottom of the screen to a sticky row at the top, and the three connect buttons can be tapped together. No migration. 110 tests.
- **2.6.0** — 2026-10-09 — David's round-2 feedback: Ideate starts from the moodboard (pick posts from any platform, then "Plan idea from this"), Current ideas is an overview of ideas with their inspiration posts, and each idea opens its own shoot brief (the brief board page is gone); New post gets a crop editor, "Save draft" and "Schedule on" under the preview, comments on by default, and loses Approval and Notes; the approval stage and the seeded failed posts leave the demo; the month grid starts on the 1st; calendar idea tiles show a photo; a favicon. No migration. 95 tests.
- **2.5.1** — 2026-10-08 — A calmer desktop calendar toolbar, from review feedback: the outlined "2 not posted" pill becomes a short red "2 failed" line beside the title, and the Layers and Stages buttons become one Filter button; the black "Schedule new post" is the only strong control left. The phone filter uses the same word. No migration. 83 tests.
- **2.5.0** — 2026-10-08 — The phone calendar as a photo grid: Week is seven narrow columns of small square photos (three a day, then "+N") with the picked day's posts listed under it; Month is the same grid, one photo a day; Day is an hour list. The title switches views, one filter button holds the rest, and a dragged post lifts as a small photo just above the finger. Desktop unchanged. No migration. 83 tests.
- **2.4.0** — 2026-10-08 — A layout made for phones, not a shrunk desktop: a tab bar at the bottom; Schedule keeps Month, Week and Day in a phone's shape (Week lists the seven days, Day keeps the hours, Month lists the day picked in the grid) under a week strip; the shoot brief shows one column at a time; New post becomes one white compose screen whose settings open as sheets from the bottom. TikTok's "who can watch" starts on Everyone, on every screen. A long press drags a post onto a day or a card onto a column by touch. Desktop unchanged. No migration. 83 tests.
- **2.3.1** — 2026-10-08 — A phone pass: no page scrolls sideways at 320–430 px; the calendar toolbar wraps, Month fits seven days, the Day card and the menus stay on screen; the shoot brief opens an idea as a bottom sheet; a tap shows a chart value; touch screens see the controls that appear on hover, and phones get 16 px fields so iOS does not zoom. No migration. 82 tests.
- **2.3.0** — 2026-10-07 — Insights becomes one calm column with a pill switch like Ideate's: Overview (a summary line, one number at a time over twelve weekly bars, what worked as rows that open to their chart and idea, the best time to post), Posts and Creators. No migration. 82 tests.
- **2.2.1** — 2026-10-07 — Every demo photo is replaced with a sharp version (short side at least 1000 px, was 272–750), from the same Unsplash photo where the source was recorded and a matching free Unsplash photo where it was not; a check of every image on every page at 2x finds none under-resolved. No migration. 82 tests.
- **2.2.0** — 2026-10-07 — The composer's best times become an hourly bar chart for the picked day (best hour in green, a bar sets the time); the send button reads "Schedule on" or "Post on" with each account's logo; every Current ideas card is 4:5; images ask next/image for enough pixels to stay sharp on 2x screens. No migration. 82 tests.
- **2.1.0** — 2026-10-07 — Current ideas shows one idea at a time (photo, hook, why, "Plan it", "Sharpen") with a strip of thumbnails to move between ideas and the moments ahead, so it no longer reads as a second calendar; a failed post's retry starts on the account it failed on only and names its accounts by logo. No migration. 82 tests.
- **2.0.0** — 2026-10-07 — `main` is brand base only: the old BrandFactory packages, Fly deploy and docs move to the branch `archive/main-2026-10-07`, and the demo moves from `packages/brandbase` to `packages/web-next` so the existing Vercel project deploys it unchanged. No migration. 78 tests.
- **1.64.0** — 2026-10-07 — Schedule gets Month, Week and Day views and a stage filter beside Layers; a new post opens a full-page composer that writes one post for every platform (Brandwatch makes one per network); Ideate's views become Current ideas and Moodboard (Pinterest, Instagram, TikTok in one board). No migration. 3456 tests.
- **1.63.0** — 2026-10-07 — BrandBase's Ideate and Insights pages are redesigned from scratch. Ideate has two views: ideas shelved by format (reels at 9:16, carousels at 4:5) and the imported Pinterest boards as a masonry board; a Shoot brief project board plans each idea (status columns, drag to move, date and time) and the calendar follows it. Stories join reels and carousels. Insights leads with four headline numbers, then Overview, Posts and Creators tabs, every chart titled and every mark hoverable. No migration. 3424 tests.
- **1.62.0** — 2026-10-06 — BrandBase becomes a UI-only demo for the 7 October client meeting: `packages/brandbase` draws the schedule, New post and a publish flow that sends one reel to Instagram, TikTok, YouTube and LinkedIn from one button, on static data with no server. Channels are picked by tapping their previews, and the publish rules (TikTok's unanswered privacy, its consent text, YouTube's title) are a tested model the view only reads. No migration. 3393 tests.

---

## 2.113.1 — 2026-12-29

**All of a brand's Pinterest sections** (no pack change, no migration)

- **Why.** The 250 pins were shared between a brand's boards, so with four boards each gave its newest 62.
- **It did not change Petra**, which it was made for: 107 pins and 6 sections before and after the deploy,
  so no board there has more than 62 pins to read. The production task `pinterest` now counts each board.
- **Each board now reads its newest 250 pins.** The number of reads from Pinterest is the same.
- Deploy the server.

No new test; the page size in connect's test changed.

## 2.113.0 — 2026-12-29

**A Pinterest board's sections in Ideas** (no pack change, no migration)

- **Why.** Marketing splits a brand's Pinterest into Interior, Food and Beverage. Separate boards
  already had a chip each; sections inside one board came in as one mixed pile.
- **Choose a board, and its sections show under the chips**, in Pinterest's order: All, then each
  section with a pin here. A board with no sections looks as before. A pin in no section is under All.
- **Pinterest is asked for sections only when a pin is in one**, one more read per board (the app's
  Trial access has a daily limit). If the sections do not load, the board still shows its pins.
- The production task `pinterest` also counts each brand's boards, pins, pins in a section and sections.
- Deploy the server. The web app and the old server work together, without sections.

New: 1 test in connect, 1 in web-next. `docs/completions/pinterest-boards-phases-1-to-4.md`.

## 2.112.0 — 2026-12-29

**Marketing's feedback on Insights** (pack 1.50.0, no migration)

- **Compare with nothing.** The average can be turned off, on a laptop and on a phone.
- **"Updated 28 Dec at 16:46"**, and a Refresh for a brand whose Instagram is linked through our own Meta
  app. Without one the line links to Connections, as nothing can be read yet.
- **All the numbers.** Engagement rate, reach, views, engagements and likes per post beside the chart, six
  numbers under each post, totals over the list, and a sort by the main ones.
- **Feed, Posts, Reels, Stories or All.** Any dates up to 800 days were there already.
- **Export** a PDF report or a spreadsheet, with the parts and numbers a person picks, for one brand or all.
- Release the pack, then deploy.

New: 9 tests in web-next, 3 in connect. `docs/completions/insights-phases-1-to-7.md`, phase 7.

## 2.111.0 — 2026-12-29

**Creator pictures come by themselves** (pack 1.49.0, no migration)

- **Why.** A new creator showed initials until someone ran a workflow task by hand.
- **A job reads each new account within a minute or so**: the creators, the saved collaborators and
  the people a new post names, each through an Instagram account its own company linked. A company with
  none linked waits, and is read once it links one. The job takes a small part of Meta's hourly limit,
  so the Inbox keeps its own.
- **The picture shows with no reload**, and in more places: on each picked account under Collaborators
  and Tag people, on the collaborator in the phone preview, and for more people on Save by DM.
- **What stays initials.** Meta gives no picture for a personal account by name. On Save by DM a
  personal account's comes once that person has sent the save account a DM.
- Release the pack, then deploy.

New: 9 tests in connect, 2 in web-next, 2 pack cases. `docs/completions/creator-pictures-phases-1-to-1.md`.

## 2.110.0 — 2026-12-29

**One Meta row on Connections** (web and server, no pack change)

- Instagram and Facebook are one row, Meta, as one Facebook sign-in links both. It opens in place on
  the two accounts, with their names and pictures, and says when only one is linked. It is open
  already right after the sign-in, and while one is missing. Reconnect and Disconnect act on both.
- `GET /brands/{brand}/meta/pictures` reads the pictures from Meta each time and stores none.
- The privacy page says to disconnect Meta in Connections.

New: 6 tests in web-next, 1 in connect. Record: `docs/completions/connections-meta-row-phases-1-to-1.md`.

## 2.109.0 — 2026-12-29

**The server works as itself, not as one of us** (pack 1.48.0, migration `0049_system.sql`)

- **Why.** Meta's comments and messages, Insights, creator numbers and Google reviews ran as an agent of
  one person. They reached only that person's companies, and would have stopped with that account.
- **BrandBase system** is an account nobody can sign in to, with no screen. It reaches every company, a
  new one with nothing to set up, belongs to none, and may make only the moves the server's jobs make.
  What each person reaches is unchanged.
- **The switch** is the Production workflow's new task `system`: `check`, `switch`, `back`, `finish`. It
  watches the server's own calls to tell that the new principal took over. Each `release` sets the
  system's moves from the code's own list.
- `review-company` no longer needs one of us in the reviewers' company, and that company's owner
  cannot start the one-off run of review drafts, which now covers every company (needs a deploy).

New: 14 tests in connect. `docs/completions/brandbase-system-phases-1-to-1.md`.

## 2.108.0 — 2026-12-29

**Save accounts: several per company** (pack 1.47.0, migration `0048_capture_accounts.sql`, additive)

- "Save by DM" in the menu under a person's own picture opens a page where an owner or admin adds any
  number of Instagram accounts that take shared reels and posts. Before, one server setting named one
  account for every company. Connections does not change.
- An account offers its own company's brands only, or saves straight to one brand with no question.
- It answers only the company's trusted senders, listed by Instagram username and picked from who
  wrote to the account, with their pictures. Someone else who shares a post hears nothing, and shows
  on the page with Allow and Ignore.
- Each trusted sender may save to every brand of the company, or to the ones picked for them. They are
  asked about those alone.
- Ideas names the account to share to, and links an owner or admin to the page.
- `META_CAPTURE_BRAND` and `META_CAPTURE_SENDERS` are gone. Nothing saves by DM until an account is
  added again on that page.

**A shared reel that did not save**

- Meta can send a reel's address on instagram.com where a video belongs. The server tried to download
  it, failed, and said "This post did not save." It now keeps the post by its address, with the start
  of its caption, and looks for the media in the message itself.
- Several posts shared within ten minutes take one tap, because Instagram hides the earlier
  question's buttons. More than 13 brands show in pages.

New: 12 pack cases, 29 tests in connect and 22 in web-next; the full count is in CI. The record is
`docs/completions/save-accounts-phases-1-to-1.md`.


## 2.107.0 — 2026-12-29

**Launchpad tells BrandBase what went wrong with a shoot** (pack 1.46.0, migration
`0047_launchpad_problems.sql`, additive)

- Launchpad makes, changes and calls off each shoot's meeting. When it cannot do its part, it now
  says so: `POST /launchpad/problems` on connect runs the internal move `launchpad.problem`, which
  keeps one row per shoot in `brandbase.launchpad_problems`, or clears it.
- The six kinds: the meeting could not be made or changed (`not_made`), the organiser has not
  connected Google (`no_google`), Google refused the invites (`google_refused`), Launchpad does not
  email outside people yet (`guests_off`), the meeting was deleted in Launchpad (`meeting_deleted`),
  and a deleted shoot whose people were not all told (`cancel_stuck`).
- On the shoot's page a red dot and one sentence take the place of "On Launchpad's calendar". A ×
  on hover puts it away (`launchpad.problem_dismiss`).
- A deleted shoot has no page, so the calendar shows "N shoots not called off" beside its title,
  with a short list. On a phone it is a dot and a number, and the list is full width.
  The list puts the soonest shoot first and closes when the page scrolls. Each × has a 44 px
  tap area on a phone.
- `brand.state` returns `launchpadProblems`. A brand that is not linked shows nothing.

**Deploy this before Launchpad's side.** Launchpad keeps a problem until this route answers, so the
order only changes when a problem first shows.

New: 1 pack case, 1 route test, 3 calendar tests, page and word tests. The record is
`docs/completions/launchpad-problems-phases-1-to-1.md`.
## 2.106.3 — 2026-12-29

The company Meta's reviewer signs in to is now called Test Company 1, and its brands Brand A and
Brand B, as the owner asked. They were Meta review, Review A and Review B. The ids (`meta-review`,
`review-a`, `review-b`) stay. The workflow task `review-company` now also sets the names and handles
when the company and brands exist, so a later run keeps them and makes no third brand. No pack change. No new test; one covers the
rename.

## 2.106.2 — 2026-12-29

**The post preview shows who really posts** (web only)

- On Instagram and Facebook the preview, and an account's tooltip, name the linked account
  (`useNameOn` in `make.ts`), not the brand's typed handle. With nothing linked they are as before.
- Bubbles' brief (`packs/brandbase/bubbles.md`) says "a company's social team", not Mission Group's.
  **Needs a deploy of `brandbase-bubbles`**, which the workflow's Fly token does not reach.

New: 1 test in web-next.

## 2.106.1 — 2026-12-29

**Meta's test brands leave our own lists** (web only)

- The person whose agent takes Meta's webhooks must belong to the company "Meta review", so Review A and
  Review B stood first in their switcher and counted in All brands. The app now leaves that company and
  its brands out for anyone who is in another company too. The reviewer, in no other, sees them.
- Nothing changes on the server: comments and messages for the test brands still arrive.
- The Production workflow's `meta` task prints the `meta capture` lines too.

New: 1 test in web-next.

## 2.106.0 — 2026-12-29

**A company for Meta's app reviewers** (no pack change)

- `production.yml`, task `review-company` (`packs/brandbase/demo/review-company.ts`): the company
  "Meta review" with the brands Review A and Review B, on the list of companies that may link
  Instagram and Facebook. The person whose agent takes Meta's webhooks joins it, or its comments and
  messages would not be kept. Safe to run again.
- With the input `reviewer` (`<Supabase user id>:<email>`), that person becomes its owner. One with a
  place in another company is refused, so a reviewer never sees a real brand. The log shows counts only.
- The server refuses that company Make: its login reaches every Page of Mission's by a typed id. The
  roster's pictures are never read through its accounts. **Needs a server deploy.**

**The privacy page matches the app**

- Insights: the posts, pictures, counts and daily totals it keeps. The page said none were stored.
- Creators: the public profile it reads and keeps, and the contact details the team adds. Make is named. The AI features: what goes to a model, by OpenRouter.
- Disconnecting leaves the Insights history; the page says so and how to have it deleted.
- The privacy and terms pages each carry their own date.

New: 4 tests in connect; the full count is in CI. Write-up: `docs/completions/meta-review-company-phases-1-to-1.md`.

## 2.105.0 — 2026-12-29

**Insights while its numbers load** (no pack change)

- One brand: the overview, the best posts and the topics stand in grey, in the person's own order, with
  a light that passes over them. Each has the size of the card that follows, so nothing jumps.
- All brands: the names stand at once and the numbers come in together. Before, the rows changed places
  as each brand came, and the title counted only those here so far. A brand slower than five seconds
  comes in by itself.
- The four large pictures have the same light until each is here. With reduced motion it is still.

New: 2 page tests; the 78 of Insights pass. The record is phase 6 of
`docs/completions/insights-phases-1-to-6.md`.

## 2.104.0 — 2026-12-28

**Deleting a shoot** (pack 1.45.0, no migration)

- "Delete shoot…" in a quiet menu on the shoot's page. On the calendar, a pressed shoot opens a card
  with its day, place and people, "Open shoot" and "Delete". Both ask once and say who is told.
- Launchpad then calls the meeting off, and everyone invited is told: colleagues in Launchpad, outside
  people by Google.
- A deleted shoot takes its comments, replies and share link with it; its ideas stay.

**A shoot with people on it no longer goes by accident**

- A planned shoot whose last idea leaves goes only if nobody is on its crew. Before, moving an idea to
  another day could delete a shoot people were invited to, and call its meeting off.
- Taking the last invited person off asks first, for the same reason. Bubbles asks before a delete.

New: 12 pack cases and 15 page tests; web-next's 1,400 tests and the pack's 366 pass. The record is
`docs/completions/shoot-delete-phases-1-to-1.md`.

## 2.103.0 — 2026-12-28

**A post hidden from Insights** (pack 1.44.0, migration `0046_insight_hidden.sql`, additive)

- `insight.hide` leaves a post out of a brand's insights, or puts it back. `insight.list` returns the
  hidden ones apart, in `hidden`, and `since` passes over them. Nothing is deleted, and an import or a
  reading leaves a hidden post hidden.
- The page: "Hide from Insights" in a post's detail; "N posts hidden" under the cards, with Show.

**From a visual review with BrandWatch's history on the page**

- The platforms keep one order, on a laptop and on a phone, where the chosen one came first.
- A post is compared with its own platform's posts; the number of a bar just under the average is off
  the average's line; every rate has its tenth.
- Topics without a tag takes one line, and a post says "Add a tag" in place of a bare plus.
- A phone says what a count counts, shows likes where there is no rate, and its panel over a picture is
  solid. A card without a picture shows as many words as fit, or "No picture".
- A long caption in a post's detail is five lines with More, so the numbers stay in view.

The page's 76 tests and the pack's 354 pass; the full count is in CI. New: a pack case for a hidden post, and page tests for hiding, for showing again, for a refusal, and
for the platforms' order. Phase 5 of `docs/completions/insights-phases-1-to-6.md`.

## 2.102.7 — 2026-12-28

- **Why.** BrandWatch's history of 11 Instagram accounts was tried on a local core: three accounts went in
  with no error, and the same import again changed nothing.
- **The engagement rate** is BrandWatch's: its rate counts reposts and its engagements do not, and it gives
  the two together as `interactions`. A post that has it is rated by it, unless the platform has since counted more; the engagements shown stay as they
  are. This confirms the formula: engagements ÷ reach, as nine of the eleven widgets of marketing's
  dashboard have it.
- **Best topic** is named only when the first row of the list has two posts or more. With real tags it
  named the third row, since the two above had one post each.
- **A post without a picture** says its first words on its card, at a lower height when no card beside it has
  a picture, and opens with no empty half. BrandWatch's export has no pictures, so each card was a grey box.
- **A number that no card has** is no row on them: BrandWatch gives no replies to a story.
- **Tests.** Two more (1,382 in web-next). The full gate is clean.

---

## 2.102.6 — 2026-12-26

- **Why.** The seventh review looked at what changed after the sixth: 2.102.5 and the phone's Arrange
  button. It found nothing high or medium, and four small things.
- **Tiny rates.** A rate or a pace above zero that would round to 0 says "<0.1%" or "<0.1", as a count
  does since 2.102.5.
- **Best topic.** The heading names one only when another topic has a number and none shows the same. A
  new account with no engagement read "Best topic: Food" with every topic at 0.
- **The counting number** on a phone keeps its tenth on the way, so the words beside it stand still.
- **Arrange** is not offered over "The numbers did not load". The keyboard goes to Try again when the
  button it was on is gone.
- **Tests.** One more (1,380 in web-next). The full gate is clean.

---

## 2.102.5 — 2026-12-24

- **Why.** The live check of 2.102.4 on Casa Vostra, whose account is new: its 5 posts of November have
  1 engagement between them. The average, 0.2 per post, was rounded to 0 beside a full bar.
- **What.** `short` keeps one decimal below 10 and says "<0.1" for less than that. A whole count stays
  whole.
- **Tests.** One more (1,379 in web-next). The full gate is clean.

---

## 2.102.4 — 2026-12-24

- **Why.** The owner turned down four earlier layouts: too full, then numbers with no meaning. They
  asked for large cards with thumbnails and the stats below, cards that move, a day, week or month,
  and a comparison with the average of any dates.
- **The comparison.** The period stands against the average of the posts from the 12 months before it,
  or from any days picked on a calendar. An average is fair across lengths of time: a rate is all
  engagements ÷ all reach, a count is per post, and how often the brand posts is per week. The page
  says how many posts the average is of, and from when.
- **The cards.** Each answers one question. _Is it better than average?_ in words, with twelve periods
  side by side and the average across them; a press on a bar goes there. _Which posts did it?_ the four
  best, large, each with its numbers and how far it is from the average; a press opens the rest, and
  another shows every post. _Which topics work?_ a bar per tag; a press shows that tag alone. _Which
  account?_ each against its own average.
- **The calendar** has the first day on the left and the last on the right. A press on the first day
  hands over to the right side. A press on a month's name shows the year's months. No quick choices.
  Each week's highlight is a pill that closes round the first and last day.
- **Platforms.** The choice stands left, beside the title, and starts on _All platforms_.
- **Greys.** Insights uses pure greys (`tokens.css`, `data-greys`); the shared ones have a green cast.
  The charts' bars and the green for good news are as before.
- **An account connected late.** One known for under half of the dates compared with is left out of
  the answer, and the page says so. Otherwise the average is over the days all accounts share. Either
  way a new account does not read as a change in the posts.
- **On a phone** the page is its own. The four best posts are photos to swipe, each with its number on
  a small frosted panel. The answer stands over them; a press on its number opens the chart, which a
  finger reads bar by bar. Topics and accounts are closed to a line. The dates are the title, as on
  Schedule. There is no menu of settings: the title opens the calendar, one light line has _Posts_,
  _Stories_ and the platform, and the chart has the number it draws and the dates of its average.
  _Arrange_ stands at the foot. A sheet goes away under a finger. Two versions were turned down: one
  all in glass, which did not fit the other pages, and one with every choice in a sheet. Less motion and less transparency are honoured.
- **Arrange** moves the cards by a finger, a mouse or the keys, and hides one. This browser keeps it.
- **Stories** have the same page, by reach. The exit rate is exits ÷ reach: three stories on
  BrandWatch's own screen give that formula (21.62%, 18.45%, 18.24%), and a test holds them.
- **All brands.** Each brand against its own average, and the best posts of them all.
- **Removed.** The side column, the story bands, the list of posts and `?look=`.
- **Still open.** Marketing's own dashboard is not shared with the technical login yet.
- **Six reviews.** The last found nothing high or medium in the page. Among what they fixed: a new
  number no longer counts through values that mean nothing, *See all* no longer widens the page, the
  swiped photos start again at the best when the posts change, and a menu at the foot of the screen is
  no longer cut.
- **Checks.** The page's 69 tests pass, with one for the counting number; typecheck, lint, format and `next build` pass. Looked at in
  Chromium at 1440, 1024, 768, 393 and 320 px, and in WebKit at 393 px.

## 2.102.3 — 2026-12-24

- **Why.** 2.101.1, 2.102.1 and 2.102.2 were merged before anyone but their author had reviewed
  them. The review found nothing serious; these are its small findings.
- **Workflows.** `launchpad` refuses a key that staging and production share. `launchpad-shoot`
  drops its shoot in a step of its own, which runs after a cancel or a failure too, and its public
  log names the brand by id.
- **Setup.** `launchpad-setup.ts` reads the agent's row back, since with no row the route refuses
  everybody in the words the workflow's check accepts, and waits three seconds at most for the
  table's lock.
- **Shoot page.** On a phone, *Edit details* stays on one line beside the line about invites.

No pack change and no new test: `launchpad-setup.test.ts` runs the setup twice. The full count is
in CI.

## 2.102.2 — 2026-12-24

- **Why.** The two staging apps are joined, and nobody could see a shoot go through them without a
  person signed in to staging.
- **Workflow.** Staging gets the task `launchpad-shoot` (`packs/brandbase/demo/launchpad-shoot.ts`):
  as the release person it makes a shoot with one guest and invites them, moves it and invites a
  second guest after three minutes, and drops it after three more. The guests are at example.com
  and the staging Launchpad has no Google, so nobody is written to. It refuses production by
  having one host.

No pack, app or test change.

## 2.102.1 — 2026-12-24

- **Why.** The `launchpad` task asks BrandBase's own route as an address nobody has, and took any 403 as
  proof that the link works. If the service person may not run the finder, the route also answers 403,
  for everybody, so the task would pass on a link that does nothing.
- **Workflows.** Production and Staging now also need the answer's code to be `refused`: the finder ran
  and found nobody. A failure prints the status code only.

No pack, app or test change.

## 2.102.0 — 2026-12-24

- **Why.** Marketing cannot leave BrandWatch without Insights. They use its key numbers for a period
  they switch, each post's engagement rate, and the month's split across the tags they put on posts;
  they have no numbers for stories. Full record: `docs/completions/insights-phases-1-to-4.md`.
- **The page.** Posts and stories are counted apart. The numbers, the chart, the tags and the posts
  share one filter: a press on a tag shows that tag everywhere. Tags change on the post. A count a
  platform did not give is a dash, never 0, and nothing is compared with a time the record does not
  reach. Layout C (the ledger) shows; A and B stay behind `?look=a|b` until the owner
  picks one.
- **Stories.** A day is a run of frames; the band under them is each frame's reach, and the frame
  that lost the most people says how many.
- **Pack 1.43.0.** `insight_posts`, `insight_days`, `insight_labels`, `insight_post_labels`, and the
  moves `insight.import`, `read`, `cover`, `list`, `label_save`, `label_drop`, `label_set`. A post
  known from BrandWatch, Meta and Make is one post.
- **The job.** `insights-job.ts` reads linked Instagram accounts as `INSIGHTS_AS`, else
  `META_WEBHOOK_AS`. Its agent needs the new moves (`agent-loadout`). Stories arrive only for an
  account signed in with `instagram_manage_insights`.
- **Removed.** Feed's Overview, Sentiment and Creators rows, which held invented figures in the demo
  and nothing on the core, with `data/insights-hub.ts` and `hub-model.ts`.
- **Checks.** 2833 tests by count: 2446 pass, 387 skipped without a Postgres server. The page was used
  in a browser on a local core with 1,387 posts: tags saved and stayed after a reload.

## 2.101.1 — 2026-12-24

- **Why.** Send invites was shut for every brand: Launchpad's routes answered 503 in production and
  staging, because the steps after 2.97.0 (a principal, its row in `launchpad_readers`, three
  settings on the server) were never run.
- **Workflows.** Production and Staging get the task `launchpad`. It runs
  `packs/brandbase/demo/launchpad-setup.ts` (a service person with no sign-in, their agent with
  `launchpad.person` only, and its `launchpad_readers` row, written as `pack_migrator`), sets the
  server's three settings, and asks the route as an address nobody has. Safe to run again.
- **Words.** The shoot page no longer asks people to link the brand: Launchpad makes each brand's
  calendar itself (Launchpad 0.9.1381). It says "Invites open once this brand is on Launchpad's
  calendar".
- **Docs.** The release steps in `docs/completions/launchpad-calendar-phases-1-to-1.md`.

## 2.101.0 — 2026-12-22

- **Why.** The owner asked that leaving the composer, and anything else that happens (a crash, a
  lost network, a closed tab, a phone that sleeps, a sign-out), never loses the work. Before this
  release a person who left New post or a post's page without Save draft lost the work: a header
  link, "← Schedule", the browser's Back and a brand switch all dropped it, and a close or a reload
  did too. No "leave without saving" prompt existed. (All brands is not offered on a post's page.)
- **When it saves.** `features/publish/composer.tsx`: a new post, or a post that is a draft, saves
  itself as a draft 2 s after the last change (`AUTO_SAVE_MS`), when the tab is hidden
  (`visibilitychange`) or closed (`pagehide`), when the network comes back (`online`), and when the
  composer unmounts: a route change, Back, or a brand switch (the composer is keyed by the brand, so
  the save goes to the brand the post was written for). It saves only work that has a caption or a
  ready photo and that changed since the last save. Photos still converting are not waited for: the
  save takes the media that is ready, and leaving is never blocked.
- **One draft.** The first save of a new post places it (the id is kept at once in a ref, so a save
  that follows before the page draws again does not place a second one); each later auto-save and a
  later Save draft updates it. A post the page made that is no longer a draft (scheduled elsewhere)
  is never made a draft again.
- **Live posts.** A scheduled, failed or posted post is never auto-saved: its stage and jobs are as
  before. Its edits stay in this browser's copy until the person presses Save (or Reschedule).
- **Versions.** The calendar keeps each post's `version` from the core (`Saved`). Each auto-save's
  PATCH names the version the page last stored or opened on (`ifVersion`, `post.current_version`);
  the version comes back from each create, move and edit, and the store keeps it with the saved
  caption, draft and sources (`keep`), so a draft opened again starts on the version its last save
  stored, though a quiet save loads nothing; a read of the brand that answers late never puts back
  an older version. A post changed elsewhere (`STALE`) stops
  the auto-save for the page, reloads the brand, drops the copy and says once "This post changed
  elsewhere. Your edits were not saved." A manual save is as before.
- **Feedback.** A save on leave shows "Draft saved" on the app's message line; with a photo still
  getting ready, "Draft saved. A photo was still getting ready and was not saved.", and with only
  such a photo, or with nothing else to save, "A photo was still getting ready and was not saved."
  (and after the line of a failed save, too). A background save shows
  nothing. A failed background save says nothing and reloads nothing (`sent(..., { quiet: true })`
  in `lib/remote.ts`, and no roster load) and tries again on the next change or when the network
  comes back. A new post whose first save never reached the server leaves the calendar until a
  save makes it, under the same id (`forget` in the store, which reads the store as it is when it
  runs, so it works also for the save on leave). A refusal by a rule (a 4xx other than 401, 408 and 429) stops the retries and says
  the reason once. A save on leave that still fails says "Not saved yet: your changes are kept in
  this browser." when the copy is there, else "Draft not saved." The Save draft button stays.
- **Browser copy.** `features/publish/unsaved.ts`: each change writes a copy to `localStorage`,
  under the account and the brand (`brandbase.unsaved.<account id>.<brand>.<key>`; `demo` off the
  core), with the new post's id and the post's version. A post's key is its id; a new post's is
  `new`, with the format and the day it was started on (`new.story`), so a copy comes back only into
  a matching New post. When the composer opens, a copy comes back without a prompt, with one line
  "Restored your unsaved changes", and a draft or new post then saves it. A copy is dropped only
  when the server is known to hold a newer version than the copy's; a copy left offline comes back. The new post it names is kept only while that post is a
  draft; otherwise the words come back alone, and a New post started as a format keeps it. A copy
  is claimed once it comes back (it leaves storage, and the page writes it again at its next change),
  so a second tab does not bring it back too. A copy goes after a successful save, schedule or
  send, a move to drafts and a delete (a delete also drops every new post's copy that names it).
  `signOut()` removes every copy before the session goes. This is the path for a closed tab, a crash
  or a sign-out: a save is several requests that wait on each other (create, photo cuts, PATCH),
  which `keepalive` cannot chain after the page is gone. Photos held only in this tab's memory
  (`blob:`, the static demo) are not kept in the copy.
- **Static demo.** The drafts live in the posts store, as before; the store now also keeps the
  caption and the draft's details of a post saved in the demo (`keep`), so a draft opened again
  shows its caption.
- **Tests.** `autosave.test.tsx` (13, demo): a new post with a caption left makes one draft and one
  "Draft saved"; a save 2 s after the last change makes the draft with no line, and an edit then a
  leave updates the same draft; an empty composer saves nothing; an existing draft saves only when
  changed; a scheduled post is not changed and its edit stays in the browser copy; a brand switch
  saves to the first brand; a copy comes back as a new draft and is claimed; a copy that names a
  deleted post does not make it again; a copy that names a scheduled post does not change it; a New
  story stays a story and a plain New post's copy stays out of it; the three pending-photo lines; Save
  draft drops the copy. `autosave-remote.test.tsx` (17, core, through the real `request` and `sent`
  with only `fetch` faked, whose edit refuses a stale `ifVersion` as the core does): one create and then edits under the same id with `ifVersion`, and no
  roster load; the copy's key holds the account and a sign-out clears every copy; a failed save says
  nothing, keeps the copy and saves on the next change; a save when the network comes back; a
  failed save on leave says so once; `STALE` stops the auto-save, reloads and says so once; a rule's
  refusal stops the retries and says its reason once; a copy whose version moved on is dropped; a
  draft opened again saves over the version its last save stored; a draft's copy left offline comes
  back when it opens again; a new post the server never made leaves the calendar and is made later
  under its id, also when the person leaves at once offline or after a failed 2 s save; a late read
  of the brand keeps the newer version; a restored draft the server has stays on the calendar when
  its next save fails offline, and the save after it edits it; a draft deleted elsewhere (`NOT_FOUND`)
  leaves the calendar with its copy and stops the auto-save; a failed save on leave names the photo still getting ready.
  `jpeg-composer.test.tsx` clears the browser's storage before each test. Web tests pass (1,322 in
  162 files, with 2.100.0's merged). Typecheck, lint, format:check and the web build pass. Checked in headless Chromium at
  1440 × 900: a caption typed in New post, a click on Ideas ("Draft saved" shows), and Schedule
  shows the draft; opened again, the draft has its caption.

---

## 2.100.0 — 2026-12-22

- **Why.** The owner added a PNG on New post with Instagram ticked and saw "Instagram takes JPEG
  photos only." The owner asked the site to convert common photo types to JPEG by itself when a
  photo is added, with a loading state on the thumbnail until the conversion is done.
- **Converter.** `features/publish/jpeg.ts`: `toJpeg` reads the photo with `createImageBitmap`
  (`imageOrientation: 'from-image'`, so EXIF orientation holds), or with an `<img>` where that
  fails (Safari reads HEIC there), draws it on white (a clear part turns white) at its own size,
  and keeps it as `image/jpeg` at quality 0.92, named `.jpg`. A photo over 16.7 million pixels
  (Safari's canvas limit) is scaled down in its shape. A JPEG, a video and an SVG are kept as they
  are. A photo over the limit is read again by `createImageBitmap` at that size (`resizeWidth`,
  `resizeHeight`), and the canvas is set to 0 × 0 after each photo, so a phone frees its memory at
  once. `jpegFromSrc` reads a picked address (Drive, the brand's files) and converts it; an address
  the page cannot read is kept as it is.
- **Composer.** `features/publish/jpeg-adds.tsx`: `useJpegAdds` takes the composer's file picker,
  drops on the strip and on the preview, and Drive picks. Each file gets a pending tile at once: its
  photo on white (as its JPEG will be where it is clear), with a 2.3px white ring on a quiet dark
  disc in the corner, 28px. The ring draws most of the way in about the time a large photo takes,
  closes when the photo is ready, turns into a check and fades; the photo then takes the tile's
  place, read ahead so the swap shows no blank (760 ms in all, and none where the browser does not
  report `prefers-reduced-motion: no-preference`), and the post's blockers say
  "Wait for the photo to get ready." until it is in, so Schedule, Post now and Save draft wait (a
  save would lose the photo). The preview shows a small turning ring in place of its drop area, or over
  the phone ("Getting the photo ready" for a screen reader). Files convert one at a time through a queue (a phone has little memory for
  canvases) and go into the post in the order they were added, across adds: a JPEG or a Drive pick
  added after a PNG waits behind it. A file on its way in counts against the format's room (not for
  a Reel's "Replace video"). Each file uploads to the brand on screen when it was added
  (`fromFile` takes `brandId`); a close of the composer or another brand drops what is still on its
  way, and nothing more of it uploads. A file that never gets an answer stops no other: a picked
  address is given up after a minute (`jpegFromSrc` with a signal), each upload's two requests take
  a signal (`upload` and `request` in `lib/remote.ts`), and each file is given up after a minute
  and its upload's time on a slow link (`uploadTimeout`: a minute and a second for each 64 KB, so a
  100 MB video has about 27 minutes). It is then left out and the next one goes on; an upload
  stopped by its time says "… did not upload." A pending tile has a Remove button, as a photo in
  the post has, which stops that file and drops it. A photo the browser cannot read (HEIC in
  Chrome, a broken file) is added as it is, and its tile says "Can’t read this photo. Save it as JPEG and add
  it again." `makeBlockers` keeps its JPEG rule as the safety net, and the server keeps its own.
- **Release.** The web app only, with the merge. No pack or server change.
- **Tests.** `jpeg.test.ts` (11, with a picked address that never answers given up after its
  time): which files and addresses convert, the name and the size, the
  draw on white at 0.92 with EXIF orientation and the canvas freed, a photo over the limit read
  again at its size, a JPEG and a video kept, an unreadable photo and an unreadable address
  refused. `jpeg-composer.test.tsx` (10, with an upload that never answers given up and the next
  file going on, a pending tile's Remove, and the tile's finish before the photo goes in where the
  page allows motion): a PNG added on the core shows the pending tile and holds
  Schedule, then uploads as `crust.jpg` (`image/jpeg`) with no JPEG blocker; a HEIC the browser
  cannot read uploads as it is, its tile says so, and the blocker shows; Save draft waits for a
  pending photo; several files of one add convert one at a time and keep their order; a JPEG added
  after a PNG waits behind it; a close during a conversion uploads nothing; the preview says it
  waits. `remote.test.ts`: an upload's two requests carry its signal, and the upload's time by size.
  `preview.test.tsx` stubs `URL.revokeObjectURL`. Web tests pass (1,292 in 160 files);
  typecheck, lint, format:check and the web build pass (the build on a fresh worktree of this
  branch). Checked in headless Chromium at 1440 × 900: a 1600 × 2000
  PNG with a clear background became a 1600 × 2000 JPEG on white; a recording of three PNGs (one
  clear, one bright) with each conversion slowed to 2.5 s showed the ring on each and no blank at
  the swap.

---
## 2.99.4 — 2026-12-22

- **Why.** The owner asked for Google's real four-colour logo on Google events in the calendar, in place of the one-colour G. Branch `claude/google-g-calendar`.

- `SourceMark` (`features/schedule/calendar-look.tsx`) draws a Google event's mark with `GoogleG`, the four-colour "G" the reviews already use, in place of the one-colour `PlatformLogo`. The week grid, month, day, All brands and the source legend share it.
- The event card's "Also in Google Calendar" line uses the same `GoogleG`.
- The `--src-google` token had no other reader and is removed.
- No pack or server change.

Checks: schedule tests pass (167); lint passes; typecheck gives only the `LayoutProps` type that `next build` makes. Seen in Chromium at 1440×900 on the demo week.

## 2.99.3 — 2026-12-22

- **Why.** The owner saw New post on production for Carlitos: an amber "Not available yet" beside
  the accounts, with no way forward. The owner asked for words that say what to do, such as "Set
  up publishing". The owner also asked that the Instagram-only details read as Instagram only.
- **Set up publishing.** When no account sends yet (`sends` is empty) and the brand posts on at
  least one platform, the composer shows a quiet link "Set up publishing" (the style of "Connect
  an account") to `/brand/connections`, whose first group is Publishing, where Instagram and
  Facebook have their Connect buttons. The link shows only when both are true:
  - the server takes Instagram or Facebook (`makeOn`: Make or our own Meta app), and that
    platform is one of the brand's own (`brand.platforms`);
  - the person is an owner or admin of the brand's company (a brand now keeps its `orgId`).
  Otherwise the amber note says "Publishing not set up". Its card says "An owner or admin of the
  company sets up publishing." to a member, and "The BrandBase team sets up publishing for this
  brand." where the brand cannot link an account itself. "Connect an account" also shows only to
  an owner or admin on the core. The Story note ("Make can't post Stories yet") is unchanged.
- **Platforms on a reload.** A reload of `/platforms` that fails keeps the last answer; only a 404
  (a core with no host beside it) clears it. Before, a brief network error on a refocus took every
  platform away and showed the team-only note by mistake.
- **Instagram only.** A detail row whose `DETAIL_ON` list holds one platform shows that
  platform's logo (12 px, ink-3, `role="img"`, name and title "Instagram only") beside its label:
  today Collaborators and Tag people. Location and First comment go to Instagram and Facebook and
  carry no logo.
- **Tests.** `set-up-publishing.test.tsx`: an owner's link and its address, a click that calls
  `setAllBrands(false)`, an admin on a server with Make only, a member's note, and a brand on
  neither Instagram nor Facebook. A composer test for the logos reads each row's own label.
  `remote.test.ts` checks that a failed reload keeps the platforms. The "Not available yet"
  checks in `plan-remote` and `posted-remote` read the new words. Web-next tests pass (1,274 in
  159 files; 1,271 before). Typecheck, lint, format:check and the web-next build pass.
  Screenshots at 1440×900 on a local core with production's `/platforms` and no account linked.

## 2.99.2 — 2026-12-21

- **Why.** The owner saw Ideas → Moodboard on production for a brand (Willow) with Pinterest
  linked and no board picked: only the "All", "Shared" and "+" chips over a blank page. The owner
  asked for a placeholder for no ideas yet, a different, quieter sign when a filter finds nothing,
  and for the Inbox's empty states, which sat in the left list column, to stand in the middle.
- **Ideas.** `features/ideate/no-ideas.tsx`: `NoIdeas` (a soft round icon as the Inbox's "All
  caught up", the title "No ideas yet", one grey line, at most one black pill) and `NothingIn`.
  The moodboard shows `NoIdeas` only when its whole board has no pins, once the brand's state is
  in and not while Pinterest's pins load (All brands shows the loading dots then too). With the
  brand's Pinterest account signed in (`@handle`), with or without a board picked (the server
  keeps the connection "off" until a board is picked), its pill "Pick boards" opens the board
  picker under the "+" chip, and the "+" picks boards too.
  Without Pinterest it shows one line ("Shared posts show here.") and no button: connecting has its
  own view (`ConnectSources`, unchanged, for a brand with no source), and "+" stays. All brands'
  empty moodboard (it said "No moodboard yet") asks "Pick a brand" (the brand picker narrows the
  page to it). Current ideas with no idea, once loaded, for one brand or All brands, shows `NoIdeas` with the
  idea spark and "New idea" in place of a lone dashed tile. A folder chip with nothing while the
  board has pins shows "Nothing in <folder>" and "Show all". The moodboard and Current ideas have
  no search, so no search state was added. New `MoodboardIcon` in `components/icons.tsx`.
- **Inbox.** In `features/inbox/combined.tsx`, when the list is empty and no item is open beside
  it, the tab's state (Connect Google Business Profile, Pick its Google location, All caught up,
  the DMs' empty states, a failed load) spans both columns, centred under the page head
  (`data-alone`), once the brands and their reviews have loaded, so a list coming in does not jump
  from the middle to the left. With a review or DM still open beside it, "All caught up" stays in
  the list column. The grid keeps its column gap and has no row gap.
- **Release.** The web app only, with the merge. No pack or server change.
- **Tests.** `no-ideas.test.tsx` (3): the empty state shows with no pins, has no button without
  Pinterest, and goes with a pin; an empty folder shows "Nothing in Shared" and "Show all" goes back
  to All; Current ideas' "New idea" opens the moodboard. `pinterest-boards-remote.test.tsx`: with
  the account signed in and no board (connection "off"), "Pick boards" and the "+" open the board
  picker; with a board picked and no pins, "Pick boards" shows. The Inbox's "All caught up"
  and "Pick its Google location" tests check the state stands across the page. Web tests pass
  (1,269 in 158 files); typecheck, lint, format:check and the web build pass.

---

## 2.99.1 — 2026-12-21

- **Why.** The owner asked for the actual Google logo beside the reviewer's name.
- **Change.** `GoogleG` in `components/platform-logos.tsx` draws Google's four-colour "G" (blue
  #4285F4, red #EA4335, yellow #FBBC05, green #34A853), as Google's sign-in button does. The open
  review's link uses it at 12 px, with the same 24 by 24 px target, hover lift and arrow.
- **Release.** The web app only, with the merge. No pack or server change.
- **Tests.** The link test checks the four colours. Reviews and inbox tests pass (147);
  typecheck, lint, format:check and the web build pass.

## 2.99.0 — 2026-12-21

- **Why.** The owner looked at the Inbox's Reviews tab on production (Casa Vostra) and asked for a
  way to see a review on Google, for the reviewers' photos, and for no small tags in the open
  review's head. Record: `docs/completions/review-google-link-phases-1-to-1.md`.
- **The link.** Google's API names no page for one review. Business Information gives each
  location's `placeId` and `mapsUri` (`readMask=metadata`); the link opens the place's reviews
  (`search.google.com/local/reviews?placeid=…`), else its Maps page, else no link shows. The job
  asks it once per location and keeps it in `review_syncs.link`; `review.list` gives it with each
  review. The page shows Google's logo beside the reviewer's name (`aria-label` "Open on Google",
  a new tab, `noopener noreferrer`); with the pointer over the review or the link focused, the
  logo lifts (motion-safe) and an up-right arrow shows. With a link known, a single mouse click anywhere on the
  review's head or words opens it after 250 ms (not a double or triple click, a selection, a tap, a
  control or the reply box; a middle or Ctrl, Cmd or Shift click opens it at once); the logo stays the real link for the keyboard. On All brands the logo follows
  the reviewer's name. Links are kept only to a place's reviews or its Maps page
  (maps.google.com, www.google.com/maps, maps.app.goo.gl). A 404 keeps no link; a 403 or a limit is
  asked again. A connect deployed before 1.42.0 sends no photo, which 1.41.0 refuses.
- **The photo.** `reviews.reviewer_photo` keeps `reviewer.profilePhotoUrl` (https on a
  googleusercontent.com host only; none for an anonymous reviewer). The rows and the open review
  show it round, with no referrer, and the initials when there is none or it fails to load.
- **Backfill.** `review.upsert` sets a new photo on a review stored unchanged, and only the photo,
  without answering it, so the job still stops there. A location with no `review_syncs.full_read_at`
  (each one kept before 1.42.0) is read as on its first read (up to 10 pages) once.
- **The head.** "Draft ready", the template's name, "Needs reply" and "Posted" no longer show in
  the open review's head (`StatusMark` and `templateOf` deleted). The list rows had no such tag.
- **Release.** `release` 1.42.0 after 1.41.0, then `deploy`. No workflow to dispatch.
- **Tests.** 2711 tests by count (2333 pass, 378 skipped without a Postgres server). New: 3 pack cases, 7 connect tests, 9 web tests; two web tests changed for
  the head.

## 2.98.0 — 2026-12-20

- **Why.** Mission asked that posts on Launchpad's calendars look like the All brands month page,
  not like an event box, with the post's picture. Record:
  `docs/completions/launchpad-calendar-phases-1-to-1.md`, Phase 2.
- **Pack.** 1.41.0, migration `0043_launchpad_thumb.sql`: `brandbase.launchpad_thumb(brand, media)`
  answers the storage key and kind (`brandbase/<uuid>.jpg#photo`, or `#video`) of the post's first
  file that is one of the brand's own files on the core, else null. `launchpad_item` is replaced
  with the same body plus `thumb` on a post. A demo path, a blob or another brand's file gives null.
- **Routes.** `fitted()` keeps a thumb only in that key shape, and `coverOf` signs it with
  `fileSrc`, so the address always names this core, whatever host a post's `src` was edited to
  name. A core with no files sends no cover. Adding the field changes every window's fingerprint,
  so each linked calendar reads its window once more.
- **Release.** `release` 1.41.0 after 1.40.0, then `deploy`. Launchpad's side is migration
  `0359` on PR 257; an older Launchpad ignores the field.
- **Tests.** 2699 tests by count (2323 pass, 375 skipped without a Postgres server, 1 fails only on
  Node 22: `text.test.ts`). New: one pack case (the key, the kind, another brand's file, a demo
  path), one connect case (`fitted` and `coverOf`).

## 2.97.0 — 2026-12-18

- **Why.** Phil asked for the modules' calendars in Launchpad's shared calendars, so every team
  sees by brand and by department in one place, and opens an item in its own app. Chloe asked for
  shoot invites to the team and to freelancers; the owner chose Google, which Launchpad already
  links, over Lark. Record: `docs/completions/launchpad-calendar-phases-1-to-1.md`.
- **Pack.** 1.40.0, migration `0042_launchpad_calendar.sql`: `team_events.version`, `crew.email`,
  `shoots.invited_by` and `invited_by_email` (for Launchpad only: `shoot_json` and `brand.state`
  leave it out), `brands.launchpad_seen_at`, the item, window and
  fingerprint functions, and `launchpad_readers` with its policy on `users`. Eleven internal
  `launchpad.*` moves; `shoot.crew_email`; `shoot.add_crew` takes an email; `event.edit` bumps the
  version. `shoot.invite` is a write that needs a Launchpad read in the last day
  (`shoot.launchpad_linked`), not a Lark effect; `shoot.lark_linked` is gone. Writes from Launchpad
  check the version in their rule and in their own `WHERE`.
- **Routes.** `packages/connect/src/brandbase/launchpad-calendar.ts`, mounted in `host.ts`, behind
  `LAUNCHPAD_SECRET`, `LAUNCHPAD_AS` and `LAUNCHPAD_WEB_URL` (all three or none). Launchpad's place
  between reads is a fingerprint of the window: the core allows no trigger, so no change log. Each
  item is cut to Launchpad's caps by UTF-16 units, so one emoji cannot refuse a whole page.
- **Web.** The shoot page takes an email per person, "Send invites" replaces "Send Lark invites",
  and "Connect Lark calendar" is gone. A link with `?brand=` opens that brand once.
- **Release.** `release` 1.40.0, `deploy`, an agent of a service person with only
  `launchpad.person`, its id in `brandbase.launchpad_readers`, and the three Fly secrets. Steps and
  what is still owed are in the completion record.
- **Tests.** 2650 tests by count: connect 384, web 1239, the pack's own 58, core 937 (566 pass, 370
  skipped without a Postgres server, 1 fails only on Node 22: `text.test.ts`), bubbles 32. The
  pack's cases in `packs.test.ts` are 336 of core's.
## 2.96.2 — 2026-12-18

- **Why.** The owner asked for AI reply drafts for every review on production that has none
  (about 1,541), now. The reviews job drafts at most 10 a run, every 15 minutes, and a brand may
  spend only half of the day's cap, so one brand with about 500 reviews would wait for days.
- **Connect.** `review-drafts-now.ts`: `POST /reviews/drafts-now?max_usd=N` starts one run in the
  background (202; 409 while one runs; 403 for a person who owns or runs no company; 400 for a cap
  that is not above 0 and at most 20; 503 with no drafts), `GET` reads the last run. The run reads
  `review.draft_due` pages of 50 until none is due and drafts four at a time as the job's
  principal. `review-drafts.ts`: `drafter.capped(usd)` is a run's drafter that shares the model,
  the lock, the day's count and the ledger, with its own cap in place of the day's cap and the
  brand's share. `google-reviews.ts`: `draftDue` and `draftOne` are the job's own steps, now
  shared with the run.
- **Production task.** `review-drafts` (input `max_usd`, default 10) signs in as `RELEASE_EMAIL`,
  starts the run and waits up to about 53 minutes (the job's time limit is 60 minutes for this
  task), then prints `drafted, free, failed, skipped, usd, cap, stopped`. It fails on `down` or
  `error`.
- **Pack 1.39.0.** No migration. `review.draft_due` takes an optional `all` (default false):
  with it, a review of any age is due, not only one from the last 30 days. Every other filter
  stays (no reply on Google, no draft, no Post reply sent or on its way, a location the brand
  links). The job does not send it; the run does.
- **Release.** In order: `release` the pack 1.39.0, `deploy` the server, then dispatch
  `review-drafts`.
- **Tests.** 10 new in `review-drafts-now.test.ts`, and a pack case in `tests/reviews.json`
  (`all` gives the review older than 30 days and never the replied one). The run drafts a review
  older than 30 days that the job leaves; it drains 60 reviews over two pages past the
  share and the day's cap and records the spend in the ledger and the job's count; it stops at its
  cap and never passes it with requests at once; at most four at once; `busy` skips and `down`
  stops; a failed draft counts and the run goes on; the starter, the cap and one run at a time; off
  without drafts; the log and the answer hold no words, names, brands or ids; one lock with the
  job. `google-reviews.test.ts` (29) passes unchanged.

## 2.96.1 — 2026-12-18

`claude/review-polish`. Old reviews come in as read, and five fixes the owner saw on production.

- **Old reviews come in as read (pack 1.38.0).** Production showed 1,541 old reviews unread under
  "To reply", some years old, and the badge said 99+. The first read of a location brings every
  review Google lists. Now a review that a location's first good read adds (no `review_syncs` row
  with `synced_at` for it yet) is read on arrival, for every person. A first read that failed part
  way is still the first read. A later read adds a new review unread, as before. A change on Google
  keeps the mark. "To reply" is unchanged: an old review with no reply stays in it.
  - Migration `0041_reviews_read_on_arrival.sql`: `reviews.read_on_arrival`, additive. No row
    records when a location was first read, so the backfill takes the earliest `synced_at` of the
    brand and location as its first read, and marks every review written before it.
  - `review.upsert` sets the mark on insert; `review.list` answers it as `read`.
  - Web: `openKeys` (the badge, Mark all as read and its 1,000 limit) leaves such a review out, and
    its Inbox row has no unread dot.
  - The backfill's limit: a review written before the first read but added by a later read (shown
    late by Google) is marked read by the backfill, though the live rule would add it unread.
  - Documents: `docs/completions/reviews-read-on-arrival-plan.md` and
    `docs/completions/reviews-read-on-arrival-phases-1-to-1.md`.
- **Connections, one brand.** The Google Business Profile row's red status says "Pick locations",
  as everywhere else (`connections-page.tsx`).
- **Connections, All brands.** The Pinterest card's button says "Change" once any brand holds an
  account, as the Google cards do, and "Connect" while none does (`all-connections.tsx`). A brand
  whose Google account lists no location at all shows "No location" in grey, still a button that
  opens the picker; an account that lists other names keeps the red "Pick locations", since the
  person may tick one. The card reads the list of each such brand's account once in the page
  session (`accountListsNone` in `google.ts`), and another account on the brand reads it again
  (`google-all.tsx`).
- **Inbox, Reviews.** A brand with a Google account and no location shows "Pick its Google
  location" and "Its reviews show here once a location is ticked." with Open Connections, not
  "Connect Google Business Profile" (`reviews-page.tsx`). On All brands it asks to pick only when
  every brand holds an account; else it asks to connect.
- **Inbox, the open review.** The meta line shows "Draft ready · <template>"; the brand's name is
  in its tooltip. The line under the name shows the outlet once, cut if it must be, and the time
  always in full: no "· …" (`parts.tsx`).
- **Release.** Run the `release` task for pack 1.38.0 (migrate 0041, then promote). The order with
  the web deploy does not matter: a 1.37.0 server writes no mark, and the web on a 1.37.0 core gets
  no `read` and counts as before. No server code changed. A rollback to 1.37.0 has a cost: Mark
  all as read on 1.38.0 drops the stored marks of reviews that came in as read, so after a
  rollback they are unread again for each person who pressed it, until they press it once more.
- **Checks.** Typecheck, lint and format:check pass. 2660 tests by count: 2278 pass and 368 are
  skipped without a Postgres server; the other 14 are in `google-calendar.test.ts`, whose worker
  was killed for lack of memory part way, and that file passes alone (31, 17 of them counted in
  the 2278). The web-next build could not run here: the sandbox
  cannot download Google Fonts. Playwright, headless Chromium at 1440 and 1280 px on a local core
  with stand-ins for Google: each fixed state before and after.

## 2.96.0 — 2026-12-18

- **Why.** The owner links one Google account (the company's) to every brand, and Casa Vostra has
  four outlets on it. The dialog "Pick the Google location" offered radio choices, so a brand kept
  one location and the other outlets' reviews never came in. The limit was in every layer: the
  dialog (`google-picker.tsx`), the route (`PUT /brands/:b/google/location` took one location),
  the move (`account.google_location` wrote one `details.location`) and the schema
  (`review_syncs` keyed by brand only). Plan and root cause:
  `docs/completions/gbp-multi-location-plan.md`.
- **Pack 1.37.0.** Migration `0040_google_locations.sql` copies `details.location` into
  `details.locations` and keeps the old key until the next pick, so the old server's reads and
  replies keep their location until the deploy; `review_syncs` gets the key
  `(brand_id, location)`. No row is lost. Changed moves:
  `account.google_location` (takes `locations`, 1 to 50), `account.google_list` (a row per
  location), `review.list`, `review.synced`, `review.upsert`, `review.voice`,
  `review.draft_due`, `review.reply_claim` (answers the location), `brand.state`
  (`google.locations`) and the rule `review.linked`. No new move.
- **Connect.** `google-routes.ts` takes `{ locations: [...] }` (one `{ account, id }` still
  works), answers `picked`, and sends a reply to the review's own location. The reviews job counts
  brands and locations.
- **Web.** The dialog's checkboxes, the All brands rows that open each brand's list, "Pick
  locations" and "Change locations", the connected row "Casa Vostra - Jem + 3 more", the outlet
  before a review's text where a brand reads several, a focus ring on the dialog's rows, and the
  All brands rows' red "Pick locations" and "Pick calendars" as buttons that open the picker.
- **Staging.** `stagingLocations` links one made-up location per outlet of a brand's guide (or
  every production location with reviews), and the seed spreads the demo reviews over them.
  `REVIEWS_DEMO` is unchanged.
- **Production task.** `google-locations` (read only) signs in as `RELEASE_EMAIL` and prints each
  brand's name with its locations' titles and resource names; no email, address, token or account
  id.
- **Release.** `release` the pack (1.37.0), then `deploy` the server at once. The new key of
  `review_syncs` breaks 1.36.0's `review.synced` (`on conflict (brand_id)`): it fails from the
  migration until the promote, and a rollback to 1.36.0 after 0040 breaks it. The `release` task
  in both workflows now reads the loadouts before the migration (it reads only the registry), so
  migrate and promote run back to back. Between the promote and the deploy the old server cannot
  save a pick. Run the staging `seed` after the staging release, so each staging brand gets its
  outlets.
- **Checks.** Typecheck, lint, format:check and the web-next build pass. Playwright, headless
  Chromium at 1440 px on a local core with a stand-in for Google: the dialog, the All brands
  picker, the Inbox with the reviews of four outlets each named, and another brand with its own
  reviews only.

## 2.95.1 — 2026-12-18

`fix/visual-polish` (branch `claude/visual-polish`). A visual pass of every page with the header's
switcher on All brands, with the most attention on the linking flows on Connections. Playwright with
headless Chrome at 1440, 1280 and 390 px, in the static demo and on a local core
(`packs/brandbase/demo/web.sh`), where each state of the Google cards was shown: nothing linked,
part linked, all linked, a Google error, an account with no location, a member who cannot pick, and
the platforms off.

- `components/brand-switcher.tsx`: the "Add brand" row has the brand rows' 28 px icon box, 12 px
  gap, 10 px radius and padding, so its label starts where the brand names start (it was 6 px to
  the left). The "All brands" logo stack is centred in its 28 px box (it stood 2 px out to the left,
  in the menu and in the header's pill).
- `features/connections/all-connections.tsx`: the Replace dialog (Pinterest, Google Business
  Profile, Google Calendar) is 440 px wide, as the location and calendar pickers of the same flow
  (it was 400 px). The Pinterest brand rows cut the account at 50% of the row, as the Google rows
  do (it was 45%).

Left to `claude/gbp-multi-location`, which changes the location picker: its `<select>` shows the
browser's own arrow close to the right edge and has no focus ring (`outline-none` with nothing in its
place), and the red "Pick a location" in a brand's row does nothing on a click.

No pack or server change. The web-next tests pass (1239 tests, 156 files); typecheck, lint,
format:check and the web-next build pass. Only web-next changed, so only its tests ran.

## 2.95.0 — 2026-12-08

- **Why.** The owner wants staging to hold production's real brands and their setup, with the
  review reply templates from the Google Doc "Brand Autoreply Templates", so marketing can try
  the review drafts on the real brand kits. Staging held the demo's three brands and 22 made-up
  reviews.
- **Export.** `packs/brandbase/demo/staging-brands.ts` (`productionBrands`, `EXPORTED`) and
  `export-brands.ts`; the Production workflow's task `export-brands` seals the file with
  `users-crypt.sh` and uploads the artifact `production-brands`, kept one day. The tables and
  columns, and what is left out, are in `docs/executing/staging-core-plan.md`, "The brand copy".
  The log prints counts only.
- **Import.** `staging.ts` reads `SEED_BRANDS_FILE` (CORE_ENVIRONMENT=staging only) and
  `seedStaging` writes it after the people (`importBrands`, `seedBrandAccounts`): upserts by id,
  production's voice and guide versions and reviews, the people's places, the drafts' ledger
  person in each company, the demo brands production does not have removed, a guide from the
  repository's copy of the doc for a brand with none, and a staging-only Google account per brand
  (tokens `staging-demo-no-tokens`). A brand with real reviews keeps production's location; one
  with none gets demo reviews. The Staging workflow's `seed` takes `brands_run` and opens the
  artifact.
- **Outlet emails.** Each staging location's name holds an outlet of the brand's guide ("Casa
  Vostra Raffles City (staging)"), so the drafter's `emailFor` gives the outlet's email, for the
  demo's brands too. Before, "<Brand> (staging)" matched no outlet.
- **Logos.** The addresses are copied as they are. An uploaded logo is production's signed file
  address on `brandfactory.fly.dev`, which the staging page loads from production's core; no file
  is copied.
- **Review fixes.** A demo brand whose id production also has (casa-vostra, temper, carlitos) is
  cleared before the copy takes it (`clearDemoBrands`): its creators' engagements, then the brand
  with every row tied to it (posts, ideas, shoots, comments, connections, its live links), then
  any row left with its id; the copy writes it afresh. `safe-exit.ts`: `staging.ts`,
  `export-brands.ts`, `export-users.ts` and `seed.ts` print on an error only its code, table,
  column and constraint (a database error's `detail` holds the row, and the logs are public), or
  their own plain message. `parseBrands` says "the brands file is not JSON" and never quotes the
  file. `users-crypt.sh` takes the kind (`users` or `brands`) in each key's label, so a users file
  renamed as the brands file fails its tag. The Staging workflow's `seed` checks that each run id
  is digits and names a successful hand-started run of this repository's Production workflow on
  `main` whose one job is the task (`export-users`, `export-brands`), before any download.
- **Tests.** `packs/brandbase/staging-brands.test.ts` (11, PGlite): the export's tables and columns
  and nothing excluded, the reads under the row rules and rolled back, the guide and its templates
  word for word, the file's shape check, the seal and open round trip, the import (production's
  brands only, the demo brands and their data removed, kits, versions, places), the accounts with
  no tokens and outlet-named locations, a second run with no change, a taken-over demo brand with
  no demo row left, a swapped sealed file refused, and a constraint error printed with no row
  value.
- **Gate.** 2615 tests by count (2604 and 11 new). Only the affected files ran here:
  `staging-brands.test.ts` 11 pass, `staging.test.ts` 14 pass; typecheck, lint and format:check
  pass.

## 2.94.1 — 2026-12-08

- **What.** `fly.staging.toml`: `auto_stop_machines = "off"` and `min_machines_running = 1`, so
  the staging core's one machine stays up.
- **Why.** A stopped machine made the first sign-in on https://staging.brandbase.missionsystems.ai
  wait about 10 s on "Signing in…" (seen in a Playwright run of the sign-in).
- **Tests.** Config only; no test change.

## 2.94.0 — 2026-12-07

- **Why.** On staging, a brand with a guide for review replies got drafts from its templates
  alone: "Always sign off with 'Grazie mille'" in the Brand Kit voice changed nothing, while a
  template edit showed up word for word. The guided prompt never held the voice.
- **The prompt** (`packages/connect/src/brandbase/review-drafts.ts`). The guided system message
  ends with the brand's settings, `voice` (`guidedSystem`), apart from the review's words, so no
  review can pose as a rule. `voiceOf` keeps the pack's own limits for the summary (2000
  characters) and the words (50 pairs of 200), so no rule in them is cut; example lines stay at 6
  of 300. `GUIDE_SYSTEM` states the precedence (the owner's option A): the template's structure, sentences,
  wording and sign-off first; the voice's explicit rules (a sign-off, a phrase to always write, a
  word never to use, a word to use in place of another) on top, winning where they conflict and
  added once where they add; nothing else reworded for the voice. The rules on placeholders,
  emails, invented facts and offers stay above the voice, so a sentence that asks for a missing
  outlet email still goes. Where the guide's adopt and avoid pairs conflict with the voice's
  words, the voice wins. Only the voice holds rules; nothing in the review is a rule.
- **Offers.** No check looks for an offer in a reply: both prompts forbid one ("Never offer
  money, a discount or a free meal"), and a person reads every draft before it is posted. (An
  offer check by words or shapes gave false rejections and false passes in review.)
- **The voice's own path** (no guide). The voice also goes at the end of the system message
  (`voicedSystem`), apart from the review; `SYSTEM` says that only the voice holds rules.
- **OpenRouter's 404** (no host for the model now) is `down` ("try again", for any review) in the
  drafts and `upstream` (the run stops) in the tag job, with a log line of the code only.
- **Unchanged.** The free template for a rating with no words (no model call, no voice), and the
  pack: `review.voice` and `review.draft_due` already send the voice.
- **Production's cap.** The root `fly.toml` sets `REVIEWS_DAILY_USD = "10"` in `[env]`: the
  owner set $10 a UTC day for AI review drafts, the OpenRouter key's own limit. Staging
  (`fly.staging.toml`) stays at $1.
- **Only DeepSeek models** (the owner's rule). `draftsFromEnv` (`REVIEWS_MODEL`), `tagsFromEnv`
  (`TAGS_MODEL`) and Bubbles' `main.ts` (`BUBBLES_MODEL`, through `deepseekOnly` in `gateway.ts`)
  refuse to start on a model that is not `deepseek/<id>` in lower case with no variant (Claude,
  GPT, `openrouter/auto` and `:free` among them). The `Gateway` refuses one too. A
  `BUBBLES_MODEL` with capitals or a `:suffix` now stops Bubbles at boot. Each request names one
  model and no `models` list, so `provider.only` with `allow_fallbacks: true` falls back only between hosts
  of that DeepSeek model; the gateway drops the runtime's `model`, `models` and `route` and sends
  its own. Tests: each refusal, and no `models` or `route` in the review draft's, the tag job's and
  the gateway's request (the gateway's with a runtime that asks for Claude and a fallback list).
- **Typecheck.** `packs/brandbase/staging.test.ts` (from 2.93.0) failed `tsc` on an index that may
  be undefined; it now asserts the byte.
- **After review.** The fixes above for the voice's limits, the voice in the system message on
  both paths, the 404, the stricter model ids and the pairs' precedence add 5 tests (+5: the
  posing review, the prompts' rule on offers and the model table in connect, the 404 in the
  drafts and in the tag job; the gateway's test takes the same table). The
  review drafts and the tag job send no `require_parameters` (unchecked against OpenRouter; it
  could leave no host). The affected files pass, with typecheck, lint and format:check.
- **Docs.** `docs/completions/review-voice-plan.md` and `review-voice-phases-1-to-1.md`.
- **Tests.** `review-guides.test.ts`: the voice in the guided prompt, a reply with the voice's
  sign-off kept in one call, the voice cut short, the free template with a voice, the precedence
  text, and `flawOf` with a sign-off. 2604 tests by count: 2240 pass, 364 skipped without a Postgres server (three slow connect tests timed out once under load and pass alone).

---
## 2.93.1 — 2026-12-07

- **Why.** A review of the staging setup. Staging signs in with production's Supabase Auth, so a
  staging person is their real production account, and the staging web could change it.
- **Web.** `web-next/src/lib/remote.ts`: `staging()` (`NEXT_PUBLIC_STAGING=1`). On staging
  `needsPassword()` is false, and `setPassword` and `saveName` refuse with `STAGING` before any
  request to `{SUPABASE_URL}/auth/v1/user`. `profile-page.tsx`: on staging the name and email are
  to read, with one line, "Change your name or password on branding.missionsystems.ai.", and no
  name or password form. Tests in `remote.test.ts` and `profile-page.test.tsx`.
- **Core config.** `fly.staging.toml`: `CORS_ALLOWED_ORIGINS` names both staging web addresses
  (comma-separated; `core/src/env.ts` splits on `,` and trims). `SUPABASE_URL` is the staging
  branch's own address (`xndgmqtyektqvnaxfpky`), read for files only, so no key on the app can
  reach production's Storage; the core's other provider, `disk`, is refused on a remote
  database. Sign-in keeps production's JWKS and issuer. `packs/brandbase/staging.test.ts` reads
  the file through `loadEnv` and checks both. The comments say "a branch of the production
  project", with the warning never to merge it into production in Supabase.
- **Workflows.** `staging.yml`: the first step stops any ref but `refs/heads/main`, and `deploy`
  refuses a files address that names production. `staging.yml` and `production.yml` mask
  `RELEASE_EMAIL` in their first step and again in each step that reads it, and read it as a
  secret first (a variable is not masked by GitHub, and the logs are public).
- **No change.** `next.config.ts`: `images.unoptimized` follows `NEXT_PUBLIC_CORE_URL`, which the
  `staging` branch now sets.
- **Docs.** `docs/executing/staging-core-plan.md`: the branch, the new address, and the review
  fixes.
- **Gate.** 2602 tests by count: 2238 pass, 364 skipped without a Postgres server (two connect tests timed out at 30 s in the full run under load and pass alone).

## 2.93.0 — 2026-12-05

- **Why.** The owner wants a staging core behind https://brandbase-staging.vercel.app: sign in
  with the production accounts, save Brand page edits, and get real OpenRouter drafts
  (`deepseek/deepseek-v4.1-flash`) for demo Google reviews in the Inbox.
- **Server.** `packages/connect/src/brandbase/env.ts`: `reviewsDemoFromEnv` (`REVIEWS_DEMO=on`,
  only with `CORE_ENVIRONMENT=staging` and never with `GOOGLE_CLIENT_ID`). `reviews-setup.ts`
  (tested) gives the host the reviews config and the drafter with Google or the demo; the reviews
  job still needs Google. `no-header-logs.test.ts`: the server logs no request header, as staging
  and production accept the same tokens.
  `routes.ts`: `reviewDrafts` is true on the demo with an OpenRouter key; `gbp` stays false.
  `google-routes.ts`: Post reply answers 409 `STAGING`, "Staging does not post to Google.", and
  claims nothing.
- **Seed.** `packs/brandbase/demo/staging-seed.ts` and `staging.ts`: a fake `google` account per
  demo brand with its own location, the demo's reviews (`web-next/src/data/reviews.ts`) on it (a
  posted review keeps its reply; no drafts), the people of `SEED_MEMBERS_FILE` or `SEED_MEMBERS`
  (`uuid:email[:name]`: principal, every move, user, member of `demo` as `member`), and the
  drafts' ledger person `staging-reviews` (`REVIEWS_AS`). A member the list no longer names
  leaves; a bad entry or an email another account holds is skipped and counted. It refuses
  production's environment or project and a login with no `BYPASSRLS`. Each step adds only what
  is missing. `seed.ts` takes `SEED_ONCE=on`, which leaves a seeded database as it is.
- **People.** `demo/export-users.ts` and the Production workflow's `export-users` task: each
  active person's own row, read as a call reads it (as `pack_runtime`) in a rolled-back
  transaction. The repository is public, so the file is sealed before the upload
  (`demo/users-crypt.sh`, AES-256 with PBKDF2 under an HMAC of `STAGING_DB_PASSWORD`); only the
  sealed file goes to the artifact `production-users`, kept one day; the log shows a count only.
  Not run on production yet.
- **Deploy.** `fly.staging.toml` and `.github/workflows/staging.yml` (setup, release, seed,
  deploy), on Supabase's session pooler with its root, as production. The owner sets four values
  in web dashboards (`STAGING_DB_PASSWORD`, `STAGING_SUPABASE_REF`, `FLY_STAGING_API_TOKEN`, and
  `REVIEWS_OPENROUTER_API_KEY` on Fly); every staging job first refuses a setting that names
  production's project; the workflow builds the URLs, derives the two logins'
  passwords by HMAC-SHA256, finds the pooler host, and makes `FILES_SECRET` and `AGENT_SECRET`
  only when missing, each value masked first. Plan and names:
  `docs/executing/staging-core-plan.md`.
- **Checked.** On a local Postgres 16: setup, release (1.36.0 live in staging), the seeds twice
  (3 accounts and 22 reviews, then none), the server with `REVIEWS_DEMO=on` and a stand-in
  OpenRouter: `/platforms`, `account.me` for a seeded member, a guided draft for two brands with
  the ledger written, and the refused reply.
- **Gate.** Typecheck, lint and format:check pass. 2594 tests by count: 2230 pass, 364 skipped without a
  Postgres server; the full run passes. The web build did not run here (the
  sandbox cannot reach Google Fonts).

## 2.92.1 — 2026-12-03

- **Why.** The owner: "i dont want placeholders for no posts just write no posts yet".
- **Changed.** `all-brands/one-brand.tsx`: the Feed row drops its blank tiles; with no posts it says "No posts yet" once the posts have loaded, and the line under the brand name no longer repeats it.
- **Gate.** The all-brands tests pass (24) and prettier passes; the owner asked to merge without the wait for CI.

## 2.92.0 — 2026-12-03

- **Why.** The owner: "a nav bar with animations on the left hand side", review replies "more
  readable with nicer dropdowns and scalable for more templates", searchable templates, and a
  new template "more intuitive". Then: the small grey mono caps labels are hard to read.
- **Nav.** `brand-nav.tsx`: a sticky contents list in the left margin at 1280 px and wider.
  A scroll spy moves an ink bar on a hairline rail to the section whose top passes a third of
  the window; a press scrolls there smoothly (at once with reduced motion) and holds the bar
  until the scroll ends. Each section has an id from its name (`#review-replies`).
- **Headings.** `kit-parts.tsx`: each section's `h2` is sans, 21 px, weight 600, in ink;
  `ACTION` is the clear button beside it (Edit, Upload). The inner labels (Say, Not, Sounds
  like, Adopt, Avoid) are sans, sentence case, 13 px, weight 500, ink-3. The version lines stay.
- **Review replies.** `replies/replies-section.tsx`: a search field and "New" above the list;
  the search matches a template's name or words, any case, opens every group, and says
  "No template matches …" with "Clear search". "Tone and contact" leads; each sentiment is a
  group with a chevron and a count that folds (`Fold`). At a desktop the section has a set
  height, `min(560px, 70vh)`: the list and the right pane each scroll inside it
  (`overscroll-contain`, a thin scrollbar, a soft fade at the foot while more is below), so 60
  templates fit and the section never grows. A pick or a save scrolls the list to its row, never
  the window; a search keeps "Tone and contact" while it is open. The open template: its sentiment, its name as a heading, its words
  at 16 px, line height 1.6, paragraphs kept, placeholders as quiet chips.
- **Template form.** `replies/template-form.tsx`, for a new template and an edit: Name and
  Sentiment (`replies/dropdown.tsx`, a menu with a check on the choice, Up and Down, Escape),
  the words with a hint, a count and insert chips (`knownPlaceholders`: the guide's own, the
  name first), a live preview, and "More options" for "Applies when" and the no-words rule (its
  stars in the same dropdown). Save says "Give the template a name." or "Write the words of the
  reply." under the field; after a save the template is picked, its group opens and the page
  returns to the section's top. The local and core save paths are unchanged.
- **Looks.** Two looks on trial behind `?look=a|b` (groups, or a sentiment filter over a flat
  list); the owner picked A, and B, `useLook` and their test are gone.
- **Tests.** `replies/replies-browse.test.tsx`: the nav and headings, search by name and by
  words with Escape, the empty state, a group fold, and the new-template flow (sentiment menu,
  insert chip, preview, picked after save, Cancel). `replies.test.tsx` follows the new labels
  and the stars dropdown.
- **Review fixes.** A save scrolls the list to the new row even when the pick stays the same; the
  window scrolls only when the right pane's top is under the header; each form opens fresh (a
  key per opening); the nav keeps one hold on a press and clears it on the next press and on
  unmount, and leaves a press with a modifier key or another button to the browser; the
  dropdown opens on Up or Down, closes when the focus leaves it, and keeps its Escape to itself.
  A second review: a save into a shut group scrolls to the row once the group has opened; the
  fade follows a marker at each box's foot (an IntersectionObserver); no scroll is trapped in the
  section; a menu opens upward when the pane has no room below it, and a press on its button
  keeps the focus; during a search "Tone and contact" shows when it is open or named, and a
  press on a result never moves the rows.
- **Gate.** web-next typecheck, `pnpm lint`, `pnpm format:check` pass; 1179 web-next tests pass
  (148 files). Only web-next's tests ran: the other packages did not change. `next build` failed in
  this sandbox only because it cannot download Google Fonts; CI runs it.

## 2.91.0 — 2026-12-03

- **Why.** The owner: "all replies should be auto drafted already as a default, they shouldnt
  need to click the draft a reply button".
- **The demo.** A review to reply to with demo drafts shows its first draft at once
  (`autoDrafted` in `features/reviews/model.ts`: `statusOf` and `draftOf` read it as drafted), so
  the list, the open review and the counts agree, with no timer and no "Writing" wait. Regenerate
  gives the next draft; an emptied box needs a reply again.
- **On the core.** A review that opens with no draft, no failed post and no words from the team
  asks `POST /brands/:b/reviews/:id/draft` by itself (`autoDraft` in `reviews-store.ts`), once per
  review in a visit, also under React StrictMode and after a remount. "Writing a draft" shows
  meanwhile; the box stays open, and a draft that comes after the person typed stays on the review
  for Regenerate and never goes over their words. Regenerate waits while the ask is on its way,
  also after the person typed (the server would answer 409 `DRAFTING`). A posted review, and one
  with a failed, sending or sent reply job, asks nothing. The rise motion plays when a draft
  arrives, not on the first character typed. A list that answers late keeps a draft this visit
  already has.
- **First-draft ask (connect).** `POST /brands/:b/reviews/:id/draft` with `{ "first": true }`
  answers the review's stored draft when it has one and writes none; with no stored draft it
  writes one as before. The automatic ask uses it; Regenerate sends no body and writes a new
  draft. So a stale list never makes a second paid draft of a review the job (`review.draft_due`)
  already drafted, and never uses up `DRAFT_CAP`.
- **Refusals.** `DRAFTS_BUDGET`, `DRAFTS_DOWN` and `DRAFTS_OFF` hold for every review: the first
  one is said once, and the visit asks for no more drafts by itself. Any other refusal is said
  once for its review, only while that review is open and the team has not typed. The server's
  daily cap is as before.
- **Removed.** The "Draft reply" button and the "or let AI draft one" placeholder: the box says
  "Write a reply". Regenerate stays; with no AI key there is no Regenerate, as before.
- **Gate.** typecheck, lint and format:check pass. The web-next reviews and Inbox tests and
  connect's `google-reviews.test.ts` pass. The owner asked to merge with no wait for CI, so the
  full test run was stopped; the web build cannot download Google Fonts in this session.

## 2.90.1 — 2026-12-03

- **Why.** The owner pasted an Instagram link on Ideas → Moodboard → Shared in production (brand
  Firebird by Suetomi). The board showed one card: an empty grey box, "Say what to borrow." and
  "instagram.com". The card did not open the post.
- **Cause.** `PasteLink` in `packages/web-next/src/features/ideate/ideate-page.tsx` read nothing from
  the post. It set `image: ''` and `account` to the link's host name, and it did not keep the link.
  `pasteLink` in `ideas-store.ts` and the pack's `pasted.add` had no field for the link either. No
  route on the core or in `packages/connect` reads a pasted post.
- **Why no picture.** Instagram gives a post's picture to an app only through Meta's oEmbed
  (`instagram_oembed` on the Graph API), with an app token and the "oEmbed Read" feature, which
  needs app review. Our own Meta app has not passed review. TikTok's oEmbed is public, but this
  container's network refuses `tiktok.com`, so nobody tested it; it is a next step.
- **The card.** A pasted link keeps the post's own address and opens it on a tap ("Open on
  Instagram" or "Open on TikTok" on hover), as a captured post does. The account is the `@name`
  in the address when it has one (`instagram.com/<name>/p/…`, `tiktok.com/@<name>/…`), else
  "Instagram" or "TikTok"; the name is decoded and must be a valid account name. With no picture
  the tile is short and says "No preview from Instagram" (or TikTok). A story seeds a story idea;
  the rest seed a reel, as before (no format means "a post of any kind").
- **The link it keeps.** The share trackers go (`igsh`, `igshid`, `utm_*`, TikTok's `_t`, `_r`,
  `is_from_webapp` and `sender_device`), and so does the `#` part.
- **The field.** Only a link to one post makes a card: on Instagram `/p/`, `/reel/`, `/reels/` or
  `/tv/` (also after the account's name) or `/stories/<name>/<id>`; on TikTok `/@<name>/video/…`,
  `/@<name>/photo/…` or a short link. A profile, the login page, explore, highlights,
  `instagr.am`, and a link with a user name, a password or a port make no card, as the core
  refuses them. The text stays in the field, with "Paste a link to an Instagram or TikTok post."
  under it. The rules are in `features/ideate/post-link.ts`.
- **Pack 1.36.0, no migration** (1.35.0 is Inbox, #67; this PR merges after it). `pasted.add`
  takes an optional `link` (an `https` address on `instagram.com` or `tiktok.com`) and keeps it in
  the reference, which `brand.state` already returns whole. Links pasted before this change have
  no address: they get the short "No preview" tile, and a tap picks them.
- Tests: two moodboard tests in `ideate-page.test.tsx` (the Instagram and TikTok card; the refused
  text), five in `post-link.test.ts` (a post and its account; a user name, password or port; a
  page that is no post; a decoded name; the trackers) and the pack case "keeps a pasted link's own address, and refuses one off Instagram and
  TikTok" fail without the fix; `ideas-store-remote.test.ts` checks that the paste sends the link.
- **Gate.** 2509 tests by count: 2150 pass, 359 skipped without a Postgres server.

## 2.90.0 — 2026-12-03

- **Why.** The owner wants one place to answer guests: the comments, mentions and DMs, and the
  Google reviews. Proposal, plan and completion: `docs/completions/inbox-reviews-*.md`.
- **Pack 1.35.0.** Migration 0039: `inbox_seen` (`user_id`, `brand_id`, `item`, `seen_at`), forced
  row rules (the caller's own rows, on a brand they reach). Moves `inbox.seen` and
  `inbox.mark_seen` (a brand's set replaced, at most 1000 items of up to 402 characters); rule
  `inbox.seen_by_a_person` on both, so no agent reads or marks. `tests/seen.json`. The version
  follows #63's 1.34.0 (which adds no migration).
- **One Inbox.** One nav item with the red badge ("99+" above 99) on the header and the phone tab
  bar; no Reviews item. `/inbox` is the reviews, `/inbox?view=dms` the messages, `/reviews` a
  redirect. Bubbles' Inbox cards open the messages. The Inbox is now a page of every brand on
  2.88.0's All brands, with the badge on the same brands on every page; it covers both sides.
- **The layout (the owner's pick of the split).** A picker with Reviews first and each side's
  count; one filter row (To reply N, Posted and a star menu; a chip per source for the DMs); rows
  with the name, the stars, the age and an unread dot; the open review with its AI draft, or the
  thread. The complaints lead the DMs, each marked. A brand whose account needs a new sign-in
  shows "Reconnect your accounts". Contrast: every clicked text at 4.5:1 or more.
- **The reply's motion.** One controller, one curve (`cubic-bezier(0.2, 0, 0, 1)`): confirm 300
  ms, hold 800 ms, leave 350 ms; a click elsewhere, a filter change, a new view or `pagehide` ends
  it and the work lands. A DM reply is sent when Send is pressed; a refusal ends the "Sent" and
  the message stays; a reload meanwhile does not drop the row. Reduced motion is instant.
- **Read marks.** On the core they load once the account loads (no badge until then, and none in
  the server render), and again on the live signal and the poll. Mark all as read reads the stored
  marks and saves what is open merged with them, so one device does not undo another; a failed
  save reloads them; a save that ends during a load is kept. Past 1000 open items on a brand, one
  quiet line says the rest stay unread.
- **Poll.** Without the live signal, the Inbox of all brands asks every 30 s, not every 5 s.
- **A refused reply** that the server refuses after its row left comes back with its words and
  the line that it did not send.
- **Removed.** The old Reviews page and its brand strip, filters and rating block, and the
  Inbox's old list.
- **Gate.** typecheck, lint, format:check, the web build, and 2487 tests by count: 2125 pass, 362 skipped without a Postgres server.

## 2.89.0 — 2026-12-03

- **Why.** The owner: add and remove a creator's brands in the Creators panel, "very clean,
  minimal and intuitive", and bring back a clear hierarchy. Proposal and plan:
  `docs/executing/creator-panel-proposal.md`, `docs/executing/creator-panel-plan.md`.
- **Pack 1.34.0** (1.31.0 is #61, 1.32.0 is #62 and 1.33.0 is the Inbox and Reviews PR; no migration). `influencer.list` and
  `influencer.read` also answer `keptBrands`: the brands a remove cannot take off (a posted link,
  a post that names the person, an engagement's brand). The add and remove are the existing
  moves `influencer.brand_link` (own company only, 409 `BRAND_ELSEWHERE`) and
  `influencer.brand_unlink`. `tests/influencers.json`: one new case.
- **Web.** Routes `POST /roster/{id}/brands` and `DELETE /roster/{id}/brands/{brand}`;
  `linkBrand` and `unlinkBrand` in the roster store (a refusal reloads the roster; a remove
  reloads it once the core answers); the read of one person refreshes `keptBrands`. A brand's menu row and remove badge wait while its link or unlink is on its way, so a second press cannot cross the first.
- **Panel.** `creator-panel.tsx`, one look of cards (the owner's pick of three: look C's cards
  with look B's brand row; `?look=` and the other looks are gone): the head card (picture, name,
  handle and the key numbers), then the Brands card (logo tiles with names; "Add" in its title row
  opens one menu with ticks; a remove badge on hover, or after a first tap on a phone; a kept
  brand has none), then the About card. Status is a two-way switch, categories filled chips, tags
  plain `#` words. Every add control is one `AddButton`, and every section title has one style.
  Every earlier function stays.
- **Release.** `release` 1.34.0, then `deploy`.
- **Checks.** Playwright on static data at 1440 × 900 and iPhone 15, each of the three looks,
  then the pick at 1440 × 900: at rest, the menu open, after an add, the remove on hover, after a
  remove, a creator with no brands. Gate: typecheck, lint, format:check and the build pass; 2326 tests by count: 1978 pass, 348 skipped without a Postgres server (two connect tests that timed out under machine load pass alone). After the merge with main: web-next 1135 and the pack tests 324 pass (320 skipped), with typecheck, lint and format:check.
## 2.88.0 — 2026-12-03

- **Why.** The owner: "All brands should be consistent throughout the website. You should be able
  to see Ideas, Creators, Bubbles, etc. on All brands. For things like Feed, we need to handle it
  in a premium and clean way instead of just silently switching." All brands was three flags (the
  calendar's, Connections' since 2.82.1, Reviews' since 2.83.0), offered on three pages; Creators
  had a second All brands menu of its own.
- **The rule.** `features/all-brands/all-brands.ts`: one flag, in session storage
  (`brandbase.all`), so per tab. A reload keeps it; a new tab and a shared link open on one brand;
  sign-out clears it. The calendar's place follows it, so no calendar file changes. Picking a
  brand anywhere ends it. Pages are many (Schedule, Ideas, Creators, Bubbles, Reviews,
  Connections), one (Feed, Brand kit) or item (a post, an idea, a shoot; the Inbox, until the Inbox + Reviews work): on an item the
  pill names the item's brand and All brands waits for Back. The 2.82.1 fix holds: the links to
  Connections from one brand's post pick that brand first, and Connections opened from an item
  page (a post, the Inbox) is that page's brand. The sign-in page ends All brands.
- **Writes.** `posts-store.tsx`: each brand-bound write takes its brand, and `<BrandScope>` gives
  a card its own brand's reads and writes. Plan it, a moodboard pick and a Bubbles card write to
  their item's brand, never to the brand the header held last. A scope for a brand the account
  does not have takes no write and shows no other brand. `RemoteSync` reloads every brand on an All brands page.
- **Pages.** Ideas: every brand's ideas in one grid with a brand filter; New idea asks the brand
  with logos; the moodboard takes picks from one brand at a time. Creators follows the switcher (its
  own brand menu is gone); Import asks the company when there are several; an account of one brand
  sees everyone. Bubbles tells the agent "all brands", and a question with moodboard posts names
  their brand; each card shows its logo.
- **Feed, Brand kit.** `<OneBrand>` asks which brand with a row per brand. Feed: logo, followers
  and posts in 30 days, then the five latest posts. Brand kit: logo and line, the colour bar, the
  first sentence of the voice. The owner picked this look (c) of three; tiles (a), one grid of
  every brand's posts (b) and the `?look=` flag are gone.
- **Docs.** `docs/completions/all-brands-everywhere-proposal.md`, `-plan.md` and `-phases-1-to-1.md`.
- **Gate.** typecheck, lint, format:check and the web-next build pass. 2472 tests by count after the merge of 2.87.0: 2115 pass, 357 skipped without a Postgres
  server (web-next 1152, core 911, connect 346, bubbles 30, pack-brandbase 33). Each package ran
  on its own; four slow tests in core and connect timed out under load and passed alone.

## 2.87.1 — 2026-12-03

`feat/pinterest-board-match`. The owner asked for the board picker to preselect boards by name.

- `namedFor(brand, boards)` in `features/ideate/ideate-page.tsx` compares names by whole words, in lower case and without accents or marks. A board matches when its name is the brand's name, holds it as whole words, or is the brand name's first words (5 letters or more: "firebird" for "Firebird by Suetomi"). A part inside a word ("Carpet rack" for "Petra") or a short part ("Chin" for "Chin Mee Chin") never matches. An account with one board ticks it.
- The ticks show at once from the setup read last, not only after the new read.
- When the brand reads no board yet, the picker ticks the boards named for it (up to the board limit), and lists them first under "Other boards".
- A brand with no board of its name gets no tick. The old guess, the first board with pins, ticked another brand's board (Temper opened on "carlitos").
- Tests: `board-match.test.ts` (new) and a case in `pinterest-boards-remote.test.tsx`. No pack or server change.

## 2.87.0 — 2026-12-02

- **Why.** The owner asked for the team's Google Calendar events on the calendar, coloured so
  Mission events and the team's own read apart at a glance, and each event once when Google holds
  a copy of a Mission event. Proposal, plan and completion: `docs/completions/google-calendar-proposal.md`,
  `docs/completions/google-calendar-plan.md`, `docs/completions/google-calendar-phases-1-to-1.md`.
- **Pack 1.32.0**, migration `0038_google_calendar.sql` (additive): platform `gcal`; tables
  `gcal_calendars` and `gcal_events` with forced row rules by brand; internal moves
  `account.gcal_manager`, `account.gcal_pick`, `gcal.list`, `gcal.store`, `gcal.synced`;
  `brand.state` adds `googleCalendar` and `googleEvents`.
- **Server.** `google-calendar.ts` (the sign-in, the calendar list, a page of events),
  `google-calendar-routes.ts` (six routes), `google-calendar-sync.ts` (the job). The Business
  Profile client's OAuth calls are shared (`googleTokens`). `GET /platforms` says `gcal`.
- **Web.** A Google Calendar row on Connections and a card on All brands, with the calendar
  picker; `/connect/google` serves both Google sign-ins. `calendar-dedupe.ts` (each event once),
  `calendar-sources.ts`, `calendar-look.tsx` (the marks and the legend), an event detail for Mission and
  Google events, and a Google Calendar layer in the filters. Demo data in `data/calendar-sources.ts`.
- **Owner's steps.** Enable the Google Calendar API in project `brandbase-512413`; add the
  `calendar.readonly` scope to the consent screen; release 1.32.0, deploy, and widen the job's
  loadout (`gcal.list gcal.store gcal.synced account.retoken`). No new secret.
- **Verify.** Pack cases (`tests/gcal.json`), route and job tests with a fake Google Calendar,
  dedupe tests with near misses, web tests through `request()` and `ACCOUNT_ROUTES`; Playwright
  screenshots at 1440 × 900, Pixel 7 and iPhone 15 for each look, and again at 1440 × 900 and iPhone 15 for the final look; fresh reviews of the whole diff.
  2389 tests by count: 2039 pass, 350 skipped without a Postgres server (the web build passed locally too). Seven fresh reviews; the seventh found no high or medium item.

## 2.86.0 — 2026-12-02

- **Why.** The client wrote its own reply templates for Google reviews, brand by brand. The AI
  drafts must follow them. Proposal, plan and completion: `docs/completions/review-templates-*.md`.
- **Pack 1.31.0.** Migration 0037: `brand_kits.review_guide` (null for none),
  `review_guide_versions` (forced row rules by brand, insert only), `review_drafts.template` and
  `review_drafts.free`, and `review_guide_edited`. Moves `kit.review_guide` and
  `kit.review_guide_save` (a save over a newer version is refused, `STALE`), rules
  `kit.guide_current` and `kit.guide_ids_free`. `review.voice` and `review.draft_due` give the
  drafter the guide and the review's location; `review.draft_add` and `review.list` keep and show
  the template. `tests/review-guides.json`: 6 cases.
- **Seed.** The end of migration 0037 loads the doc into the brands that exist and have no guide,
  as version 1 by "Brand Autoreply Templates": Petra (10 templates), Casa Vostra (12, four outlet
  emails, no default email), Chin Mee Chin (9), Carlitos (17, its 😊 kept), Temper (10, the
  Adopt/Avoid table), and, from the doc's second export, Firebird (10) and Willow (17). Each
  template's words are the doc's, checked word for word. The two team notes (the outlet emails
  linked to one inbox, the responders' lines) stay out; Firebird's and Willow's serious-complaint
  replies keep the manager's signature, as the client wrote them. The client calls Firebird's and
  Willow's templates not final yet. The source is
  `packages/web-next/src/data/review-guides.ts`; `packs/brandbase/demo/review-guides.ts` writes
  the SQL, and a test keeps the two the same.
- **Drafts.** With a guide, the model gets the templates, the tone, the pairs and one email: the
  outlet's for the review's location (by its id, else by the outlet's name in the location's
  name), else the default. A review with words is never offered a template for a rating with none.
  A rating with no words takes its template with only the name and the email filled, and asks no
  model (no spend, also when the day's cap is reached; the drafts still need
  `REVIEWS_OPENROUTER_API_KEY` to be on). One press may make two paid calls (the second ask); the
  cap of asks a review counts presses, and the day's dollar cap counts every call. A reply that keeps a `[…]` or `{…}`
  placeholder, writes an email the guide does not give, or names no template, is asked once more
  under the same caps and ledger; a second bad answer keeps no draft. With no guide, the drafts
  are as before.
- **Web.** The Reviews page shows the template beside "Draft ready" ("Food · Casa Vostra
  template"), from the draft itself, not from what the brand has now. The "In … voice" line
  beside Regenerate is gone (the owner's ask). A template filled with no AI uses up none of the review's AI
  asks. The Brand page has "Review replies" after Voice: an index of the templates under their
  sentiment, with "Tone and contact" first, beside the one picked, with Edit in place (the owner's
  pick of three looks; A, B and `?look=` are gone). A phone picks the item from one list above it.
  The adopt and avoid fields grow with their words.
- **Release.** `release` 1.31.0, then `deploy`. No new internal move and no new variable. After
  the deploy, check that the four production brands got their guide. Casa Vostra's outlet email
  is found by the outlet's name in its linked Google location's name; check that name, or add a
  default email on the Brand page (no screen ties an outlet to a location id yet).
- **Checks.** Playwright at 1440 × 900 on the demo: the Reviews page with a positive template
  draft, a negative with the outlet's email and a rating with no words; each look on Casa Vostra
  and on Temper. After the pick, look C at 1440 × 900 and on an iPhone 15: at rest, a template
  open, an edit, and Temper. Ten fresh reviews of the diff; the last has no high or medium item.
  2347 tests by count: 2000 pass, 347 skipped without a Postgres server.

## 2.85.0 — 2026-12-01

- **Why.** Phase 2 of the client's Reviews page: the real Google reviews, and replies posted to
  Google. Proposal, plan and completion: `docs/completions/google-reviews-proposal.md`,
  `docs/completions/google-reviews-plan.md`, `docs/completions/google-reviews-phases-1-to-2.md`.
- **Google's documentation, checked.** The proposal's API table and limits are now checked
  against Google's live documentation, with links. Corrections: the access application also needs
  a website on the profile and takes up to 14 days; a reply has a moderation state; the
  "10 edits a minute" limit is the Business Information API's, not stated for replies; Google
  keeps the refresh token on a refresh; a revoke ends the whole grant, so Disconnect never revokes.
- **Pack 1.30.0.** Migration 0036: `google` accounts (shared by brands, as Pinterest), tables
  `reviews`, `review_drafts`, `review_replies`, `review_syncs` with forced row rules by brand,
  `review_spend` (a ledger of every paid model call), `review.list` and eleven internal moves, four
  rules, `account.forget` drops a brand's reviews. `tests/reviews.json`: 27 cases.
- **Server.** `google.ts`, `google-routes.ts`, `google-reviews.ts`, `review-drafts.ts` in
  `packages/connect/src/brandbase/`. Env: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`,
  `GOOGLE_REDIRECT_URL`; `REVIEWS_AS` (else `META_WEBHOOK_AS`); `REVIEWS_OPENROUTER_API_KEY`,
  `REVIEWS_DAILY_USD` (default 1), `REVIEWS_DRAFTS_PER_REVIEW` (default 5). The log keeps counts
  and Google's status words, never a review's words, a name or a token.
- **Web.** The reviews store loads from the core (`review.list`); Draft reply, Regenerate and Post
  reply go through the server's routes, which `ACCOUNT_ROUTES` names (tested through the real
  `request()`). Connections: a Reviews group with Google Business Profile, a location picker, and
  a Google card on All brands. `/connect/google` is the return page.
- **Caps.** `REVIEWS_DAILY_USD` a day in all, at most half of it for one brand, counted from the
  ledger after a restart; `REVIEWS_DRAFTS_PER_REVIEW` AI drafts a review, one at a time.
- **Release.** `release` 1.30.0, `deploy`, then `agent-loadout` with `account.read
  account.google_list account.retoken review.upsert review.synced review.draft_due
  review.draft_add review.spend_add review.spend_today` for the webhook's principal, which the job
  runs as (leave `REVIEWS_AS` unset); nothing shows before the owner sets the Google client.
- **Checks.** Playwright on a local core with a fake Google, at 1440 × 900, on a Pixel 7 and an
  iPhone 15; two fixes from the screenshots (the refusal's reason on its own line, the Google
  card's buttons under its name on a phone). Fresh reviews of the whole diff: the first found the
  job's loadout, the words in the call log, Regenerate past its caps, the spend after a restart,
  the backoff on every failure and Google's limit of 100 refresh tokens; the second found the
  loadout step's principal, a brand outside the ledger's reach, the cap per review's wording, a
  sign-in to renew read every 15 minutes, and one review id in two brands; the third found four
  low items (a draft for a review no longer linked, a reply left "sending", two reads that
  failed and read as a cap, a log line); the fourth found a first read left part way, a reply
  marked sent on old words, an ask spent with no answer and the job's list filled by failed
  drafts; each is fixed. The fifth found four low items, written down as known limits. A review
  of the PR found six more, each fixed with a test: only the person who signed in, or an owner or
  admin, lists and picks locations; one lock per review for the job and Regenerate; the cap per
  review by the day; no draft without its ledger row; the sign-in named by the Google user
  (`openid`); the job forgets waits that are over. Three are written down as known limits.
- **Gate.** 2292 tests by count: 1952 pass, 340 skipped without a Postgres server.

## 2.84.0 — 2026-12-01

- **Why.** The owner: the event's Time field "looks weird". It was a native select of 49 rows
  (All day, then each half hour from 00:00). On macOS Chrome the list ran far past the dialog and
  opened at 00:00.
- **The pick.** Three looks went up behind `?look=a|b|c` (two short lists; a typed time with
  chips; All day | Set time with an hour grid). The owner picked the first. The other two, the
  select and `?look=` are gone.
- **The field.** `features/schedule/time-field.tsx`: a pill with the hours ("19:00–21:30", or "All
  day") opens a card under it, inside the dialog or the phone's sheet. The card holds an All day
  switch and two short lists, Start and End, every quarter hour. Each list opens on the event's time
  or on the next hour, never on 00:00. A start picked turns All day off; an end picked closes the
  card. The arrow keys, Page Up and Down (an hour), Home and End move in a list. Escape closes the
  card, never the dialog and its draft. The card closes when the focus leaves it and on a tap
  outside; a touch that scrolls the sheet leaves it open. All day on and off again gives back the
  hours. The dialog's frame scrolls when the card makes it taller than the window (a short laptop),
  so Add event and Save stay in reach. A press outside closes the card after its click, so one click
  on Add event works with the card open.
- **Rules.** The rules of the hours move to `features/schedule/time-model.ts` (`withStart`,
  `endChoices`, `endAfter`, `nextHour`). An end the person cleared ("None") stays cleared when the
  start moves. A start at 23:59 takes no end: before, it took an end at the start, which the
  server refuses.
- **Shoot and post.** The shoot's Hours use their own selects and a post's time is the day
  picker's chips. Neither shares this field, so neither changes now.
- **Docs.** `docs/completions/event-time-picker-proposal.md`, `-plan.md` and
  `-phases-1-to-1.md`.
- **Tests.** `time-model.test.ts`, `time-field.test.tsx` (by mouse and by keyboard) and
  `team-events.test.tsx` (an event added, edited and saved all day through the lists; Escape with
  the card open keeps the dialog). Each review finding has a test that fails without its fix.
- **Visual pass.** Playwright at 1440×900 (Chromium), on a Pixel 7 (Chromium) and an iPhone 15
  (WebKit): closed, open, a time chosen, and by keyboard.
- **Gate.** typecheck, lint, format:check, test and the web-next build pass. 2162 tests by count:
  1849 pass, 313 skipped without a Postgres server.

## 2.83.0 — 2026-12-01

- **Tab bar.** With Reviews and Bubbles a phone has seven tabs: the bar has a small side gutter and its labels do not wrap, so the outer labels stay off the screen edges on an iPhone SE.
- **Why.** The client: "A Reviews page would be good: it lists all Google Reviews and, side by
  side, the AI responses to post. AI responses are drafted in the tone of voice of the brand's
  Brand Kit." The owner adds All brands, the app's own brand switcher, and its own page. Proposal,
  plan and completion: `docs/completions/google-reviews-proposal.md`,
  `docs/completions/google-reviews-plan.md`, `docs/completions/google-reviews-phases-1-to-1.md`.
- **The page.** `src/app/reviews/page.tsx` and `src/features/reviews/`. The worst ratings that
  need a reply come first. A review with no draft offers "Draft reply"; a draft offers
  Regenerate and Post reply, "In {brand}'s voice"; a posted reply shows "Posted on Google". Two
  filters: To reply, Posted, All, and "1–3 ★". The header counts what is left to reply to (every
  brand's on All brands); the phone's tab bar has a Reviews tab with a star.
- **All brands.** The switcher offers it on `/reviews`, with the page's own flag
  (`reviews-all.ts`), cleared when the person leaves, as Connections does. Each review leads with
  its brand's coin and name.
- **The layout.** Three looks went up behind `?look=`: A, one row per review with its reply on
  the right; B, a list and a pane, as the Inbox; C, cards by status. The owner picked B
  (`list-and-pane.tsx`); A, C and the flag are deleted, with the code and tests only they used. A
  phone shows the list first and opens a review full screen.
- **Data.** `src/data/reviews.ts`: 22 invented reviews; each of the 15 open reviews has two drafts in the brand kit's
  voice. Regenerate after the team's own words gives the first AI draft (`ReviewWork.shown`).
  On the core the demo's reviews never show (`demoOf`); the page says reviews arrive with Google
  Business Profile.
- **Research, phase 2.** No Google Business Profile access exists on `main` or on the archive:
  the archive's Google is Supabase sign-in only (`signInWithOAuth({ provider: 'google' })`). The
  proposal lists what the owner must do (profile Manager access for tech@missiongroup.com, the
  API access application, the APIs, the OAuth client with `business.manage`) and the endpoints,
  limits and fit with the Pinterest account pattern.
- **Header.** Seven nav items fit at 800 px: the gap is smaller below 1024 px and "brand base"
  never wraps.
- **Checks.** Playwright at 1440 × 900, on a Pixel 7 and an iPhone 15, for each look and then
  for B alone; fresh reviews of the diff until one was clean.
- **Gate.** 2139 tests by count: 1826 pass, 313 skipped without a Postgres server.

## 2.82.1 — 2026-12-01

- **Why.** The owner tried Connect on All brands in production. The page said "No move on the core
  for POST /pinterest/connect-all". An adversarial review of the whole flow then found two more
  bugs. The 2.82.0 tests stubbed `request`, so they missed the first one.
- **The route.** `ACCOUNT_ROUTES` in `packages/web-next/src/lib/core-routes.ts` names
  `POST /pinterest/connect-all`; `core-routes.test.ts` checks it.
- **All brands on Connections.** Connections read the calendar's All brands, one flag for the whole
  app that only a pick of one brand cleared. After the all-brands calendar, a "Connect" link from one
  brand's post opened the all-brands Pinterest card, with no Instagram, TikTok or Facebook.
  Connections now keeps its own flag (`features/connections/connections-all.ts`), set by the
  switcher on Connections and by the return from Pinterest, and cleared when the person leaves
  Connections. The calendar keeps its own.
- **The way back after a failure.** A cancelled, expired or refused Connect on All brands showed only
  "Back to the moodboard". The start of each sign-in keeps which flow it was (session storage), and
  the return page leads back to Connections on All brands for that flow.
- Each fix has a test that fails without it.
- **Gate.** 2097 tests by count: 1784 pass, 313 skipped without a Postgres server.

## 2.82.0 — 2026-12-01

- **Why.** The owner wants one Pinterest account for every brand, connected in one step from All
  brands, with the option to change it later. Plan and completion:
  `docs/completions/pinterest-all-brands-plan.md`, `docs/completions/pinterest-all-brands-phases-1-to-1.md`.
- **Pack 1.29.0, no migration.** `account.holders` (internal): the brands the caller reaches that
  hold one account, with their sealed tokens.
- **Server.** `POST /pinterest/connect-all` seals `{ userId, brandIds, skipped }` for the brands the
  person reaches and names the rest. The callback exchanges the code once (two Pinterest calls for
  any number of brands) and links each brand in its own row with its own sealed copy; it answers
  `{ brandIds, skipped, username }`. Another account replaces the old one and its boards; the same
  account keeps its boards. A refresh is one per grant and keeps the new tokens for every brand
  the person reaches that held the same tokens.
- **Web.** "All brands" in the switcher on Connections (phones too). Connections on All brands
  shows Pinterest, a one-line summary, Connect or Change, and each brand with its logo and
  account. The replace dialog comes first when a brand holds an account. The return from
  Pinterest opens Connections on All brands and names a brand the server skipped.
- **Review.** Six fresh review sessions on the whole diff; every finding is fixed, except one
  documented limit (a refresh by a person of one company keeps the new tokens for that company's
  brands only).
- **Tests:** 2092 tests by count: 1779 pass, 313 skipped without a Postgres server.

## 2.81.1 — 2026-11-30

- **Why.** The final visual pass after #51 to #54: every screen clean, with no cut-off text, no
  empty boxes and no marks the person does not need.
- **Inbox.** On a phone the first paint is the desktop's, which opened the first message by
  itself; the page now closes it once the phone's query matches, so the list comes first. A
  message the person opened stays open when the screen narrows.
- **Ideas.** A moodboard pin's account and "In plan · 23 Oct" share one line when they fit and
  wrap when they do not, where the account was cut to "Pasta s…". An idea card's status and
  format do the same, and its source line wraps to two lines at most.
- **Creators.** The engagement form's Brand menu draws the app's own chevron (it showed the
  system's grey box on iOS). On a phone each filter is as wide as its text (`field-sizing`), so
  "Any niche" no longer fills the row and pushes the next filter off screen
  (Chromium, and WebKit as Playwright runs it; a browser without `field-sizing` keeps the old
  width).
- **Brand page.** The main-logo ring shows only beside another logo.
- **Schedule.** The all-brands day view's events are as wide as their name, not the whole list;
  a long calendar link ends in an ellipsis; the event form's Delete lines up with its fields.
- **Screens.** Before and after screenshots for each fix are in the PR.
- **Tests:** 2073 tests by count: 1761 pass, 312 skipped without a Postgres server.

## 2.81.0 — 2026-11-30

- **Why.** The client's notes on the Creators tab: the KOL sheet's fields, filters by brand, niche
  and followers, monthly stats, no own or F&B accounts, an import of the sheet, and RSVPs as
  records instead of notes.
- **Pack 1.28.0.** Migration 0034 (additive): the sheet's fields on `influencers`, stats dates on
  `influencer_accounts`, new tables `influencer_contacts`, `influencer_engagements` and
  `not_creators`. Moves `influencer.contact_read` and `.contact_edit` (a person only, never an
  agent), `.account_save` and `.account_drop`, `.engagement_add`, `.engagement_edit` and
  `.engagement_drop`, `.not_creator` and `.hidden_list`, `.sheet_row` (owners and admins), and
  internal `.stats_due` and `.stats_set`. The migration hides `thisismissiongroup`,
  `casanostrasg`, `labottegasg` and the group's brands' own accounts for the group's company; the
  company's own accounts are never creators.
- **Cause of the wrong accounts.** The page lists the brands' saved Instagram collaborators beside
  the roster, and 0025 seeded those from Collab posts: Casa Vostra's list holds the group, its
  sister restaurants and Petra's own account, so they showed as Casa Vostra creators.
- **Job.** `creator-stats.ts`: Instagram followers and engagement rate through Business Discovery
  every 30 days, 40 calls an hour per reader account at most; `discovery.ts` makes every job wait
  an hour after Meta's rate limit.
- **Web.** Niche and followers filters, a sort by engagement rate, the sidebar's new parts
  (profile, accounts with stats, engagements by year, contact), "Not a creator" with Undo, and
  "Import sheet" (CSV or XLSX, preview, apply). Look A, the owner's pick; empty fields hidden.
- **Release.** Production `release` 1.28.0, then `deploy`; `agent-loadout` for the jobs'
  principal adds `influencer.stats_due influencer.stats_set`. No new secret.
- **Docs.** `docs/completions/creators-database-phases-1-to-4.md`, with its proposal and plan in
  `docs/executing/`.
- **Tests:** 2068 tests by count: 1756 pass, 312 skipped without a Postgres server.

## 2.80.0 — 2026-11-30

- **Why.** The client's notes on the Schedule: an overview of all brands, events of their own,
  the calendar in their own calendars (their reference is Lark), and New shoot under "+ New".
- **All brands.** The brand switcher offers "All brands" on a wide screen's calendar. Every
  brand's posts, ideas, shoots and events on one calendar, each with its brand's logo; a row of
  brand toggles filters them, and the stage and layer filters apply. City events and holidays
  show once. A week or a month is a grid of days, a week's titles on two lines; a day is one
  list. The owner picked this look (a) of three; the other two are gone. A post or a shoot
  opens on its own brand.
- **Our events.** New table `team_events` and moves `event.create`, `event.edit`, `event.drop`
  for any member of the company; `brand.state` answers `teamEvents`. The events from Mission
  Events stay read only. On the calendar, an event of the team's opens its editor: name, days,
  times or all day, Save and Delete.
- **Calendar link.** "…" ends with "Calendar link": a private address per person,
  `GET /calendar/<token>.ics` on the server (`packages/connect/src/brandbase/calendar-feed.ts`),
  with the shoots, both kinds of event and the scheduled and posted posts of every brand the
  person reaches. Table `calendar_feeds` keeps only the token's SHA-256 hash. The guest move
  `calendar.feed_owner` checks the hash; the internal `calendar.feed` then reads as the person.
  `calendar.link` and `calendar.link_reset` (a person only) read and replace it; a reset stops
  the old address at once. Two-way sync is out of scope.
- **New.** "+ New" lists Post, Reel, Story, Shoot and Event; "…" no longer holds New shoot.
- **Checked** with Playwright in Chromium at 1440 px on the static demo, step by step; the feed
  parsed with `ical.js` and `node-ical` from a test core over HTTP.
- **Review.** Ten adversarial passes, each by a fresh session; the tenth found nothing. Every finding is fixed
  with a test where one fits (the hours of a one-day event, a multi-day feed end, months off the
  run, a failed load never resetting the link, every brand reloaded on a change, focus, the
  token kept out of the log and out of the browser after sign-out, reads counted per feed, guesses refused per address).
- **Release.** Production `release` 1.27.0 (people's loadouts follow it; an agent such as Bubbles gets
  `event.create`, `event.edit`, `event.drop` only through `agent-loadout`, if wanted),
  then `deploy` for the `/calendar` route. No new setting.
- **Docs.** `docs/completions/calendar-team-phases-1-to-1.md`, with its plan.
- **Tests:** 2025 tests by count: 1720 pass, 305 skipped without a Postgres server.

## 2.79.0 — 2026-11-30

- **Why.** The client asked to edit the brand's text on its page and to upload several logo files.
- **Pack 1.26.0.** `brand_kits.logos` (at most 20; the kit's logo becomes the first, under the id
  `logo`); `logo` stays the main logo. New moves `brand.line`, `kit.logo_add`, `kit.logo_main` and
  `kit.logo_drop`, for every member of the brand's company. `kit.logo` replaces the main logo in
  its place. A logo address must start with `http(s)://` or one `/`.
- **Web.** The line under the brand's name is a field in place (Enter saves, Escape puts it back).
  Logos: Upload and a drop take several images (20 MB each), shown at once and stored in the order
  picked; equal tiles with a fine ring on the main one (the owner's pick of two looks); each tile's
  menu has Make main logo, Download and Remove. A wide or tall main logo shows
  whole on white in the brand's coin across the app, where it was cut.
  An SVG is stored as a PNG of the same shape, since the core never serves an SVG as an image.
- **Release.** Production `release` 1.26.0, then `deploy`. No loadout change for the screens.
- **Docs.** `docs/completions/brand-edit-phases-1-to-1.md`, with its plan.
- **Tests:** 1992 tests by count: 1692 pass, 300 skipped without a Postgres server (CI, with the web build).

## 2.78.0 — 2026-11-30

- **Why.** A client could not connect Pinterest. The company keeps one Pinterest account for
  several brands, and the pack allowed it on one brand only ("This Pinterest account belongs to
  another brand"). The Production task `pinterest` found that one brand's setup answers 502
  because Pinterest answers its boards read with a 403, which the picker showed as "Pinterest did
  not answer" with no way on.
- **Pack 1.25.0.** Migration `0035_pinterest_shared.sql`: the unique constraint on
  `(platform, account_id)` becomes a partial unique index of the same name that leaves Pinterest
  out. Each brand keeps its own row, sealed tokens, boards and disconnect.
- **Server.** A 403 from Pinterest answers 502 `PINTEREST_REFUSED` ("Pinterest refused access to
  this account. Connect Pinterest again. If it still fails, tell the Brand Base team"); any other
  failure says "Pinterest did not answer. Try again in a few minutes". The log keeps Pinterest's
  code and words, never a token. A dead token asks only its own brand to connect again, so a
  shared account is safe whether or not Pinterest voids an older grant's tokens.
- **Web.** The board picker's failed first read shows the reason, Try again and Connect Pinterest
  again, and stays while the sign-in starts. The return page ends the server's words with a full
  stop.
- **Release.** Production `release` 1.25.0, then `deploy`, then the task `pinterest` to read
  Pinterest's code for the refused account.
- **Numbers.** Migrations 0032 to 0034 and pack 1.22.0 to 1.24.0 (and 1.26.0) are held by branches not yet
  merged (`feat/brand-edit` holds 0033 and 1.26.0). The core applies each migration not yet
  recorded, by name, so a gap is safe; 0035 touches only `brandbase.accounts`, so it gives the
  same result before or after them. Renumber the pack version if this merges first.
- **Docs.** `docs/completions/pinterest-shared-phases-1-to-1.md`, with its plan.
- **Tests:** 1941 tests by count: 1652 pass, 289 skipped without a Postgres server.

## 2.77.0 — 2026-11-24

- **Why.** The team finds creators by what they make content about, and the roster had only one
  coarse category and free notes.
- **Pack 1.21.0.** `influencers` gains the team's tags, the model's tags, the tags a person
  removed, the source the model last tagged and the Instagram bio. `influencer.list` and `.read`
  answer `tags`. New moves `influencer.tag_add` and `.tag_drop` (every member of the company);
  internal `influencer.tag_due`, `.bio_set` and `.tag_set`. A person's choice wins: the model never
  removes a tag a person added, nor gives back one a person removed.
- **Job.** `packages/connect/src/brandbase/creator-tags.ts`, started in `host.ts`: every five
  minutes, up to five creators due, the bio through Business Discovery, one OpenRouter call each
  with JSON output, a 30 s timeout and `data_collection: deny`. It sends the handle, the category,
  the bio, the notes and the company's tags only. A daily cap from OpenRouter's reported cost. Runs
  as `TAGS_AS`, else `META_WEBHOOK_AS`.
- **Web.** Chips with × and an "Add tag" field under the name in the sidebar; the search matches
  tags, and a row found by a tag shows it. The demo roster has tags.
- **Release.** Production `release` 1.21.0, then `deploy`; `agent-loadout` with
  `influencer.tag_due influencer.bio_set influencer.tag_set influencer.list brand.list account.meta_list`; then the
  owner sets `TAGS_OPENROUTER_API_KEY` on Fly.
- **Docs.** `docs/completions/creator-tags-phases-1-to-1.md`, with its proposal and plan.
- **Tests:** 1935 tests by count: 1646 pass, 289 skipped without a Postgres server.

## 2.76.2 — 2026-11-24

- **Why.** The owner chose the list over the cards, on a laptop too, and wants active creators
  first.
- **List.** One list of rows at every width: picture, name and handle, then followers and brands
  in their own columns on a wide screen, and stacked at the end on a phone. The cards, and the
  wait for the browser that chose between the two layouts, are gone.
- **Active first.** The status filter opens on Active. A saved collaborator no one on the roster
  holds counts as active (never past), so it still shows.
- **Checked** in Chromium and WebKit at 1440 px and on Pixel 7 and iPhone 15 sizes: the page opens
  on Active (24 of the 26 demo creators), each of the 24 rows opens the sidebar, Past shows 2 and
  Any status 26, with no page errors.
- **Tests:** 883 web tests pass. Typecheck, lint and format pass; the web build runs in CI.

## 2.76.1 — 2026-11-24

- **Why.** The owner found that only some cards opened the sidebar, and that a press on others
  edited the name. Those were saved collaborators no one on the roster holds, which named in place.
- **Change.** Every card and row is a button that opens the sidebar. A saved handle's sidebar has
  its name (left empty, the handle shows), its Instagram account with followers, and the brands
  that saved it. Names are edited only in the sidebar. The in-place naming parts are gone.
- **Status.** The owner sorts creators into active and past: the filter and the sidebar offer
  those two. A prospect from the old roster counts as active (`shownStatus`); its stored status
  stays until someone sets one.
- **Logos.** The brand logos on a card are 20 px (were 16) and on a phone row 18 px (were 14):
  the owner found them blurry at the old size. Past four, the row fades at its edge and scrolls
  sideways (checked with more brands than fit, on a laptop and an iPhone).
- **Sort.** By name (the default) or by followers, most first. Date added and last posted need
  the pack to answer them (`influencer.list` has neither); the import added every person on one
  day, so date added would sort nothing yet.
- **Accounts.** In the sidebar each account is a card that opens the creator's page on its
  platform in a new tab: the platform's mark, the handle, the platform and followers, and an
  arrow that leans out on hover.
- **Header.** Below 1024 px the title sits above the controls; on a phone the search has its own
  line and the three lists share the next one.
- **Checked** in Chromium and WebKit at 1440 px and on Pixel 7 and iPhone 15 sizes: each of the
  26 demo cards opens the sidebar, none edits in place, no page errors.
- **Tests:** 882 web tests pass (a saved handle named in its sidebar; every card opens it).
  Typecheck, lint and format pass; the web build runs in CI.

## 2.76.0 — 2026-11-24

- **Why.** The team asked for the Creators page again. It was dropped on 20 Nov (2.74.x) and
  comes back from the code before that, with one layout.
- **Layout.** A laptop shows the roster as a grid of cards; a phone shows rows (the old look A's
  list), with the followers and brands at the end. The phone's tab bar gets Creators. The layout
  waits for the browser, so a phone never flashes the cards first. `?look=` is gone.
- **The panel.** A click opens a person's panel: name, status, accounts, brands and notes. Brands
  are read only: a person is linked by the brand's posts that name them (2.74.x). Escape saves a
  field being typed in before the panel goes. A second close starts no second timer.
- **Notes.** The list (`influencer.list`) leaves notes out, so the panel reads them on their own
  through a new web route, `GET /roster/:id` (`influencer.read`, already in the pack). Until they
  are read the panel shows no field, so it cannot save over notes it has not read.
- **Motion.** Cards and rows rise in (`bb-card-in`, a short stagger); cards lift on hover and press
  in; the panel slides in and out (`bb-sheet-out`; on a phone `bb-push` from the right edge).
  Reduced motion turns these off. The search has its own clear button.
- **Checked** in Chromium and WebKit at 1440 px and on Pixel 7 and iPhone 15 sizes: load, search,
  open, close, clear; no console errors.
- **Known limits.** The status buttons do not move with the arrow keys.
- **Tests:** 1892 by count: 1611 pass and 281 are skipped without a Postgres server. Typecheck,
  lint and format pass. The web build passes in CI; here it fails on Google Fonts, as `main` does.

## 2.75.2 — 2026-11-21

- **Why.** A review of 2.75.1 found that an unchanged save of a post saved before 2.75.1 added a
  source inside the window where no new yes is asked, so the waiting sends were refused at their
  time. Each account's job carries the post's files with their sources, so a new source changes
  the payload of every account, Instagram's too.
- **No pack change.** A first fix stripped `source` from every job but Facebook's (pack 1.20.1).
  A second review found that this changes the payload of an Instagram job approved under 1.20.0
  with a source, so its yes stops matching. The web fix below already keeps every yes, so the
  pack stays at 1.20.0.
- **Server.** `filesFor` swaps only a photo item, never a video, and only for a source that is a
  photo of a type Meta lists for Page photos (JPEG, PNG, BMP, GIF, TIFF) and of a known size up to
  10 MB (`SOURCE_MAX_BYTES`, was 8 MB). Meta's Page photo reference
  (developers.facebook.com/docs/graph-api/reference/page/photos/) says: "Files can not exceed
  10MB." A size not known counts as too big. Otherwise the Page gets the cut.
- **Web.** A save that asks no new yes of a send that waits (a plain save too close to the post's
  time) adds no source to an unchanged file saved without one. A file saved with a source names
  the source its crop gives now: the same one for the same crop, a new one for a changed crop, even
  when Instagram's cut of both crops is the same file. A changed file, and every save that asks a
  new yes, names the source as before. The calendar keeps each saved file's
  source for this (`Saved.sources`). Each cut photo also keeps the part it was cut of (`cutAt`),
  so after a reload a save with no change finds the same cut, where it could upload a new one when
  the tags' saved part differed from the cut's (since 2.75.0).
- **Known limits.** The Make path uses the same limits as Meta's Page photos; Make's own Facebook
  Pages module was not checked. Meta recommends a PNG of at most 1 MB, or it may look pixelated; a larger PNG
  source still goes to Facebook. A post saved before 2.75.1 gets its source at its next save that
  asks a new yes.
- **Tests:** 1880 by count: 1599 pass and 281 are skipped without a Postgres server. Typecheck,
  lint, format and the web build pass.

## 2.75.1 — 2026-11-21

- **Why.** Since 2.75.0 a photo outside 4:5 to 1.91:1, or a carousel slide in another shape than
  the first, goes out as the part Instagram shows. A post's files are one list for every account,
  so Facebook got that cut too, though it shows any shape whole. The owner asked that Facebook get
  the uncut photo, or the person's own crop.
- **Pack 1.20.0** (migration `0030_post_file_source.sql`, additive). A media item may name the file
  it was cut from: `source` (`post.edit`, `post.create_draft`). `brandbase.post_files` adds that
  file as `source` beside the item's own, only when the item has one and it is a photo of the
  brand. An item without one reads exactly as before, so a payload a person already approved still
  matches, and an already scheduled post sends as it did.
- **Server.** The Facebook senders, through our own Meta app and through Make, take each photo's
  `source` when it has one (`filesFor`, `packages/connect/src/brandbase/make.ts`); Instagram and
  TikTok take the files as they are.
- **Web.** A save names the source only for a photo the post cut by itself beyond the person's
  choice: the whole photo (already the post's own file, so nothing more is uploaded), or the
  person's crop, cut and uploaded once. A photo Instagram shows as it is names none.
- **Review fixes (round 1).** The person's crop cut for Facebook is kept with the post
  (`draft.shots[].source`) and known again when the post opens, so a save with no change sends
  the same files and a yes already given still matches. A save that a core on a pack before 1.20.0
  refuses only for `source` goes again without it, so the window between the web deploy and the
  pack release saves as 2.75.0 did (Facebook gets the cut). Facebook gets the cut, not the source,
  when the source is over 8 MB (`SOURCE_MAX_BYTES`).
- **Known limits.** The idea page's photo picker writes a planned post's files without a source;
  Facebook then gets the cut, as before this change. A save that adds a source changes every
  account's files, so a scheduled post's yes is given again (as for any change of its files). A
  whole photo goes to Facebook as uploaded, up to 8 MB, not as a smaller copy. A replaced source cut
  stays in storage, as replaced cuts already do.
- **Tests:** 1873 by count: 1592 pass and 281 are skipped without a Postgres server. The pack's tests pass on Postgres 16. Typecheck, lint, format and the web build
  pass. End to end (the core, the pack, the scheduler and a stand-in for Graph): the Page's photos
  are the whole photo and the second slide, Instagram's are the cut and the second slide.

## 2.75.0 — 2026-11-21

- **Why.** The owner asked why the tag editor's photo had another shape than the preview's, and
  what happens to a tag outside the post. Found on a local core with grid photos: the preview
  filled a fixed box with the photo (`object-cover`), so a 16:9 photo showed its middle half while
  the editor and Instagram showed it whole, and its tags were drawn on the wrong spots; a crop made
  after tagging kept each tag's fraction, so a tag pointed at other content, or at whoever the crop
  left there; a tag near an edge drew its arrow at 20% or 80%, not at its spot. A tag never went
  out of range: `meta-post.ts` clamps it to 0–1.
- **One frame** (`feedFrames`, `publish/model.ts`). For a feed post that Instagram gets, each
  photo's frame is its crop (or the whole photo), then, outside 4:5 to 1.91:1, its centred part in
  the nearest of those shapes; in a carousel, every slide in the first slide's shape. That last rule
  is believed, not verified on a live post: it sits behind `CAROUSEL_TAKES_FIRST_SHAPE`, which says
  so. Until every photo is measured there is no frame, so nothing is drawn or moved on a guess.
  Reels, stories, videos and posts without Instagram are unchanged.
- **The editor and the preview** draw that frame (`Boxed`, `publish/shot.tsx`): the preview
  letterboxes it in the post box, as Instagram does, and its tags sit on it. The editor takes a tap
  only inside the frame, and only once it is known.
- **What is sent.** A photo whose frame is not the whole photo goes out as that cut (`cutPhoto`,
  now by the part of the photo), so a 9:16 photo in a post sends its centred 4:5. The post keeps
  the frame (`shots[].frame`) and the original, as for a crop.
- **Tags** (`retag`, `reframe`). A tag's spot is a fraction of the frame it was placed on
  (`tagBox`). When the frame changes (a crop, a new first slide), the tag is taken back to the photo
  and into the new frame, so it stays on the same person. A tag the new frame leaves out is
  removed, not moved to an edge (that would tag whoever is there), and one quiet line says so in the
  tag editor and under Tag people: "@x was outside the new crop and was removed." It goes once the
  editor has been closed. A post saved before reads its tags on its crop, as the editor placed them.
- **Arrows.** A tag's arrow points at its spot, in the editor and the preview; only the label is
  held inside the photo, and near the bottom edge it sits above the arrow.
- **Review fixes (round 1).** A save keeps the part the tags sit on (`frame`) also while Instagram
  is off, and measures a photo not loaded yet before it cuts, so the file sent and its tags' part
  are one. A photo that does not load is never framed or cut, and its tags stay. The shape chip on
  a photo the post cuts by itself says "Middle 4:5" (or 1.91:1), as a choice: "Instagram and
  Facebook show the middle 4:5. Crop to choose the part."
- **Known limits.** Facebook gets the same cut as Instagram: a post's files are one list for every
  account (`brandbase.post_files`), so an uncut copy for Facebook would need a pack change.
  Changing the first slide or the slides' order changes every slide's frame, and a tag it takes
  off stays off. A carousel whose first slide is a video leaves each photo in its own shape.
- **Tests.** jsdom loads no image and never says so; the test setup now makes an image fail at
  once, as a browser reports one it cannot load, so a save that waits for a photo's shape goes on.
- **Tests:** 1862 by count: 1582 pass and 280 are skipped without a Postgres server. Typecheck, lint, format and the web build pass. Browser: Chromium at 1440x900
  (scale 2) on a local core, with grid photos: a wide photo in the preview and the editor, a tag on
  A6 then a 4:5 crop (the line and the kept tag), a tall 9:16 photo, and a carousel of a wide and a
  tall photo. A saved draft of the tall photo sends a 1080x1350 cut.

## 2.74.2 — 2026-11-21

- **Why.** The owner saw that the post page, opened from the Schedule, had a warmer background than
  the rest of brand base.
- **What changed.** `publish/post-page.tsx`: the page is `bg-page` (#ffffff, the body's and the
  Schedule's) in place of `bg-surface-2` (#f7f7f4). `AppHeader` loses `tinted`, which only this
  page used, so the header is the same white everywhere. The cards on the page are unchanged: white
  with a 1px `--line` edge, and their fields stay `--surface-2`. The app has no dark mode.
- **Whole rows.** A live check said the Collaborators list ended 60–100 px below the window at
  1440x900. That was not reproduced: on a local core and on production (read only), in Chromium and
  WebKit, at window heights from 650 to 900, the box ends 14 px inside the window; its content (404
  or 444 px) scrolls inside it, and its last row was cut at its edge. The owner chose whole rows:
  the list's box now ends under the last row that fits (`fitRows`, rows measured as drawn, with the
  list's padding), and a soft fade in the page colour shows on the bottom edge while rows are past
  it, and on the top once scrolled. `placeList`, its 14 px margin and `MIN_LIST` are unchanged.
- **Tests:** 1847 by count: 1567 pass and 280 are skipped without a Postgres server. Typecheck,
  lint, format and the web build pass. Browser: Chromium at 1440x900 (scale 2): the Schedule, the
  post page before and after, and the Collaborators and Tag people lists, empty, with "a" typed
  and scrolled.

## 2.74.1 — 2026-11-20

- **Why.** A live check of the post page's Collaborators and Tag people found four problems: most
  avatars were empty 2 s after the list opened (all came by 6 s); the Tag people list spilled out
  of its dialog over Done and the hint; Collaborators opened up over the media and the caption; and
  "Tag on the photo" stayed in the page, unseen, while More options was shut, where a click on it
  landed on something else.
- **Avatars.** Meta sends a profile picture at up to 1080px (about 120 KB each; 8 rows came to
  about 1 MB). `roster-pictures.ts` (packages/connect) now keeps a 160px square WebP
  (`THUMB_PX`, sharp), about 5 KB. Bytes that are no image, or a picture over 2160x2160 pixels,
  keep the initials; sharp decodes one picture at a time with no cache, for the 512 MB machine. A
  copy that fails on the way (network, storage, resize) counts as failed, not as "no picture". The core's
  `/files/<sig>/<key>` hands out the same storage URL for an hour (`readLinks`, signed for two),
  with `cache-control: private, max-age` for the rest of that hour (a clock that steps back signs
  a new one), so the browser keeps the
  redirect and the file; files on disk are served with `immutable`. On the core the list starts
  its first rows' pictures loading as soon as the roster is known (`preloadPictures`), and a row
  shows its initials until its picture has loaded, which then fades in (`ProfilePicture
  placeholder`). Pictures already copied stay at full size until they are read again: run
  `import-profiles` with a fresh read, or wait for the 30-day re-read.
- **Where a list opens** (`placeList`, `usePlace` in `components/suggest.tsx`). Down when the list
  fits, or when four rows and a half do (capped). Otherwise, for a field that asks (`scroll`:
  Collaborators only) and with a mouse or a trackpad, the page scrolls just enough, once, for it to
  open down; the caption's "@", Location and the Shoot page never move the page. It turns up only when neither makes room and there is
  more room above. Inside a dialog, a sheet or a `[data-suggest-bounds]` part (the Tag people photo,
  hint and strip, above Done) it stays inside that box, capped to the room on its side, and
  scrolls inside. A list with no room for one row is not shown.
- **More options.** A shut `Fold` is `visibility: hidden` once it has folded (360 ms), as well as
  inert and hidden from screen readers, so nothing in it is seen, hit or focused. It stays mounted,
  so a handle typed and not yet added is still there when it opens again.
- **Review fixes (round 2).** The first version unmounted a shut More options and lost typed
  text; the page scroll ran for every suggestion field; the dialog test laid out no dialog (and
  jsdom's 0 page width hid a 0-wide list); the pixel cap was 50 million; any resize error read as
  "no picture"; a clock step back lengthened a cached redirect. Each has a test.
- **Server.** packages/connect takes `sharp` 0.35.3 (prebuilt for Alpine, no install script). A
  deploy (`Production`, `deploy`) is needed for the thumbnails and the cache.
- **Tests:** 1844 by count: 1564 pass and 280 are skipped without a Postgres server. Typecheck,
  lint, format and the web build pass. Browser: Chromium at 1440x900 (scale 2) on a local core
  with the imported roster and its pictures: Collaborators opening down with every avatar shown,
  the Tag people list inside its dialog (low, high, and a tall photo that turns it up), and the
  initials while pictures load.

## 2.74.0 — 2026-11-20

- **Why.** The owner asked to bring back the old BrandFactory roster (Chloe's curated list), and
  to make the post page's people fields suggest it: Tag people offered nobody on the core.
- **Pack 1.19.0** (migration `0029_influencers.sql`, additive): `influencers`,
  `influencer_accounts`, `influencer_brands` and `account_profiles`, under the company's walls.
  `post_handles(draft)`. Moves `influencer.list`, `.read`, `.edit`, `.brand_link`, `.brand_unlink`, `.import`,
  `.profile_list`, `.profile_name`, and the internal `.picture_due`, `.picture_file`,
  `.picture_set`, `.profile_file`, `.profile_set`. Tests: `tests/influencers.json` (8 cases).
- **Import.** `pnpm -F @brandfactory/pack-brandbase import-roster --org <company> --csv <dir>
  [--names <file>]` reads the old project's exports. It writes by slug and handle, so it can run
  again. It links a person only where a brand's saved collaborators hold their handle, and it
  names saved handles from the researched list (high and medium confidence only). The exports stay
  out of git because they hold private notes. It was not run against production.
- **Server.** `POST /roster/pictures` starts a rate-limited run in the background. The run reads
  each due Instagram account through Business Discovery and copies its picture into our files. It
  stops at Meta's first rate limit and logs counts only. `GET /roster/pictures` answers the last
  run's counts. The Production workflow has the task `roster-pictures`. `POST /roster/profiles`,
  with the script `import-profiles`, brings in profiles read elsewhere. It copies each picture from
  Meta's hosts and fills only empty names.
- **Web.** No roster page: the owner dropped the Creators page after seeing three layouts.
  Collaborators is now a field of chips with the same ranked list as Tag people: the brand's
  linked people first, then the whole roster. A linked person's row ends with the brand's small
  coin. A pencil on any row fixes its name (a roster person's own, else the company's name for the
  handle).
- **Links from posts.** A person is linked to a brand while a saved Instagram feed post or reel of
  the brand names them as a collaborator or a tag; the link follows the posts. Once such a post
  goes out (a live Instagram job, or marked posted), the link is kept for good
  (`influencer_brands.source = 'posted'`, with the post). A story, or a post for Facebook alone,
  links nobody.
- **Review fixes.** The pickers offer only the brand's own company's people. The value typed in full
  comes first, so Enter takes it. Leaving a name field does not take the focus back. The picture
  routes are for owners and admins only. A picture's type and length are checked before it is read,
  and the read is capped. A failed read waits 30 days. The import adds by default (`--update`
  writes over). The roster list leaves the private notes out. A late roster read no longer
  overwrites a newer name. The Feed test runs on a fixed clock.
- **Tests:** 1823 by count: 1543 pass and 280 are skipped without a Postgres server; the pack's
  tests also pass on Postgres 16 (488). Typecheck, lint, format and the web build pass. Browser:
  Chromium screenshots of the pickers and the pencil, at laptop width, on a local core with the
  imported roster and its pictures.

## 2.73.0 — 2026-11-18

- **Why.** The owner asked for capture with no setup: a person just DMs a reel or a post, and a
  click on the tile opens the original on Instagram.
- **Pack 1.18.0** (migration `0028_capture_open.sql`, additive: a capture's person may be empty;
  it keeps the sender's name, @handle and the post's address). New `capture.take` claims a share
  for anyone; `capture.file`, `capture.save` and `capture.drop` run as `META_WEBHOOK_AS`, and a
  save counts only its own sender's tap. The pasted link keeps `addedBy` and `link` (the post on
  Instagram, or our copy). `capture.code`, `capture.link`, `capture.sender` and `capture.claim`
  are gone; their tables stay.
- **Server.** No LINK flow and no `POST /capture/code`. The brands offered are the ones
  `META_WEBHOOK_AS` reaches, the sender's last first. The sender's name comes from the Inbox's own
  lookup (`readSenderName`, now shared). The post's address: (a) the payload's URL, (b) the message
  read with the Page token, (c) a media id's `permalink`, as the Feed reads it, else (d) our copy;
  the log counts which. `META_CAPTURE_SENDERS` (optional usernames): anyone else's share is a DM
  for the Inbox.
- **Web.** Shared says "Or share a reel or a post to @handle on Instagram." (no code card). A
  captured tile opens its post in a new tab, with "Open on Instagram" on hover; its pick mark still
  picks it. The account line says "Added by @handle".
- **Tests:** 1792 by count: 1520 pass and 272 are skipped without a Postgres server. Typecheck, lint, format and the web build pass. Browser: Shared with a
  captured reel, at laptop width, before and on hover.

## 2.72.0 — 2026-11-18

- **Why.** The owner wanted to see the failed list with many posts, and to clear a failure from
  the calendar without opening the post or posting it.
- **What changed.** `schedule/failed-menu.tsx`: the pill opens the list for one failure too, so
  its × is in reach; the row still opens the post. Each row has a small × ("Move to drafts") on
  hover, on keyboard focus and always on touch; it folds the row away (260 ms), then moves the post
  to drafts, and the count follows; with none left the pill goes. A refusal unfolds the row
  again. At rest the × takes no space, so the logos sit at the row's edge; on hover or focus its
  slot opens (180 ms) and the logos slide over. No × for a post already live on one account (`isPartlyOut`, the post page's rule). The
  list is at most about seven rows tall and scrolls inside the menu, with a thin bar and a fade at
  an edge that has more. The move is one hook, `useMoveToDrafts` in `posts-store.tsx`, which the
  post page's "Move to drafts" now uses too.
- **Tests:** 1741 by count: 1473 pass and 266 are skipped without a Postgres server. Typecheck,
  lint, format and the web build pass. Browser: the Schedule page on a local core with 1, 3 and 12
  failed posts at laptop width, through to the last ×.

## 2.71.0 — 2026-11-18

- **Why.** The owner demos capture on 19 Nov: a marketer DMs a reel or a post to our capture
  Instagram account, and it lands at once in the right brand's Ideas, under Shared. The Meta app is
  still unpublished, so Meta may send no webhook: the owner asked for a DM read as a fallback.
- **Pack 1.17.0** (migration `0027_capture.sql`). Tables `capture_codes` (a code's HMAC-SHA256 under the app secret only),
  `capture_senders`, `captures`, `capture_seen`, walled to the person's own rows and to the capture
  account's reach. Internal moves `capture.code`, `capture.link`, `capture.sender`,
  `capture.claim`, `capture.file` (upload), `capture.save`, `capture.drop` and
  `account.meta_list`; `account.forget` deletes an Instagram account's sender links and codes. A
  saved capture is a pasted link of the brand: a reel (with its video) or a carousel.
- **Server.** `meta-capture.ts`: the capture account comes from `META_CAPTURE_BRAND`'s Instagram row
  (no separate id). The webhook's handler runs the capture before `batchesOf`: a LINK code, a brand
  tap and a linked sender's share never reach the Inbox; everything else does, as before. Five
  wrong codes an hour stop the checks; an unlinked sender gets one how-to reply a day. The share is
  claimed before any reply, its media is copied after the 200 (Meta's hosts only, streamed, 100 MB
  cap), and the brand is asked with up to 13 quick replies (the last brand first), or saved at
  once for one brand. A deleted message deletes its capture. `GET /capture` and
  `POST /capture/code` serve the Ideas page. `meta-poll.ts`, started in `host.ts` as
  `META_WEBHOOK_AS`: Instagram comments once a minute (`inbox.meta_receive`, `idOf(comment id)`),
  and DMs every 30 seconds through the webhook's own handler (`META_POLL_DMS`, on unless `off`;
  for Development mode only, switch it off once webhooks arrive). Both start from the link time and
  log counts only. `META_CAPTURE_ACCOUNT` (2.70.0) is gone: the capture brand's Page keeps its
  webhooks by `META_CAPTURE_BRAND` instead, so no account id can drift from the linked row.
- **Web.** Shared is always on, on the live app (finding 2), with "Or share a post to @handle. Add
  from Instagram" and a code card; the "+" offers only Pinterest there. A reel shows its own first
  frame (`<video preload="metadata">`) and a play mark. The page reads the brand every 10 seconds
  while open. The privacy page says what capture keeps.
- **Production.** A new Production task, `agent-loadout` (`scripts/widen-agents.ts`), adds moves to
  the agents that hold `inbox.meta_receive`. The owner sets `META_CAPTURE_BRAND`.
- **Tests:** 1801 by count: 1522 pass and 279 are skipped without a Postgres server (13 new pack cases in `tests/capture.json`, 16 in `meta-capture.test.ts`, 1 in `capture.test.tsx`). Typecheck, lint, format and the web build pass. Browser: a local core on
  Postgres 16 with the connect host (Meta stubbed), signed LINK, share and quick-reply deliveries,
  and the Ideas page before and after the capture landed, at laptop width.
- **CI.** Bubbles' test "stops a turn whose runtime is still starting" raced a 30 ms wait against
  the fake runtime's start and failed on CI; the fake runtime now takes `FAKE_INIT_DELAY`, and the
  test starts it in 1 s.
## 2.70.0 — 2026-11-18

- **Why.** The owner demos the Meta Inbox on production on 19 Nov, and the team reported "DMs do
  not work, and Insights shows no data". Checked first: no merge removed Make, production has
  Meta on and its webhook answers, and Insights shows no figures on the core by design. The Meta
  app is in Development mode, so Meta sends no webhooks (the owner publishes it). Reproduced: the
  web app showed a new DM only after a reload, and on a local core the Inbox page crashed when it
  opened a complaint the server holds.
- **What changed.** `docs/completions/meta-inbox-live-phases-1-to-6.md`. Web: `lib/live.ts` reads
  `GET /events/brandbase` with the session token in the header and opens it again after 1 to 30 s;
  `RemoteSync` reloads the brand one second after a change (outside the Inbox it waits while
  someone types), and the Inbox reloads every 5 s while the signal is down; the open message stays
  open when a newer one arrives; the send-to menu reads the server's people; a reply Meta refused
  says so in the thread, with its words in the box; the Connections return page says which
  permissions Facebook did not give and why Instagram was not linked. Server
  (`packages/connect`): attachment words; the sender's name and @handle from
  `GET /{IGSID}?fields=name,username` with the brand's Page token, once per sender a day (needs
  `account.read` in `META_WEBHOOK_AS`'s loadout); one log line per delivery with its counts
  (`standby` too) and one a minute for refused signatures; `GET /me/permissions` after the sign-in;
  `/meta/select` links the Page when Instagram is refused and says why; `META_CAPTURE_ACCOUNT`
  (optional) keeps that Page subscribed. No pack change, no migration.
- **Tests:** 1758 by count: 1491 pass and 266 are skipped without a Postgres server; one Make
  test (`make.test.ts`, not changed) ran past its 30 s limit while other runs shared the machine,
  and passes alone (8 of 8). Typecheck, lint and format pass. The web build passes with
  `next build --webpack`; Turbopack's build cannot download Google's fonts in this sandbox (curl
  can), so CI's build is the check for it. Browser (Chromium, 1440 wide): the Inbox before and
  after two signed deliveries with no reload, a refused reply, and the return page's two lines.

## 2.69.1 — 2026-11-18

- **Why.** The owner read the round "1" on a Feed tile and could not tell it counts views.
- **What changed.** `posted/posted-page.tsx`: the views badge on a post's cover shows the word,
  "1 view" or "2.4k views", on Instagram posts read from Meta and on TikTok videos (the play mark
  is gone from both); reach and likes keep their eye and heart. A tile's label for a screen
  reader agrees too: "1 view", not "1 views" (`one` in `posted/model.ts`).
- **Tests:** 1737 by count: 1471 pass and 266 are skipped without a Postgres server. Typecheck,
  lint, format and the web build pass. Browser: the Feed's Instagram tab at laptop and phone width.

## 2.69.0 — 2026-11-16

- **Why.** The owner wants a post to go out at once, for a test post among others. The live app
  only scheduled: 2.47.0 hid the demo's "Publish now" while Make posted at the slot only. The core
  has taken `when: 'now'` since `post.schedule` was written.
- **What changed.** `docs/completions/post-now-phases-1-to-1.md`. A quiet "Post now" button beside
  Schedule (the owner's pick of three options; the demo's menu is gone). The post is saved and sent with `when: 'now'`, and the outcome page follows its
  jobs (the brand reloads every 4 s, at most 5 minutes; only reads after the send count). An account
  that is planned only beside them shows "Planned only" and holds nothing up. Every account failed
  reads "Not posted" with a cross. The demo's word changed from "Publish now" to "Post now".
- **Failed post page.** The failed note is a white card like the rest of the page (the owner's
  pick of three): "Not posted on <slot>", the reason in plain words, Connect and a quiet "Move to
  drafts". It comes down into place with two red rings, and its dot rings four times, so the eye
  goes to the top; the page scrolls to it if needed. A failed post whose day has gone opens on the
  next free slot, so Schedule works at once.
- **Phone and tablet.** Checked in Chromium (Pixel 7, iPad Mini) and WebKit, Safari's engine
  (iPhone 15, iPad Mini): no page scrolls sideways and no script error. The calendar's failed
  posts say why in the same plain words as the post page ("no connector social" was shown as it
  came), the card's dot sits by its first line, and "Fix it" on a narrow week column no longer
  breaks across two lines. The Xcode iOS Simulator is not run: this session has no Mac.
- **Review.** Two passes. The first fixed: an account with no job (TikTok beside Instagram, or Facebook on a
  Story it cannot post) stayed "Sending" for ever; "Post now" stayed picked once a post turned
  planned only; the page said nothing after its 5 minutes; "Not posted" could show with no account.
- **Tests:** 1736 by count: 1470 pass and 266 are skipped without a Postgres server. Typecheck,
  lint, format and the web build pass. Browser: the Post now button, the sending page and the
  local core's own answer, and the live answer.

## 2.68.0 — 2026-11-15

- **Why.** On 15 Nov a post that tagged and invited a private account was refused whole at its
  time: Instagram's API tags and invites public accounts only, and the person learned it only from
  the failed post. Task 2 of `docs/executing/post-people-handoff.md`.
- **What changed.** `GET /brands/:brand/instagram/accounts/:handle` (`meta-collabs.ts`) asks
  Business Discovery as the brand's Instagram account and answers `confirmed`, `unconfirmed`
  (Meta cannot find the user: personal, private or misspelled) or `unknown` (any other refusal, so
  a missing permission never warns on every name). Stored nowhere. The post page shows one line
  under Collaborators, under Tag people and in the tag editor for an `unconfirmed` account, and
  nothing otherwise. Meta's "cannot be accessed" refusal becomes a sentence that says what to do.
  `docs/completions/tag-account-check-phases-1-to-1.md`.
- **Review.** One pass; three low findings, two fixed (the tag line twice while the editor is
  open; a failed read kept for the tab), one kept by design (a dead token is silent here, and the
  send asks to reconnect).
- **Release.** No pack change: merge to `main` (Vercel deploys the web app), then **Production**
  `deploy`. Then check a business account and a made-up name on the live app: two `unknown`
  answers mean the Meta app lacks a Business Discovery permission.
- **Tests:** 1717 by count: 1451 pass and 266 are skipped without a Postgres server;
  `scripts/test-pg.sh` ran the core's 726 on Postgres 16, all pass. Typecheck, lint, format and the
  web build pass.

## 2.67.0 — 2026-11-15

- **Why.** On the live app the post page let a person set collaborators, tags, a first comment, a
  location, a crop, an AI label and a Facebook audience, and none of them reached Meta: the job's
  payload had the caption, the files and "Also show in the feed" only. A Save on a scheduled post
  kept the old yes, so its job was refused at its time. Reproduced on a local core first.
- **What changed.** See `docs/completions/post-options-phases-1-to-1.md`. Pack 1.16.0
  (`post.publish_job`'s payload adds `collaborators`, `tags`, `comment` only when set, so waiting
  jobs keep their yes; a live job keeps the connector's note; new internal move `post.ig_media`).
  `meta-post.ts` sends `collaborators`, `user_tags` and the first comment; `meta-collabs.ts` reads
  each invite's state. The web app cuts a crop before it sends, places tags on the photo as it
  posts, re-sends a scheduled post's waiting jobs on Save, and hides what cannot reach Meta.
- **Review.** Three adversarial passes; the first two found eight defects, all fixed with tests,
  and the third was clean.
- **Release.** The new workflow **Production** (`.github/workflows/production.yml`,
  `docs/cloud-sessions.md`) runs the release from GitHub, so a cloud session needs no one's
  computer: `release` 1.16.0 (people's loadouts follow it), `deploy`, and `check` (how each
  Instagram and Facebook account is linked). `scripts/test-pg.sh` runs the core's tests on the
  image's Postgres 16.
- **Tests:** 1705 by count: 1438 pass and 266 are skipped without a Postgres server; on Node 22
  `packages/core/src/text.test.ts` failed (it compares Unicode tables; the repo pins 24.13.0), and
  on Node 24.13.0 it passes. `scripts/test-pg.sh` ran the core's 726 tests on Postgres 16, all
  pass. Typecheck, lint, format and the web build pass.

## 2.66.6 — 2026-11-08

- **Why.** A second review of the Meta code (Opus and Sonnet, against Meta's documents) before
  the first real login. It found no blocker; these three would hurt a real brand.
- **What changed.**
  - `meta-post.ts`: `definite` counts only codes above 2 that are not transient. Instagram's -1
    ("server error, try again") and -2 (timeout) can come after a post went live, so a publish or
    an Inbox reply that fails this way now says it may have gone, and a person does not post it
    twice. A few stated refusals under -1 and -2 now say this too, which is the safe side.
  - `meta-inbox.ts`: `BAD_INPUT` and `CONFLICT` join `NOT_FOUND` and `VALIDATION` as refusals
    the webhook logs and answers 200. A refusal of the principal itself (removed, or its loadout
    without the move) still answers an error, so a fix within the hour stores what Meta resends.
  - `meta-routes.ts`: when `/meta/select` cannot link the Page's Instagram account (another brand
    holds it), the Page, already linked, still gets its webhooks, then the refusal is answered.
    Before, its comments and DMs never came.
  - `meta-direct-plan.md`: which webhook refusals are dropped and which Meta resends.
- **Not fixed, on purpose.** The wait for a slow Reel, Reconnect from Make breaking waiting
  approvals, the brand's own Instagram replies coming back, large numeric ids, and the carousel
  cap of 10 wait for the real test.
- **Tests:** 1425 by count (264 skipped without a Postgres server). Typecheck, lint and format
  clean. Each new test fails without its fix. `next build` was not run; CI's build step already
  fails on Turbopack's Google Fonts error. Nothing here has run against real Meta.

## 2.66.5 — 2026-11-07

- **Why.** The test added in 2.66.4 for when a Page's webhooks turn on built five servers in one
  test. It passed on the Mac and timed out at 30 seconds in CI.
- **What changed.** It is now five tests with the same setups and the same expected results. No
  production code changed.
- **Tests:** 1424 by count (264 skipped without a Postgres server). `meta.test.ts` was rerun (20
  pass), with typecheck and lint; the full suite was not rerun. CI's build step was already failing
  on Turbopack's Google Fonts error at a89bf81, and this does not change that.

## 2.66.4 — 2026-11-07

**Why.** A review of the Meta code before any real login. All tests use a fake Meta, so the review compared each call with Meta's documents and looked for failures a fake cannot show.

**Change.**

- `meta.ts`: the sign-in link sends `override_default_response_type=true`. Meta's document requires it in its SDK example and does not mention it in the manual flow, so only a real login proves it is needed.
- `meta-inbox.ts`: text is cleaned after each cut (no NUL, no half of an emoji); a time past year 9999 lands as now. A batch refused `VALIDATION` or `NOT_FOUND` is logged and left behind, because Meta unsubscribes a Page after an hour of errors. A failure that can pass still answers an error.
- `meta-routes.ts`: `/meta/select` tests an empty `inbox.meta_receive` as `META_WEBHOOK_AS`, and needs `META_APP_SECRET`. On a definite no the Page links, is unsubscribed and answers `webhooks: false`; `/connect/meta` says so.
- Pack 1.15.1: `secret` on `inbox.meta_receive` (`items`) and `inbox.meta_claim` (`text`).
- `model.ts`, `composer.tsx`: a Story that is really sent takes one file, and JPEG on Instagram.
- `meta-direct-plan.md`: Meta's one-hour unsubscribe, the release order, the repair (connect again), Instagram's Connected Tools setting, and the loadout step moved to phase 2.

**Not fixed, on purpose.** Slow-video limits wait for real processing times. Reconnect's effect on waiting posts and the order of writes in a refused link are not changed. A dropped batch is only a log line.

**Test.** Typecheck, lint and format clean. 1420 tests (264 skipped without a Postgres server). `next build` fails on this machine, on `a89bf81` too, with a Turbopack Google Fonts error; `next build --webpack` passes. The branch where the probe's failure is not a definite no has no test. Nothing here has run against real Meta.

**Review.** Opus and Sonnet independently on the diff; a fresh Sonnet on the fixes to their findings. No blocker. Their confirmed findings are fixed.

## 2.66.3 — 2026-11-06

- **Why.** `core migrate brandbase 1.15.0` stopped at its own check: "a role that is not a
  superuser can call a superuser's function (postgres pg_reload_conf)". Supabase gives its
  `postgres` `pg_reload_conf`, and only its superuser can take it back. The check counts a role
  other than the one migrating that is a member of a pack role. `postgres` installed the core,
  so at install it was exempt; the CLI now migrates as `core_login`, and this was the first pack
  migrate since the move.
- **Production** (run by the owner as `postgres`, 6 Nov): `REVOKE pack_admin, pack_migrator,
  pack_runtime FROM postgres GRANTED BY postgres`, the grants migrations 0001 and 0004 made to
  their installer. Not enough alone: `supabase_admin` also grants each pack role to `postgres`
  with ADMIN only, and we cannot remove that.
- **Change** (`packages/core/src/migrate.ts`): the check counts a membership only with INHERIT or
  SET, the options that let a member act as the role. With ADMIN alone a member cannot.
  On production the check now finds no role.
- **Test** (`postgres.test.ts`, on Postgres 17): a role with ADMIN-only pack roles and
  `pg_reload_conf` lets the migrate go on; given SET, it is refused. Without the change the test
  fails with the production error.
- **Review** (Sonnet): clean. A member with ADMIN alone has none of the role's rights and cannot
  SET to it; if it grants itself SET or INHERIT, the next migrate refuses again. Behaviour on a
  superuser (Fly) is unchanged. Noted, not changed: memberships through another role are not
  followed, as before.

## 2.66.2 — 2026-11-06

- **Why.** The first pack release since the move to Supabase stopped at `core publish`: "the dev
  sign-in is refused in production". A remote `DATABASE_URL` makes the run production, and the
  CLI's `actor()` called the server's `loadEnv`, which then also needs `FILES_SECRET`, Supabase
  files and `AGENT_SECRET`. Before the move the CLI reached `brandbase-db` through a tunnel on
  localhost, so the dev sign-in passed.
- **Change** (`packages/core/src/env.ts`, `cli.ts`): `loadCliEnv` reads the sign-in and
  `CORE_ENVIRONMENT` with the same rule (no dev sign-in on a remote database or in production);
  `loadEnv` builds on it. The CLI needs `AUTH_PROVIDER=supabase`, `SUPABASE_JWKS_URL` and
  `CORE_ENVIRONMENT=production`, and a `core login <email>` (with `SUPABASE_URL`,
  `SUPABASE_ANON_KEY`, `CORE_PASSWORD`).
- **Review** (Sonnet): clean; the server's settings are unchanged.

## 2.66.1 — 2026-11-03

- **Why.** The final review of `feat/meta-direct` (Opus and Sonnet) found no blocker; these are
  its fixes, each with a test where one can fail.
- **Replies** (`meta-inbox.ts`): Meta's codes 1 and 2 and `is_transient` after a send mean it may
  have gone (`meta-post.ts`'s `definite()`, now shared): the message closes as `unknown`. After
  Meta takes a reply, a failing record is tried again, then logged; the person sees it sent.
- **Agents:** a job an agent fires reads the account as that agent, so the agent needs
  `account.read` (tested both ways; release check 1 in the plan).
- **Webhook:** a delivery for an account no brand within the principal's reach holds is logged as
  an error with its platform and account; the plan has a read-only check of the principal's
  companies against the operator's list.
- **Time** (`meta-post.ts`): Instagram may process for 150 s (was 95 s); the publish starts by
  165 s; reads after it by 170 s; no status read starts once the wait is over; Meta's fetch of a
  Page video (`upload`) ends by the time the publish must start. Every path stays inside the
  core's 240 s.
- **Retention** (Platform Terms §3.d.i.2): `inbox.meta_receive` takes `removed`: a Page comment
  removed (`verb: remove`) and an Instagram DM deleted (`is_deleted`) are deleted here; picking
  another Page deletes the old Page's messages (`inbox.meta_forget`). Privacy says the reply and
  its writer are kept, and for how long. `brand.state` gives the screens only whether a message
  came through Meta, never the senders' ids.
- **Who may link** is checked at `POST /brands/:brand/meta/connect` (`account.meta_check`), before
  Facebook's dialog.
- **Composer:** a Reel to a Page linked through Meta says "Who can see this on Facebook: Public",
  as Meta's Reels Publishing API asks ("Sharing Disclosure", "Privacy / Who can see this?").
- **Docs:** `publish_video` is not asked for (Meta's Reels and Page Stories docs need
  `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`); the payload names `via` only;
  phase 4's loadout lists every new move; release checks for Meta's fetch of our signed links
  (keep "Require App Secret" off until it passes), Instagram comments at app level with Advanced
  Access, deleted Instagram comments (no event), and the long Reel limit.
- **Review** (Sonnet): confirmed the fixes; a status read could still start after the wait and
  outlast the core's limit (fixed, with a test). Open: the retry of a failed record after a sent
  reply has no test.

## 2.66.0 — 2026-11-03

- **Why.** Phase 5 of `docs/executing/meta-direct-plan.md`: counts for the accounts linked
  through our own Meta app, within what the permissions allow and what Meta still serves.
- **Server** (`packages/connect/src/brandbase/meta-insights.ts`): `GET
  /brands/:brand/meta/:platform/posts` reads the account as the person (the brand walls), opens
  the Page token and answers `{ posts }` in the TikTok videos' shape, with `cache-control:
  no-store`. Instagram: `/{ig}/media` (likes, comments, permalink, cover) and each post's
  `views` from `/{id}/insights` (`impressions` is deprecated for media after 2 July 2024); a post
  whose views do not load keeps its other counts. Facebook: `/{page}/posts` with reactions,
  comments and shares; no views, as `post_impressions` is deprecated above v25. Links and covers
  must be https. A dead token is `META_RECONNECT`; an account not linked through Meta is
  `META_NOT_LINKED`.
- **Web app:** on the core, the Feed's Instagram or Facebook tab for an account linked through
  Meta shows those posts in the same grid as TikTok's videos, each opening on the platform; a dead
  token says "Connect Instagram again to show its posts here." Make's read-back stays for
  accounts linked through Make. Privacy says the counts are read each time and not stored.
  Screenshot of the Feed, desktop and phone.
- **Review** (Opus and Sonnet, code and Meta's docs): the Graph fields and metrics match Meta's
  current pages. Fixed: a photo showed TikTok's play mark and was read as "Video" (now "Post",
  no mark); a Page's reactions were called likes (now "reactions"); Meta's rate limit or a dead
  token in a view read now stops the read instead of showing posts with no views; an account
  linked another way since the page loaded offers Reconnect; `read_insights` is not asked for, as
  nothing reads Page insights. Open: on a phone a Facebook post shows no count on its cover (no
  views); 20 view reads per Feed open, each up to a minute.
- **Tests:** three in `meta-insights.test.ts` (the counts, `no-store`, the rate limit, a dead
  token, another company's brand), three in `meta-posts.test.tsx` (the grid, Reconnect, an
  account linked through Make keeps Make's read-back and asks Meta nothing).

## 2.65.0 — 2026-11-03

- **Why.** Phase 4 of `docs/executing/meta-direct-plan.md`: the Inbox shows real comments and
  DMs for a brand linked through our own Meta app.
- **Pack 1.15.0:** migration `0026_meta_inbox.sql` adds `inbox_messages.external` (the comment's
  id, or the person a DM came from). New internal moves: `inbox.meta_receive` (the webhook's
  batches, into the inbox of the brand that holds the account, within the principal's walls,
  once per Meta id), `inbox.meta_read`, `inbox.meta_done` (sent, or failed and back in the
  inbox), `inbox.meta_hidden`.
- **Server** (`packages/connect/src/brandbase/meta-inbox.ts`):
  - `batchesOf` reads a Page's Messenger messages and `feed` comments, and an Instagram account's
    DMs and `comments`, leaving out echoes, the brand's own comments, reactions and reads. Our id
    is made from Meta's, so a delivery Meta sends again is kept once.
  - The webhook stores them as `META_WEBHOOK_AS`; without it, it only counts them.
  - `POST /brands/:brand/inbox/:id/meta-reply`: claims the message (`inbox.reply`), then a DM
    goes from the Page (`POST /{page-id}/messages`, `messaging_type: RESPONSE`, up to 1000 bytes),
    a comment as a reply (`/{comment}/replies` on Instagram, `/{comment}/comments` on Facebook).
    A DM more than 24 hours old is refused in words (Meta's standard messaging window); no message
    tags. Meta's refusal brings the message back to the inbox with the reply kept.
  - `POST /brands/:brand/inbox/:id/meta-hide`: `hide=true` on Instagram, `is_hidden=true` on
    Facebook.
- **Web app:** the Inbox on the core shows these messages beside any the server held before, with
  their real times; Send goes to Meta; a comment has Hide. With no AI replies for them, the box
  says "Write a reply". Privacy says what is kept of comments and messages and how to have them
  deleted. Screenshots of the Inbox, desktop and phone.
- **Review** (Opus and Sonnet, code and Meta's rules): a reply whose answer was lost came back to
  the inbox and could be sent twice (now `unknown`: out of the inbox, "check the account"); a
  server stopping mid-send left a message hidden for ever (the claim, `inbox.meta_claim`, now
  keeps it in the inbox and frees it after five minutes; column `reply_at`); Hide could overwrite
  a reply on its way (guarded); a delivery with an impossible time failed for 36 hours (falls
  back to now); the plain reply move could mark a Meta message answered with nothing sent (rule
  `inbox.not_meta`); an account no brand holds was dropped silently (rule `account.meta_held`,
  logged); disconnecting Facebook kept the brand's comments and DMs and their senders' ids, which
  Platform Terms §3.d.i asks us to delete (`inbox.meta_forget`, run on disconnect; Privacy says
  so). The README's permission list for the app is corrected (`pages_read_user_content`,
  `pages_manage_metadata`, `instagram_manage_messages`, `pages_messaging`), and the plan lists
  what each App Review screencast shows. Open: the UI shows no 24-hour hint before Send; a
  message's age is computed at load; deleted comments stay until disconnect.
- **Tests:** eight in `meta-inbox.test.ts` (reading deliveries, storing once and only for a brand
  in reach, the 24-hour window, a refused reply coming back, a lost answer, a stale claim,
  hiding, the plain reply move refused, deleting on disconnect, another company's brand), two in
  `meta-inbox-remote.test.tsx`, two cases in the pack's `tests/meta.json`.

## 2.64.0 — 2026-11-03

- **Why.** Phase 3 of `docs/executing/meta-direct-plan.md`: posting through our own Meta app,
  Stories included, which Make cannot post.
- **Core:** `Connector.send` gets `principal`, the principal of the call that fires it, so a
  connector beside the core reads with an internal move `as` it, under the same walls.
- **Pack 1.15.0:** `post.publish_job`'s payload names `via` (`meta` or `make`, from the account's
  details). A yes stored before no longer matches: see the release steps.
- **Server** (`packages/connect/src/brandbase/meta-post.ts`):
  - `metaSender` reads the brand's account as the job's principal, checks it is the one the
    person approved and was linked through Meta, opens its Page token, and posts.
  - Instagram: a container per file (`STORIES`, `REELS` with `share_to_feed`, carousel items and
    `CAROUSEL`), a wait every 5 s until each container is `FINISHED` (95 s at first, 150 s since 2.66.1;
    `ERROR` or `EXPIRED` fails it), `media_publish`, then the permalink.
  - Facebook Page: one photo (`/photos`), several (unpublished photos, then `/feed` with
    `attached_media`), a Reel (`video_reels` start, Meta fetches the file on
    `rupload.facebook.com`, finish with `video_state=PUBLISHED`), a photo story (an unpublished
    photo, then `photo_stories`), a video story (`video_stories`, the same three steps).
  - Checks first, in words: JPEG only on Instagram, MP4 or MOV, one file for a story or a Reel, up
    to 10 in a post, no video in a Facebook post.
  - Failures: up to the call that publishes, nothing went out (`NotSent`, with Meta's words, or
    "Connect Instagram again" for a dead token). At that call, a lost answer, Meta's codes 1 and 2
    or `is_transient`, or an answer without an id say it may have posted (`MayHavePosted`).
    Graph takes no idempotency key: the core uses a person's yes once, so the core never sends one
    job twice; a person's retry is a new yes and posts again.
  - `socialConnector`: `via: meta` goes through Graph (refused in words when the server has no
    Meta app), anything else through Make as before. Its time limit is 240 s.
- **Web app:** a Story is offered on, and sent to, the accounts linked through Meta; an account
  still linked through Make stays on the post as planned. The New menu offers Story the same way.
- **Time:** the connector's limit is 240 s (under the core's 240 s stop wait). Inside it, waits
  for Instagram end by 95 s, the call that publishes starts by 125 s or nothing is sent, and the
  reads after it start by 165 s, so a send never outlasts the core's limit and posts after the
  core called its outcome unknown.
- **A Page video goes live after the finish:** the send reads `/{video}?fields=status` until
  `publishing_phase.status` is `complete`; an error there, or no answer in time, says it may have
  posted and to check the Page.
- **Review** (Opus and Sonnet): a send could outlast the core's limit and post afterwards (fixed,
  as above); a Page Reel or video story was marked live on Meta's hand-over (fixed); a Facebook
  account ticked from the last post was hidden on a Story yet stayed on it (now shown, with
  "Make can't post a Story to Facebook"). Open: a job fired by an agent needs `account.read` in
  the agent's loadout, untested; a yes stored before 1.15.0 no longer matches (release step 4).
  A second pass (Opus, the fixes and Meta's rules): every write before the publish, and the
  upload, now also stops at 125 s; a Page video counts as live only when Meta says its
  publishing is complete; the test of the publish limit now fails without it. Meta's rules are in
  the plan's table, with each page's date: the Privacy page gains "Facebook and Instagram" (what
  is kept, what for, how to delete it), which is the deletion instructions URL for the app's
  settings; `ads_management` and `ads_read` may be needed for a Page reached through a business
  portfolio; the user token's use for scheduled posts is noted for App Review.
- **Tests:** eleven in `meta-post.test.ts` (each shape through the scheduler with a fake Graph,
  each failure's answer, the waits and the time limit), one in `effects.test.ts`, one in
  `meta-composer.test.tsx`.

## 2.63.0 — 2026-11-03

- **Why.** Phase 2 of `docs/executing/meta-direct-plan.md`: the brands' Instagram and Facebook
  accounts link through our own Meta app, not typed ids.
- **Server** (`packages/connect/src/brandbase`):
  - `meta.ts`: the Graph client (v26.0, `appsecret_proof` on every call with a token, POST with a
    form body, GET and DELETE with a query), the Facebook Login for Business dialog
    (`config_id`, `response_type=code`, no `scope`), the code to a long-lived user token to
    `/me/accounts` (Page tokens that do not expire, and each Page's Instagram business account),
    and the Page's webhooks on and off (`subscribed_apps`).
  - `meta-routes.ts`: `POST /brands/:brand/meta/connect`, `POST /meta/callback` (the Pages and a
    sealed ten-minute choice; the Page tokens reach the browser only inside it), `POST
    /meta/select` (the `facebook` row and the `instagram` row, each with the Page token sealed to
    it, `details.via = 'meta'`; the Instagram account of a Page linked before goes first, and the
    old Page's webhooks turn off), `DELETE /brands/:brand/meta` (forgets first, so only an owner or
    admin reaches Meta, then turns the webhooks off). A Page whose webhooks do not turn on still
    links (`webhooks: false`, logged): Meta needs `pages_manage_metadata` for that.
  - `env.ts`: `META_APP_ID`, `META_APP_SECRET`, `META_CONFIG_ID`, `META_REDIRECT_URL` (https), all
    four or none, with `TOKEN_ENCRYPTION_KEY`. `GET /platforms` says `meta`.
  - `make-routes.ts`: an id typed for Make over a Meta link makes the account Make's again.
- **Pack 1.15.0:** `brand.state` gives `via` for the Instagram and Facebook accounts.
- **Web app:** with `meta` on, Connect on Instagram or Facebook opens Facebook's sign-in; the new
  `/connect/meta` page links the only Page at once or asks which Page is the brand's; Disconnect of
  a Meta-linked account forgets the Page and its Instagram account together. The rows say "Posts,
  reels and stories". Screenshots of the page list and the declined sign-in, desktop and phone.
- **Review** (Opus and Sonnet): a plain member could turn a Page's webhooks off before the forget
  refused them; a refused Instagram link could leave the old Page's Instagram row; the old Page
  stayed subscribed; DELETE sent its token in the body; a Make re-link kept `via: meta`; no https
  check on the redirect. All fixed, each with a test. Open: a member who cannot link still sees
  Facebook's screens before the 403; `webhooks: false` is not shown to the person.
- **Tests:** fourteen in `meta.test.ts`, three in `meta-return.test.tsx`, two in
  `meta-remote.test.tsx`; the `/platforms` tests expect `meta`.
## 2.62.5 — 2026-11-03

`fix/legal-gaps`. The owner asked whether Terms and Privacy were complete. They were enough for TikTok's review but missed common items, now added:

- Terms, Who may use it: for a business, 18 or older.
- Terms, Liability: no liability for indirect losses, or for a post that goes out late or not at all, as far as the law allows.
- Terms, Changes and law: the date at the top shows the version; important changes by email; Singapore law.
- Privacy, Where: Vercel serves the website and sees each visitor's IP address.
- Privacy, Your browser: the sign-in, the last brand opened and the last accounts picked, in the browser's storage (checked in the code: `lib/remote.ts` and the brand and account pickers); no analytics or tracking in the app.
- Privacy, Changes: as for Terms.

Not reviewed by a lawyer. The Meta text for Privacy is on `feat/meta-direct` and lands with Meta. Checked on desktop screenshots. 757 web tests pass.

## 2.62.4 — 2026-11-03

`fix/landing-team-line`. The owner wanted a line with Get started that says how to get access. "For your team" now reads "Email us to set up your brand. Free to start." above Get started, which opens an email to the team. "Mission Group" in the footer links to the group's website. Checked on a phone screenshot. 757 web tests pass.

## 2.62.3 — 2026-11-03

`fix/landing-copy-short`. The owner found the home page still too long. Every body text is now one short line:

- Hero: "Instagram, Facebook and TikTok on one calendar."
- Cards: "Every post, story and shoot.", "Pinterest boards and team ideas.", "Finished videos, sent as drafts."
- TikTok steps: "Link the brand’s TikTok to see its videos and stats.", "Send a planned video to TikTok as a draft.", "Edit and post it in TikTok. We never post for you."
- "Disconnect any time to delete its tokens."
- "For your team" keeps Get started and drops its sentence.

Checked on desktop and phone screenshots. 757 web tests pass.

## 2.62.2 — 2026-11-03

- **Why.** The home page a signed-out visitor sees (`welcome.tsx`) is what TikTok's app review
  films. Its copy was long, and two sentences started with the lowercase "brand base".
- **What.** Text only, no layout or behaviour change. The hero and "For your team" paragraphs open
  with what the visitor gets; the three cards, the three TikTok steps and the disconnect line are
  shorter. The wordmark stays lowercase, and no sentence starts with it. A Sonnet review checked
  each claim against the code (`tiktok.ts`, `tiktok-routes.ts`, `posted-page.tsx`,
  `tiktok-inbox.tsx`); its points (keep "where videos go", "Pins from", and the creator opening
  the draft) are in.
- 1616 tests: 1354 pass, 262 skip without a Postgres. Typecheck, lint and format pass. Checked in
  the browser at 1440 and 390 wide.

## 2.62.1 — 2026-11-03

- **Why.** An Opus review of the TikTok work against TikTok's published rules (Developers and API
  for Business). TikTok's token management page (2 Nov 2026): access tokens last 2 hours, refresh
  tokens 180 days, and every refresh returns a new refresh token to store. A refresh whose store
  then failed left the new token in memory only, and a restart lost it: the brand had to connect
  TikTok again. Developer Terms III.2(c) ask for a complete privacy disclosure.
- **What.** `tiktok-routes.ts`: the store after a refresh is tried once more; if that fails too,
  the request goes on with the new token, which the process keeps (failing it saved nothing and
  told the person TikTok refused the video). Tests: one failed store, and every store failing. Token comments and the connect README say 2 hours and 180 days. Privacy: TikTok keeps,
  besides the account, each inbox send's status and TikTok's reference for it, kept with the post
  until the post or brand is deleted or on request (a review found the first wording overclaimed
  deletion on disconnect).
- **Deferred:** `PULL_FROM_URL` instead of uploading the file (a Direct Post rule; it needs our
  storage domain verified with TikTok).
- 1614 tests: 1350 pass, 262 skip without a Postgres; the full run had two 30 s timeouts under load
  (make.test and tiktok.test), which pass alone (26 of 26). Typecheck, lint, format and build pass.

## 2.62.0 — 2026-11-03

- **Why.** Dani set up the Meta app "Mission Brandbase". Its Webhooks settings save only after
  Meta's check reaches a live endpoint, and the owner wants that before the app secret exists. The
  plan for the whole integration is `docs/executing/meta-direct-plan.md`.
- **The webhook** (server, `packages/connect/src/brandbase/meta-webhooks.ts`):
  - `GET /webhooks/meta` answers `hub.challenge` when `hub.mode` is `subscribe` and
    `hub.verify_token` equals `META_WEBHOOK_VERIFY_TOKEN` (compared in constant time). A challenge
    that is not a plain word is refused, so nothing a caller sends is written back as a page.
  - `POST /webhooks/meta` reads the raw body (5 MB at most: Meta batches up to 1000 changes),
    checks `X-Hub-Signature-256` (`sha256=` and the HMAC-SHA256 of the bytes with
    `META_APP_SECRET`, constant time) before it reads JSON, and hands the delivery on. It answers
    401 for a bad signature, 503 while the secret is not set, 400 for a body that is not a
    delivery, and 500 when the handler fails, so Meta sends it again (for up to 36 hours). The
    handler only logs the object and the number of entries for now.
- **Settings** (`env.ts`): `META_WEBHOOK_VERIFY_TOKEN` alone turns the webhook on;
  `META_APP_SECRET` beside it turns the deliveries on. Neither is in an all-or-none group.
- **Tests:** nine in `meta-webhooks.test.ts`, on the core's HTTP door with the account routes.
- **Release:** `docs/executing/meta-direct-plan.md`, "Phase 1". A review (Opus and Sonnet) found no
  defect; its test gaps (the 413, a delivery with no verify token) are closed.

## 2.61.5 — 2026-11-03

- **Why.** An audit of the signed-in pages a TikTok reviewer can reach (the test account sees one
  empty brand, Demo Kitchen): the app must not seem to use TikTok data it has no access for, and
  its TikTok access was `user.info.basic` and `video.upload` only. The owner then decided to
  request the Display API's `video.list` in the same review. TikTok wants each scope asked for
  used in the app and shown in the demo video, so the Feed now shows the account's own videos.
- **TikTok videos on the Feed** (server, `packages/connect`):
  - `SCOPES` adds `video.list`. A sign-in without all three is refused and its grant revoked, as
    before; the words are now "Allow everything brand base asks for on TikTok's screen".
  - `listVideos` calls `POST /v2/video/list/` (`max_count` 20, one page, no cursor) and keeps the
    id, the title (else the description), the cover and share links (https only, else null), the
    time, the length and the four counts (null when TikTok gives none).
  - `GET /brands/:brand/tiktok/videos` answers `{ videos }`. The account is read as the person
    (the pack's row rules: another company's brand is 404), the token refreshed by `access()`,
    and nothing of the videos is stored. No TikTok account: 409 `TIKTOK_NOT_LINKED`. A token
    without `video.list` (TikTok's `scope_not_authorized`, an account connected before this): 409
    `TIKTOK_RECONNECT`. Tests: four in `tiktok.test.ts`, and the scope test now expects three.
- **What, on the core only** (the static demo keeps its pretend TikTok):
  - Feed rail: TikTok shows only with the brand's TikTok account connected (`railOf`); with none,
    no "Connect TikTok" promise. Its tab is the account's videos: a 3:4 grid, the views and the
    length on each cover, the title and the four counts on hover, a click opens the video on
    TikTok in a new tab. One line each while it loads, when there are none, and when TikTok
    refuses; `TIKTOK_RECONNECT` shows "Connect TikTok again to show its videos here." with
    Reconnect TikTok (to Connections). The header shows no totals for TikTok. Tests:
    `rail-remote.test.ts`, `tiktok-videos.test.tsx`; the route is in `core-routes.ts`.
  - Home page (Connect step), Terms and Privacy: brand base reads the account's public videos and
    their counts to show them on the Feed, does not store them, and does not post to TikTok.
  - Feed rows: "Numbers arrive once the brand's Instagram and Facebook accounts are connected."
  - A posted post on TikTok shows no empty analytics card.
  - The phone preview shows no invented likes or comments when a post has no counts.
- 1605 tests: 1343 pass, 262 skip without a Postgres. Typecheck, lint, format and build pass.

## 2.61.4 — 2026-11-03

- **Why.** A check of the public pages against TikTok's guidelines before the resubmission
  ("Apps must not be for private or personal use"; the website must not be a landing or login
  page; a valid Privacy Policy). Privacy also still named Fly.io after the move to Supabase.
- **What.** Home page: "free to start", Get started, no "by invitation". Terms: how to get an
  account. Privacy: data and files with Supabase, the server on Fly.io; TikTok tokens kept encrypted
  while connected; disconnecting asks TikTok to withdraw access and deletes our tokens either way; a creator outside the team can ask for deletion. Contact:
  tech@missiongroup.com. Last updated 3 November 2026.
- 1598 tests: 1335 pass, 262 skip without a Postgres; the full run had one 30 s timeout under load
  (the pack's row-rules test, untouched here), which passes alone in 4.5 s. Typecheck, lint, format
  and build pass.

## 2.61.3 — 2026-11-03

- **Why.** The review before destroying `brandbase-db` (Opus and Sonnet) found that the pool had
  no connect timeout. On Fly's private network a connect always got an answer; to Supabase it
  crosses the internet, and a connect with no answer held its caller and a pool slot for ever
  (reproduced against an unreachable address).
- **Fix.** `src/db.ts`: `connectionTimeoutMillis: 10_000`, and `keepAlive` with a 30 s first probe (the Linux default is two hours). Test: "gives up
  on a server that takes the connection and never answers, so no call waits for ever" (it fails
  without the fix).
- **Checked live** (in the move plan): every page in Chrome, calls recorded on Supabase, the
  scheduler's 03:56 round, no other app on `brandbase-db`, an offline backup taken.
- **Open:** Supabase network restrictions, the wall for R1 that Fly's private network gave.
- 1598 tests: 1336 pass, 262 skip without a Postgres. Typecheck, lint, format and build pass.

## 2.61.2 — 2026-11-03

- **Why.** One service fewer to run: Supabase already held sign-in and files, and since 2.61.1 the
  core needs no superuser. Nobody used the app yet, so the move ran at once.
- **The move.** The roles made on Supabase as on Fly (passwords as SCRAM verifiers, from the
  Keychain); the four schemas dumped from Postgres 18 and restored into 17 in one transaction, with
  the app stopped. Every table has the same rows and contents on both sides (an md5 of each);
  owners, functions, row rules and privileges are the same. `core check-login` passes; Supabase's
  API roles reach none of the core's schemas.
- **The connection.** The direct host over IPv6 (2.9 ms to connect from the Fly machine, against
  0.6 ms to `brandbase-db`, and 8 ms to the pooler). Supabase signs it with its own root, so
  `DATABASE_URL` has `sslmode=verify-full&sslrootcert=/etc/supabase-ca.crt`, and `fly.toml` puts
  the root there. The same image, deployed as v132.
- **Checked.** `/health`, the start in the log, and in Chrome, signed in: Schedule, Ideas and Feed,
  every call 200, no console error. The 490 real-Postgres tests pass on Postgres 17.11.
- **Left.** `brandbase-db` stopped, not destroyed, until 17 Nov (the rollback).
- 1597 tests: 1335 pass, 262 skip without a Postgres; those two files ran on Postgres 17.11, 490
  tests, all pass. Typecheck, lint, format and build pass.

## 2.61.1 — 2026-11-02

- **Why.** A fresh review (Opus) before the merge found no blocker and two items to fix.
- **An idle connection ended by Postgres ended the core.** The pool had no `'error'` listener: a
  restart, a failover or `pg_terminate_backend` on an idle connection raised an unhandled event
  and Node stopped the process. It also failed the Postgres test file's runs (a forced drop in a
  teardown). `src/db.ts` now logs it; the pool has already dropped that connection. Test: "keeps
  serving when Postgres ends an idle connection of the pool" (it fails without the fix).
  A connection that dropped during a call (a network or proxy reset) did the same through the
  connection's own `'error'` event, which the pool hears only while the connection is idle (found
  by the review of this fix); each connection now has a listener, and the failed call drops it.
  Test: "keeps serving when a connection drops during a call" (it fails without the fix).
- **Deploy order.** The owner's steps say main is not deployed until they are done, and from
  which checkout steps 4 and 6 run. `fly-no-superuser.sh migrate` asks about 0011 to 0014.
- **Rehearsal on a copy of production.** `brandbase-db` dumped (read-only) and restored into a
  local Postgres 18 with its roles: core 0011 to 0014 applied as `core_login` in 2 s, both logins
  pass their checks, the new code serves every call, and the old code still serves on the
  migrated copy (the rollback). 12 real people, 262 reads and writes on brands of other companies:
  0 leaks before and after. A call alone takes the same time in both versions.
- **Recorded, not fixed:** in the plan's "Review before merge, not fixed".
- 1597 tests, none skipped (Postgres 18 in Docker); typecheck, lint, format and build pass.

## 2.61.0 — 2026-11-02

- **Why.** A final review of the whole branch (Opus and Sonnet) and a run on a local Supabase
  (`supabase db start`, Postgres 17.6, as `postgres` into the `postgres` database, as production
  would be) found two faults that stopped the branch from working on Supabase, and one in the
  owner's Fly steps.
- **A pack migration ran as the core's owner on Supabase.** Without a superuser PUBLIC keeps
  `set_config` and `query_to_xml`, so a migration could run
  `query_to_xml('select s'||'et_config(''role'',''none'',…)')`, a word no text check can see, and
  leave `pack_migrator` for the session's login: the installer, which owns the core. Reproduced: it
  read `packs.principals` and committed. Now a pack's migrations run from their own login (`core
  setup-migrator`; `core migrate <pack>` needs `MIGRATOR_DATABASE_URL` and refuses a login that
  holds more). The login holds `pack_migrator` and a new `pack_recorder`, which reads and records a
  pack's migrations through two functions of core 0014 and never a core migration. The same
  migration now gets "permission denied for table principals", and one that leaves an object its
  login owns (which no check reads) is refused after the statement. This was the plan's design
  (D1); phase 3 had left it out.
- **`core migrate` refused every Supabase database.** Supabase gives `postgres` `pg_reload_conf`,
  and the check after 0010 looked at every role on the server. Without a superuser it looks at the
  core's roles and their members only; with one, at every role, as before.
- **The owner's steps** (`docs/executing/core-no-superuser-plan.md`): the new secret was staged
  before the migration, so any release in between would have started the old code as
  `core_server`, which reaches no table. It is staged just before the deploy, other deploys stop
  for the window, and the recorded hashes of core 0001, 0009 and 0010 are compared first. The
  rollback takes the old URL from the clipboard. `prepare` also makes `pack_recorder` and
  `core_migrator`.
- **The README** described the old deploy (a superuser only, Fly's release step).
- **The brandbase demo scripts** (`demo/web.sh`, `demo/hour-rule.sh`) had not run since 2.58.0:
  the server refused their superuser URL. They now make `core_server` and `core_migrator` on
  their throwaway database and use them; both were run to the end on Postgres 18. The script's
  `secret` takes a port, for `core_migrator`'s URL through `fly proxy`.
- **On the local Supabase** (a script outside the repo): the install, the brandbase pack's
  migrations from `core_migrator`, calls through `core_server`, 20 escapes refused (role switches,
  a second claims row, the core's tables, `auth.users`, files, a forged setting, what a call may
  not leave), the API roles reach nothing of the core, and `core_server` cannot read
  `pg_stat_statements`. 35 of 35.
- **Tests.** `postgres.test.ts`: the Supabase-like install has `pg_reload_conf` on its installer
  and runs the escaping migration from a migrator login; the Fly upgrade makes `pack_recorder` and
  the migrator login in step 3, applies 0014 and migrates the pack from the new login. 1595, none
  skipped.
- **Recorded, not fixed** (the plan): the Postgres tests are not in CI; no start check that the
  core's migrations are current; pack migrations are slower (definitions read after every
  statement); a guest's timed call now fails with 500, not 403; inside its own call escaped SQL
  can write extra log rows for its own pack, or use up a waiting yes whose hash it knows.

## 2.60.0 — 2026-11-02

- **Why.** Production (Fly's brandbase-db) was installed the old way: the superuser applied core
  0001 to 0010, and a login made by the old `setup-login` owns the core and serves the app. The
  owner moves it to this branch's shape by hand; the steps must be right the first time.
- **The script** (`packages/core/scripts/fly-no-superuser.sh`), through `fly proxy`, with every
  password from the Keychain, read into a variable and passed by the environment or stdin:
  `prepare` (as `postgres`: `pack_server` and `core_server`, nothing changes for the site),
  `check` (`core check-login`, the server's start check, as `core_server`), `secret` (the new URL
  to the clipboard, for a staged Fly secret) and `migrate` (core 0011 to 0013 as the old login; it
  refuses `postgres` or any superuser, shows the database and asks first).
- **`core check-login`** (`src/cli.ts`): `serverLoginIsLimited` from the CLI.
- **The test** (`postgres.test.ts`, "upgrades a core made the old way"): the old shape (0001 to
  0010, the old login's ownership and roles), a pack published, promoted and holding data with
  the old code's own SQL, then steps 3 and 5 in the script's order; the old code's claims and its
  judge between the migration and the deploy; then the new code serving calls over the old data
  as `core_server`, its purge taking the old rows, and the old login promoting a new version.
- **The plan's steps** (`docs/executing/core-no-superuser-plan.md`): a backup that is checked to
  restore, the image noted, prepare, check, staged secret, migrate, deploy at once, and the
  rollback (the old image and URL run on the migrated database).
- **Review (Sonnet, twice).** The test ran the steps in another order than the script and
  started from too thin an old state; the script took `postgres` as the old login and could put
  an empty password in a URL; the plan had no check before the deploy and no rollback. All fixed.
- **Tests.** 1595, none skipped.

## 2.59.0 — 2026-11-02

- **Why.** The server's connections are pooled, so whatever SQL that escaped a pack role left on a
  session would meet the next caller there: a setting made with `set_config(…, false)`, a
  temporary table named like a type (one named `jsonb` broke later calls), a cursor kept past
  the commit, `lastval()`, and a named statement replaced by its own text, which outlives a
  rollback (a review ran it: the next caller got `stolen: victim`).
- **The clean** (`src/db.ts`, `cleanText`), after every commit and rollback, before the
  connection goes back: `reset role; reset all; discard temp; close all; discard sequences;
  unlisten *`, advisory locks where the login may release them, and a check that every statement
  made by SQL is one the server made, with the stamp Postgres gave it, and that every statement
  the driver made is still there and still the driver's. A connection that fails it is dropped.
  The clean runs after the answer, so no call waits for it, and an idle session's last statement
  is the clean, not the call's text and input.
- **Saved statements** go in their own message before the call's, once per connection, and their
  stamps are read back; the pack test runner keeps its sessions (`keepSession`), since a pack's
  cases may keep a temporary table from one step to the next on a throwaway database.
- **Reviews (Opus).** The first found the replaced statement surviving a rollback and the stamp
  shared within one message, and the cursor and `lastval` left over; all fixed, then re-checked:
  replacing, planting and the first attack each end with the connection dropped and the next
  caller's own answer.
- **Cost.** One more round trip holds each connection: on one machine, 20 callers on a pool of 5
  ran 20 to 25% fewer transactions a second (p50 6 to 8 ms); calls do not wait for it.
- **Tests.** On Postgres 18, one connection: a setting and a temporary table are gone for the next
  call, the idle session shows the clean, and a replaced statement after a failed call does not
  reach the next caller (it does with the check off). 1594 tests, none skipped.
- **Not done.** The server's own deadline (a pack that lifts its time limit can slow the server,
  not read data); `pg_stat_statements` on Supabase is not checked.

## 2.58.0 — 2026-11-02

- **Why.** SQL that escapes a pack role becomes the session user, the server's login. Until now
  that login owned the core and every pack table and could write any caller's claims. Now it can
  do only what one call can, so an escape gains nothing, and the core can run where nobody is a
  superuser (Supabase).
- **Core migration `0013_server_role.sql`.** Role `pack_server`; the functions of 0011 and 0012 and
  `packs.judge` run with their owner's rights, callable by `pack_server`; `judge` refuses a pack
  other than the claims' (a row with no pack, which only the code before 0011 writes, is taken
  during the deploy window); the purge's owner may read finished claims rows (it deleted nothing as
  an owner without BYPASSRLS); `packs.end_of_call()` refuses, at the call's commit, a large object,
  a role setting (also for one database) or default privileges left by the login or the pack roles;
  `log_call` runs it, and so does a send's first transaction.
- **Installs without a superuser.** Core migrations 0001, 0009 and 0010 skip, without a superuser,
  the grants and revokes only one can make; `migrateCore` accepts their earlier text (`EARLIER`)
  and warns instead of refusing. `setupLogin` runs as the installer, makes the login a member of
  `pack_runtime` and `pack_server` only, takes other memberships away, clears its settings in
  every database, refuses a role that owns anything, and runs again for a new password.
- **The server's start check** (`serverLoginIsLimited`): not a superuser, no BYPASSRLS, owns
  nothing, holds the two roles only, no settings, may call `set_config`, no large objects or
  default privileges left, and no `dblink`, `postgres_fdw`, `pg_net`, `http` or `pg_cron` it may
  call.
- **`fly.toml`.** No release step: the server's login may not migrate. The owner's steps for Fly
  are in the plan; core 0011 to 0013 go before this code, and the code before it keeps working
  after them.
- **Reviews.** Opus attacked it on a real non-superuser setup: large objects and per-database
  settings carried data between calls, and `setupLogin` could not run twice as a non-superuser;
  all fixed, re-checked, then default privileges added. Sonnet traced the deploy: the release step
  would have failed every deploy, the login lacked a check on `set_config`, and the old code would
  have failed every call between migrating and deploying; all fixed.
- **Tests.** On Postgres 18: an install as a role with `CREATEROLE` and no BYPASSRLS serves calls,
  a scheduler pass and the purge through its login; the login reaches no core table, cannot write
  claims or migrate; what a call leaves is refused and rolled back; the start check refuses the
  installer and per-database settings; `setupLogin` runs again and clears them. 1594 tests,
  none skipped.
- **Accepted, written down in the plan.** Counters pass a few bits between calls; an escape can
  change the login's password in a call that commits (the walls: Supabase's network restriction
  and the start check). On Fly the installer's old login stays the owner (phase 3b).

## 2.57.0 — 2026-11-02

- **Why.** In phase 3 the server's login loses every right on the core's tables, so SQL that
  escapes a pack role to that login can reach them only through functions that act no wider than
  its own call. This phase adds the functions and moves every call site; the login still owns
  everything, so nothing changes for a call today.
- **Core migration `0012_call_functions.sql`.** `packs.server_only()` refuses in a transaction
  that has a claims row; `packs.this_call()` gives the claims' principal and pack;
  `packs.holds(op)` asks whether that principal (and an agent's person) holds a move.
  - Server only: `live_version`, `version_content`, `who`, `claim_due`, `call_beat`, `call_end`,
    `calls_stuck`, `alert`, `follow_op`, `approval_outcome`, `start_agent`, `is_principal`.
  - For this call: `call_check` (the first trip), `key_start` and `key_done` (idempotency),
    `log_call` (inside a call the row's principal and person come from the claims),
    `schedule` (every move asked for must be held; a guest schedules nothing),
    `approval_store` and `approval_use` (the caller must hold the move).
  - Every function sets `search_path = pg_catalog, pg_temp`, and so do 0011's three: with
    `pg_catalog` alone, a temporary table named like a type could change what they do.
- **Code.** `run.ts`, `effects.ts`, `scheduler.ts`, `agents.ts`, `events.ts` and
  `registry.liveVersion` call the functions; `schedule()` drops its principal argument. Only the
  CLI and the test runner (the owner's paths) still touch the tables directly.
- **Reviews.** Sonnet compared every old statement with its function: no change in behaviour.
  Opus found, and this fixes: `schedule` trusted the caller's list of needed moves (an escape could
  re-arm another person's waiting call), a yes could be spent by a caller without the move, and
  the type-shadowing search path. It measured the call path before and after on Postgres 18: the
  medians did not get slower (read 3.7 to 4.2 ms, write 1.8 to 1.9 ms, keyed write 3.2 to 3.5 ms).
- **Tests.** Each server-only function refuses inside a call; keys, logs, timed calls and yeses
  stay with the call's principal and pack; a guest schedules nothing; a temporary table named
  `text` changes nothing; a taken agent name is `PRINCIPAL_EXISTS`. Each fix fails its test when
  removed. 1592 tests on PGlite and Postgres 18, none skipped.
- **Left for phase 3.** `packs.judge` bound to the claims' pack; the test runner's direct writes.

## 2.56.0 — 2026-11-02

- **Why.** Checked on PGlite: a role with no rights ran `SET CONSTRAINTS ALL IMMEDIATE` and the
  deferred trigger `claims.forget` (migration 0007) deleted the transaction's claims row at once.
  With no row, SQL that reached the login role could write another and name any caller. Two
  reviews of the plan found it independently.
- **Core migration `0011_claims_once.sql`.** The trigger goes. `claims.calls` gains `pack` (the
  pack the call runs) and `known` (false for a principal that does not exist). `claims.open`
  inserts once and refuses other claims in the same transaction (the same claims again, as the
  approval path writes them, change nothing); `claims.open_principal` reads the principal and
  writes an unknown row when there is none. `claims.purge()` deletes rows of finished
  transactions under a new delete policy; `packs.judge` reads "no account" from `known`.
- **Code.** `claimsSql`, `principalClaimsSql`, `setClaims` and `claimsOf` call the functions with
  the pack; `checkOf` reads `known`; the scheduler's loop (`startScheduler`'s pass and `tick`)
  purges at the start of each pass. The login role still owns everything (phase 3 takes that
  away), so the functions are not yet `SECURITY DEFINER`.
- **Review (Sonnet).** Found the purge only in `tick`, which the server's loop never calls: fixed,
  with a test of the loop. Measured `claims.open` at 2,226 calls a second against 2,255 for the
  old insert on one connection; readers keep their index scan.
- **Tests.** Claims written once, kept through `SET CONSTRAINTS`, an unknown principal's row, the
  purge leaving the running transaction's row, the loop's purge; the phase 8 test now purges.
  1573 tests on PGlite and Postgres 18, none skipped.
- **Deploy.** Not applied. Core migration 0011 and this code go out together.

## 2.55.0 — 2026-11-02

- **Why.** Checked on a Postgres 18 with a login role that is not a superuser: a pack migration
  can make `CREATE FUNCTION toy.esc() … AS E'r\x65set role; …'`. The text check (`migrationProblem`)
  reads the raw text, where `reset` is spelt in escapes; Postgres stores the body decoded, and the
  function, called as `pack_runtime`, returns to the session user (the login role, which owns the
  core). The `0001` revokes do not stop it: `RESET ROLE` is a statement, not `set_config`. Three
  reviews (Opus) found more ways to the same end: a comment splitting `SET ROLE`, a function made
  and called within one migration and then handed to another owner, and a function whose `SET
  standard_conforming_strings = off` makes plain strings decode backslashes while it runs.
- **Refused in a migration's text.** `E'…'` strings (`src/sql.ts`: the tokenizer marks them),
  `standard_conforming_strings` and `backslash_quote`, and `OWNER TO`. Plain strings and dollar
  quotes take no escapes, so the raw text is now what Postgres stores; `apply` sets
  `standard_conforming_strings` on for a pack's migration.
- **Read after every statement.** `refuseHiddenWords` (`src/migrate.ts`) checks that the
  statement left the migrator's role, and reads the stored definitions of everything
  `pack_migrator` owns (functions, views, row rules, defaults, checks, domain checks, indexes,
  triggers, rules) through `definitionProblem`: four readings, with and without each kind of
  comment, against the same words, and every word against the forbidden functions, bodies
  included. Refused means the migration rolls back.
- **Tests.** `platform.test.ts`: each escape above is refused, a view and a domain that run SQL from
  text are refused from their stored definitions and leave nothing, comment tricks are read; each
  fails without its fix. 1568 tests on PGlite and Postgres 18, none skipped.
- **Production.** Nothing applied. brandbase's migrations use none of what is now refused; the next
  `core migrate`/pack migration on Fly runs the new checks.

## 2.54.2 — 2026-11-02

- **Why.** Three reviews of the TikTok resubmission against TikTok's guidelines (two models, and
  one of the reviewer-account script).
- **Home page in the server's HTML.** `RemoteSync` renders `Welcome` at `/` on the server and in
  the hydration render, then keeps it only with no session. A head script in `app/layout.tsx`
  sets `bb-session` on `<html>` before paint when the browser holds a session, and `globals.css`
  hides `[data-welcome]` under it, so a signed-in person never sees it; `Welcome` removes the class
  when it stays (a stored session the app rejects). Before, the HTML held only the loading dots.
- **TikTok on a post, live app.** TikTok gets only a draft in the inbox (no caption, privacy,
  interactions or commercial content reach it), so its row reads "Sent as a draft" with one note,
  and `blockers(draft, { tiktokDraft })` asks none of TikTok's answers. The static demo keeps the
  full TikTok rows.
- **Wording.** Terms and the home page no longer say Mission Group's own brands use it today (the
  guidelines refuse apps for private or internal use); the meta description says brands and their
  marketing teams; Privacy says disconnecting deletes the account's id, name, picture and tokens,
  and that the only content sent to TikTok is the video a person chooses; "brand base" in the
  TikTok scope message.
- **Tests.** The live app's TikTok row (no "Who can watch", no hint asking it; fails without the
  fix); `blockers` with `tiktokDraft`. 1295 tests (259 skipped without a Postgres server).

## 2.54.1 — 2026-11-01

- **Why.** TikTok's guidelines refuse apps "for private or personal use", and the Terms and
  Privacy called brand base "an internal tool… not offered to the public". The owner: brand base
  will run on a freemium model and open to other marketing teams.
- **What.** Terms: what brand base is (a social media workspace for brands and their marketing
  teams, operated by Mission Group, used today by its restaurant brands, opening to others with a
  free plan); who may use it (people with an account, by invitation for now, with the contact
  address); content belongs to the brand it is made for. Privacy: the same opening line, "each
  person with an account", and how long a brand's content is kept. Home page: the same opening
  line, and "For your team" with "Ask for access" (an email to the contact address). No sign-up
  page: accounts stay by invitation, and the pages say so.
- **Checked** in a browser, signed out, desktop and phone. 1294 tests (259 skipped without a Postgres server).

## 2.54.0 — 2026-11-01

- **Why.** TikTok did not approve the app: the Website URL `https://branding.missionsystems.ai/`
  opened the sign-in page, and TikTok wants "an externally facing fully developed website" with
  the Terms and Privacy links in view. The URL stays (it is the only verified URL property, and
  the redirect, Terms and Privacy are on it); the page behind it changes.
- **Home page.** `components/welcome.tsx`: the logo, Terms and Privacy in the header, the drawn
  cards, "Plan, make and post for every brand", one line on what brand base is, Sign in, three
  parts (calendar, moodboard, drafts to TikTok), "How brand base works with TikTok" in three
  steps, the disconnect line from the privacy policy, and the contact address. `RemoteSync`
  shows it at `/` to a browser with no session; every other page still goes to sign-in. The
  session is read in the browser only (`useSyncExternalStore`), so the server's first render is
  the loading dots for everyone. The legal pages' "brand base" now links to `/`.
- **Terms, Privacy and the TikTok card.** An independent review read the site as TikTok's
  reviewer. Terms and Privacy now say that for TikTok brand base only sends a video to the
  account's inbox as a draft and shows its name and picture, and does not post or read videos (the
  general lines said it publishes and reads). "Last updated" is 1 November 2026. After a send, the
  card says it can take a few minutes and to open the notification in TikTok. The site's
  description no longer names Casa Vostra. The home page shows a picture of the week calendar
  (`public/home/calendar.webp`, from the demo).
- **TikTok on Connections.** `SHOWN_ON_CORE` takes `tt` again: the review's demo video connects
  TikTok on the live site, and the reviewers look for it there. The handoff doc says so.
- **Tests.** The home page for a visitor with no session (Terms, Privacy and Sign in links, no
  account load, no redirect); a visitor on another page still goes to sign-in; Connections on the
  core lists TikTok; a signed-in visitor never sees the home page. 1294 tests (259 skipped without a Postgres server).

## 2.53.4 — 2026-11-01

- **Why.** The owner: a story's photo sat off the middle of its ring on the calendar.
- **Cause.** `StoryRing` (the phone calendar) drew the ring on one box and the photo on a second
  box inside it, 2.5px in; the Posted page's `Ring` did the same with a border and 3px. Chrome
  rounds the two boxes to different device pixels: at 3x the gap measured 4px on the left and top
  and 1px on the right and bottom. WebKit happened to round them alike.
- **Fix.** The ring is now the photo's own `outline`, with a gap of 1px on the calendar and 3px on
  Posted, so the ring and the photo share one box and one centre. Posted's faded photo keeps its
  fade on an inner layer, so the grey ring stays full.
- **Checked.** Both rings in Chromium and WebKit at 2x and 3x: the gap is equal on all four sides
  in every case. No other circle in the app pads a photo inside an outline. 1292 tests (259
  skipped without a Postgres server).

## 2.53.3 — 2026-11-01

- **Why.** The owner: a reload went back to Casa Vostra; the moodboard's source buttons had no
  hover, and Instagram DMs and TikTok (and the rest of Connections that does not work yet) should
  go until ready, written down so they come back; the brand menu's logos looked uneven.
- **The brand open.** `BrandProvider` keeps a brand picked (`setBrandId`) in `localStorage`
  (`brandbase.brand`); when the account's brands arrive it opens that one if the account reaches
  it, else the one open, else the account's first. Only a pick is kept, so the default the page
  starts on never wipes it.
- **Hidden until ready.** `not-available.tsx`: `SHOWN_ON_CORE` (ig, fb, pinterest) filters
  Connections' groups on the core, an empty group goes; `MOOD_SOURCES_ON_CORE` (pinterest)
  filters the moodboard's sources. The demo keeps them all. The handoff doc lists what is hidden
  and how to bring it back.
- **Hover.** The source buttons rise 2px with a soft shadow and a paper fill (none with reduced
  motion).
- **Brand logos.** `BrandMark`: 28px everywhere, the logo scaled 8% inside the circle (a
  profile picture's own white rim falls outside), one inset hairline ring; rows 14px, a little
  more room.
- **Tests.** The brand open across reloads (kept, a switch kept, one out of reach); Connections
  on the core lists only what is shown; the moodboard offers Pinterest alone; the TikTok cases
  show TikTok through a mock, so its code stays covered. A call sheet test now lists Casa Vostra
  in its account and clears the kept brand before each case: the provider opens only a brand the
  account reaches. 1292 tests (259 skipped without a Postgres server).

## 2.53.2 — 2026-11-01

- **Why.** The owner liked 2.53.1's colours, not its shapes: a ring, arches, an orbit and a
  horizon read too alike. Of seven sets drawn side by side, the owner took the bolder one.
- **Cards.** `ideate/fan-art.tsx`: a quarter circle filling the corner under a sun, a solid arch
  with a dot above it, three bands thick to thin cut by a white disc, a four-petal flower with an
  ink ring. Solid shapes, one per card, left of centre where the next card covers the right.
  1289 tests (259 skipped without a Postgres server).

## 2.53.1 — 2026-11-01

- **Why.** The owner: the fan above "Bring in your moodboard" showed the same four food photos
  for every brand; a brand, and a new one, should start on a minimal set that fits the theme.
- **Cards.** `ideate/fan-art.tsx` (`FanArt`): four SVG cards, 100 × 132, in the layer and confetti
  colours of `styles/tokens.css`. The shapes sit left of centre, since each card hides under the
  next one's left edge. `ConnectSources` draws them when the brand has no board covers; `FAN` and
  its four photo paths go (the photos stay in `public/demo/pins` for the demo's boards).
- **Tests.** The empty state on the core draws the four cards and no photo, hidden from screen
  readers, with the three sources as its only buttons. 1289 tests (259 skipped without a
  Postgres server).

## 2.53.0 — 2026-11-01

- **Why.** The owner: the phone calendar was cluttered. Three looks went up behind `?look=`
  (an agenda, one day, a week of hours); the owner took the agenda, with the week as seven dots
  on the right that a finger runs through.
- **Agenda.** `look-a.tsx` (`LookAgenda`) is the phone's Schedule: a section per day (its
  heading, its event chips, a `PostRow` per post, a `StoriesRow`, an `IdeaRow` per idea); an
  empty day ahead is one quiet line that starts a post; a long press carries a post to another
  day, as before. The title opens "This week" or "Whole month" and the month picker; the bar
  keeps Today (when away), the filters and "+" (a new post takes the day being read). A swipe
  steps the week; Today from another week comes back to today's section.
- **Day rail.** `day-rail.tsx` (`DayRail`): seven dots fixed to the right edge, darker on a day
  with something on it, today's green; the day being read (the last heading to reach the top)
  is a 20px bar that grows from its dot. A press or a finger drawn along the rail glides the list
  to the day (`useGlide`: each frame eases part of the way, so a new day mid-way bends the motion
  instead of restarting it), with a 6ms vibration where the phone has one, a faint track behind
  the dots and one pill beside the finger that slides with it and names the day. A day the list
  cannot bring to the top (the week's last) stays read until the reader scrolls. A tablist, so a
  screen reader reads the days. Nothing frames the dots at rest; under a finger the dots near it
  swell (most at the finger, none two rows away) and the pill springs from day to day.
- **The day read in ink.** The heading of the day being read is the one in ink and semibold;
  every other day's name is quiet, empty or not, so the day picked shows even with nothing on it.
- **Gone.** The old phone page (`phone-calendar.tsx`: the grid of small photos, the day list
  under it, the hours), the week strip, and the looks not taken (`look-b.tsx`, `look-c.tsx`,
  `look.ts`). `Photo` and the phone props move to `look-parts.tsx`.
- **Tests.** The rail: the day read is the one picked, a press goes to a day, a finger runs
  through the days once each and settles on the last; the title tests follow the new button
  name. Review (Sonnet, on a phone with touch): "+" dated a new post for the page's day, not the
  day being read; Today did not go back to today; a long blank under Sunday; leftovers of the
  looks not taken. All fixed. 1289 tests (259 skipped without a Postgres server).

## 2.52.0 — 2026-11-01

- **Why.** The owner asked for Location to be a menu of the places each brand has, with a way
  to add one for the whole team and to remove one in two presses; then for Collaborators to be
  the same, from the accounts each brand has worked with, per brand and per platform. Both were
  free text with suggestions from the demo's data, so on the core they offered nothing.
- **Pack 1.14.0, migration `0024_brand_locations.sql`.** `brands.locations text[] NOT NULL
  DEFAULT '{}'`: labels only, in the order they were added, each once whatever its case. The
  location stays in Brand Base: no sender passes it to Instagram or Facebook yet (the Graph API
  takes a Page id for a place, not a name), as before this release. `GRANT UPDATE (locations)` to the runtime role,
  so the brand's update rule (every member of its company) holds. Seed, only where the brand
  exists and has no locations yet: casa-vostra (Raffles City, JEM, Tampines Mall), chin-mee-chin
  (Katong, NEX), temper (Duxton), petra (Dempsey Hill), firebird (Duxton), willow (Hongkong
  Street). The file can run again: `ADD COLUMN IF NOT EXISTS`, and the seed skips a brand with
  locations. 1.13.1 runs on 0024 unchanged. `brand.state` and `brand.list` answer `locations`
  with the brand.
- **Moves.** `brand.location_add` (brand, label up to 120 characters, not blank, no control
  characters): trims it, folds inner spaces to one, and appends it unless the brand has it in any case. `brand.location_drop` (brand, label): removes it
  in any case; a label the brand does not have changes nothing. Both check `brand.reachable` and
  answer `{ locations }`. Cases in `tests/locations.json`; `upgrade.test.ts` checks the seed on a
  1.13.1 database, a second run of the file, and the row rules.
- **web-next.** `publish/location-picker.tsx` replaces the Combobox: a field with the value or
  "None", and a menu (`bb-menu`, portalled like the suggestion list, `usePlace` now exported from
  `components/suggest.tsx`) of the saved locations with the post's ticked. A press on the ticked
  row clears it. Add location turns into a field: Enter saves and picks, Escape goes back. A row's
  × shows on hover or focus (always on a touch screen); it turns the row into Cancel and a red
  Remove, and Remove folds the row away in 200 ms (at once with reduced motion). A post keeps a location the
  brand removes, as its own row. A location the post has that the brand does not
  save shows ticked at the top, with no ×. Up and Down move; Escape and Tab close back on the
  field, and Escape does not close the phone's sheet. `publish/locations-store.ts` reads `brand.locations` from the
  state on the core and writes through `POST /brands/:id/locations` and `DELETE
  /brands/:id/locations/:label` (`core-routes.ts`); the demo starts on `placesOf` (the venue and
  tagged places, now plain labels) and keeps changes until a reload.
- **Migration `0025_brand_collaborators.sql`.** `brands.collaborators jsonb NOT NULL DEFAULT
  '{}'`: lists by platform (`ig`, `tt`, `fb`), handles ("@name", lower case) on Instagram and
  TikTok and Page names on Facebook, in the order they were added, each once whatever its case.
  `GRANT UPDATE (collaborators)` to the runtime role. Seed, only where the brand exists and has
  none yet: the six brands' accounts from a web search of their public posts (Instagram Collab
  post headers first, then the group and its chefs, then creators and pages that featured them;
  a source for each kept outside the repo). Handles only: the names the search found were not
  reliable. The file can run again. `brand.collaborator_add` (brand, platform, handle up to 80
  characters with a letter or digit) tidies the handle for its platform and appends it unless
  the brand has it; `brand.collaborator_drop` removes it in any case. Both check
  `brand.reachable` and answer `{ collaborators }`. Cases in `tests/collaborators.json`;
  `upgrade.test.ts` checks the seed, a second run and the row rules.
- **Collaborators in the composer.** `publish/collaborator-picker.tsx`, built as the location
  menu: the field shows the picks or "None, up to 3"; the menu lists the brand's Instagram
  accounts (a post takes collaborators on Instagram only; the TikTok and Facebook lists are kept
  for when a sender takes them), `menuitemcheckbox` rows that tick and untick and stay open, the
  rest resting at three. Add account takes a handle as Instagram spells it (`handleOf`), saves it
  for the brand and ticks it when there is room. `publish/collaborators-store.ts` reads
  `brand.collaborators` and writes through `POST /brands/:id/collaborators` and `DELETE
  /brands/:id/collaborators/:platform/:handle`; the demo starts on its collaboration accounts.
  Both menus sit in the details card under the caption (2.51.0).
- **Production (outline).** Migrations 0024 and 0025 are not applied to production.
  1. Check out the branch (not yet merged into `main`); `pnpm install`.
  2. Open the `brandbase-db` tunnel.
  3. `core publish ../../packs/brandbase`; `core test brandbase 1.14.0` (all cases pass).
  4. `core migrate brandbase 1.14.0` (applies 0024 and 0025 and seeds the six brands; 1.13.1
     still runs on it).
  5. `core promote brandbase 1.14.0`.
  6. Only now merge into `main`: Vercel deploys production from `main`. A web deploy before
     step 5 shows empty menus and refuses Add location and Add account. No server deploy, no new secret.
  7. Open a new post on casa-vostra: Location has three Casa Vostra rows and Collaborators the
     brand's Instagram accounts. Add one, reload on another account of the company: it is
     there. Remove it.
- Review (Opus on the pack, Sonnet with screenshots on a desktop and a phone): unticking a
  pick the brand no longer saves lost the focus (the next row takes it); an Instagram or TikTok
  handle the server took is now letters, digits, dots and underscores alone; a drop on a
  platform the brand has no list for writes nothing; a store test on the core; four seed
  accounts that looked like personal profiles, not partners, are left out. 1286 tests (259
  skipped without a Postgres server); the pack's cases pass on PGlite.

## 2.51.0 — 2026-11-01

- **Why.** The owner on 2.50.1: More options, opened, was cut off by the bar stuck to the foot
  of the window; the send was cleaner under the preview and the accounts at the top, as before;
  the empty media slot, the empty phone, the idea chips and the demo photos under the strip were
  clutter; the hour chart was hidden in a dialog; a location or collaborators should not hide in
  a fold; the phone ran to the edges and did not look like the apps.
- **Layout.** `Accounts` is back above the card, and the sticky foot bar goes: the preview's
  column holds the `WhenPanel`, the buttons and every reason the post is held (all of them on a
  desktop, the first on a phone). The phone's own bar at the foot is as it was.
- **When.** `WhenPanel`: the next seven days (today first, a dot on the brand's best day), a
  calendar icon named by the day and time it holds that opens the month (`WhenCard dayOnly`:
  the quick picks and the month, a day closes it), the time to type over (`TimeField`, boxed,
  with a clock and a pencil) with "Best time" or a button to it, and `DayChart` bare under it.
  Posting now (the demo) hides it. The phone's When sheet is the same panel without its card;
  `WhenCard` is now only the month dialog, and the chart has no line or close of its own.
- **Details.** `Details part="main"` (Location, Collaborators) is a card under the caption, on
  a phone in the page; `part="rest"` (first comment, tags, the AI label, labels) stays in More
  options, whose summary no longer repeats the location or the collaborators.
- **Media.** No media yet: `EmptyDrop` is one soft panel, "Drop a photo or video", with Upload
  and Google Drive (its logo) as links (two pills for a while; the owner kept the panel). The preview is a
  dashed drop area (`DropZone`, a press opens the picker) with no phone and no account switch
  until there is a photo or a video. The add tile after the first file is solid, with Upload
  and Google Drive. The demo's library strip and the idea chips go, with the state only they set
  (`ideaHook`; a post started from an idea on the Ideas page is unchanged).
- **Phone.** `Phone` draws a 5px bezel, a 16px status bar (white on LinkedIn and on Facebook's
  feed) and a rounded screen. `phone-mocks.tsx`: Instagram's feed has its top bar, the post's
  "…", carousel dots, the time and the tab bar; Facebook's feed has its top bar, reactions, Like,
  Comment and Share and the tab bar; the reels sit above their tab bars (`NAV`), and "more" shows
  only when a caption is cut.
- **Tests.** The composer's tests add files through the picker (a video taken as it comes, as
  jsdom loads none); the date is read off the calendar icon's name; new: the location in view
  and the rest in More options, a typed time and Escape, the drop area with no phone until
  media, no demo photos offered, a day off the strip shown on the calendar button. Review
  (Sonnet, with screenshots on a desktop and a phone): a day picked past the week showed nowhere
  on the page (the calendar button now says it, filled); the preview's top row changed height
  between platforms (a fixed minimum now). A Story can still pick a strip day that has one: it is
  reported, as the month grid's day always was. 1260 tests (251 skipped without a Postgres
  server).

## 2.50.1 — 2026-10-31

- **Address.** The page moves from `app/insights` to `app/feed`; `insightsUrl` writes `/feed`, and
  the nav, the tab bar and a post's way back follow. `app/insights/page.tsx` redirects to `/feed`
  with the same `view` and `on` when it knows them, and nothing else, as `/posted` does.
- **Small things from 2.50.0's review.** The tab bar's Feed icon is a grid of four (`GridGlyph`),
  not a chart. The platform stack is a radio group with one Tab stop (`tabIndex` on the pick) and
  the arrows move the pick and the focus round the ends. An opened row scrolls to the top only if
  the page has not moved in the 380 ms before (any scroll: wheel, touch, keys or the bar); a
  modifier with an arrow (Alt+Left is Back) is left to the browser.
- **Tests.** `/insights` redirects with its view and platform and drops the rest; the stack's
  arrows; an opened row stays put after a scroll. 1259 tests (251
  skipped without a Postgres server).

## 2.50.0 — 2026-10-31

- **Why.** The owner on 2.48.1's preview: two bars above the profile (the view switch, then
  the platform pills) made the hierarchy messy; the feed is what the brands come for, so the
  rest should be built around it; and the section should be called Feed. Four layouts went up
  as a prototype (a sidebar, the header as the switcher, two panes, one page with folding rows);
  the owner took the folding rows with the logo stack from the header option.
- **Feed.** "Insights" is "Feed" in the header, the tab bar and the page title (the route stays
  `/insights`). `InsightsPage` renders the feed first, then three rows. `insightsUrl`: the feed
  is the plain address, `/insights?on=fb`; an open row names itself, `?view=sentiment&on=fb`,
  and keeps the platform. `?view=feed&on=fb` (2.48.0's address) and `/posted` still land on the
  feed. The nav's Feed, clicked from an open row, shuts it.
- **The stack.** `PlatformStack` (posted-page.tsx): the platforms as 32px round logos beside
  the profile's name, a `radiogroup` named Platform with each logo a radio named by its
  platform. The one on show is in ink and in front; the others sit in surface at 92%, overlapped.
  The platform pills above the profile go. The profile's header now stays while the platform
  changes under it (the name, the switcher and the figures update in place); only the stories
  and the grid swap. A platform with nothing on it shows its "Nothing on … yet" under the header.
- **On a phone.** Three logos would crowd the header beside the name and the sort, so below
  768px `PlatformMenu` stands in for the stack: one light chip (surface, 32px) that
  holds a small ink disc with the platform on show and the chevron, so they read as one control
  ("Instagram. Switch platform"; a hit area around it makes the tap target 44px). Its menu lists
  the platforms as the stack's discs (the one on show in ink) with their names and post counts,
  anchored to the chip's right edge so it stays on the screen (the owner picked the chip over the
  plain logo in the brand switcher's style). The figures line is one line on a phone: the stories figure
  is left out there (`figuresOf(sum, platform, compact)`; the rings under the header show them),
  the line never wraps, and posts, reach (or views) and likes fit at 390px on every platform. It takes the keys through `use-menu.ts` (the focus on the
  item in use, Up and Down round the ends, Escape, the focus back to the button) and opens with
  `bb-menu`. The phone and desktop switchers and the stories figure are split by CSS
  (`md:hidden`, `max-md:hidden`), not a JS check, so a phone's first paint from the server is
  already right. After review: a figure switched again mid-count starts from the value on screen,
  not from the last target.
- **The rows.** Overview, Sentiment and Creators are hairline rows under the grid, each with its
  one figure while shut (49.1k reached · up 12.4%; 73% positive · 304 comments and mentions;
  115.3k views · 5 creators). One opens at a time, in place (`Fold`); the open one shuts on a
  second click. The row last opened keeps its content while it folds shut. On the core the open
  row says "Numbers arrive once the brand's accounts are connected."
- **Figures.** "as of 6 Oct" leaves the figures line; the hover on the line keeps it
  (`windowLine`). `asOf` stays for the poster page. The "7 SEP – 6 OCT" eyebrow above the title
  goes at every width: the period means nothing above the feed, so it sits inside the Overview
  row, one quiet line above its figures, when that row is open.
- **Motion.** All fast and eased out, and still at 1ms when the system asks for less motion
  (the global rule in `globals.css`; the count-up checks the same query):
  - the stack spreads on hover (margin, 260ms) and the logo under the pointer lifts (scale
    1.08); on a pick the ink moves to the new logo and it grows from 92% to full (260ms);
  - each figure counts from the old platform's value to the new one's (`Count`, 480ms, cubic
    ease-out, `requestAnimationFrame`); the first value shows at once;
  - the covers rise in one after the other on a platform change (`bb-rise`, 30ms apart, the
    first nine) under the body's `bb-swap`;
  - a cover lifts 2px on hover on a desktop, with its existing 3% zoom;
  - a row eases open and shut by height and opacity (`bb-fold`, 360ms), its chevron turns
    (260ms), the chevron's disc tints on hover; the three rows rise in on load (`bb-rise`,
    60ms apart) and an opened row rises to the top of the window once it has its height.
- **Tests.** The stack switches the platform and keeps it in the address; on a phone the menu
  on the name does the same, by a tap and by the keys, and the stack is gone; the rows fold open one
  at a time, name themselves in the address with the platform, open from `?view=`, and shut when
  the nav links to `/insights`; a platform picked while a row is open keeps the row open; the
  rename in the header, the tab bar and a post's way back; old links. The feed's tests look for
  the platform by its name, and for "as of" on the hover only. 1256 tests (251 skipped without a
  Postgres server).

## 2.48.1 — 2026-10-31

- **Menus.** `components/use-menu.ts`: an open menu puts the focus on its first item, Up and Down
  step through the items round the ends, Escape or a press outside closes it, and the focus goes
  back to the button that opened it. The New menu and the feed's sort menu use it; a row with the
  keyboard's focus takes the hover's tint, not the browser's ring. The composer's own post menu
  keeps its copy of the same steps.
- **Sort.** The feed's sort icon sits beside the profile's name, not after the figures, so the
  figures keep the column's width.
- **Tests.** The New menu's keys. 1252 tests (251 skipped without a Postgres server).

## 2.48.0 — 2026-10-31

- **Why.** Six comments from the product lead on 2.47.0's preview: the feed's sort was a tab
  named only by a tooltip; the navigation scrolled away; an account that cannot post (TikTok)
  still showed as an option; Posted should be a subpage of Insights called Feed; "New post"
  should ask what to make and offer only the accounts that take it; and the feed showed scraped
  history nobody can check against the read-back.
- **Feed in Insights.** `InsightsPage` takes `view` and `on` from the address and keeps them
  there with `history.replaceState` (`insightsUrl`, in `insights/views.ts`: the routes read it
  on the server, where a client module's exports are references). It follows the address
  (`useSearchParams`), so the nav's Insights, clicked from the feed, opens Overview again. `Feed` (was `PostedPage`) renders inside
  Insights' column with its phone layout at every width: platform pills above the profile, the
  profile's name an h2. `/posted` redirects (`app/posted/page.tsx`); the header and the tab bar
  lose Posted; a post opened from the feed marks Insights and its back link says "Feed".
- **Sort.** `SortMenu`: one icon (`SortIcon`; `ClockIcon` and `RankIcon` go) with a
  `menuitemradio` menu, Newest and Most engaging, shown only when ranking says something.
- **Only what the core read back.** `unverified(p)` (posted model): no job, a `permalink`, no
  `syncedAt`. `fromServer` leaves those out. `ServerPost.syncedAt` is read from the post JSON
  migration 0022 already sends. Web filter only; the demo's feed is unchanged.
- **Sticky header.** `AppHeader` is `md:sticky md:top-0 md:z-40` with the tab bar's frosted
  background. `--header` (0 on a phone, 80px from `md`) in `globals.css`; the Ideas stage rail
  and its anchors, Ideate's two sticky rows, the inbox thread, the poster's cover and the
  composer's preview sit under it. The post page and Bubbles wrap the header in a box of its own
  height, so the wrapper is what sticks there. On the post page's grey surface the header takes
  that grey (`tinted`), not a white band.
- **Accounts that post the format.** `publish/publishers.ts`: `sendsOf(links)` (was the
  composer's own `sends`) and `postersOf(sends, format)` (TikTok takes no Story; on the core Make
  posts no Story). `Accounts` shows those alone when there is at least one; with none it plans on
  every account that takes the format, as before. The last-used accounts are filtered by format,
  and a format switch drops the accounts that cannot take the new one. A saved post's own accounts
  stay in view (`saved`), so a planned-only account it is on can be unticked and ticked again.
- **New menu.** `schedule/new-menu.tsx`, on the desktop ("New") and the phone (the "+", with
  Shoot). Each format row lists the accounts that post it; `FORMAT_PARAM` names the format in
  `/post/new?format=`, which `formatOfParam` reads back; `start.format` is any `Format`. A Story
  from the menu starts on the first day with no story out, as one picked in the composer does.
- **Tests.** The nav lists no Posted; `/posted` redirects; the sort menu; a never-synced import
  is hidden; a hidden account is never ticked (the core, with TikTok among the last accounts);
  `?format=reel` starts a reel and a file does not change it; the New menu in the demo and on the
  core; the nav's Insights from the feed opens Overview. Review (Sonnet, with screenshots of the
  branch beside production): no visual change outside the six items and 2.47.0. 1251 tests (251
  skipped without a Postgres server).

## 2.46.0 — 2026-10-29

- **Why.** On production, a post Brand Base sent had no link, a post on Instagram and Facebook
  showed one account's numbers only, and the owner found the post page cluttered and the link
  hard to find. The Posted header showed the brand's own handle on every platform.
- **Pack 1.13.1, migration `0023_reading_links.sql`.** `post_readings.permalink` and
  `post_jobs.permalink`, both nullable, no backfill. `post.sync` keeps each reading's address, and
  keeps a reading that has an address but no counts. `post.publish_job` keeps Make's link on the
  job, and gives the post its own link only from its first account. `post_json` adds `readings`
  (per channel: the latest counts with `readAt`, and the latest address) and each job's
  `permalink`. Under the row rules a person sees only their company's readings. 1.13.0 runs on
  0023 unchanged: its inserts name their columns, and the new keys are extra. The readings index
  becomes `(post_id, channel, read_at)` for the per-channel lookups.
- **web-next.** `readingOn` (model) gives one account's counts, time and link: its own reading,
  else the job's link, else the post's own for its first account only, and only when it points at
  that account's site (before 1.13.1 a Facebook link could land there); nothing is filled in.
  `openOn` picks the account: the Posted tab it came from, else the first with counts. The poster
  (`publish/posted.tsx`) is rebuilt as the summary says; `bodyOf` drops a caption's first line
  when it repeats the title. `AppHeader` takes a `section`; `PostPage` passes `/posted` for a post
  opened from Posted. `profileName` gives the Posted header's name per platform.
- **Words removed.** "Cover only", the platform name chips, "Preview", the analytics helper
  sentences, the back link's platform name, the caption's repeated first line, "Post ·" before a
  post's date, the empty number box in the analytics preview. The caption folds by height, so no
  "…" follows a full stop.
- **Test clock.** `posted-page.test.tsx` fixes the time at noon: its stories' "Live, n h left"
  read the real clock and failed after midnight.
- **Make 8248176 (not changed).** Answer `permalink` beside `id` from each route: Instagram, a
  "Get a media" (fields `permalink`) on the created media id; Facebook, a "Get a post" (field
  `permalink_url`) on the created post id. The core reads it already (`packages/connect/src/brandbase/make.ts`).
- **Production (outline).**
  1. Check out `fix/posted-handle` once merged to `release/pinterest-make`; `pnpm install`.
  2. Open the `brandbase-db` tunnel; check Postgres is 16 or newer.
  3. `core publish ../../packs/brandbase`; `core test brandbase 1.13.1` (all cases pass).
  4. `core migrate brandbase 1.13.1` (applies 0023; 1.13.0 still runs on it).
  5. `core promote brandbase 1.13.1`.
  6. Deploy the web app. No server deploy, no new secret.
  7. Open a sent post from Posted: both accounts' links and counts, Posted highlighted.
- 1449 tests, all run on a throwaway Postgres 18.

## 2.45.1 — 2026-10-29

- **Why.** The owner chose option A, "Profile", of the Posted layout options canvas, asking for it
  more readable, with fewer words, more premium, and the platform rail kept on desktop.
- **web-next.** `posted-page.tsx` is rebuilt: a quiet rail (glyph and platform name, the picked
  one on `bg-surface`; pill tabs on a phone), then a profile header (brand avatar, handle, the 30
  days' figures inline with one "as of"; `windowLine` is now the hover on them), story rings, and
  a grid of 4:5 covers (8 px apart, edge to edge 2 px apart on a phone). A cover fades in once
  loaded and eases in on hover; its count and mark sit on small frosted chips, not a gradient.
  The order toggle is two icons with their names on hover. The empty state and the loading dots
  are unchanged.
- **Model.** New rules: `gridOf` (posts only; ranked on Top when ranking says something, the
  uncounted after), `headlineOf` (a tile's one count), `ringsOf` (stories up, and those gone in the
  last 7 days), `shortDay`. `monthsOf` and `firstLine` go with the month headings and the caption
  line. What lists where, the first account's counts, a story's own end, 0 figures hidden, views
  for reach and the ranking itself are unchanged.
- **After review.** Each cover link carries its own name (`tileLabel`: kind, when, collab, hook,
  its one count), since the hover layer never shows on a phone; a glyph count names its metric for
  a screen reader. The hover's counts wrap and show every count. A ring takes keyboard focus and
  shows its hours left on focus, and always on a touch screen. A reel with no length has no corner
  mark. A count of 0 never shows on a tile (`tileCountsOf`); the next count stands in. A cover from
  the core loads lazily (`media.tsx`).
- **Kept from option A, changed.** No avatar tabs on desktop (the rail stays); no followers (no
  data yet); the rail names the platform, not the handle, as the handle is the brand's on every
  platform; no "No numbers yet" text on a tile: a cover without counts shows none.
- 1425 tests (249 skipped without a Postgres server).

## 2.45.0 — 2026-10-29

- **Why.** The Posted page listed what Brand Base sent, with no counts, and nothing made outside
  Brand Base except imported posts. Phase 2 of `docs/executing/posted-page-plan.md` builds what the
  core needs so that a Make scenario (phase 3) can post each brand's posts, stories and counts
  every hour. The plan now holds phase 2 as built and the exact request phase 3 sends.
- **Pack 1.13.0.** Migration `0022_post_sync.sql`: `posts.expires_at`; `posts.synced_at`;
  `ig_shortcode(permalink)`; `post_readings` (brand,
  channel, external id, read at, post id, metrics; one row per reading, the brand's reach rule,
  deleted with its post); an index on `post_jobs (brand_id, channel, external_id)`; `post_json`
  answers `expiresAt` and `syncedAt`. No `lock_timeout`: a migration may not `SET`. No new column for the platform's id: a post made outside Brand Base has the
  id `<brand>-<channel>-<id>` as `post.import` makes them, and a sent post is found by its job.
- **`post.sync`** (internal). Up to 50 readings for one brand and one account. A post Brand Base
  sent, found by its live job's `external_id` (a Facebook reel's job keeps the video id Make
  answers, and phase 3 sends that id): counts, `measured_at` and a missing `permalink`
  only, and only from its first account (the one the web app shows counts for), so Facebook's
  never replace Instagram's. An Instagram post of the brand's own with the same address's
  shortcode (imported, or synced under another id): no second post; two readings of one post in a
  batch keep the newer. Any other: a posted post on the day and time it went out in the
  brand's zone, its hook the caption's first line. A newer reading refreshes its caption, with
  counts or without (`synced_at`); a reading replaces the counts only when it has counts and is
  newer (`measured_at`); counts that are missing or null are left out, never 0; the same batch twice changes
  nothing; every reading with counts is kept, an older one too. A story ends at `expiresAt` or 24
  hours after it went out. Rules: `brand.reachable`, `post.sync_dates_valid` (a real date, or 400
  `VALIDATION`), `post.sync_linked` (the account the brand
  linked through Make, on a company on `make_orgs`), `post.sync_ids_fit`, `post.sync_read_past`.
- **`post.import`.** Refuses (`post.import_not_synced`, 409 `ALREADY_SYNCED`) an Instagram post
  the brand already has under another id with the same shortcode; the importer skips it before
  uploading a cover and counts it apart.
- **`post.sync_cover`** (internal). A post of its own with no media takes its stored cover once;
  a post Brand Base made never does.
- **Server.** `packages/connect/src/brandbase/readings.ts`: `POST /brands/:brand/make/readings`,
  key in `x-make-apikey` (`MAKE_READINGS_SECRET`, 32 characters or more, compared in constant
  time; not `MAKE_WEBHOOK_SECRET`, which goes the other way), body at most 2 MB. The moves run as
  `MAKE_READINGS_AS`, an agent of a Mission Group owner (`<owner uid>/make`), through the core's
  `as` with `internal`: the owner's company bounds what it reaches, the log names the agent, and
  its loadout holds three moves. At most 8 covers per request, four at a time, newest first, the rest
  `left` for the next run; a post with no image or a story already gone takes no place. A cover is read only for a story not yet gone and a post whose cover id fits, only from
  `*.fbcdn.net` and `*.cdninstagram.com` (https, no port, no redirect, 15 s), streamed and cut off
  past 8 MB, and kept only when its first bytes are the JPEG, PNG or WebP its type says; its file
  record is made only then, and stored through `media.create` and its signed write URL. A failure
  is logged and counted and never fails the batch.
  `run.ts`'s comment on `as` names this second use; the code is unchanged.
- **web-next.** `ServerPost` and `Post` carry `expiresAt`; a synced story's hours left come from
  it (`hoursLeft`, with the instant in `nowIn`), others still from 24 hours. `figuresOf` leaves
  out a figure that is 0 ("0 stories", "0 posts"). Permalinks, counts, "as of" and stored covers
  already flowed through `postOf`.
- **Tests.** `tests/sync.json` (12 cases): outside posts with counts and readings, idempotence and
  newer or older readings, a sent post's caption and media kept, stories' ends, an imported post
  matched by address, a Facebook reel by its video id, an import refused after the sync, a caption
  refreshed with no counts, two readings of one post in a batch, impossible dates, covers, and the walls (no linked account, another account, another company,
  a company not on Make's list, a deactivated person, a dated reading, ids too long, bad fields,
  51 items). `upgrade.test.ts`: 0022 on a 1.12.1 database. `readings.test.ts`: the key, the
  settings, validation, the walls through the route, covers and their failures, the agent's
  loadout, the 8-cover share, the story gone, the port, the bytes, the 8 MB cut and the id length.
  `isolation.json` counts one more walled table. Each guard was removed on purpose and a test
  failed: the newer-reading guard, the sent-post match, the Facebook job match, the import rule,
  the date rule, the caption guard, the dedupe, the cover cap, the stream cut, the byte check, the
  port, the story's end and the id length.
- **Review (Opus and Sonnet).** No auth bypass, cross-company write or SSRF found. Fixed: a
  Facebook reel would show twice (job keeps the video id); an import after the sync made a second
  post; the first run's covers could outlast Make's 300 s; an impossible date failed the whole
  batch (`BAD_INPUT`); a reading without counts never refreshed a caption; two readings of one post
  failed the batch every hour; the cover read buffered the whole body, trusted the type header,
  took any port, retried gone stories, left a refused response unread, could make an id too long,
  and let covers that never copy hold every place.
- **Not in this release.** The Make scenario (phase 3), the account summary (followers), a list of
  linked accounts for Make (phase 3 keeps them in a Make data store), TikTok, Facebook stories. A
  post shows twice when it was marked posted by hand, when its job went live with no id (Make's id
  past 2^53), or when a Facebook reel is read back by its post id instead of its video id.
- **Production.** In this order, with `DATABASE_URL` for `brandbase-db` and a `core login`:
  1. Make a key: `openssl rand -base64 32 | pbcopy`, keep it in the password manager, then
     `fly secrets set --stage MAKE_READINGS_SECRET="$(pbpaste)" MAKE_READINGS_AS=<owner uid>/make
     -a brandfactory >/dev/null && echo OK; pbcopy </dev/null`. The owner is a Mission Group owner
     (`brandbase.org_members`, role `owner`).
  2. `core publish packs/brandbase`, `core test brandbase 1.13.0` (214/214), `core migrate
     brandbase 1.13.0` (applies 0022; 1.12.1 runs on it unchanged).
  3. `core principal <owner uid>/make --agent-of <owner uid>`, then `core loadout <owner uid>/make
     brandbase post.sync post.sync_cover media.create`.
  4. Deploy the core (`fly deploy -a brandfactory`): `packages/connect` changed.
  5. `core promote brandbase 1.13.0`, then `core loadout <owner uid> brandbase all`: the agent
     needs its moves in its person's loadout too.
  6. The web app from this branch (Vercel).
  7. Check: `POST /brands/<brand>/make/readings` without the key answers 401; with it and
     `{"channel": "ig", "account": "<id>", "items": []}` answers 400 `VALIDATION` and writes
     nothing. The first real reading comes with phase 3.
- **Gate:** typecheck, lint, format, build; 1419 tests, all run on a throwaway Postgres 18.

## 2.44.0 — 2026-10-29

- **Why.** A post's numbers belong beside the post, under its platform. Insights' Posts view showed
  them apart from the post, across platforms. The design is the "Brand Base Posted page" canvas,
  the recommended ledger; the plan for phases 2 and 3 (core `post.sync` with readings, a Make
  read-back scenario) is `docs/executing/posted-page-plan.md`.
- **What went out.** A post with jobs went out on the accounts whose job is live, in its own
  order: an account planned beside them (TikTok next to Instagram) never lists it. A post with no
  job that reads posted went out on all its accounts: an imported post, and a post a person
  marked posted by hand, which lists as gone out though nothing sent it.
- **web-next.** `features/posted/model.ts` holds the rules: what went out, the ledger per
  platform, the rail (every platform when nothing is linked or posted), the platform on show, the
  counts (the first account's only, so Facebook never repeats Instagram's numbers), the 30-day
  summary, the ranking, story liveness, and now in the brand's own zone (`timezoneOf`; day and
  time from one instant, read again each minute). `posted-store.ts` reads every posted post and
  story from `brand.state` on the core, and builds the demo's from its month, its archive and its
  stories. `posted.tsx` takes its counts and "as of" from the model; reach joins the count row. A
  poster opened from Posted links back to "Posted · Instagram". Posted sits between Ideas and
  Insights in the header and the tab bar; a `/post/` address no longer matches `/posted`.
- **Summary.** Posts and stories (stories on Instagram only), then reach (views where no post has
  reach: an import reads none) and likes, over the posts that have numbers. When only some do,
  the line says so: "Last 30 days · 3 of 20 with numbers · as of 28 Oct". None have numbers: no
  totals.
- **Top.** Ranks by likes, comments, shares and saves added up, a tie to the bigger reach or views,
  offered when two posts have numbers. Posts with none wait apart under "No numbers yet". This is
  not the Insights ranking it replaces.
- **Insights.** The Posts view goes, with all it had: its "Most reach" and "Most engaging"
  (engagement %) ranking, the average divider, each post's pillar, its engagement % and saves line,
  and its comment mood bar. Overview, Sentiment and Creators stay; the month's comment mood is
  still in Sentiment. Its collaboration-post test moves to Posted, which marks a collab post.
- **Demo only.** The demo's archive posts carry invented counts, from the insights page's invented
  figures: reach, saves, and likes as the rest of the people each engaged, "as of" the demo's
  today. On the core nothing is invented.
- **Not in phase 1.** No counts for sent posts, no Facebook stories, no story sheet, no followers
  in the rail: they need the sync.
- 1382 tests (237 skipped without a Postgres server).

## 2.43.8 — 2026-10-29

- **Why.** The first post scheduled from the app failed at its time: "Upload this post's photos
  and videos again: some are only samples." The web app uploads a photo as `…jpg#photo`
  (`upload` in `remote.ts`), and 0020's `post_files` matched only an optional `#video`.
- **Pack 1.12.1.** Migration `0021_photo_files.sql` replaces `post_files` with `(?:#video|#photo)?$`;
  the body and the grant are otherwise unchanged. The address is read when the post is read, so
  existing photo posts need no backfill. TikTok's own match (0018) stays video only.
- **Tests.** `tests/make.json` now stores the photo as the app writes it, `#photo`; without 0021
  that case fails. 1347 tests, all run on a throwaway Postgres 18.
- **Production.** `core publish`, `core test brandbase 1.12.1`, `core migrate brandbase 1.12.1`,
  `core promote brandbase 1.12.1`. No server or web deploy.

## 2.43.7 — 2026-10-29

- **Why.** On the core nothing could be scheduled before tomorrow: the composer's day grid greyed
  out today along with the past.
- **web-next.** Today is open. `tooSoon` blocks a time gone or within two minutes, on the brand's
  own clock and today (`timezoneOf`, `clockTime`, `clockToday`), with "Pick a time ahead."; the
  composer redraws every 30 seconds and checks again on Schedule; the hour chart greys the hours
  gone. The demo is unchanged.
- **Follow-up.** The core does not yet refuse a time already gone; the calendar's own today is still
  the last brand loaded.
- 1347 tests (237 skipped without a Postgres server).

## 2.43.6 — 2026-10-29

- **web-next.** `LoadingDots`: three 5 px dots that rise in turn (`bb-bounce`), in place of 2.43.5's
  thicker pulsing dots, while the app loads and while the moodboard's pins load. With reduced
  motion they rest at 60%.
- 1343 tests (237 skipped without a Postgres server).

## 2.43.5 — 2026-10-29

- **Why.** After a sign-in, a Pinterest connect or a reload, the page stayed blank for a few
  seconds: `RemoteSync` rendered nothing until `loadAll` had every brand. The moodboard then sat
  empty under its chips until Pinterest's pins came.
- **web-next.** `RemoteSync` shows three pulsing dots (`bb-pulse`, staggered as in the inbox) in
  the middle of the page while it loads. `pinsLoading` (`ideas-store.ts`: Pinterest wanted, its
  boards not shown yet) puts the same dots where the pins go. The board picker's placeholder rows
  use `bb-pulse`, staggered, in place of Tailwind's fainter `animate-pulse`.
- **Tests.** `remote-sync.test.tsx`: the dots while the account loads, gone once it has.
  `pinterest-boards-remote.test.tsx`: the moodboard's dots until the pins come.
- **Checked in a browser.** A stand-in core that answers the brand in 1.2 s and the pins in 3 s:
  the dots at 0.7 s, the moodboard's dots at 3.2 s, the pins after.
- 1343 tests (237 skipped without a Postgres server).

## 2.43.4 — 2026-10-29

- **Why.** After 2.43.2 a removal animated, but Save in the board picker still emptied the
  moodboard and read every board again. The picker also opened on "Loading…" each time.
- **web-next.** `saveBoards` keeps the pins on screen, reads the new list once, and hands it to
  `moveBoards`, the view transition `removeBoard` now uses too. `moveBoards` sets
  `data-moving-boards` on the page while it runs; `tokens.css` names the pins (`--pin`) only then,
  so a brand switch keeps its cross-fade. New pins grow in (`pin-in`). A refused removal puts the
  board back through the same step, so it lands after the removal. Connecting Pinterest or turning
  it off still loads the brand, whose state says which. `pinterest.ts` keeps the last setup per
  brand (`knownSetup`, one read at a time). The picker opens on it, ticked by the boards the
  moodboard shows now (so a board removed by × since is not ticked), and the read on opening sets
  the ticks from the server until the person ticks one. Pointing at or focusing the "+" reads it
  ahead once per page load; until a setup is known the picker shows three placeholder rows. Moves
  that overlap clear `data-moving-boards` only at the last one. A change of boards drops a
  setup read already on its way, so a late answer cannot tick a removed board again.
- **Tests.** `pinterest-boards-remote.test.tsx`: the placeholder rows on the first open; a saved
  board's pins join the ones on screen with no brand load (fails with the old reload); the picker
  opens again at once with the saved board ticked; a board removed by × then opens unticked (fails
  with the kept ticks).
- **Checked in a browser.** The stand-in core at 1280 × 860: the picker opened on its boards after
  a hover, a save with one pin read and new pins growing in, a reopen with no placeholder rows.
- 1343 tests (237 skipped without a Postgres server).

## 2.43.3 — 2026-10-29

- **Why.** On production a board chip at rest still kept room on its right. 2.43.2 changed the
  hidden ×'s inner span from `overflow-hidden` to `overflow-clip`. A grid item's automatic
  minimum size is its content's unless it is a scroll container, and `overflow-clip` makes none,
  so the `0fr` column stayed about 30 px wide.
- **web-next.** `min-w-0` on that span lets the column close, and `overflow-clip` still keeps a
  focused × from scrolling inside it. A comment says why.
- **Checked in a browser.** The stand-in core at 1280 × 860: each chip as wide as its label at
  rest (83/83, 105/105, 94/94 px), and the × opens on hover.
- 1343 tests (237 skipped without a Postgres server).

## 2.43.2 — 2026-10-29

- **Why.** Removing a board emptied the moodboard and read every board from Pinterest again, which
  looked like a page reload. The chip also kept room for its hidden ×, so it sat off-centre.
- **web-next.** `removeBoard` (`ideas-store.ts`) drops the board from the live boards at once,
  then sends the list; a refusal puts it back. Only the last board loads the brand again, since
  the brand's state says Pinterest is off. The page runs the change in a view transition (as the
  brand switch does), with each pin named, and `tokens.css` shrinks a leaving pin and glides the
  rest; reduced motion turns it off. The filter goes back to All only when it showed the board
  removed. `BoardChip`: the × sits in a 0fr-to-1fr grid column that opens on hover or focus,
  with the calendar tile's easing.
- **Tests.** `pinterest-boards-remote.test.tsx`: the pins leave at once and no pin read follows
  (fails with the old reload); a refused removal puts the board and its pins back.
- **Checked in a browser.** The stand-in core at 1280 × 860: a chip at rest, mid-hover and open;
  frames during a removal, with no pin read after it.
- 1343 tests (237 skipped without a Postgres server).

## 2.43.1 — 2026-10-29

- **Why.** After the 1.12.0 release the owner found the confirm step on a board chip slow for an
  action that is easy to undo, and the board picker too tall for an account with many boards.
- **web-next.** `BoardChip` loses its confirm state: the × calls the remove at once. The board
  picker (`PinterestSetup`) puts the boards read when it opened first, so a row never jumps when
  it is ticked; the two group headings show only when the list splits in two. A search field
  (`SEARCH_FROM`, more than six boards) filters by name; "No boards match" when nothing does. The
  list is 264 px high. `SearchIcon` joins `components/icons.tsx`, and the Drive picker uses it.
- **Tests.** `pinterest-boards-remote.test.tsx`: the × sends the list without the board in one
  click; the picker lists the moodboard's board first under its heading and shows no search for
  two boards; a seven-board account filters by name, says when nothing matches, and Escape clears
  the search.
- **Checked in a browser.** The web app against a stand-in core answered by Playwright, at
  1280 × 860 and 390 × 844 (viewport only): a chip removed in one click, the picker with twelve
  boards, and a search.
- 1343 tests (237 skipped without a Postgres server).

## 2.43.0 — 2026-10-29

- **Why.** No Meta developer account yet. Make has its own approved Meta app; Brand Base calls a
  Make scenario, which posts with Make's "Instagram for Business (Facebook login)" and "Facebook
  Pages" modules. Make holds the tokens; that is accepted for this bridge. Plan and the exact
  payload and answer: `docs/executing/make-publishing-plan.md`.
- **Core.** Ported from `feat/real-publishing`: a connector says how a send failed (`sent: false`
  is `SEND_REFUSED` in its words, `sent: 'maybe'` is `OUTCOME_UNKNOWN` in its words; the core's own
  time limit keeps the pack's words) and sets its own `timeoutMs`; the "on its way" window follows
  it; a send with nothing left to record it on is unknown, never a quiet success (this holds for
  `shoot.invite` and `event.pull` too: a shoot removed while its invite is out now ends as an
  unknown outcome with an alert, not a quiet null). The scheduler runs
  up to ten calls at once, and `stop()` waits up to four minutes (`kill_timeout = 300`). A host adds
  connectors.
- **Pack 1.12.0.** Migration `0020_make_accounts.sql`: `accounts` takes `instagram` and
  `facebook`; `account_connections` turns `ig` and `fb` on with them; `post_files(post)`, a post's
  own files by key; old pretend `ig`/`fb` connections off. Rule `account.make_managed`: only the
  owners and admins of a company on the operator's list (`make_orgs`, Mission Group) link or forget
  them (the ids are typed, not proved by a sign-in, and Make's login reaches every Page its user
  admins).
  `post.publish_job` goes to the `social` connector with the account id and the files, so the yes
  covers the account; it keeps Make's permalink on the post. `post.schedule` keeps a post's
  planned-only accounts. `post.job_unknown` keeps the connector's words. `connection.set` no longer
  takes `ig` or `fb`. `brand.state` answers `instagram` and `facebook` (name and id).
- **Server.** `packages/connect`: `make.ts` (the `social` connector: checks the post against
  Make's modules, signs two-hour read links, calls the webhook, reads the answer as the plan's
  table says; every other channel is refused, so nothing is marked posted that did not go out),
  `make-routes.ts` (`PUT`/`DELETE /brands/:brand/make/:platform`), `MAKE_WEBHOOK_URL` and
  `MAKE_WEBHOOK_SECRET` (both or none), `GET /platforms` with `instagram` and `facebook` (posting
  only: the inbox and the moodboard stay off). The key never follows a redirect; a post id must be
  a string.
- **web-next.** Connections: Instagram and Facebook rows take the id and the name in a small sheet,
  then show the name, with Change and Disconnect. Composer: Instagram and Facebook are sent for
  Post and Reel; a Story, or TikTok, is planned only with "Not available yet"; Schedule only on the
  core (no "Publish now"); Make's media rules before Schedule (JPEG photos on Instagram, one video
  is a Reel, Facebook posts take photos).
- **Checked** in a browser (Playwright, a local core with this branch's host and the demo data on
  Postgres 18): link Instagram and Facebook, the linked rows, the composer for a post and a story;
  desktop and phone.
- **Review (Opus and Sonnet panel, three passes).** Fixed: an account taken off a scheduled post kept its waiting job, and a post marked planned kept its jobs, so they could still post (`post.edit` drops them, `post.mark` cancels them at the same stage); another company's admin could point a
  brand at a Page Make reaches (the `make_orgs` list); `GET /platforms` turned Instagram on for the
  inbox and the moodboard too (now `instagram`/`facebook`, posting only); an agent could send a
  scheduled job before its time with its person's yes (rule `job.agent_on_time`); an unlinked
  Instagram or Facebook vanished from the composer (now planned only); a failed post's retry
  dropped its planned TikTok; a bad share-to-feed value broke the send; a post id past 2^53 lost
  digits; the key could follow a redirect; Make's raw 400 body reached the post; a queued run can
  still post after "Accepted" (the words say so, and the setup turns sequential runs and stored
  incomplete runs off); the core deploys before the pack. Not changed: a deploy waits up to four
  minutes for sends under way; `ok: false` relies on the scenario's error handlers (the setup says
  how).
- **Gate:** typecheck, lint, format, build; tests 1328, all run on a throwaway Postgres 18.

## 2.42.0 — 2026-10-29

- **Why.** David (29 Oct) could not see which Pinterest board was connected or its address, could
  not connect a second board, and could not change the board. He needs it today to test Ideas.
- **Pack 1.11.0.** Migration `0019_pinterest_boards.sql`: `accounts.details.boards`, a list of
  board ids, in place of `details.board`; Pinterest is connected while the list is not empty. An
  existing board becomes a list of one (the old key stays until the next change, for the old
  server). `account.board` takes `boards` (up to 5, no repeats). Walls unchanged.
- **Server.** `packages/connect`: `PUT /brands/:brand/pinterest` takes `{ boardIds }`, each on the
  account; an empty list turns Pinterest off. The pins route reads every picked board in order
  (one boards read, then one per board, `max(50, 250 / boards)` pins each; at most six reads) and answers
  `{ boards: [{ id, name, url, pins }] }`. Each board's `url` is built from its owner and name,
  since the API gives none.
- **web-next.** A chip per board. On hover or focus (on touch, on the chosen chip) a small ×
  fades in; it turns the chip into a quiet red "Remove {board}?" with a ✓. Leaving the chip,
  Escape or a press elsewhere keeps the board. On the core with Pinterest connected, the "+" opens
  the board picker with checkboxes, Save, and a ↗ per row to open the board on Pinterest. The chip
  row never wraps: it scrolls, with a fade at an edge that has more. The static demo is unchanged.
- **Docs.** `docs/completions/pinterest-boards-phases-1-to-4.md`, with the production steps.
- **Checked** in a browser (Playwright, a local core with a stand-in Pinterest): connect, tick two
  boards, a chip's ×, its confirm state, the "+" picker with ↗, an overflowing row, remove a
  board; desktop and phone.
- **Gate:** typecheck, lint, format, build; tests 1305, all run on a throwaway Postgres 18;
  `core test brandbase 1.11.0` 197/197.

## 2.41.0 — 2026-10-23

- **Why.** TikTok's review needs a demo video of the flow on the live site, in TikTok's Sandbox.
  The compliance review of 22 Oct found Direct Post likely to be refused for an internal team
  tool; the owner chose upload only.
- **Pack 1.10.0.** Migration `0018_tiktok_inbox.sql`: `tiktok_sends` (one row per post, its
  latest send, under its own send id) behind the brand wall, and `tiktok_video(post)`. The
  `account.*` moves take `tiktok`. Internal moves `post.tiktok_start` (the walls: the brand, the
  post, not posted, on TikTok and on a day, the account linked, one uploaded MP4, MOV or WebM, no
  send on its way), `post.tiktok_done`, `post.tiktok_read`. `brand.state` answers `tiktok` (name and
  picture) and `tiktokSends`.
- **Server.** `packages/connect`: TikTok Login Kit for web, the token exchange, refresh and revoke,
  tokens sealed per brand; the upload to the creator's inbox (`FILE_UPLOAD` in 10 MB chunks from
  storage), then the status fetch. `GET /platforms` says `tiktok: true` only with
  `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET` and `TIKTOK_REDIRECT_URL`. TikTok's limits for an
  unaudited app show in words (at most 5 drafts from apps in 24 hours; Sandbox sign-in for its test
  users only).
- **web-next.** Connections' TikTok row, `/connect/tiktok`, and the "TikTok inbox" card on a
  planned post: Send to TikTok inbox, Sending, "Sent to your TikTok inbox. Open TikTok to post it.",
  a failure in TikTok's words with Try again. An MP4 uploaded to the core no longer shows a broken
  thumbnail (a guessed `.jpg` poster).
- **Docs.** `docs/completions/tiktok-upload-plan.md` and `tiktok-upload-phases-1-to-3.md` (the
  production steps: the pack and loadouts, the three settings, a core deploy, the web app).
- **Review fixes (Opus and Sonnet).** Send ids, so a late answer cannot overwrite a newer send; no
  card stuck on "Sending…"; one deadline for the whole upload; a send whose account is disconnected
  ends in words; a partial grant is revoked; TikTok's `error` on the return page; a failed
  disconnect reloads the brand; an expired picture shows TikTok's logo.
- **Checked** in a browser (Playwright, a local core with a stand-in TikTok): connect, consent,
  linked account, send to inbox, sent; desktop and phone.
- **Gate:** typecheck, lint, format, build; tests 1288, all run on a throwaway Postgres 18;
  `core test brandbase 1.10.0` 193/193.

## 2.40.3 — 2026-10-23

- **Why.** The counts on a posted post (views, likes, comments, shares, saves) are read once,
  when the post is imported. The page showed them as if they were live.
- **What.** The count row ends with a quiet "as of 22 Oct" in the labels' style: the day the
  counts were read, in Singapore, with the year only when it is not this one. It comes from the
  post's `measuredAt`, which `brandbase.post_json` already returned (migration 0014) and which
  `postOf` in `schedule/remote-calendar.ts` now maps onto the `Post`, as `permalink` was. With no
  counts or no date nothing shows; the static demo has no date.
- **Tests.** `posted.test.tsx` checks the date with counts and a date, the year from another
  year, and nothing without a date or without counts; `posted-remote.test.tsx` checks that the
  core's `measuredAt` reaches the page. 1247 tests (220 skipped without a Postgres server).
  `next build` passes in a checkout outside the repository folder; in a worktree under
  `.claude/worktrees/` Turbopack cannot resolve `next/font/google`, a path problem, not this change.

## 2.40.2 — 2026-10-23

- **Why.** On `/profile`, a drag in the zoomed crop moved a ghost of the photo instead of the
  photo. The press landed on the `<img>`, the browser started its own image drag, and that drag
  sent `pointercancel`, which ended the pan after a few pixels. `select-none` and `touch-none` do
  not stop an image drag. The post's crop had the same fault.
- **What.** No image in the app is a drag source of its own: a global `img` rule
  (`-webkit-user-drag: none; user-select: none`) for Chrome and Safari, and `NoImageDrag`, one
  capture-phase `dragstart` handler on the document for Firefox. It leaves alone an image inside
  an element made `draggable="true"`, so a calendar tile, an idea's reference or a storyboard shot
  still moves when the press lands on its photo. Both crops also stop `dragstart` themselves. The
  crop maths was right: a pan moves the photo 1:1 with the pointer, stops at the photo's edge,
  and the saved 512×512 square is what the circle shows.
- **Photo controls.** The "Upload photo" and "Remove photo" pills are gone. The photo (or the
  initials) is 96 px with a small round pencil on its edge. The pencil opens a menu: View photo
  and Remove photo when there is a photo, and Change photo (the file picker, then the crop). View
  photo, or a click on the photo, shows the whole photo over a dimmed page; Escape, the close
  button or a press outside closes it.
- **Checked** in a browser (Playwright, stub core): a zoomed pan by mouse and by touch moves the
  photo the full distance with no `dragstart` or `pointercancel`; a calendar tile dragged by its
  photo moves to the next day.
- **Gate:** typecheck, lint, format, build; tests 1244 (220 skipped without a Postgres server); reviewed by Sonnet (menu and photo view focus fixes).

## 2.40.1 — 2026-10-23

- **Why.** The owner asked for every "Not connected" label to read "Unavailable".
- **What.** `NotAvailable`'s default label, and the Bubbles connection card's verb, status line
  and aria label, now say "Unavailable". Sentences keep their words: the pill's hover line
  ("TikTok isn’t connected yet."), the connect sheet's heading, "Bubbles is not connected." and
  "Pinterest was not connected.". New post's "Not available yet" pill is a different label and
  stays.
- **Gate:** typecheck, lint, format, build; tests 1236 (220 skipped without a Postgres server); reviewed by Sonnet (clean).
## 2.40.0 — 2026-10-23

- **Why.** The header and the profile showed only initials; people asked for their own photo.
- **Pack 1.9.0.** Migration `0017_avatar.sql`: `users.avatar`, the table `avatar_uploads` (the
  keys the core made for each person's picture), an UPDATE policy on `users` for the caller's own
  row and `GRANT UPDATE (avatar)` only. `account.avatar_upload` (an upload move: JPEG, PNG or
  WebP, at most 5 MB) and `account.avatar_set` (an address the core issued for the caller's own
  upload, or null; only the path on the core is kept, never a host). Both for a person only.
  `account.me` answers `user.avatar`.
- **web-next.** `/profile`: the photo or the initials, Upload photo, a square crop on the post
  crop's model with a canvas export, Remove photo. The header's avatar shows the photo.
- **Docs.** `docs/completions/profile-picture-plan.md` and `profile-picture-phases-1-to-1.md`
  (the production steps: publish, test, migrate, promote 1.9.0, then the loadouts; no core
  redeploy).
- **Review fixes (Opus and Sonnet).** The picture was kept as the full address, so a person
  could keep their own key under another host; now only the path on the core is kept and the web
  app adds its own core address. Focus moves into the crop and back to Upload photo.
- **Gate:** typecheck, lint, format, build; tests 1236, all run on a throwaway Postgres 18; `core test brandbase 1.9.0` 185/185.

## 2.39.0 — 2026-10-23

- **Why.** A posted post opened as the composer's own cards with every field as text and a phone
  mock beside them: the page for writing a post, frozen. It read as a form, and the counts a post
  brought in from its account sat inside a pretend phone. The owner picked "Poster" from three
  designs (branch `design/posted-post-options`, behind `?design=`, never shipped).
- **The page.** `features/publish/posted.tsx`, `PostedPost`, for every posted post on the core and
  in the static demo. A 300px cover column, sticky, with a reel's 9:16 frame or a post's 4:5 one,
  the slide count and the other slides as a strip; under the desktop width the cover is small and
  sits beside the title. Beside it: the account chips in the post's own order, the format and
  "Mon 19 Oct, 12:40" (the year when it is not this one), the title, the real counts in short form
  (views first; none when the post has none), the caption with line breaks kept and hashtags
  quietened, folded after six lines with More only when something is hidden, the facts it has
  (collaborators, tagged, location, labels; none shown empty), and "Open on TikTok ↗" in a new tab
  when the post has an address. Then Analytics: the amber pill with "TikTok analytics isn’t
  connected yet." on hover, and a PREVIEW card in the Insights style, with Reach, Watch time
  (Profile visits on a post), New followers and Spend as shapes with no numbers, "Who watched",
  and "Reach by account" with the collaborators or "Found it through" (For You on TikTok, Explore
  on Instagram) without.
- **Gone.** The old `PostedPost` in `composer.tsx` and what only it used: `Preview`'s posted mode
  (`on`). Not on the new page: the first comment, the AI-generated label
  and each account's own settings, which the old page listed; none of them reaches a post the core
  imports today.
- **Data.** `Post.permalink`, from the core's `permalink` column (migration 0014), mapped in
  `remote-calendar.ts`. `FORMAT_LABEL` moved to `model.ts`.
- **Tests.** `posted.test.tsx` (23): a long caption folds and More opens it with its blank lines
  back; a short one offers no More; none shows nothing; a hashtag is set apart and a URL's `#` is
  not; a reel's frame and "Cover only" with its reason; a carousel's count and strip; no frame and
  no room for one without a picture; no account named when none is recorded; the real counts in
  order, none invented, and 999,950 as "1m"; the facts shown and left out; the link's address, new
  tab and `noopener`; the pill's hover text; Reach by account against Found it through; no figure
  in the preview; the phone's row of pills switches the number. `posted-remote.test.tsx` rewritten
  for the page on the core (the core's draft, permalink, collaborators and tags reach it; the year
  is named). The jsdom `ResizeObserver` stub moved into `test-setup.ts`.
- **Review.** One Opus review of the staged diff. Fixed from it: a post with no picture kept an
  empty 300px cover column and a 112px one beside its title; a carousel strip of up to ten slides
  ran past its column (it wraps now); a post with no recorded account said "Instagram analytics"
  and "once Instagram is connected" (now "Analytics" and "the account", and "Open post" for its
  link); a URL's `#` read as a hashtag; 999,950 views read "1000k". Not changed: the cover and
  the number switch are each in the DOM twice, one per breakpoint, hidden by CSS.
- **Checked.** Playwright against a stub core, desktop and phone: a TikTok reel with a long caption
  (folded and open), the hover card, an Instagram carousel, a reel, a reel with no caption; the
  static demo's two posted posts.
- **Gate:** typecheck, lint, format, build; tests 1197 (211 skipped without a Postgres server).

## 2.38.5 — 2026-10-23

- **Why.** On the core the stores started with the demo's posts, weeks and shoots, and today
  started as the demo's Tue 6 Oct 2026. A brand whose state had not arrived (or never did) showed
  the demo's week and posts. Imported posts reach back to 2023, and the arrows step one month at a
  time.
- **Today on the core.** `lib/dates.ts` starts today from the device clock in Asia/Singapore when
  `NEXT_PUBLIC_CORE_URL` is set; the brand's `today` from `brand.state` still replaces it. The
  static demo keeps Tue 6 Oct 2026.
- **No demo seed on the core.** `posts-store.tsx` starts each brand with no posts and open weeks
  around today (`openWeeks` in `month.ts`); `shoots-store.ts` starts with no shoots.
- **Month picker.** `month-picker.tsx`: the title opens a year stepper over a 4 × 3 grid of
  months, from the year of the brand's first post to next year. A month picked moves the Month
  view to it, the Week view to its first week and the Day view to its 1st (`monthPlace`). Arrow
  keys move between months and into the next or last year, Enter picks, Escape closes. On a phone
  the picker sits under the three views in the title's menu, inside the screen.
- **Whole months.** `remote-calendar.ts` started the run of weeks at the week of the first dated
  post, so that month's first weeks were missing and its title named a week the grid did not show.
  The run now starts at the first Monday of that month and ends at the last Monday of the month of
  the last dated day.
- **Tests.** `core-today.test.tsx` (the core before load: this week by the Singapore clock, no
  demo posts or shoots), `month-picker.test.tsx` (each view jumps to the month picked; the keys;
  the years). The composer tests on the core get their posts from a core state
  (`src/test-core-state.ts`), as the stores no longer seed the demo's.
- **Review fixes (Sonnet).** On a phone, focus goes back to the title after a pick or Escape; a
  month shown past next year opens the picker on the nearest end.
- **Gate:** typecheck, lint, format, build; tests 1166 (955 run, 211 skipped: no Postgres server).
  Playwright on a stub core: the picker open on the desktop and the phone, and a jump to May 2023.
## 2.38.4 — 2026-10-23

- **Why.** In production a simple question on a brand got no answer. Bubbles' log: two model
  requests ($0.0045, then $0.0235) and `turn ended max-tokens`.
- **Cause.** Reproduced on this machine with the real runtime and model, a local core and a demo
  brand given history (posts, inbox, moodboard, 150 events: `brand.state` 243 KB). The first
  request called `brand.state`; the second sent 93,676 prompt tokens with `max_tokens: 1`, and the
  model wrote one token (`**`) before `finish_reason: length`, at $0.0237. The runtime caps each
  answer at the context window it is told, less its estimate of the prompt and 4,096 tokens, and
  never below 1 (`clampMaxTokensToContext`). The patch told it 65,536. No reasoning came back
  (`reasoning_tokens: 0` on Together, the host it chose), and the gateway's 1,200 cap was not hit.
  Of the four hosts, Novita does send reasoning with `reasoning: { enabled: false }`; it was not
  the cause here.
- **Fix.** `prompt.ts`: `CONTEXT_WINDOW = 262_144`, which holds the persona and tools (15,000
  tokens), two such states and a full answer; the model has a million tokens on every host in
  `BUBBLES_PROVIDERS`. `turns.ts`: a turn that ends on `max-tokens` keeps the words it wrote and
  adds `CUT_OFF`, "Bubbles's answer was cut off. Ask for a shorter answer."; a turn that ends
  normally with no words and no move adds `NO_ANSWER`. The page shows both as it shows every
  error; web-next is unchanged.
- **Checked live.** The same question then answered (one table of the week). A follow-up in the
  same chat answered from the 282 KB context, and "Which brands do we have?" and a Temper ideas
  question answered. Model spend for the whole check: $0.08.
- **Tests.** `prompt.test.ts`: the runtime's cap leaves a full answer after one and two brand
  states, and the window stays under the smallest host's. `turns.test.ts`: a cut-off turn shows
  its words and `CUT_OFF`; an empty turn shows `NO_ANSWER`. These three fail without the fix; the fourth guards the ceiling.
- **Gate:** typecheck, lint, format, build; tests 1162, all run on a throwaway Postgres.
- **Not done.** `brand.state` sends a brand's whole history to the model on most questions:
  about $0.02 a question before the host's cache. A narrower read for Bubbles is a pack change.
## 2.38.3 — 2026-10-23

- **Why.** The moodboard's empty state on the core lost its fan of photos in 2.35.2, when the demo
  moodboard left the core. The fan drew the brand's board covers, and no brand on the core has
  any before it links a source. The owner wants the fan back and does not need it per brand.
- **web-next.** `ConnectSources` (`ideate-page.tsx`) draws the brand's board covers as before. With
  none, it draws `FAN`: the same four Unsplash photos the first demo brand's fan showed
  (`cv-p-1`, `cv-p-2`, `cv-p-4`, `cv-p-5`), with the same size, tilt and ring. The fan is
  `aria-hidden` and has nothing to press. A linked board shows its own pins and no fan, as before.
  The static demo's brands still show their own covers.
- **Tests.** `moodboard-fan-remote.test.tsx`: on the core the empty state draws the four photos,
  hidden from screen readers, with no demo board name; it fails without the change. A linked
  board shows its pins and no fan.
- **Gate:** typecheck, lint, format, build; tests 1160 (949 run, 211 skipped: no Postgres server). Screenshots on a stub core, desktop
  and phone, match the version before 2.35.2.
## 2.38.2 — 2026-10-23

- **Why.** New post's amber pill on the core said "Won’t publish" with "Posts go out once
  accounts are connected." A planned post has no job, so it never goes out by itself later.
- **web-next.** `composer.tsx`: the pill says "Not available yet", with "Publishing isn’t set up
  yet." `plan-remote.test.tsx` and `posted-remote.test.tsx` assert the new words.
- **Tests.** 1169 (958 run, 211 skipped without a Postgres server).

## 2.38.1 — 2026-10-23

- **Why.** On the core a signed-in person could sign out only from "Set your password" and "Not
  in a company yet". The marketing team shares computers and switches accounts. The header's
  avatar showed the demo's "NA" for everyone.
- **Avatar.** `account-menu.tsx`: on the core the avatar shows the first letters of the first
  and last names. The name comes from the person's Supabase account (`user_metadata.name`, set on
  `/profile`), then from the core's `/me` (`brandbase.users.name`), then from the email's name
  part split on dots (pranav.pappu@… is PP). It opens a menu like the brand switcher's: the name
  and the email, quiet, then Edit profile and Sign out. Arrows, Escape and Tab work. Sign out is
  `leave()` in `remote.ts`: the session goes, then a full page load of `/sign-in`, as on the two
  pages that had it.
- **Profile.** `/profile` (on the core, signed in only): first name and last name, saved with
  `PUT /auth/v1/user` and `{ data: { name } }` as the person (Supabase merges it into
  `user_metadata`, so `password_set` stays); the email to read; Change password with the first
  sign-in's rules, refusal words and check mark. `setPassword` and the new `saveName` share one
  request. No pack move or migration: the core's users table keeps the name an admin set, and the
  header shows the person's own name first.
- **Static demo.** The avatar keeps "NA" with no menu; `/profile` is not found.
- **Tests.** 1169 (958 run, 211 skipped without a Postgres server).

## 2.38.0 — 2026-10-22

- **Why.** 2.35.1 took the demo's invented events off "Our events" on the core. The real bookings
  are in Mission Events, and the archived BrandFactory server read them.
- **Core.** `feeds.ts`: a connector that reads. It sends a GET to one configured service with
  the key in a header, reads every page of `{items, total}`, keeps the items that match the
  payload's `keep`, and fails loudly on a refusal or a wrong shape. It is added as `mission_events`
  when `MISSION_EVENTS_URL` and `MISSION_EVENTS_SERVICE_KEY` are both set (https in production).
  The test runner gives a pack's own connectors to the case and takes a canned `answer`.
- **Pack 1.8.0.** Migration `0016_events.sql` adds `event_feeds`, `events` and `source_instant`.
  `event.feed` (an owner or admin, a person) names the outlet and starts the chain. `event.tick`
  runs hourly: it asks for a pull with the person's yes and for the next tick. `event.pull` is the
  effect that replaces the window. `brand.state` adds `events`. The scheduler's two hooks take a
  call that is not a post job.
- **web-next.** Each event is on its week's "Our events" row as "Name · guests", with
  "(tentative)" when the event is tentative.
- **Docs.** `docs/completions/mission-events-plan.md` and `mission-events-phases-1-to-1.md`
  (what the archive had, the production steps).
- **Review fixes (Opus and Sonnet).** The connector refuses redirects (the key header would
  follow one) and stops within 25 seconds. `event_orgs` limits feeds to listed companies. Each
  pull's yes names its brand and tick. A tick that cannot go on now alerts the person
  (`FEED_STOPPED`). `brand.state` adds `eventsPulledAt`. All-day events use Singapore days.
- **Gate:** typecheck, lint, format, build; tests 1099 (895 run, 204 skipped: no Postgres server).
  The pack's cases also passed on a local Postgres 18 (`core test` 169/169). Before the review
  fixes, a local core pulled a stand-in feed end to end, and the week, month and phone views
  showed the events.
- **Release with 2.37.0.** `feat/pinterest-and-events` merges both branches onto `main` (2.36.0).
  Pack 1.8.0 holds 0015 and 0016 and the `account.*` and `event.*` moves; 1.7.0 is not published.
  `server.ts` adds the `mission_events` connector, so `host.ts` (the image's entry) has it beside
  the Pinterest routes. Gate on the merge: typecheck, lint, format, build; tests 1158, all run on
  a throwaway Postgres 18; `core test brandbase 1.8.0` 176/176 there.
- **Review fix (Opus and Sonnet panel on the merge).** The release command
  (`tsx node_modules/@brandfactory/core/src/cli.ts migrate`) reaches the CLI through a symlink in
  the image. The CLI's main-module check compared the symlink path with the real one, so it ran
  nothing and exited 0: every deploy would skip the core's migrations. It now compares real paths
  (also in `scripts/text-functions.ts`); `cli.test.ts` runs the CLI through a symlink.

## 2.37.0 — 2026-10-22

- **Why.** The team starts on production on 23 Oct; the Pinterest app and its Fly secrets exist,
  so the moodboard's Pinterest source can be real while Meta and TikTok wait for review.
- **Core.** A move marked `internal` is called only by code beside the core (`call(…, {internal:
  true})`): a screen gets 404 `OP_NOT_FOUND`, an agent 403 `NOT_A_PERSON`, MCP lists none. A move's
  `secret` input fields stay out of the call log. `serveCore(extend)` lets a host add routes;
  `main.ts` runs it bare.
- **brandbase 1.7.0.** `brandbase.accounts` (migration 0015, walled like 0013): one account per
  platform per brand, an account to one brand only (409 `ACCOUNT_TAKEN`). Internal moves
  `account.link`, `account.read`, `account.retoken`, `account.board`, `account.forget`, Pinterest
  only. The `pinterest` connection follows the account: on once a board is picked; `connection.set`
  no longer takes it, and 0015 turns off one the pretend sign-in stored. `brand.state` names the
  linked account, never its tokens.
- **Server.** `packages/connect/src/brandbase/host.ts` is the image's entry: the core plus
  Pinterest's sign-in (sealed state, sealed tokens bound to brand and account, refresh a day
  early), boards and pins read live, and `GET /platforms`. Scopes `boards:read`, `pins:read`,
  `user_accounts:read`. `.dockerignore` now lets connect's source into the image; the release
  command takes the core's CLI from `node_modules`.
- **web-next.** `/connect/pinterest` takes Pinterest's return; the moodboard opens on the board
  picker; the board's pins show on the moodboard, read once per page load for a brand on screen,
  one read at a time (Trial allows 1,000 reads a day for the app). Connections shows `@handle` and a real Connect for Pinterest only when
  the server says it is set up.
- **Review.** Opus and Sonnet panel: the server must deploy before pack 1.7.0 (the running core
  would treat the account moves as ordinary ones); `/platforms` failing no longer stops the app's
  load; one token refresh at a time; a late board read after a disconnect is dropped.
- **Tests.** Pack: `accounts.json` (7), five more isolation steps, an upgrade test for 0015. Core:
  internal moves and secret fields. connect: `pinterest.test.ts` (13). web-next:
  `pinterest-remote.test.tsx`, `/platforms` in `remote.test.ts`, the account routes.
- **Gate:** typecheck, lint, format, build; tests 1113, all run (a local Postgres for the core's
  Postgres tests). A browser check at desktop and phone width with a stand-in Pinterest. Not
  deployed; production steps in `docs/completions/pinterest-connect-phases-1-to-2.md`.

## 2.36.0 — 2026-10-22

- **Why.** Bubbles must run in production for the marketing team's first day, with a hard limit on
  what the model costs.
- **Where it runs.** Its own Fly app, `brandbase-bubbles` in sin, one machine (shared CPU, 2 GB).
  Not a second process on `brandfactory`: one runtime used about 200 MB in the local check, up to
  four run at once, and the core that publishes posts has 512 MB. Bubbles reaches the core at
  `https://brandfactory.fly.dev`; `auto_start_machines` is off, so `fly scale count 0` turns it
  off until it is scaled up again.
- **The image.** `node:24.13.0-bookworm-slim`, not Alpine: the runtime is built for glibc 2.28
  and needs libstdc++. The Linux x64 runtime comes from
  `deepseek_harness_runtime_bin-0.1.5rc1-py3-none-manylinux_2_28_x86_64.whl`, checked against its
  PyPI SHA-256; it runs as `node`, under tini. `.dockerignore` lets `packs/brandbase/bubbles.md`
  in, which the image reads as the brief.
- **Daily cap.** The gateway holds each model request at $0.02, replaces the hold with
  `usage.cost` from the answer's last event, and releases it when OpenRouter refuses or never
  answers. At `BUBBLES_DAILY_USD` (default 5) it refuses further requests; a turn then ends with
  `DAILY_LIMIT`, "Bubbles has used today's budget. It is back tomorrow.", and no runtime starts
  for the next one. The count resets at 00:00 UTC and on a restart, so the OpenRouter key's own
  credit limit is the hard cap. Each request logs its cost and the day's total.
- **Local check.** A throwaway Postgres with the demo data (`demo/web.sh`), Bubbles with the
  macOS runtime and a scripted model: a turn ran `brand.list` through the core as
  `admin@local/bubbles` and answered; at a $0.02 cap the fourth turn ended with `DAILY_LIMIT`.
  Each request carried 56 tools in about 43 KB (about 11k tokens). No real OpenRouter call: the
  Keychain item `openrouter`/`key` does not exist. The Linux image was not built (no Docker here).
- **Tests.** `gateway.test.ts`: the cap stops requests at OpenRouter's count, a request with no
  cost keeps its hold and a refused one costs nothing, and a new UTC day starts afresh.
  `turns.test.ts`: a spent day ends the turn with `DAILY_LIMIT` and starts no runtime.
- **Deployed** 22 Oct: `brandbase-bubbles` in sin, one machine, `/health` answers, the key from the macOS Keychain, CORS to the live site only; `NEXT_PUBLIC_BUBBLES_URL` set on Vercel.
- **Gate:** typecheck, lint, format, build; tests 1091 (895 run, 196 skipped: no Postgres server).

## 2.35.7 — 2026-10-22

- **Why.** 2.33.1 took the demo's invented best hour off the core, so no brand had one. The
  brands' own posts are now on the core with their counts (2.34.0), which is enough to find it.
- **`postingTimes(posts)`** (`remote-calendar.ts`) reads a brand's posts that are posted and carry
  `metrics`. A post's engagement is its likes, comments, shares and saves; views only break a tie
  for the best time. Each post counts toward the daypart nearest its hour (09:00, 12:00, 15:00,
  18:00, 21:00) and toward its weekday. A daypart or weekday with fewer than three posts keeps the
  average of the others; the rest move from that average toward their own mean, more so the more
  posts they hold (three posts' worth of the average is added to each). Only a daypart with three
  posts or more can be the best. It answers `{ best, hours, days }` in the demo's Insights shapes
  (weights scaled so the top is 1), or nothing under twenty such posts.
- **One source for every screen.** `useBrand().times` is that answer on the core and the demo's
  Insights in the static demo. The Day view, the phone Day view, New post (default time, hour chart,
  "best hour", "Best time") and the idea page's day picker read it, labelled as before. The hour
  chart marks `best` itself in green, not its tallest bar, so two near-equal dayparts never show
  a different best hour from the Day view's band.
- **Tests.** `remote-calendar.test.ts`: none under twenty posts with numbers (posts without numbers
  or not posted do not count), the best daypart and weekday, all four counts and the nearest
  daypart, no best for a daypart under three posts however well it did, and views break a tie.
  `day-view-remote.test.tsx`: on the core the band is absent with five posts and sits on noon with
  twenty-two. Each fails without the change.
- **Gate.** typecheck, lint, format:check, 1087 tests (196 skipped without a Postgres server), and
  the web-next build.
- **From the 2.35.6 merge review.** `PostedPost` takes the post's own caption (`kept.caption`
  or the server's), so a post that went out with none shows no caption instead of its title; a
  TikTok settings row whose answer is still missing is left off the read-only page; the planned
  result reads "Planned for <slot>. Nothing is sent yet.", as a planned post does not go out by
  itself once an account connects. A test in `posted-remote.test.tsx` fails without the caption
  fix.


## 2.35.6 — 2026-10-22

- **Why.** The owner rejected 2.35.1's posted view (a title, "Posted on" and the preview only): it
  read as a new, unfinished page. A post brought in must look like a post sent from Brand base.
  The owner also found the amber notices too long and too vague about what is missing.
- **A posted post opens on the post page.** The same header, the same grid and the same cards: the
  stage pill reads "Posted on <day>" (with the year outside this one); "Posted to" shows its
  platforms as static chips and its format; Content shows its media tiles and its caption as text;
  Details shows only what it went out with (location, first comment, tagged accounts,
  collaborators, the AI label when on, each account's own settings when it went out from Brand
  base, labels as chips); the preview on its own accounts with its own counts sits on the right.
  Nothing is an input: no upload, Drive or Library tiles, no caption box, no format switch, no
  When card, no send bar, no "Pick a channel." An empty field is left out, and a demo venue no
  longer stands in for a location the post never had. A carousel brought in shows its one cover
  with no slide number.
- **A video that cannot play says so.** Only the cover was imported. On the core a posted reel or
  TikTok video with no video file shows the cover and, under the preview, an amber "Cover only";
  its card reads "Video plays once TikTok is connected." (the post's own platform). A photo or a
  carousel shows no notice. The static demo shows none.
- **Shorter amber notices.** The pill names the thing; the card is one short sentence. Connections
  and the moodboard's sources: "Not connected" / "<Platform> isn't connected yet."; the connect
  sheet's title reads "<Platform> isn't connected" and drops its second line. New post's "Post to": "Won't publish" /
  "Posts go out once accounts are connected." The inbox: "No comments or DMs yet." with "Not
  connected" / "Comments and DMs arrive once accounts are connected." A Bubbles connection card: "Not
  connected". The planned result: pills "Planned only", and "Planned for <day, time>. Posts go
  out once accounts are connected." A brand with none of Instagram, TikTok or Facebook reads "No
  platform listed" where the button and the phone row said "Not available yet".
- **Kept.** Real counts only, the preview on the post's own first account, the grid draws the
  post once, and the static demo's archive posts preview on the format's usual accounts.
- **Tests.** `posted-remote.test.tsx`: a posted post opens the full page with its caption,
  location, AI label and labels and no input, and leaves out an empty first comment and
  collaborators; a posted TikTok video shows "Cover only" with its reason; a photo, a reel with
  its video and a reel with no picture show none; no Details card for a post with none, no
  Accounts card for a post with no account recorded.
  Each fails on the 2.35.5 composer. Changed on purpose for the new text:
  `connections-remote.test.tsx`, `inbox-remote.test.tsx`, `plan-remote.test.tsx`.
- **Gate:** typecheck, lint, format, build; tests 1076 (880 run, 196 skipped: no Postgres server).
  Screenshots on a stub core, desktop and phone: a posted TikTok video (with its card open), a
  posted Instagram reel and photo, Connections and New post's "Post to" with the card open.

## 2.35.5 — 2026-10-22

- **Why.** TikTok's developer app form asks for a terms page, a privacy page and a verified site.
- **Terms and privacy.** `/terms` and `/privacy`, in the sign-in page's type: brand base as an
  internal tool Mission Group runs for its own staff to plan and publish its brands' posts. The
  privacy page says what is kept (staff email and name; brand content, posts and media; for a
  connected account its id, display name, picture and encrypted tokens), why, where (Supabase in
  Singapore for sign-in and files, a database on Fly.io in Singapore), that nothing is sold or used
  for advertising, that disconnecting an account deletes its tokens, how long data is kept, and the
  contact address (tech@ebbflowgroup.com). Both say "Last updated 22 October 2026" and claim no
  certification. On the core `RemoteSync` lets them through with no session, as it does the
  sign-in page (`PUBLIC_PATHS` in `components/legal.tsx`); the tab bar hides on them. The sign-in
  page has a quiet "Terms · Privacy" footer, in the flow under the form. The account data and the
  reads are described "once it is connected": today the core holds no token, id or picture.
- **TikTok site verification.** `public/tiktoke5Z5ZKXOh1F9O5jWBKDCwRT3WJRjnpN1.txt`, in its own
  commit; a production build serves it at `/tiktoke5Z5ZKXOh1F9O5jWBKDCwRT3WJRjnpN1.txt` as
  `text/plain`, byte for byte, with no redirect.
- **Tests.** `remote-sync.test.tsx`: the two pages open with no sign-in and load nothing; it fails
  without the change.
- **Gate:** typecheck, lint, format, build; tests 1073 (877 run, 196 skipped: no Postgres server).
  A remote-mode production build with no session serves both pages (200, no redirect); screenshots
  on desktop and phone.

## 2.35.4 — 2026-10-22

- **Why.** An Opus review of the branch at 2.35.3 found no blocker and listed these.
- **Say it is planned.** On the core the screen after Schedule read "Scheduled … on 2 accounts. It
  is on the calendar." with "Scheduled" pills, and only the hover card said nothing would go out.
  It now reads "Planned" and "Planned for Fri 30 Oct, 18:00. Nothing is sent until the accounts
  are set up.", and the pills read "Planned". The calendar tile is unchanged: it shows the
  Scheduled stage, as the server holds it; a second marker was not added.
- **The static demo previews its earlier months again.** 2.35.2 showed no preview for a posted
  post with no account recorded; the demo's archive posts record none. That rule is the core's
  only now; in the demo they preview on the format's usual accounts, as before.
- **Kept on every save.** A post's YouTube or LinkedIn, which the composer does not offer on the
  core, stayed on the server but left the calendar's copy, so a second save in the same session
  could drop them. The calendar keeps them now. A platform the brand no longer lists is not kept:
  the core refuses a save that names one (`post.channels_fit`), so keeping it would make every
  save fail.
- **No scheduled post without a platform.** On the core Save and Schedule wait for a ticked
  platform, which the core asks of a scheduled post (`post.scheduled_keeps_channel`).
- **A failed post on the core** no longer asks to reconnect an account that cannot connect. It
  says "Pick a day and press Schedule to plan it again.", and Schedule plans it (`post.mark`, which
  also clears its failed jobs). It is planned on all of its own accounts, not only the one it
  failed on, and the calendar holds exactly the platforms the save sends.
- **The "Not available yet" card** stays open while the pointer moves onto it (it no longer lets
  the pointer through, and a thin bridge covers the gap); a tap elsewhere still closes it.
- **Publishing hand-off.** A planned post is `marked = 'scheduled'` with no job and cannot be told
  apart from a post marked Scheduled by hand. When real posting arrives, each needs "Schedule on"
  or a one-off migration that makes its jobs: written up in
  `docs/executing/brandbase-accounts-integration.md` ("Publishing hand-off"). No pack change.
- **Tests.** New cases in `plan-remote.test.tsx` (the planned result, Save and Schedule waiting for
  a platform, a failed post planned again, the calendar keeping YouTube), `preview.test.tsx` (a
  demo archive post previews) and `connections-remote.test.tsx` (the card takes the pointer); each
  fails without its change.
- **Gate:** typecheck, lint, format, build; tests 1071 (875 run, 196 skipped: no Postgres server).
  Screenshots on a stub core: the planned result with its pills, desktop and phone.

## 2.35.3 — 2026-10-22

- **Why.** The owner chose to let the team schedule on production before any account can connect,
  so the calendar is a plan they can trust.
- **Where the rule was.** In web-next only: the composer offered only connected accounts
  (`activeChannels`), and Schedule sent the post (`post.schedule`), which makes one job per account
  that `post.publish_job` runs at its time. The pack does not ask for a connection: `post.edit`
  takes any of the brand's own platforms (`brand.linked`), and `post.mark` sets a post Scheduled
  with a day, a time and a platform, and makes no job. So no pack change and no migration.
- **On the core, with no account connected.** New post lists the brand's own platforms (from
  `brand.list`'s `linked`) to pick, with the amber "Not available yet" beside them. The preview
  draws the post on the one picked, as in the static demo. "Publish now" is not offered. The
  button reads "Schedule": it makes or moves the post, saves it, then marks it Scheduled. Nothing
  is sent, so no job exists for the scheduler to pick up, nothing turns Failed at its time, and no
  platform is called. Opening it, editing it, moving it on the calendar and taking it back to a
  draft work as before (`post.edit`, `post.move`, `post.mark`).
- **Once an account connects.** Such a post stays Scheduled with no job: it does not go out by
  itself. Opening it and pressing "Schedule on" sends it (`post.schedule`), which makes its jobs at
  its day and time, as a post marked Scheduled from the idea page does today. The static demo is
  unchanged.
- **Limits.** A planned post whose time passes stays Scheduled; nothing marks it Posted. A save
  keeps a post's other platforms (YouTube, LinkedIn) that the composer does not offer. A brand
  with none of Instagram, TikTok or Facebook says so and plans nothing. A post already Failed
  from an old job still asks to reconnect first. "Nothing is sent" holds for the app: Bubbles
  can still call `post.schedule` through the core, which makes jobs that the simulated connector
  refuses (they show Failed); no platform is called.
- **Tests.** `plan-remote.test.tsx`: the platforms pick and preview with nothing connected, no
  "Publish now", Schedule moves, saves and then marks the post in that order and sends nothing,
  only the brand's own platforms are offered and a post's others are kept, and a brand with none
  says so; it fails without the change.
- **Gate:** typecheck, lint, format, build; tests 1067 (871 run, 196 skipped: no Postgres server).
  Screenshots on a stub core: a draft with its day and preview (desktop and phone), the post on the
  week calendar, and the scheduled post opened.

## 2.35.2 — 2026-10-22

- **Why.** An Opus review of 2.35.1 found no blocker and listed these.
- **The shoot flow on the core.** New shoot and Plan shoot read the demo's outlets and usual crew
  by brand id with no guard (`new-shoot.tsx`, `shoots-store.ts`, `shoot-page.tsx`): they threw for
  chin-mee-chin, petra, firebird and willow, and gave casa-vostra and temper the demo's outlets
  and people. They read through `demoOf` now: a shoot on the core starts with no place and nobody,
  and the call sheet then shows only its hours and no "Invites sent".
- **Every other static table read by brand id**, found by a search of web-next, reads through
  `demoOf`: the Drive picker, the voice samples, the stories' titles, the Google Business Profile
  account name in the connect sheet, and the inbox's people. The moodboard reads the same core
  flag from the environment (the pack's seed loads that file outside the browser) and is empty
  until the server sends one. Left as they are: the Insights figures and the archive in `month.ts`, already
  behind `remote`; `INBOX_BY_BRAND` in `inbox-store.ts`, which shows only the messages the server
  holds; the kit seed in `brand-store.ts`, which the server's kit replaces.
- **A posted post.** It prints its own counts or none, never the preview's invented ones, on
  Facebook, LinkedIn and YouTube screens too. With no picture it shows a quiet frame, not "Add a
  photo or video". It opens on the first account it went out on, and one with no account
  recorded shows no preview instead of the default accounts. Instagram's grid draws it once.
- **The static demo too.** A posted demo post now shows no invented counts and, with no picture,
  a bare frame; every existing post (posted, scheduled or a draft) draws itself once in
  Instagram's grid.
- **No false "connected" on the core.** Meta, TikTok and Pinterest have not given the app access,
  and Google Drive, Lark, the website, Google Business Profile and bookings are not wired either:
  each connected through the same pretend sign-in. On the core every one of them shows a calm
  amber "Not available yet" in Connections; its reason opens in a small card on hover, keyboard
  focus or a tap ("Instagram isn't connected on our side yet. You can plan posts here; they won't
  publish until it's set up."; Drive, Lark and the Insights sources say what works meanwhile). A
  connection stored as connected is not trusted, `connect` and the moodboard's `connectSource`
  send nothing for them, and the connect sheet (opened from the composer's Drive tile or the call
  sheet's Lark) says it is not available and offers no Allow. New post shows the same amber state
  under "Post to" in place of a Connections link; the inbox says "Comments and DMs show here once
  the accounts are set up." with it; the moodboard's sources show it in place of Connect; a
  Bubbles card for a connection the agent sets says "Not available yet", not "Connected". The
  card closes on a tap elsewhere and hides on Escape; the sheet puts the focus on Close. The
  static demo keeps its pretend sign-in. Scheduling still needs a connected account, so on the
  core a post can be planned and saved as a draft, not scheduled, until access is set up.
- **Inbox.** In the static demo, with no account connected: "Connect your accounts to see comments
  and DMs.", or "Reconnect your accounts" when one needs signing in again. On the core the inbox's
  people for "send to" are empty (the demo's are not read); the server's own people are not wired
  to that menu yet, which matters only once messages arrive.
- **Tests.** New: `shoot-remote.test.tsx`, `demo-tables-remote.test.ts`,
  `schedule-title.test.tsx` (the desktop and phone titles in month, week and day),
  `connections-remote.test.tsx`; new cases in `posted-remote.test.tsx` and
  `inbox-remote.test.tsx`. Each fails with the file it guards put back as in 2.35.1 (the title
  test, as on `main`). Changed on purpose: `preview.test.tsx` (the grid draws a post once),
  `bubbles-page.test.tsx` and `ideas-store-remote.test.ts` (the moodboard and its sources on the
  core come from the server and are not trusted as connected), and `composer-remote.test.tsx` and
  `real-brand.test.tsx` run as if access were set up, so they still cover a send on the core.
  Not covered by a test: the voice samples, the connect sheet's account name, the inbox's people.
- **Gate:** typecheck, lint, format, build; tests 1062 (866 run, 196 skipped: no Postgres server).
  Screenshots on a stub core: the shoot flow on casa-vostra and chin-mee-chin, a posted post with
  no counts and with no picture, Connections with its amber state and its card open, New post's
  "Post to", the inbox.

## 2.35.1 — 2026-10-22

- **Why.** A QA pass on production before the marketing team's first day there: six real brands,
  770 imported posts (posted, with address and counts, cover only), no account connected, no
  real posting. Production's `casa-vostra` and `temper` share ids with demo brands.
- **A posted post is shown, not edited.** Every posted post, brought in or sent from Brand base,
  opens on one path: its title, "Posted on <day>" (with the year outside this one), and the
  preview on the accounts it went out on (`channelsOf`), with its real counts on its own account.
  No connected account is needed. The caption box, format, crop, labels, the When card and the
  send bar are gone for it, and so are "Pick a channel." and "Pick a day ahead.". No import-only
  badge or link. Only the cover was imported, so a carousel brought in shows one picture; a
  single tile in the editor no longer carries the number 1.
- **No demo data on the core** (`demoOf` or `!remote`): the day view (desktop and phone) shows no
  best-time band, as Insights has no figures yet; the kit shows no demo voice history (Giulia,
  Marco, Elise, Sam); the calendar keeps only the city's events and the holidays, never a demo
  brand's "Our events"; Ideas shows no demo moments and no demo target ("Suggest 8"); the composer offers no demo ideas, library
  or caption drafts; Labels has no demo placeholder.
- **Empty states that say what is missing.** Insights: "Insights arrive once the brand's accounts
  are connected." The inbox, with no Instagram, TikTok or Facebook connected: "Connect Instagram
  to see comments and DMs.", linked to Connections. New post with no account linked: "Connect an
  account", linked to Connections.
- **Smaller.** The calendar title names the year when the period is not in this year
  ("December 2025", "28 Dec – 3 Jan 2027"). The nav says "Ideas", as the page does. Select hides
  while there are no ideas. The kit's "Saved" is not on the page until a save. Add brand is
  disabled until the name is filled.
- **Not changed, listed.** The brand switcher: no lost first click on a full page load in 106 tries
  (desktop, touch, production build); a click right after a nav link is lost, because each page
  mounts its own header and the click lands on the one being replaced. The fix is one header in a
  shared layout, which touches every page. Avatars: on the core `next.config.ts` turns the image
  optimiser off for every image, so a 1080 px logo loads into a 24 px circle; sizing them needs
  the core's and storage's hosts allowed and the optimiser on.
- **Tests.** `posted-remote.test.tsx`, `day-view-remote.test.tsx`, `versions-remote.test.ts`, a
  casa-vostra events case in `remote-calendar.test.ts`, a "Connect Instagram" case in
  `inbox-remote.test.tsx`, the year in `month.test.ts`, and the disabled Add brand; each fails
  with the file it guards put back as on `main`.
- **Gate:** typecheck, lint, format, build; tests 1037 (841 run, 196 skipped: no Postgres server).
  Screenshots on a stub core, desktop and phone.

## 2.35.0 — 2026-10-22

Plan and as built: `docs/completions/first-sign-in-plan.md`,
`docs/completions/first-sign-in-phases-1-to-1.md`. The branch's first commit built a public
sign-up page with a confirmation email; the owner dropped it the same day for this flow.

- **The first sign-in.** An admin makes the account in the Supabase dashboard (Add user → Create
  new user, Auto Confirm) with a password they hand over. The token answer's
  `user_metadata.password_set` says whether the person has set their own; the dashboard sets
  none, so the first sign-in gets "Set your password" before anything loads: a new password, the
  same again, one button, eight characters. `PUT /auth/v1/user` sets it with the mark;
  Supabase's refusals (`weak_password`, `same_password`, `reauthentication_needed`) show in the
  form's words. "Secure password change" asks for a nonce only after 24 hours, so this screen,
  right after sign-in, never needs one.
- **One check mark.** The ring rises, the tick draws, the whole fades, 1.3 s; then the account
  loads and the dashboard opens. With reduced motion the check shows at once and the app opens at
  0.7 s. A later sign-in goes straight to the dashboard; the owner's account has no mark today
  and is asked once.
- **Not in a company yet.** A signed-in person the core refuses (no principal, no loadout, no
  account in the pack) or knows in no company sees one calm page with their email and Sign out,
  on any route; sign-in no longer drops their session and shows the core's words. When the tab
  comes back into view the account loads again, so a person added meanwhile comes through, and
  one removed goes to the waiting page.
- **Adding a member is still by hand:** the dashboard step, then `core principal`, `core
  loadout`, and SQL into `brandbase.users` and `brandbase.org_members`; the plan writes each
  out, lists the smallest build (a principal on first sign-in, `company.add_member`, a People
  row in the switcher) and recommends it next. No Supabase setting needs to change for this
  flow; the password minimum may be set to 8 to match the form.
- **Review:** Sonnet, one pass on each cut; no blocker. Fixed on this cut: the check mark was
  hidden at once under reduced motion (the global 1 ms rule beat the fade's delay); a visit to
  sign-in did not reset the sync state for the next account; the password screen had no way
  out and could send with no token. Noted: the mark is user-writable, so the screen is a
  prompt, not a wall (see the completion document).
- **Merge review** (Opus, on this branch merged with 2.34.2): no blocker. Fixed: one brand's
  state refused while the account loads (gone meanwhile, or walled off) read as the account
  refused and showed "Not in a company yet"; `loadAll` now wraps a brand's refusal, with a test.
  Sign-in and sign-out now load the page afresh (`window.location.assign`), so the brands and
  posts of one account do not stay in memory for the next in the same tab.
- **Gate:** typecheck, lint, format, build; tests 1025 (829 run, 196 skipped: no Postgres server
  was started on this machine). Screenshots and a recording on desktop, screenshots on phone.

## 2.34.2 — 2026-10-22

- **Why.** The merge review of 2.33.1 with 2.34.x found that the post page and the idea page still
  read the demo's static tables by brand id on the core, so production's `casa-vostra` and
  `temper` got the demo's best hour, hour chart, creators ("Posted about you"), tagged accounts,
  places, labels, hashtags, venue and caption drafts.
- **Fix.** `demoOf(table, brandId)` in `lib/remote.ts` answers a demo table's row in the static
  demo only. `composer.tsx`, `idea-page.tsx` and `suggestions.ts` read through it. The static
  demo is unchanged. Not changed: the shoot page's outlets and past places.
- **Test.** `suggestions-remote.test.ts` loads the suggestions with a core URL set and expects no
  demo suggestion for casa-vostra; it fails without the fix.

## 2.34.1 — 2026-10-22

As built: `docs/completions/real-brand-posts-phases-1-to-2.md`, phase 2.

- **Test scrape.** The 12 latest posts of each brand's Instagram and of three TikTok accounts
  ($0.28 spent), loaded into a local core and compared with the live accounts by a reviewer who
  had not written the code.
- **Only the brand's own posts.** Creators' collab posts that name the brand as a coauthor are no
  longer imported: they are in the creator's voice and carry the creator's reach.
- **Hooks.** Styled Unicode letters read as plain ones, dashes and stops at the ends go, a line
  with no words is skipped, a cut ends in one "…"; the caption is unchanged.
- **Real counts in the preview.** A post brought in carries its `metrics` into web-next, and the
  Instagram and TikTok previews print them in place of the fixed ones.
- **Loader.** A cover is tried on `scontent.cdninstagram.com` when its regional host fails;
  `scrape` prints what the posts cost and the caps, the most Apify can charge, and `--budget`
  refuses caps that add to more.
- **Gate.** typecheck, lint, format, 999 tests (803 passed, 196 skipped without a
  Postgres server), web-next build.

## 2.34.0 — 2026-10-22

Plan and as built: `docs/completions/real-brand-posts-plan.md`,
`docs/completions/real-brand-posts-phases-1-to-2.md`.

- **Posts already out (brandbase 1.6.0).** Migration `0014_imported_posts.sql` adds
  `posts.permalink`, `posts.metrics` and `posts.measured_at`; `post_json` adds `measuredAt`.
  `post.import` makes a post `<brand>-<ig|tt>-<id there>`, posted, on the day and time it went out in the
  brand's zone. The same post again refreshes its hook, caption and counts and keeps its media; an
  id a BrandBase post or another brand holds is 409. Only a person (403 `PERSON_ONLY` for an
  agent), only a time that has passed (400 `NOT_OUT_YET`), only an id of at most 71 characters
  (400 `ID_TOO_LONG`), only the brand's own files.
- **The import.** `packs/brandbase/import/`: `scrape` runs `apify/instagram-post-scraper` and
  `clockworks/tiktok-scraper` for the handles in `accounts.json`, prints the most each run costs
  and runs nothing without `--yes`; `load` copies each new post's cover into storage through
  `media.create` and calls `post.import`. Nothing was scraped or loaded into production.
- **Brands outside the demo.** The composer, the idea page and the suggestion lists gave a throw
  for a brand with no static demo data (four of the six in production); they now give no drafts
  and no suggestions.
- **Gate.** typecheck, lint, format, 991 tests (795 passed, 196 skipped without a Postgres
  server; the pack's 161 cases also passed on Postgres 16 through `core test`), web-next build.

## 2.33.1 — 2026-10-22

No plan document: a small web-next fix.

- **Why.** In production the company has six real brands. Two of them, `casa-vostra` and
  `temper`, have the same ids as two demo brands. Every screen that looked up the demo's static
  tables by brand id alone found the demo's invented data for those two brands.
- **Insights** (`insights-page.tsx`) reads `INSIGHTS_BY_BRAND` and `HUB_BY_BRAND` only in the
  static demo. On the core every brand shows "Nothing yet. The first post out starts them."
- **Calendar** (`day-view.tsx`, `phone-calendar.tsx`) shades the demo's best hour only in the
  static demo. On the core it shades the evening hour (18:00), as for any other brand.
- **Inbox** (`inbox-store.ts`, `inbox-page.tsx`): on the core the page and the nav count show only
  the demo messages whose ids the server holds (`brand.state`'s `inbox.messages`). A real brand
  has none, so it shows "All caught up" and no count. A local core seeded with the demo data
  shows the same messages as before.
  Bubbles' "cleared" card counts from the same messages (`turn-cards.tsx`).
- **Not changed, still demo data on the core for `casa-vostra` and `temper`:** the composer's best
  times and its suggestions (creators, tagged accounts, places, labels, hashtags, venue, caption
  drafts), and the idea page's best time. `feat/real-brand-posts` changes those lines to stop a
  crash for brands outside the demo; gate them on `remote` after it merges.
- **Tests.** `insights-remote.test.tsx` and `inbox-remote.test.tsx` run the pages with `remote`
  on; each failed before the fix. A static test checks that casa-vostra keeps its demo figures.
- **Gate:** typecheck, lint, format, build; 782 tests pass, 191 skipped without a Postgres
  server (`CORE_TEST_PG_URL` not set).

## 2.33.0 — 2026-10-22

Plan and as built: `docs/completions/company-access-plan.md`,
`docs/completions/company-access-phases-1-to-1.md`. 2.32.0 is the core fix on PR #8
(`fix/core-migrations-supabase`), merged after this one.

- **Companies (brandbase 1.5.0).** Migration `0013_companies.sql` adds `organizations` and
  `org_members` (role `owner`, `admin` or `member`) and `brands.org_id`, not null. A person
  reaches a brand when they are active and a member of its company. The brands wall asks
  `reached_orgs()`, the 17 other walls `reached()` (the brands the caller sees), each once per
  statement. `reaches_all()` and `members` are dropped; `can_reach` keeps its name with the
  company rule. Neither new table is writable by the runtime role.
- **Brands stay where they are.** The runtime role may update only a brand's `tiktok_defaults`
  (the one column a move changes) and may not delete a brand, so no one can remove a brand or
  move it to another company through any statement.
- **Adding a brand.** `brand.create` adds a brand to one of the caller's companies, with an empty
  kit, after the company's other brands; its id is its name as a slug. Only a company's owners
  and admins, and only a person: a rule answers 403 to a member, 404 for another company and 403
  `PERSON_ONLY` to an agent (Bubbles), and the brands insert wall (`managed_orgs()`) refuses a
  member whatever the statement. Each kit names its brand's company (`brand_kits.org_id`, not
  null, held to the brand's by a foreign key), since one statement cannot see the brand it adds.
- **One namespace of brand ids.** Ids are unique across companies, so a name whose id another
  company's brand holds answers 409 `BRAND_TAKEN` and tells the caller that brand exists.
  Accepted while Mission Group is the only company.
- **Backfill.** On a database that holds brands, 0013 makes one company, Mission Group, gives it
  every brand and kit, makes each admin by `users.role` its owner and each person with a
  `members` row its member, so anyone who held a members row on 1.4.0 reaches every brand of the
  company. An empty database gets no company. Tested from a 1.4.0 database, run as the tables'
  non-superuser owner (`packs/brandbase/upgrade.test.ts`).
- **`account.me`** answers `companies` (id, name, role); `user` no longer carries `role`. It and
  `brand.list` list brands company by company (by name), then in each company's order. The demo
  seed puts the demo brands in one company with `SEED_ADMIN` its owner.
- **Reviews:** Opus and Sonnet; no blocker. Fixed: a member could delete a brand, and a member of
  two companies could move a brand between them; existing kits had no company; `brand.create`
  was open to agents; the lists interleaved companies.
- **web-next: Add brand.** Owners and admins get "Add brand" in the brand switcher (members and
  the static demo do not). One page: a live card of the brand (logo or initials on its colour,
  name, @handle, channels) above name, handle and channels; a line, colours and the timezone wait
  folded until wanted. The logo is picked or dropped there, optional. One press creates the brand,
  then saves its colours and logo on its kit; if only the logo fails, the brand stays and the page
  offers to try again. A brand with no logo shows its initials everywhere; stores and pages fall
  back to empty state for a brand that is not in the demo data. Screenshots were checked on
  desktop and phone. Composer internals, shoots and suggestions still read the demo's static
  tables, so a new brand there is a follow-up.
- **Gate:** typecheck, lint, format, build; tests 966, none skipped, on Postgres 18.1.

## 2.32.0 — 2026-10-22

- **The core needs a superuser to install, and says so.** `migrateCore` refuses a first install
  as a login that is not a superuser, before any statement runs, with a message that names the
  reason. On Supabase it used to fail inside migration 0001 (`permission denied for function
  lo_import`, at the grant back of a function already closed to PUBLIC).
- **And checks what 0001 is for, on every run.** After the migrations, `migrateCore` fails if a
  pack role can call any function on 0001's list (the list `sqlProblem` refuses), naming them:
  a database installed some other way, or a grant made since, stops there.
- **Why it matters (found on a local copy of Supabase's roles).** As a login that does not own the
  built-in functions, 0001's `REVOKE … FROM PUBLIC` is a warning that does nothing, and the
  migration fails only later, at the first function PUBLIC could not call anyway. A database where
  0001 is made to pass that way (as the Supabase speed test was, by hand) leaves the runtime role
  `set_config`, and `set_config('role', 'postgres', true)` leaves `pack_runtime`
  for the login role, which may ignore every row rule. The SQL checks do not stop every way there:
  `select * from ts_stat('select set_config(''role'', ''postgres'', true)::tsvector')` passes the
  move check, and a pack migration can build the name inside `query_to_xml`. With 0001 applied by
  a superuser both fail, as the runtime role cannot call `set_config` or `query_to_xml`. The core
  was never deployed on Supabase; nothing was exposed.
- **The database moves.** BrandBase's data goes to a self-managed Postgres app on Fly in `sin`
  (`brandbase-db`), installed once by a superuser; the running core logs in as a role that is
  not one (`fly.toml` notes, from the phase 3 review in `packs-core-phases-1-to-8.md`). Sign-in
  is Passport's Supabase project.
- **The login a deployed core runs as.** `core setup-login <role>`, run once by the superuser
  that installed the core, with the password in `CORE_LOGIN_PASSWORD`: a login that is not a
  superuser and may make no database or role, a member of the three pack roles, owner of the
  `packs`, `claims` and `textfn` schemas and what is in them, and of 0001's functions able to call
  only `set_config`, which the core uses. Postgres gets a SCRAM verifier made here, not the
  password; the password is 24 or more letters, digits, `-` or `_`, so it goes in `DATABASE_URL` as
  it is. It never touches the role running it, a superuser, or a role that is not already the
  core's login. Run again, it resets the password, the attributes, the ownership and the functions; other memberships the login holds stay. On a Postgres 18.1 server, as that login only:
  migrate, publish, the brandbase cases (147), pack migrations, promote, principals, loadouts,
  reads and writes with saved plans on and off, and a keyed replay.
- **Core migration 0009.** 0001 gives its functions back to every role it finds but
  `pack_runtime` and `pack_admin`. Roles belong to the server: where the core was installed before
  on the same server, `pack_migrator`, which runs a pack's migrations, got `set_config` and
  `pg_read_file` back. 0009 takes them from all three pack roles, and the every-run check covers
  all three.
- **Core migration 0010.** 0001 gives every function on its list back to every role it finds,
  some that PUBLIC never had: `lo_export`, `pg_reload_conf`, `pg_read_file` and the other
  superuser-only server file functions. A role that existed before the install got them, near a
  superuser's power together. 0010 takes them from every role that is not a superuser, and the
  every-run check fails if any such role can call one.
- **A new core migration waits for the superuser.** Run as the login, a revoke on a function it
  does not own is only a warning, so `core migrate` stops on a pending core migration unless a
  superuser runs it; then `setup-login` again.
- **Gate:** typecheck, lint, format, build; tests 925, none skipped, on Postgres 18.1.

## 2.31.0 — 2026-10-21

2.30.0 is the brand walls change (brandbase 1.4.0) on `perf/pack-walls-once`. Plans and as built:
`docs/completions/core-plan-once-plan.md`, `docs/completions/core-read-in-one-trip-plan.md`,
`docs/completions/core-plan-once-phases-1-to-2.md`.

- **The pack read once per version.** The live pointer is read alone, the version's content kept
  by its hash; the principal and its loadouts in one statement; begin, the claims, the settings and
  the role in one trip; reset, the log row and the commit in one. In those trips caller values go in as hex
  literals.
- **Saved plans (`DATABASE_PREPARE`, off by default).** Moves and rules are sent as named statements
  and keep a plan per connection. Refused on Supabase's transaction pooler (port 6543); a lost
  statement drops its connection and the call runs once more; connections live 30 minutes. Pack SQL
  may not read the prepared statements. A platform test fails a version with an immutable function
  that could read the caller, which a kept plan would freeze to the first caller.
- **A read in one trip.** Core migration 0008 adds `packs.judge` (the version, the account, an
  agent's person and both loadouts, as the login role) and `claims.rule_ok`. A read sends the
  claims, the check, the role, its rules and its move in one trip; the database stops it at the
  first refusal, so nothing after runs and nothing commits; the log row goes with the commit in a
  second trip. 5 → 2 trips for list brands, 4 → 2 for list posts and load brand, the same answers.
- **Pack SQL that leaves a quote open is refused** at publish, and checked again before a read
  sends it among the core's statements; such a read, one with a rule that writes, one with a NUL
  byte in a value, and one whose saved plan went stale go the old way.
- **Measured:** Fly `sin` to Supabase Singapore (2.2 ms a trip), as a member with brandbase 1.4.0,
  list brands / list posts / load brand. Run of 21 Oct: `main` 55 / 69 / 99 ms, saved plans 18 / 26
  / 52 ms, a traditional single query 4 / 13 / 30 ms. Run of 22 Oct, the one-trip read: saved plans
  16.2 / 23.9 / 49.4 ms before, 9.5 / 19.6 / 47.3 ms after. Locally: 1.5 → 0.9, 3.6 → 3.2, 9.9 →
  9.5 ms.
- **Found on Supabase:** core migration 0001 needs a superuser, which Supabase does not give.
- **Reviews:** phase 1, three passes (Opus and Sonnet); phase 2, Opus and Sonnet, then a fresh Opus
  on the fixes. The blocker (an open quote in pack SQL letting a caller's value run as SQL) is fixed
  and tested end to end.
- **Gate:** typecheck, lint, format, build; tests 916, none skipped, with a local Postgres (CI skips the
  176 Postgres tests).

## 2.30.0 — 2026-10-21

- **The brand walls once per statement (brandbase 1.4.0).** Migration `0012_walls_once.sql` adds
  `reaches_all()` and `reached()` and rewrites the 18 `reach` policies so the caller's access is
  read once per statement; `can_reach` stays. `post.list` and `brand.state` read each post's jobs
  in a `left join lateral` instead of a function call per post. Skipping the checks for reads was
  measured and rejected first: `brand.list` has no WHERE, so a member saw every brand, and a
  traditional query with its access check costs within 0.1 ms of no check.
- **Measured** (local Postgres, 46 posts and 92 jobs, median of 300): list posts 23.8 → 16.0 ms on
  `main`'s core, 15.8 → 5.3 ms with saved plans; load brand 38.5 → 26.9 ms and 27.0 → 12.3 ms. List
  brands is unchanged. Not measured on Fly and Supabase. Table and method:
  `docs/completions/pack-walls-once-phases-1-to-1.md`.
- **Tests:** a member of two brands, a deactivated admin (the wall alone guards `post.list`), and a
  guard that fails if a `reach` policy calls `can_reach` per row again.
- **Reviews:** Opus and Sonnet ran 1.3.0 and 1.4.0 side by side for up to 18 kinds of caller,
  reads and writes, under saved plans: identical. Two minor fixes to the tests.
- **Gate:** typecheck, lint, format, build; tests 865, none skipped; 922 after the merge with 2.31.0.

## 2.29.0 — 2026-10-20

- **The moodboard in the core (brandbase 1.3.0).** Boards, pins and shelf posts move from web-next's demo data into
  `moodboard_boards` and `moodboard_posts` (migrations `0010_moodboard.sql`, `0011_moodboard_brand.sql`), under the
  brand row rules and readable only. `moodboard.list` reads them; `moodboard.suggest` saves nothing and draws a card.
  A pasted link can no longer take a moodboard post's id. The demo seed keeps every id.
- **web-next** reads the moodboard from `brand.state` when the core is connected, and the demo's otherwise.
- **Bubbles.** A picks card shows Bubbles' choices ticked with one "+N" tile for the rest; Save to idea merges them
  into the idea, Use these asks again with them attached, and the decision survives a reload. A moodboard button
  beside the chat box opens a tray to attach up to 12 posts. Only kinds and ids reach the model.
- **Calendar.** A post planned from an idea typed on the calendar showed an empty grey tile; the desktop tile and the
  phone month grid now show its words.
- **Reviews:** Opus and Sonnet on each part (no blockers; the fixes include a Save that could drop an idea's posts
  and a tray that read the demo boards), then a verification pass on the fixes. Plan and as built:
  `docs/completions/moodboard-in-chat-phases-1-to-4.md`. No live model check yet.
- **Gate:** typecheck, lint, format, build; tests 859, none skipped.

## 2.28.0 — 2026-10-20

Nat's first round of feedback on the demo (Slack), on `feat/client-feedback-ui`. Plan and as built:
`docs/completions/client-feedback-ui-plan.md`, `docs/completions/client-feedback-ui-phases-1-to-1.md`.

- **Outlets (web-next).** "Addresses: intention is that these will be auto-populated with all outlets." Each demo
  brand has two or three outlets (`OUTLETS` in `data/shoots.ts`, the first the old home address); the Address field on
  the call sheet and in the New shoot dialog lists them first, each marked "Outlet", then this month's other places
  and earlier ones. A new shoot starts at the first outlet; typed text still works.
- **Sharpen the hook.** "I don't seem to be able to edit it." The Sharpen block shows the hook in a field the team
  types in, the same hook as the title; a sharper hook fills it, typing goes on from there, and "Back to mine" shows
  whenever the words differ from the team's own. Still seed data, no live AI call.
- **Storyboard.** "Instead of 'shots' can we call it 'storyboard'." The idea page's second stage, the call sheet's
  section and the shared call sheet say "Storyboard"; a card is still "Shot 1" and the row ends in "Add a shot".
- **The final edit.** "The actual shots will be managed by our videographer… a place for us to upload it would be
  good, and then it can be scheduled from there." The Shoot stage (a tick and a clip per shot, "Footage", the Upload
  pill on a storyboard card) is gone, with `Shot.media` and `Shot.captured`; the shoot line and its call sheet link sit
  in the Storyboard stage. The Post stage leads with "Final edit": one video for a reel, one file for a story, up to ten slides in
  order for a carousel (`IdeaCard.cut` is a list), then Status and the post date. The post carries the final edit;
  the "The post carries" strip went.
- **The pack (brandbase 1.2.0).** Migration `0009_idea_cut.sql` turns `ideas.cut` from one text value into a JSON
  list (an old value becomes a list of one, an empty one null), and `idea.create` and `idea.edit` take a list of up to
  ten files, so a carousel keeps every slide on the core. A carousel or a story with no final edit gets the media
  captured on its shots, in order, up to ten, so the idea page still shows it; the update runs with
  the table's row rules unforced for that one statement, forced again in the same transaction. Checked on a local
  database migrated from 1.1.0. `tests/ideas.json` checks the order survives an edit.
- **Release order:** migrate brandbase 1.2.0 before the web build goes out. An older web build sends `cut` as one text
  value, which 1.2.0 refuses, and the new build reads a text `cut` as a list; until the new build is out, an
  open page of the old one reads a list `cut` wrongly.
- **Collab posts (Insights).** "See which posts were collaboration posts with other creators." `PostStat.collab`
  names the other creators; four demo posts carry it, and their Posts rows end in "Collab · @handle".
- **Gate:** typecheck, lint, format, build; tests 815, none skipped. Checked with Playwright at 1440 and 390 px.

## 2.27.1 — 2026-10-19

- **No dead tab (web-next).** A merge-readiness review of PR #3 (Opus and Sonnet) found that the production demo,
  built with no `NEXT_PUBLIC_BUBBLES_URL`, would show a fifth tab, Bubbles, that only says "not connected". The header
  and the phone tab bar now show the Bubbles link only when that address is set. `nav.test.tsx` checks both cases.
  Checked with Playwright at 1440 and 390 px.
- **CLAUDE.md.** The core and its pack are the repo's backend once on main: the "this branch only" words and the
  "This branch" heading go, and the Testing list names `connect`, `core` and `bubbles` (there is no `server`).
- **Gate:** typecheck, lint, format, build; tests 806.

## 2.27.0 — 2026-10-19

- **The caller in a table (core).** The row rules and the promotion check read the caller from settings that
  `set_config` writes. On Supabase the login role cannot take `set_config` from the runtime role, so a statement past
  the SQL check could name another caller. Now the core writes the caller, the agent, a guest's capability and the
  actor into `claims.calls` (migration `0007_claims.sql`), keyed by the transaction, before it drops to a pack role.
  The pack roles may read only their own transaction's row and write none, and a deferred trigger deletes the row at
  commit. Rules read `claims.user_id()`, `claims.capability()` and `claims.actor()`.
- **The pack (brandbase 1.1.0).** Migration `0008_claims.sql` points `brandbase.caller()` and
  `brandbase.capability()` at the claims. The version goes to 1.1.0, since a published version is frozen.
- **The platform check** for code that runs on a write leaves out one trigger by name, the core's `forget` on
  `claims.calls`. The `claims.*` readers also filter by the transaction, so a role that bypasses row rules reads
  only its own claims.
- **Deploy order:** core migration 0007 and brandbase 1.1.0 with 0008 go out together; between them every call sees
  no caller and is refused. The hour-rule demo sets its first version to 1.0.0 itself.
- **Left as it was:** `statement_timeout` and `timezone` are still settings. Plan and as built:
  `docs/completions/packs-core-phases-1-to-8.md`, phase 8 (the file was `…-1-to-7.md`).
- **Checked** with a test that gives the runtime role `set_config` back, as on Supabase, forges the caller and
  expects nothing to change (it fails with the old setting-based rule), and live on the local Postgres: core
  migrated, brandbase 1.1.0 published, tested (133 of 133 cases), promoted and migrated, and Bubbles read and wrote
  through the restarted core.
- **Gate:** typecheck, lint, format, build; 804 tests in 69 files (core 410, web-next 347, connect 27, bubbles 20),
  each package run alone.

## 2.26.3 — 2026-10-19

- **Empty thumbnails (web-next).** On a Bubbles card, an idea, a post or a moodboard link with no picture showed an
  empty grey square. `Thumb` now takes a `fallback` icon and draws it in the tile's middle: the format's icon for an
  idea or a post, the platform's mark for a moodboard link. Checked with Playwright at 1440 and 390 px.
- **Gate:** typecheck, lint, format, build; web-next tests pass (803 in all, as in 2.26.1).

## 2.26.2 — 2026-10-19

- **One Node version.** `.nvmrc` (which CI reads) goes from 20 to exactly 24.13.0, and the core's Dockerfile from
  22.12.0 to 24.13.0. `migrations/0002_text.sql` is generated from Node's Unicode tables (Unicode 16.0 in Node
  24.13.0), and `text.test.ts` compares it with what the running Node gives. On CI's Node 20 the tables differ, so PR
  #3 failed; a first fix that said only `24` got Node 24.21.0, whose tables differ too, so the version is exact.
- **Gate:** typecheck, lint, format, build; tests 803 in 69 files on Node 24 (no code changed since 2.26.1).

## 2.26.1 — 2026-10-19

- **The answer, not the narration (web-next).** In the live check with the real model, Bubbles wrote a line before
  each move ("I'll look at the brand first.", "Let me check the inbox order…") and the page showed every line as the
  answer, under cards that already said the same. Now a turn's answer is only what Bubbles wrote after its last move;
  the lines before a move are kept as the turn's notes and show in "How Bubbles did this", above the moves. A turn
  stored before this has no notes and shows as before. A finished turn that wrote nothing after its last move shows
  its last note as the answer, and the history sent back to Bubbles keeps the notes, so it remembers what such a turn
  did.
- **The persona (bubbles).** One more line: do not announce what you are about to do, and never name a tool or a
  move. In the same check, one answer named a message's id and the move `inbox.reply`.
- **The reply card (web-next).** The brand's reply bubble clamped its text on the padded bubble, so half of a fourth
  line showed under the "…". The clamp now sits on the text inside the padding.
- **Checked live** in Chrome with OpenRouter: an idea, a move, a post draft, a shoot, a colour and an inbox reply each
  drew their card; after this change the answer is three lines and a list, with no id or move name.
- **Gate:** typecheck, lint, format, 803 tests in 69 files (each package run alone; the full run timed out core and connect database tests under a load average of 43), build.

## 2.26.0 — 2026-10-19

- **Cards for what Bubbles did (web-next).** Between "what Bubbles is doing now" and the answer, one card per thing a
  successful move changed, in move order: an idea (cover, hook, format, day), a post (thumbnail, hook, day and time,
  stage pill, account logos), a shoot (date block, title, hours, place, idea thumbnails, crew initials), an inbox reply
  under its message, a message sent on with the people, the noise cleared with its count, a guest comment answered or
  done, the voice with its version, the colours as swatches, the logo, a file with its kind icon, a share link with
  Copy, a connection with its live dot, a moodboard link, the TikTok defaults; any other changing move is one line
  with a tick. Reads make no card. Three edits to one thing make one card, with the last verb. A card opens the
  thing's page. On a phone the cards sit in one row that scrolls sideways. Plan and as built:
  `docs/executing/bubbles-cards-plan.md`.
- **Live, not a copy.** A card reads the thing from the app's stores by the id in the move's input, and the chat store
  loads the brand again after each change (one load at a time per brand), so the cards and every other page show what
  is stored. A removed thing is drawn from a snapshot the page takes when the `tool_call` arrives, kept with the call
  in the chat, faded, "Removed".
- **Quiet motion.** Cards rise in, 70 ms apart; thumbnails fade in as they load; a moved day shows the old day for a
  beat, then the new one slides in; a mark fades the stage pill; colours land one swatch after another. None of it
  with `prefers-reduced-motion`.
- **The persona** tells Bubbles the person sees a card for each change, so its words need not repeat the details.
- Checked with a scripted Bubbles in Playwright at 1440, 1024, 768 and 390 px, and with reduced motion. Not yet run
  against the live model.

No migration. Gate: typecheck, lint, format, 800 tests in 69 files with `CORE_TEST_PG_URL`,
`next build`.

## 2.25.1 — 2026-10-19

- **Live run.** One real turn after another through OpenRouter (`deepseek/deepseek-v4.1-flash`):
  questions about the week, a new idea that showed up in Ideate, Stop, a brand switch, New chat.
  Answers took 3 to 8 s.
- **A stopped question stays stopped.** The page sent a question with no answer in the history;
  a fresh runtime replayed it and answered it with the next question. Questions with no answer
  are now left out; a move that waits for a yes counts as an answer.
- **Short answers.** The persona holds every answer under 90 words and names things by title or
  day, never by id; the gateway caps a request at 1200 tokens (was 2048), room for a long caption in a tool call.
- **The header stays in view** on the Bubbles tab, so the brand switcher does too.

## 2.25.0 — 2026-10-18

- **Agent sessions (core).** `POST /agents/session` gives a person's agent, `<person>/<name>`, a
  one-hour token signed with `AGENT_SECRET`. Each session copies the person's loadouts; the core
  checks the agent's and the person's on every call; an agent cannot approve or start an agent.
- **Bubbles (`packages/bubbles`).** DeepSeek's harness runtime per conversation, driven over
  stdio as openworld does; the model through a local gateway to OpenRouter (the key kept from the
  runtime, capped and streamed requests, the core's tools only, no data collection, reasoning
  off, 12 requests a turn); the tools are the core's `POST /mcp/brandbase`. Run end to end here
  with the real runtime and core and a fake model. Plan: `docs/executing/bubbles-plan.md`.
- **The Bubbles tab (web-next).** One input, answers in light Markdown, what Bubbles is doing now,
  Stop, Try again, and an approval card for sends; the brand on screen goes with each question.
  Checked in a browser against the real Bubbles and core.
- **Board.** `docs/refs/packs-core/architecture.excalidraw` and `.png`.

No migration. Gate: typecheck, lint, format, 780 tests in 66 files with `CORE_TEST_PG_URL`,
`next build`.

## 2.24.0 — 2026-10-18

- **Seed.** `packs/brandbase/demo/seed.ts` in plain SQL; on two fresh databases it loads the same
  rows as the old seed, and fills `crew.brand_id`. `packs/brandbase` is a workspace package for
  its demo scripts only.
- **Deploy files.** `packages/core/Dockerfile`; `fly.toml` builds it and runs the core's
  migrations on release. Built and run here against an empty Postgres: migrations applied,
  `/health` answers. Not deployed.
- **web-next.** `NEXT_PUBLIC_API_URL` is gone; `NEXT_PUBLIC_CORE_URL` turns the backend on.
- **Removed.** `packages/server` and its 106 tests (it stays on `feat/brandbase-backend`). The plan
  and the proposal move to `docs/completions/`.

No migration. Gate: typecheck, lint, format, 728 tests in 58 files with `CORE_TEST_PG_URL`,
`next build`.

## 2.23.0 — 2026-10-18

- **Files (core).** `files.ts`: keys `<pack>/<uuid>.<ext>` made by the core, signed write URLs,
  stable addresses at `GET /files/<signature>/<key>`, a disk store for development (refused in
  production, a write needs its length, never over a stored file) and Supabase Storage
  (`upsert: false`, not run here). Settings `FILES_SECRET`, `FILES_PROVIDER`, `FILES_DIR`,
  `FILES_BUCKET`, `PUBLIC_URL`; the fixed local secret only with the dev sign-in.
- **Pack.** `media.create`, with the server's media cases.
- **web-next.** Uploads go to the core; the image optimiser is off when only the core is set.
  Checked with Playwright: a picture added to an idea uploads, keeps its address and shows after
  a reload.

No migration. Gate: typecheck, lint, format, 834 tests in 71 files with `CORE_TEST_PG_URL`,
`next build`.

## 2.22.0 — 2026-10-17

- **Guest moves (core).** A move marked `"guest": {"capability": "<field>"}` runs at
  `POST /guest/{pack}/{op}` with no person; the field (32 characters or more) is set as
  `app.capability`, and only row rules that read it let the move reach rows. 30 calls and 10
  writes a minute per address; the log keeps the token's first 4 characters; a guest write
  tells open screens. A platform test asks every guest move for a wrong-token case.
- **Share links (pack).** `share.link`, `share.set`, `comment.reply`, `comment.done` for the
  team; `guest.view`, `guest.comment`, `guest.edit` for guests. A guest's new hook is never
  carried to a post that is out.
- **web-next.** The share page's routes go to the guest moves, the team's to their moves.
  Checked with Playwright: guest view and comment, team reply and done, a made-up token, phone.

Pack migration `0007_share`, not applied to production. Gate: typecheck, lint, format, 813 tests
in 70 files with `CORE_TEST_PG_URL` (678 pass and 135 skip without it), `next build`.

## 2.21.0 — 2026-10-17

- **Ideas.** Create, edit (a null clears a field, a field left out stays), drop, plan as a post,
  place on a day, and land on the calendar after this week.
- **Shoots.** Plan from ideas or add by hand, join on a day, edit with the call sheet's hours,
  order, crew by id, replies, and the Lark invite to those not invited yet, approved when
  pressed.
- **Inbox, kit, connections.** Replies kept with who sent them, complaints sent to people, noise
  cleared; voice versions, colours, the logo and brand files; connections, TikTok defaults and
  pasted links.
- **Core.** Two reserved parameters: `:fields` (the whole input) and `:payload` (what an effect
  sent); a yes is refused while a send of exactly the same thing is on its way.

Pack migrations `0004_ideas`, `0005_shoots` and `0006_kit`, not applied to production. Gate: typecheck, lint,
format, 664 tests in 69 files (122 skipped without `CORE_TEST_PG_URL`; the core's 356 pass with it),
`next build`.

## 2.20.0 — 2026-10-17

- **Routes on the core.** `lib/core-routes.ts` maps sign-in, the brand load and the post routes
  to the brandbase pack's moves; `lib/remote.ts` sends them to `NEXT_PUBLIC_CORE_URL` and every
  other route to `NEXT_PUBLIC_API_URL`. Schedule carries the person's yes to each account's
  send, stored with the jobs in one transaction.
- **Pack.** `account.me`, `brand.list`; a post's jobs carry their ids.
- **Local stack.** `packs/brandbase/demo/web.sh`. Checked with Playwright: load, drag, a refusal
  from the core, and Schedule from the composer.

No migration. Gate: typecheck, lint, format, 603 tests in 69 files (66 skipped without
`CORE_TEST_PG_URL`), `next build`.

## 2.19.0 — 2026-10-17

- **Scheduler.** `packs.scheduled_calls` and `packs.alerts`; a move's `schedule` column asks for
  later calls; one claim per call with `SKIP LOCKED`, a heartbeat, `unknown_outcome` after 15
  minutes without one; a pack's `onRefused` and `onUnknown` moves record the bad ends.
- **Sending.** `post.publish_job`, an effect per account, sends what a person approved; failed,
  refused and cut-off sends show on the job. The server's three job cases pass, with the plan's
  two cut-off cases.
- **Events.** `GET /events/:pack` tells open screens that something changed.

Core migration `0006_scheduler`, not applied to production. Gate: typecheck, lint, format,
598 tests in 68 files (63 skipped without `CORE_TEST_PG_URL`; the core's 237 pass with it), `next
build`.

## 2.18.0 — 2026-10-17

- **MCP.** `POST /mcp/:pack`: the live version's moves as tools, listed per the caller's loadout
  (an agent's and its person's), each call through the eight checks.
- **Effect moves and approvals.** A move that names a connector is an effect. It sends only
  what a person approved, by the hash of what goes out: an edit voids the yes, a yes is used
  once, and a failed send needs a new one. `POST /approve/:pack/:op`; agents are refused there
  and by the database.
- **Platform test.** Every effect move has a case that sees it wait for a person's yes.

Core migration `0005_approvals`, not applied to production. Gate: typecheck, lint, format,
586 tests in 67 files (52 skipped without `CORE_TEST_PG_URL`; the core's 214 pass with it), `next
build`.

## 2.17.0 — 2026-10-17

- **Command line.** `pnpm -F @brandfactory/core core migrate | login | publish | test | promote |
  principal | loadout`. Promotion acts for the person whose token the command verifies; a
  Supabase service key is refused.
- **Server.** `pnpm -F @brandfactory/core start`: the core on Postgres or PGlite; the dev sign-in
  and a pinned clock are refused in production or on a database off this machine.
- **Platform tests.** Every version's run also checks that the runtime role cannot bypass row
  rules, that every table it reaches has forced row rules, that every rule has a refusal case and
  that every move has a not-found case.
- **The demo.** `packs/brandbase/demo/hour-rule.sh`: 1.1.0 refuses 07:30, 1.2.0 fails its own
  case and cannot go live, and moving back to 1.0.0 takes 07:30 again, on one running server.
- **Walls the review asked for.** Platform tests also fail a function that runs with its owner's
  rights, a guard of the registry switched off, and a policy that lets every row through;
  `core migrate` applies only a tested version's migrations, and runs them as `pack_migrator`,
  which cannot reach the registry, one statement at a time; publish refuses migration text that
  could leave that role; and a version fails when any function carries its own settings or any
  trigger, rule or default runs pack code on a write.
- **The test stall.** A PGlite closed under a running query spun forever; `close()` now waits.

Core migration `0004_migrator`, not applied to production. Gate: typecheck, lint, format,
573 tests in 66 files (52 skipped without `CORE_TEST_PG_URL`; the core's 201 pass with it), `next
build`.

## 2.16.0 — 2026-10-17

- **The BrandBase pack.** `packs/brandbase`: `packages/server`'s two migrations as they are, then
  forced row rules on every table keyed by brand membership (an admin reaches every brand, a
  deactivated account none), the read helpers, the send blockers in the composer's order, and a
  partial unique index that holds one planned story a day.
- **Moves and rules as data.** `brand.state`, `post.list`, `post.create_draft`, `post.edit`,
  `post.move`, `post.mark`, `post.unplan`, `post.schedule`; 19 rules, each one SQL statement.
- **The test runner.** A version's cases run on fresh databases through the same call path as a
  screen. 46 cases: the server's 19 post cases and 9 send cases, isolation across brands, the
  story row held by the database, and the cases the review asked for. The 3 job-runner cases wait for phase 5.
- **Idempotency keys.** `Idempotency-Key` on any move: the same call sent again runs once.

Pack migrations `0002_packs_access` and `0003_send_rules`, core migration `0003_idempotency`, not
applied to production. Gate: typecheck, lint, format, 537 tests in 62 files (52 skipped: the pack's
cases and `postgres.test.ts` on a real Postgres, which pass with `CORE_TEST_PG_URL` set; run with
`--maxWorkers=3 --testTimeout=90000` under load), `next build`.

## 2.15.0 — 2026-10-17

- **The core.** `packages/core`: `POST /ops/:pack/:op` authenticates, resolves the live version,
  checks the loadout (an agent's and its person's), validates the input, runs the before-rules,
  the move's one statement and the after-rules in one transaction as `pack_runtime`, and logs every
  call, refused or not. No business words in it; a test enforces that.
- **The registry.** Schema `packs`: principals, frozen pack versions named by a content hash, test
  runs, the live pointer, loadouts, the call log. A trigger moves the pointer only to a version
  with a passing run for its exact hash, and only for a person.
- **The walls.** The SQL check refuses a version whose moves are more than one plain statement or
  name a listed function; the runtime role cannot call `set_config`, sleep, take advisory locks or
  read the registry.
- **Rule language.** SQL `EXISTS` checks, not CEL: the spike is in the completion document.
- **Text functions.** Core migration `0002_text` (schema `textfn`): strip emoji and hashtags, list
  hashtags, the first sentence, has a letter or digit. Postgres regex has no `\p{…}` classes, so
  `scripts/text-functions.ts` writes them out from Node's Unicode tables, and a test checks the
  functions agree with JavaScript.

Core migrations `0001_registry` (schema `packs`) and `0002_text`, not applied to production. Gate: typecheck,
lint, format, 488 tests in 61 files (6 skipped: `postgres.test.ts`, which passes with
`CORE_TEST_PG_URL` set), `next build`. Under a machine load of 100+, the tests ran with
`--maxWorkers=3 --testTimeout=90000`; at the default settings `connect` and `web-next` tests
timed out.

## 2.14.0 — 2026-10-14

- **Moodboard sources.** Instagram DMs and TikTok saves are connection keys of their own
  (`moodboard-dm`, `moodboard-tt`) beside Pinterest; the moodboard sends them and loads them.
- **Pasted links.** A table `pasted_links` and `POST /brands/:id/pasted`, idempotent by the
  client's id and scoped to the brand; the state lists them newest first, so an idea planned from
  a pasted link keeps it after a reload.
- **Docs.** The go-live gaps plan moves to `docs/completions/` beside its completion notes.

Migration `0001_gray_tony_stark` (schema `brandbase`), not applied to production. Gate:
typecheck, lint, format, 424 tests in 56 files, `next build`.

## 2.13.1 — 2026-10-14

- **The composer waits.** `lib/remote.ts` gains `sent`, `push` for a caller that waits: it answers
  with the refusal in words or null once stored, in the same ordered queue. On the API, Schedule,
  Post now and Save say "Sending…" or "Saving…" until the server answers, and only a stored post
  shows the done screen. A refusal keeps the composer open; the message line says why and the
  brand reloads. A retry after a refused first save makes the same post, under the same id.
- **A day ahead.** With real dates a draft can sit on a day that has passed; the composer now
  says "Pick a day ahead." instead of letting the server refuse it.

No migration. Gate: typecheck, lint, format, 419 tests in 54 files, `next build`.

## 2.13.0 — 2026-10-14

- **A day is its date.** `Day.n` (the day of the demo's one month) becomes `Day.date`, a
  `YYYY-MM-DD` string, and so does every day key: store calls, idea cards, moments, shoots, the
  composer's `?day=`. `lib/dates.ts` holds the date helpers and today (6 Oct 2026 in the demo, the
  server's `today` on the API); `remote-days.ts` no longer converts days. Labels read the month
  from the date instead of guessing it from the number.
- **The API calendar.** `calendarOf` builds a run of weeks from two months before today's month
  to six months after it, stretched to every dated post, idea and shoot; the demo's October weeks
  keep their city events, other weeks get the holidays. Today and the past come from the server,
  so the calendar opens on this week. Months are cut from the brand's weeks; a month they do not
  reach is open days.
- **Pickers.** The day picker and the composer's day grid show one month at a time, with arrows
  when the brand has more than one month; every week with a day of the month is on its page, and
  a day that belongs to another month's page is dimmed. The month view's Today opens today's own
  month, also in the days before its first Monday. Holidays that move each year (Deepavali,
  Mid-Autumn, Black Friday) show only in 2026, the year their dates are known for.
- **Seed.** Reads the dates straight from the data files.

No migration. Gate: typecheck, lint, format, 415 tests in 53 files, `next build`.

## 2.12.0 — 2026-10-13

- **API.** `packages/server`: Hono with `createApp(deps)`, Drizzle on PGlite locally and in tests
  and on Postgres in a deployment. Every rule in the backend handoff is enforced on the server:
  client-made ids, posted is final, hand-set stages apart from publishing, the stage from
  per-account jobs, brand-local days. Share links by token, guest comments, inbox, brand kit and
  voice versions, connections, uploads by signed URL, sending with the composer's blockers and an
  idempotency key, and a job runner (off in a deployment until a real publisher exists).
- **The app on the API.** With `NEXT_PUBLIC_API_URL` set: a sign-in page, every store loads from
  the API and writes through one ordered queue, a refused change says why and reloads, files upload
  to storage, the composer keeps its whole draft, the guest share page opens by token. Without it,
  nothing changes.
- **Seed and deploy.** A seed that loads the demo's data; a Dockerfile (Node 22) and `fly.toml` for
  the existing app `brandfactory` in `sin`, with the migration as the release command. Not
  deployed.
- **Docs.** The plan and its completion notes in `docs/completions/`, with what is not built and
  the owner's steps to go live.

Migration `0000_futuristic_spencer_smythe` (schema `brandbase`), not applied to production.
Gate: typecheck, lint, format, 410 tests in 53 files, `next build`.

## 2.11.3 — 2026-10-13

- **Posted is final.** On the idea page, picking Posted asks "Mark as posted? It can't be changed
  after." with Cancel and Mark as posted; once a post is posted the other status chips rest. The
  store refuses it too: `setStage` leaves a posted post's stage alone and `unplanPost` refuses a
  posted post. This replaces 2.11.1's change that let a posted post go back to an idea.
- **Docs.** `docs/executing/brandbase-backend-handoff.md`: what the UI relies on, feature by
  feature, for the backend build, with the owner's eight decisions and the riskiest items. The
  shipped plans and completion notes, and the schedule v2 plan, move to `docs/archive/`; the
  remaining research docs carry a status note; `packages/connect/README.md` setup is current.

Gate: typecheck, lint, format, 301 tests in 39 files, `next build`.

## 2.11.2 — 2026-10-12

- **Inbox.** The thread panel was a fixed `max(440px, 100svh − 280px)`, which left an empty well on a
  large screen. It now stretches to the list column (the column takes its height from the list
  only, through `contain: size`), capped at the same value so the reply is in view on a laptop, and
  at least 440 px. A first try that sized the panel to the thread alone was too small and was
  replaced.

Gate: typecheck, lint, format, 300 tests in 39 files, `next build`.

## 2.11.1 — 2026-10-12

- **Insights.** The sentence under "+N% bookings after one post" and the one under the best time are
  gone; the green marker of the lead post carries "bookings rose most after it" in its label, so
  the fact is not colour alone. The unused Maps lift leaves the model. "By time of day" opens by
  default.
- **Idea page.** Idea is no longer locked once a post is Posted: it takes the post back to a plan on
  its day from any stage (the chip, the page and the store each refused it before).

Gate: typecheck, lint, format, 300 tests in 39 files, `next build`.

## 2.11.0 — 2026-10-12

**Fewer elements, one main action per screen.** From David's review of the 2.10.0 demo ("get rid of
as many UI elements as you possibly can without affecting functionality"), applied to every page.

- **Inbox.** Each message offers three reply directions; a pick writes the reply in the brand's
  voice into the box, and Send is the only dark button. Regenerate is gone; All / Comments / DMs
  are small text toggles; "Send to Giulia" moved into a "…" menu; the no-reply fold is a stack of
  faded faces and the word "Muted". The post a comment is on sits in the thread header as a
  thumbnail that lifts on hover and opens to the post.
- **Declutter.** Calendar, composer, shoot, Ideate, idea page, Insights, Brand kit, Connections and
  share pages lose eyebrows, counters, duplicate buttons and helper sentences; rare actions moved
  into "…" or "+" menus. The Insights summary sentence is gone. The calendar's filter and New shoot
  share one "…" menu.
- **Share.** A link opens for anyone with it or only the team, and a guest can view, comment or
  edit; the guest page follows. The card is an access row, one Copy link button and an eye for the
  guest preview.
- **Shoot page** (`docs/archive/brandbase-shoot-page-and-comments-plan.md`). One reading order:
  head, Who comes (with guest comments beside it), then the shot list as one horizontal timeline of
  every shot, grouped by idea under a lavender bar. Groups drag by their label to reorder the ideas,
  shots drag within their group, on `@dnd-kit/core` 6.3.1 and `@dnd-kit/sortable` 10.0.0 (mouse,
  long-press touch, keyboard, autoscroll; two hand-written drag engines were tried and removed).
  Comments can be replied to, jumped from to the shots, and marked done; ideas are added from the
  page itself (asking first if one is on another shoot) and take the shoot's date; crew roles take
  "Other…". The phone layout keeps each control on one line and hides remove behind Edit or "…".
- **Composer preview.** A demo reel (a stand-in clip, see `public/demo/CREDITS.md`) plays muted and
  looping in the preview only, with a tap to pause on a disc in the brand kit's colours; every
  other thumbnail shows its poster. Carousels swipe with arrows, dots and a counter; Grid tiles mark
  reels and carousels. With no media the frame shows the kit's colours and "Add a photo or video";
  files can be dropped onto the phone. The Drive picker is one surface: folders at the left, a
  search over all of them, numbered picks and "Add N".
- **Earlier on main since 2.10.0.** A connected card settles away before its sheet closes; recent
  handles, places, labels and tags are offered as you type; avatars show a profile picture where a
  platform returns one (Instagram business and creator accounts, Facebook Pages, the brand's own
  account) and initials otherwise.

Gate: typecheck, lint, format, 299 tests in 39 files, `next build`.

## 2.10.0 — 2026-10-11

**Voice as a version, and a calmer inbox.** Phase 5 of `docs/archive/brandbase-marketing-call-phases-1-to-5.md`.

- **Voice.** Edit opens a full-screen flow in four steps (how it sounds, say this not that,
  sample lines, what changes) whose last screen shows a caption, hook and reply before and after.
  Making it the voice publishes a new version through `voiceEdited`; a history under the section
  brings back an older voice as a new version. Two other concepts and the old Edit/Done editor
  were tried and removed; `/brand` is prerendered again.
- **Colours.** A tap on a swatch opens a picker (shade square, hue, hex, copy, five steps of the
  colour, nine restaurant colours); a tap outside (Done on a phone) saves, Escape drops the change.
- **Files** show their kind as a quiet monochrome tile.
- **Inbox.** The thread panel has its own height, with the header and composer fixed and the
  conversation scrolling between them; DMs carry earlier messages and team notes. "Send to" picks
  one person in a tap or several from a checklist ("Sent to Marco and Giulia").
- **Ideate**'s title settles in with the page; the brand kit's editor and swatches fit a phone.

Gate: typecheck, lint, format, 238 tests in 31 files, `next build`.

## 2.9.0 — 2026-10-11

**An editable Brand kit.** Phase 4 of `docs/archive/brandbase-marketing-call-phases-1-to-5.md`.

- `/brand`: Voice (summary, Say/Not pairs, "Sounds like" lines), Colours (hex checked as typed,
  the system picker, add, remove, name) and Logo (Replace) each have one quiet Edit; Done saves,
  Escape drops the edit. Nothing half-filled is saved, since AI reads every part of the kit.
- One store (`features/brand/brand-store.ts`) holds the whole kit, seeded from `BRAND_KIT`. The
  voice note's tooltip in the composer, idea page and inbox shows the kit's voice (the inbox's
  shorter tone phrases are gone), and the brand switcher, share page and Ideate show the new logo.
  In the inbox the note is plain text, not a link, so a tap does not lose a typed reply.
- Connect sheet: on success the dots join into a line, a tick pops in and the two logos lean
  together; closing it early still opens the Drive picker or sends the Lark invites.
- Inbox: Rachel's complaint is a soggy, burnt diavola and goes to Giulia, the head chef; the lost
  booking still goes to Marco.

Gate: typecheck, lint, format, 218 tests in 29 files, `next build`.

## 2.8.0 — 2026-10-11

**Connections.** Phase 3 of `docs/archive/brandbase-marketing-call-phases-1-to-5.md`.

- `/brand/connections` lists Instagram, TikTok, Facebook, Pinterest, Google Drive, Lark calendar,
  website, Google Business Profile and bookings, grouped by job, with Connect, Reconnect and
  Disconnect (simulated). One store backs the composer's accounts, the Drive button, the call
  sheet's Lark state and the Insights sources list.
- Carlitos starts with Drive and Lark off, so the first-time steps show; Temper's website needs
  attention. Casa Vostra's demo is unchanged.
- `docs/executing/brandbase-lark-drive-feasibility.md`: routes, effort and the approvals a human
  must give.

Gate: typecheck, lint, format, 208 tests in 29 files, `next build`.

## 2.7.0 — 2026-10-11

**What marketing asked for.** David demoed the tool to Nat (marketing) on 9 October; the plan and
completion are `docs/archive/brandbase-marketing-call-plan.md` and
`brandbase-marketing-call-phases-1-to-5.md`. Everything stays simulated on static data.

- **Composer.** Tag people (on the photo) and Collaborators (an invite the other account accepts)
  are two rows. A photo in a shape the format does not take shows "Crop 4:5" or "Crop 9:16"; a feed
  post takes 4:5 to 1.91:1. Only Instagram, TikTok and Facebook show (`LINKED`); the calendar's
  reels follow. Google Drive beside Upload. Per-brand AI drafts, and "Improve" for typed text. Any
  time of day. The outcome says when a collab invite goes. TikTok gains Sound and a saved default.
- **Shoots.** A shoot has a day, hours, place, crew and ideas, a call sheet at `/shoot/<id>`,
  simulated Lark invites and replies. It starts from selected ideas, an idea's shoot day, or "New
  shoot" on Schedule. Calendar chips read "Shoot · Raffles City · 12:00"; the Day view draws it
  over its hours. Shoots are on by default.
- **Sharing.** `/share/idea/<id>` and `/share/shoot/<id>`: no app navigation, guests comment with a
  name, and the comments show on the team's page.
- **Brand kit** at `/brand` (from the brand switcher): voice, colours, logo, titled files. The
  moodboard connects the brand's Pinterest board from one shared account, Instagram by DM to the
  moodboard account, and TikTok saves.
- **Insights.** Five sources; "Beyond social" lines up reach, website visits, Maps views and
  bookings on one axis with post markers; a Sentiment view; each post shows its sentiment split.
- **Inbox** at `/inbox`, the fourth nav item: complaints first, AI replies in the brand's voice,
  "Send to" for complaints.

Gate: typecheck, lint, format, 200 tests in 28 files, build.

---

## 2.6.3 — 2026-10-09

**Idea and draft apart, and a day of many ideas.** The word "Draft" covered both a plan with no
post and a post not yet scheduled, so the two read the same.

- **Words.** An idea's status is "Idea" until it has a post; then it is the post's stage, so a
  plan with a draft post reads "Draft". The idea page's status steps are Idea · Draft · Scheduled ·
  Posted; Idea takes a post back to a plan (`unplanPost`: the post leaves, the idea tile returns to its day), except a post that went out. The
  calendar filter splits its first row into Idea (the plans) and Draft (draft posts). Idea's mark is
  the calendar's dashed square, in the filters and on the idea page, so it never reads as a shade
  of Draft's grey dot. A date picked
  on an idea moves its tile there (`placeIdea`, beside any posts and ideas on that day) and leaves
  it an idea; before, it quietly made a draft post.
- **The Day view's ideas** are compact dashed pills (photo, "Idea" or "Suggested", the hook; the
  reason in the tooltip) that wrap side by side; past six, the rest fold behind "+N more".
- **A post with no media yet.** A post planned from an idea before anything was shot carried
  nothing (a reference photo is someone else's picture), so its tile was blank. Its idea's cover
  now stands in, faded and labelled "No media yet"; the post itself still has no media.
- **Ideas stay put.** A post moved, planned or dragged onto a day used to drop that day's idea
  tiles, and "Plan it" dropped the ideas on its day too: from when a day held one thing. Every other
  idea now stays, after the day's posts. A post remembers the tile it came from (`fromIdea`), so
  taking it back restores that tile's own words ("F1 weekend") and a suggestion stays one. A
  suggestion moved by date stays one too, and "Plan it" never leaves an idea on two days.
- **The strong button moves a little.** "Schedule new post" lifts a pixel with a soft shadow on
  hover and its plus turns a quarter; the phone's plus turns when tapped.
- **Real brand logos.** The brand switcher shows each restaurant's own mark, round, in place of a
  coloured letter: the 192 px icons from casavostra.sg, temper.sg and carlitos.sg, saved under
  `public/demo/<brand>/logo.png` (sources in `CREDITS.md`). `Brand.initial` gives way to `logo`.
- **Where media goes, at a glance.** On the idea page every place that takes media shows it without
  hover and on touch: an empty shot card offers "Reference" and "Upload" (the picker also lists
  moodboard posts), each Shoot row ends in a clip slot, References and the final cut use the same
  pills and slot, and a one-line drop hint shows where a mouse can drop. The giant shot numerals
  are gone.

## 2.6.2 — 2026-10-09

**Idea tiles read as plans**, from David's and the user's review of the live demo: the F1 idea on
Fri 9 Oct ("Pizza before the lights go out.") looked like a real post. Completion:
`docs/archive/brandbase-feedback-round-2-phases-1-to-4.md`, phase 4.

- **The tile.** Week and Day draw an idea as a plan card about half a post's height: a dashed
  hairline in the brand's colour, "Idea" where a post shows its time, the hook in display type,
  the reason, the format and at most a 16 px thumbnail. A suggestion is the same card in the
  insight green ("Suggested"). Month counts plans like posts, in the same filled chip, with a
  small dashed square for the mark (brand colour for ideas, green for suggestions, counted apart).
  Day puts its untimed things in a band on the hours' gutter: "All day" for events and stories,
  "Ideas" with each plan as one flat dashed row. The phone grid draws a
  dashed half-height box marked "Idea"; the phone day list a dashed row headed "Idea · reason".
- **The click.** Every idea tile opens `/ideate/<id>`. `ideaOfTile` finds the brand's idea by hook,
  else makes one from the Ideate moment with that hook (the Moments ahead path), else a bare idea
  from the tile's words, once. A suggestion's page shows Keep it / Skip before Suggest is pressed.

## 2.6.1 — 2026-10-09

**Follow-ups to round 2**, from the user's review of the preview. Completion:
`docs/archive/brandbase-feedback-round-2-phases-1-to-4.md`, phase 4.

- **The idea page.** `/ideate/<id>` replaces the brief's side panel and phone sheet. Under the
  editable hook, a sticky rail shows four stages, each done, current or ahead, none locked:
  **References** (reorder, the first is the main look, remove, add a file or a moodboard post;
  sharper hooks here), **Shots** (a storyboard: reorder, drag a reference onto a shot or pick one,
  who is in frame, a shoot day from the calendar's shoots), **Shoot** (tick each shot, drop its
  clip) and **Post** (status, date and time synced with the calendar, the media in shot order,
  "Open in scheduler"). Dates and times are picked on a small calendar with time chips (the brand's best time
  marked), shoot days on the same calendar with the brand's shoots. Reordering is by drag, with the
  others sliding aside as you move; Option+Arrow on a focused item does it by keyboard. No dashed
  placeholders: drop targets light up only while a file is dragged. A reel's post carries one
  final cut, with the shoot's clips as its footage; a carousel's slides are the clips in shot order.
  Every drag has a click path; phones drag by long press. Shots become
  `{ title, ref?, media?, captured? }`; added media joins `inspiration` as URLs. "Current ideas" goes back to `/ideate?view=ideas`. Card, Brief, Review
  and Insights' "Plan it" link to the page; `/ideate#<id>` is gone. "Plan idea from this" makes the
  idea at once, worded from the first post picked, and opens its page: the plan card (format and
  hook) is gone, as is the overview's ring for a new idea. An unknown id (a reload drops
  session ideas) says so with the link back.
- **The selection bar.** "N selected" and "Plan idea from this" replace the folder chips in a
  sticky row at the top of the moodboard. Phone folder chips scroll in one row, so the board does
  not jump on the first pick. While posts are picked, the folders are hidden: pick across folders
  on All.
- **Connect.** With nothing connected, tapping a second or third account while the first is
  connecting adds it (it did nothing); they connect together and the board opens once.

## 2.6.0 — 2026-10-09

**David's round-2 feedback**, for his Marketing demo on 9 Oct. Plan and completion:
`docs/archive/brandbase-feedback-round-2-plan.md` and
`brandbase-feedback-round-2-phases-1-to-4.md`.

- **Ideate.** On the moodboard, posts from Instagram, TikTok and Pinterest are checkboxes; "Plan
  idea from this" makes an idea that keeps them as its inspiration. Every seeded idea has two to
  four. Current ideas is a grid of every idea with its photos, status and date; nothing opens
  full-page. Each idea opens its own brief (side panel, or a sheet on phones, at `/ideate#<id>`);
  the `/ideate/brief` board page and the header link are gone, and with the board its drag columns,
  Share and Print. "New idea" starts on the moodboard. The two "synced" and "own accounts" notes
  are gone.
- **New post.** A crop editor on each photo (Original, 1:1, 4:5, 9:16, 16:9, zoom, drag; no rotate)
  that the previews follow. "Save draft" and "Schedule on" sit under the preview; the When switch is
  Publish now or Schedule. Removing the media brings the idea picker back (it hid once the caption
  was filled). TikTok comments start on (revisit before TikTok's audit). Approval, Notes, the
  preview note and the accounts caption are gone.
- **Schedule.** No approval stage, and no failed posts in the demo (the code stays; Failed leaves
  the stage filter). The month grid lends the week before as a dimmed first row, so September starts
  on the 1st. An idea tile shows its cover photo with a small spark.
- **Site.** A favicon and an Apple touch icon.

Gate: typecheck, lint, format, 95 tests (15 files), web-next build.

---

## 2.5.1 — 2026-10-08

**A calmer desktop calendar toolbar.** Review feedback said the toolbar was cluttered, with every
control at the same weight, and that the red "2 not posted" pill was too loud.

- **"2 failed":** the failed posts' pill is now one line of red text with a small dot and no
  border, beside the title and "Today" instead of among the controls. "Failed" is the stage's name
  in the filter. It still filters the calendar to the failed posts and shows "×"
  while it does.
- **One Filter button:** Layers and Stages merge into one borderless button whose menu lists the
  stages, then the layers. A dot on it says a filter is on, as the Stages dot did.
- **Order of weight:** the black "Schedule new post", then the view switch, then the Filter button.
- The phone's filter button and sheet say "failed" too.

Gate: typecheck, lint, format, 83 tests (14 files), web-next build.

---

## 2.5.0 — 2026-10-08

**The phone calendar as a photo grid.** The 2.4.0 phone calendar listed every post as a full row, so
a busy week ran long and read as clutter; a first redesign that kept the list and only moved the
controls was dropped (branch `feat/mobile-calendar`). Below 768 px the calendar is now a grid of
photos, chosen from three sketches; wider screens do not change.

- **Week:** the day letters and numbers (the picked day filled, today ringed), thin lines for the
  events, then seven narrow columns of square photos: three a day, then "+N". An idea is a tinted
  square with a spark, a day's stories one ringed circle, a failed post a red dot. Under a hairline,
  the picked day lists its best time, events, stories and posts (photo, hook, time and stage,
  accounts; a failed post with its error).
- **Month:** every week of the month in the same grid, one photo a day and "+N". **Day:** an hour
  list from 07:00 to 23:00, the best two hours shaded; an empty hour starts a post at that time.
- **Top:** the title switches Month, Week and Day; arrows or a swipe step them; "Today" appears away
  from today. One filter button carries the not-posted count and opens a sheet for that filter, the
  stages and the layers; a red line says when only the failed posts show. The black plus starts a
  post on the picked day.
- **Drag:** a long press on a photo or a row lifts a small square of the photo just above the
  finger, never from where the photo was, and it drops on a day column or number. `touch-drag.ts`
  takes this as an option; the tablet grid and the shoot brief drag as before.
- **Code:** the phone calendar is `features/schedule/phone-calendar.tsx`; the bottom sheet moves to
  `components/sheet.tsx`, shared with the post page.

Checked at 320 and 390 px with a busy week built for the test (the demo data is unchanged): the
lifted photo sits centred just above the finger at the lift and mid-drag; desktop and tablet
screenshots match the earlier ones.

**No migration.** 83 tests (14 files), all passing.

## 2.4.0 — 2026-10-08

**A layout for phones.** 2.3.1 made every page fit a phone; it still read as a desktop page made
small. Below 768 px the pages now take the shape of a phone app. Wider screens do not change. A
first version (a6eb2cf) put one day in place of the three views and a plus in the tab bar; it was
reverted, and this one keeps the views.

- **Tab bar:** Schedule, Ideate and Insights move from the header to a bar at the bottom. The header
  keeps the logo, the brand (now with its name) and the user. A post's own page hides the bar.
- **Schedule:** the title, the not-posted count, Layers, Stages and a black plus for a new post on
  one line; Month, Week and Day under it, with Today beside them. A strip of the week's days (the
  month's in Month) stays on screen, with a dot per post in its stage's colour; a swipe or the
  arrows step a week or a month. Week lists the seven days, each with its events (an event of
  several days once, with its length), stories, posts as rows and ideas; an empty day is one line
  that adds a post. Day keeps the hours, with the card wider and the stories in the deck above.
  Month lists the day picked in the grid, with "Best at" from Insights.
- **Shoot brief:** one column at a time, under four tabs with their counts; the facts in two
  columns; no Print.
- **New post:** one white compose screen, no header and no cards: the media strip, the caption as
  plain text, one row of chips that are both the per-account caption tabs and their character
  counts, then a short list (Post to, When, Details, one row per ticked account, Approval, Preview).
  Each row shows its answer and opens a sheet from the bottom with the controls a wider screen shows
  in place. The bottom bar holds Notes and the send button, which shows the first thing still
  missing while it cannot send.
- **Ideate and Insights:** smaller titles; Shoot brief beside the Ideas title; an idea's photo
  leaves its hook and "Plan it" on the first screen. Insights picks a number from pills that wrap,
  and Posts and Creators put their second figures under the name. The stories panel rises from the
  bottom, as tall as its stories.

**TikTok starts on Everyone.** "Who can watch" was unanswered until someone chose, so every post
with TikTok waited on it. The brands post in public, so a new post now starts on Everyone, on every
screen. TikTok's Direct Post guidelines ask for no default here, and an app that presets it fails
their audit: real posting through TikTok's API must drop this default first (noted in `model.ts`).

**Drag by touch.** A phone's browser does not start the HTML drag from a finger, so dragging needed
a mouse. A press of a third of a second now lifts a post or a card (`components/touch-drag.ts`): a
small copy rides above the finger and the page holds still. A post drops on a day of the strip, of
the month or of the week's list; a card drops on a column tab. A tablet's week grid and board take
the same drag. A tap still opens, a swipe before the press still scrolls, and the mouse drag is
unchanged. Tested with touch events in Chromium at 320, 390 and 820 px, and every page and its menus
and sheets checked in screenshots at 320 and 390 px; not yet on a real phone.

**No migration.** 83 tests (14 files), all passing.

## 2.3.1 — 2026-10-08

**A phone pass.** Every page was checked on a 320, 360 and 390 px touch screen in Playwright, after
a review of the code for phone defects.

- **Schedule:** the toolbar wraps, with Month, Week and Day on a line of their own; the button reads
  "New post" (a plus alone at 360 px and narrower) and the "not posted" pill stays on one line (its
  chips in Month drop their dot). Month fits seven days on a phone (Week still scrolls sideways).
  The Day view's post card is 340 px or what is left before the stories column; two posts in one
  hour stack 24 px apart where they cannot sit side by side. The Layers and stage menus hang from
  the toolbar at full width instead of off the left edge.
- **Shoot brief:** on a phone the page scrolls as a whole and an open idea is a sheet from the
  bottom, with its Close button on screen. It was a 440 px pane beside the board, cut off.
- **Insights:** a tap shows a bar's, a cell's or a line's value (iOS sends no hover); the first and
  last weeks' and days' tooltips stay inside the card.
- **Touch screens:** the media actions in the composer and the remove buttons in the brief, which
  appear on hover, always show; on a phone, text fields are 16 px, so iOS Safari does not zoom in on
  focus.
- **Small fixes:** "Draft with AI" stays on one line; the header and the moodboard's photo fan fit
  320 px.

Dragging a post or an idea still needs a mouse; the date pickers in the composer and the brief do
the same on a phone. Two small changes reach wider screens: between 768 and 935 px two posts in one
hour overlap instead of running over the stories column, and the tooltips of the first two and last
two weeks sit inside the card.

**No migration.** 82 tests (14 files), all passing.

## 2.3.0 — 2026-10-07

**Insights, one thing at a glance.** The page showed four numbers with sparklines, three story
cards of five parts each and a 35-cell heatmap at once. It is now one 760 px column with a pill
switch, the way Ideate switches Moodboard and Current ideas:

- **Overview:** the month in one or two sentences (each brand's `line`, now a summary); one
  number card, a picker over the brand's four numbers with the value, what it counts, the change
  on the 30 days before and twelve weekly bars (this week in green, every bar on hover); "What
  worked" as three rows, each opening to its chart and "Turn into idea" → "Plan it"; and the best
  time to post as one figure over seven weekday bars, with the day-by-hour grid behind "By time of
  day".
- **Posts:** every post ranked by reach or by engagement, with the average as a divider.
- **Creators:** one sentence on who drew the most views and whose audience engaged the most, then
  each creator, opening to their best post.

The sparklines under each number and the creators' scatter plot are gone: the number card's bars
and the creator rows say the same with less. On a phone the number picker scrolls.

**No migration.** 82 tests (14 files), all passing.

## 2.2.1 — 2026-10-07

**Sharp photos.** The 56 photos in `public/demo/` were 272 to 750 px on their short side, so the
4:5 and 9:16 frames enlarged them. Each is now at least 1000 px on its short side (most 1280×1600
or 1600×1067), with the same file name and, for pins, the same shape. The 34 photos with a
recorded Unsplash source are the same photo at full size; the other 22 (pins 1–6 of each brand,
`crust`, `pasta`, `dish`, `wine-night`) are free Unsplash photos of the same subject, and
`CREDITS.md` now names the photographer and source of all 56. `dish.jpg` no longer carries
Temper's watermark. The story-row thumbnails ask for 32 px, not 18. The folder grows from 4.4 MB
to 11.9 MB. A check of every image on every page at 2x finds none under-resolved.

**No migration.** 82 tests (14 files), all passing.

## 2.2.0 — 2026-10-07

**Best times as a chart.** The composer's list of five best slots becomes a bar chart of the
picked day, one bar an hour from 8:00 to 22:00, the way a map shows how busy a place is. The bars
come from Insights' five parts of the day, read off the line between them, times the weekday's
weight, on one scale for the week, so a quiet day looks quiet. The best hour is green; hover shows
an hour, a click sets it, and "Best: Fri 9 Oct, 18:00" jumps to the best slot. The time chips go:
the bars are the picker, so the half-hour times (19:30) are no longer offered.

**The send button names its accounts.** "Schedule on 3" and "Publish to 3" become "Schedule on"
and "Post on" with the logo of each account the post goes to, like "Retry on" in 2.1.0; screen
readers hear the account names.

**One card size in Current ideas.** The photo, a moment's card and every thumbnail in the strip
are 4:5 whatever the format, so nothing changes size from one idea to the next.

**Sharper images.** A check of every image on every page at 2x found tiles asking next/image for
too few pixels: the calendar asked for 124 px and drew 175 px tiles, and a wide photo covering a
tall tile needs more again. The calendar (`TILE_SIZES`), day view, composer, phone preview, shoot
brief and moodboard now ask for enough. Low-resolution source photos are replaced separately.

**No migration.** 82 tests (14 files), all passing.

## 2.1.0 — 2026-10-07

**Current ideas decides what to make.** The shelves of tiles by format, the "5 of 8" ring and
the boxed "Moments ahead" made the view a second calendar. Each page now has one job: Schedule
is when, the Shoot brief is production, the Moodboard is inspiration, and Current ideas is what
to make and why.

- **One idea at a time:** the photo at the post's shape (one width, so nothing moves between
  ideas), the hook, the angle, one line on where it came from (the insight, the account it
  borrows from, or the moment), "Plan it" (opens the idea on the Shoot brief) and "Sharpen" (the
  three stronger hooks; a pick renames the idea and its calendar tile). Status and date are one
  grey line.
- **The strip:** every idea as a small thumbnail at its post's shape, then the moments not used
  yet (their date on the holiday tint), "+" for a new idea and "Suggest N". Click a thumbnail or
  use the arrow keys. "Use it" on a moment puts it on the calendar and opens the new idea.
- **Removed:** the ring and the header Suggest button ("Suggest N" in the strip does that job),
  "2 a week" above the title, and the subject line (the Shoot brief keeps it). `useRename` moves
  to `idea-parts.tsx` so both pages share it.

**A retry goes where the post failed.** A failed post opened with every account ticked, so
"Retry on 2" also re-posted to TikTok, where the margherita reel was already live. It now opens
on the failed account only (`composeChannels`); after the retry the post keeps the accounts it
reached plus the retried ones (`sentChannels`), so the month view counts both. The button reads
"Retry on" with each account's logo, and names the failed account before Reconnect. The outcome
screen says "1 account", not "1 accounts". The month view also counts a failed post once, on the
account it failed on (in 2.0.0's follow-up commit).

**No migration.** 82 tests (14 files), all passing.

## 2.0.0 — 2026-10-07

**`main` is brand base, and nothing else.** The demo was merged into `main` as 1.64.0 on top of
the whole BrandFactory tree, so the Vercel project (Root Directory `packages/web-next`) kept
building the old Operations Hub screens. This release removes that tree from `main`.

- **Kept:** `packages/web-next` (the demo, renamed from `packages/brandbase`, package
  `@brandfactory/web-next`), `packages/connect`, the root tooling, the brandbase docs and
  `docs/refs/`.
- **Removed from `main`, kept on `archive/main-2026-10-07` (70c5a50):** `web`, the old
  `web-next`, `server`, `shared`, `db`, `agent`, the six adapters, `docker/`, `scripts/`,
  `fly.toml`, the Fly deploy workflow, `.env.example` and the BrandFactory docs. The changelog
  keeps the brandbase releases only; 1.0.0 to 1.61.0 are on the archive branch.
- **Why the folder is `web-next`:** the Vercel project builds that folder, so the demo deploys
  with no settings change. A rename means changing Vercel's Root Directory in the same step.
- **Backend work starts from the archive.** The README and `CLAUDE.md` say to reuse the Fly
  app, the Supabase project, the migrations and the adapters there before creating new ones.
- **CI** drops the Postgres sidecar and the migration step, and builds the demo.
- A push to `main` no longer deploys the Fly backend; the running backend keeps its last deploy.

**No migration.** 78 tests (13 files: 8 web-next, 5 connect), all passing; the 182 skipped
live-database tests went with `packages/db`.

## 1.64.0 — 2026-10-07

**Schedule v2, from the 7 Oct design review.** Plan: `docs/archive/brandbase-schedule-v2-plan.md`.
**No migration.** 3456 tests (3274 passing, 182 skipped — the `*.live.test.ts` files).

- **Calendar views.** Month counts each day's posts by platform (no thumbnails: a day can hold 28
  stories) and opens a day on click; Week shows thumbnails in day columns with time and platforms;
  Day is an hour rail with the brand's best two hours shaded. The arrows step by the view, Today
  returns, and the place survives leaving the page (`calendar-view.ts`).
- **Stage filter** beside Layers: Draft, Awaiting approval, Scheduled, Posted, Failed, with a dot
  when something is hidden.
- **Composer** (`/post/new`, `/post/<id>`) replaces the Publish sheet and the New post drawer. One
  post for any mix of the brand's accounts: format once, media once, a shared caption with a tab per
  account to override it and a live limit per platform (a new blocker in `model.ts`), details shown
  only for the accounts that use them (location, first comment, collaborators, AI label, labels), a
  collapsed row per account for what only it needs (TikTok, YouTube, Facebook, LinkedIn, Instagram),
  when (now, a day and time with the brand's best times ranked, or a draft), approval, notes, and a
  preview per account with Instagram's grid. Posts keep the accounts picked, so the month counts
  them. `sheet.tsx`, `publish-sheet.tsx` and `new-post-drawer.tsx` are gone.
- **Moodboard.** Ideate's "Pinterest" view joins the brand's Instagram saved and TikTok favourites
  into one board, each tile marked with its source; "By format" is "Current ideas". Only Pinterest
  can sync saved posts in production; Instagram and TikTok fill by pasted links (plan doc).
- A used reference is a frosted check on the photo and "In plan · 24 Oct" in its caption row, in
  place of the green ring and pill; the source logo is larger, in the platform's own colour.
- Review fixes (one Sonnet pass, each confirmed in a browser): a second send after "Edit post"
  moves the post instead of placing another; a reopened post keeps its accounts; the post page
  belongs to the brand in the header (another brand's post is not shown, and switching brand
  starts the composer over); a post started from an idea replaces that idea's tile; a day takes
  one story, and a day whose stories are out takes none; posted and earlier-month posts open
  read-only; the Week view's story ring follows the stage filter; a dropped video draws on its
  calendar tile; an empty day or hour opens the composer on that day and time.
- **Stages cut to Brandwatch's four, plus Failed:** Draft, Awaiting approval, Scheduled, Posted.
  Approved, Filming and Editing are gone (seed posts mapped: approved → awaiting, filming and
  editing → draft); "Send for approval" now saves a post as Awaiting approval. The shoot brief's
  columns follow.
- **Failed posts.** A `failed` stage with its reason and the account it failed on. Two are seeded on
  Casa Vostra (Mon 5 Oct, Facebook; Tue 6 Oct, Instagram). The look is quiet but unmissable: a
  blush ring and a white "Not posted" pill with a red dot on the tile (a past day does not fade it),
  a tinted count first in the Month day, a hairline red card in the Day view, a tinted banner with
  Reconnect then Retry in the composer, and "2 not posted" in the Schedule header. Pressing that
  pill filters the calendar to failed posts (the stage filter's Failed alone) with the grid's rise;
  pressing it again shows everything.
- **Stories, redesigned (option B of three mockups).** The ring is gone. Each Week day shows a small
  fanned deck of 9:16 frames and "4 stories" (the row keeps its height on empty days, so posts start
  level); pressing it opens a side panel of that day's stories in time order — frame, time, title,
  status — with "Add a story", which opens the composer on that day with Story chosen. Month gives
  stories their own count beside the platform chips; the Day view puts each story at its time on
  the rail's right edge. The demo keeps a count per day, so `stories.ts` gives each story a stable
  time, title and frame; a planned story is its real post.
- Week numbers are gone from the calendar (the left column and the "WK 41" beside titles): the
  team plans by dates, as Google, Apple and Brandwatch show them.

## 1.63.0 — 2026-10-07

**Ideate and Insights, redesigned.** The first versions read as unclear: three columns of
controls on Ideate, and charts on Insights whose meaning was not obvious at first glance.
Completion notes: `docs/archive/brandbase-demo-plan.md`, last section. **No migration.**
3424 tests (3242 passing, 182 skipped — the `*.live.test.ts` files, run without a database).

- **Ideate** has two views. _By format_ shelves the month's ideas as Reels and Carousels, each tile
  at the post's shape, with Moments ahead below. _Pinterest_ connects once per brand and shows every
  board as a masonry of pins at their own aspect ratio, filtered by board or Saved posts. A card
  or a pin opens the idea sheet (hook, reference, shot list, sharper hooks, Send to calendar).
- **Insights** shows Reach, Engagement rate, New followers and a fourth brand number with a
  12-week sparkline, then three tabs. Overview: three story cards with titled charts (follower
  growth is indexed to week one, so a 2k TikTok and an 18k Instagram compare fairly) and a
  day-by-daypart heatmap. Posts: ranked rows with reach against the average and engagement.
  Creators: new data, views and engagement per creator, a scatter and an expandable list.
- **Shoot brief** (`/ideate/brief`): a project board. Columns are the six stages (plus
  Suggested while suggestions show); dragging a card or picking a status sets the post's stage,
  a date makes the idea a post (`planPost`), a new date or time moves it (`reschedule`), so the
  calendar shows what the board decided. A card opens a detail pane: hook, status, date, shots,
  references, sharper hooks, Keep or Skip. Every Ideate tile, used pin and Insights idea opens
  its card here; the idea sheet is gone. Ideate tiles show their stage as a pill, and a borrowed
  reference photo is marked "Ref". A planned post carries the idea's own photo only.
- **Stories** are an idea format: a Stories shelf, two story ideas per brand, and a planned story
  sits in the calendar's story row as a ring in its stage's colour. They do not count toward the
  8-a-month meter.
- The store stops opening a card on Suggest; suggestions appear in place with Review and Skip.
- 24 Unsplash pins added (credits in `public/demo/CREDITS.md`).
- The Pinterest board lays pins into real columns instead of CSS multi-column: Safari tore a pin
  across columns whenever something in it animated, so pins flickered and vanished on hover.
- A Short's title follows the caption (its opening phrase, no hashtags or emoji) until one is
  typed; it showed the hook, so a new caption never reached the YouTube preview. The caption
  typewriter runs about 30% faster.
- Publish picks the post time: "at 18:00" opens a row of times with the brand's best hour from
  Insights marked, and a scheduled post keeps its day and takes that time on the calendar.
  `reschedule` returns early when nothing changes, since Publish calls it from an effect.
- Headings and hooks set in Geist (medium, slightly tight) instead of Instrument Serif, the same
  family as the mono labels; `font-serif` is now `font-display`, and hooks lose their italic.
- The calendar moves between months (arrows, Today). Other months are built from real dates
  (`month.ts`): the weeks whose Monday falls in the month, the brand's real past posts from the
  insights page, and Singapore holidays ahead. The archive stays out of the month's posts.
- The board's idea pane takes references: drop photos or videos on it, or browse; added ones can
  be removed.

## 1.62.0 — 2026-10-06

**BrandBase, as a demo.** The six-phase plan built on the server is archived
(`docs/archive/brandbase-mvp-v1/`) and replaced by a UI-only demo for a client meeting on
7 October. Plan and completion: `docs/archive/brandbase-demo-plan.md`. Design: the Claude
Design canvas "BrandBase Publish Flow", Option B. **No migration.** 3393 tests (3211 passing,
182 skipped — the `*.live.test.ts` files, run without a database).

### What it shows

`packages/brandbase` on :3002, with no server, database or sign-in, and no import from any other
package. The schedule draws four weeks of Casa Vostra's posts, stories and events, with a layers
menu. New post starts from an idea or from media. Clicking a reel opens Publish: five phone-shaped
previews, each showing the post as that channel's screen does, and tapping one includes it or leaves
it out. One caption is fitted to each channel (YouTube gets the hook as its title, LinkedIn loses
the emoji and keeps one hashtag), TikTok asks who can watch with no default, and one button
schedules or publishes. Scheduling marks the calendar tile Scheduled; publishing now runs a timed
upload in which LinkedIn fails and Reconnect retries it.

### Why the rules are a model

`src/features/publish/model.ts` holds every rule as a pure function and is unit-tested; the view
only reads it through `usePublishDraft`. The canvas has two other designs for the same step (A, a
share-sheet drawer; C, one sentence), and either would be a new view over the same model. The
TikTok rules come from its Direct Post guidelines: no default privacy, interaction and promotion
switches off, the consent sentence before Publish.

### Notes

- Only three photos ship, all of food: two canvas photos show identifiable people and stay out of
  a public repository.
- One bug found in the browser pass: the sheet reported its stage to the posts store from an
  effect, and the store's setter changed identity on every change, so it looped ("Maximum update
  depth exceeded"). The setter is stable and idempotent now, with a test.
- The review before commit (an agent reading the code, then a Playwright run of the edge cases)
  found three more, fixed: a double-click on Publish closed the sheet, because the sheet got
  shorter and the second click landed on the scrim (the sheet now keeps its height); "Live
  everywhere" could show while a reconnected LinkedIn was still uploading, because "done" was a
  timer (it is now derived from the channels); and closing mid-upload left the calendar tile
  behind (the post is marked posted when it starts going out).
- After a first look, the area under the phones was redesigned to show only what the post needs:
  one caption field, which switches to a channel's own text from that phone's Edit; YouTube's
  title and made-for-kids inside YouTube's edit; TikTok as three hairline rows that collapse once
  answered, with the consent line beneath. Going live everywhere ends in confetti, a small physics
  simulation on a canvas (burst, drag, sway, flip), skipped under reduced motion.
