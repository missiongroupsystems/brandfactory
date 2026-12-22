# BrandBase: handoff to a Claude project

Written 22 Dec 2026, on `main` at `0e96a3c` (web 2.101.0, pack 1.42.0). For a Claude project
that takes over all BrandBase work, with access to Launchpad for the Launchpad integration.

No secret value is in this document. It names secrets and where they live only.

---

## 1. State in one screen

| What | State |
| --- | --- |
| `main` | `0e96a3c`, web 2.101.0, pack 1.42.0 (migration `0044`). CI green on tests. |
| Production web | https://branding.missionsystems.ai (Vercel project `brandfactory-web`, team `missionsystems`), deploys `main` automatically |
| Production server | Fly app `brandfactory` (region `sin`), https://brandfactory.fly.dev, pack 1.42.0 live |
| Production database | Supabase project `qcxikcauwonrbftqiitp` (Postgres, auth, storage) |
| Staging | Fly app `brandfactory-staging`, web https://staging.brandbase.missionsystems.ai (git branch `staging`), pack 1.42.0 |
| Bubbles (agent) | https://brandbase-bubbles.fly.dev |
| Open PRs | None. PR 37 was closed unmerged on 22 Dec (an old workflow log change). |
| Users | None yet (CLAUDE.md has no "Users:" line). Merge, deploy and change production without asking; report what was done. Add a "Users:" line the day real users start. |
| Owner | Pranav (the GitHub user `pranavp311`). Talks in short messages, often with screenshots. |

---

## 2. Repositories

| Repository | Role |
| --- | --- |
| `missiongroupsystems/brandfactory` | BrandBase. Public. A fork of `philholke/brandfactory`. |
| `missiongroupsystems/launchpad` | Launchpad. Holds the shared-calendar contract that BrandBase answers. |

The brandfactory repository is **public**: workflow logs and artifacts are public. Never put PII,
tokens or secrets in a log, an artifact, a commit or a PR.

---

## 3. Architecture

A pnpm workspaces monorepo. Read `/CLAUDE.md` first; it is the source of truth for commands and
conventions.

| Package | What it is |
| --- | --- |
| `packages/web-next` | The web app (Next.js 16). Static demo data, or the core when `NEXT_PUBLIC_CORE_URL` is set (`src/lib/remote.ts`; `src/lib/core-routes.ts` maps each route to a move). Publish rules in `src/features/publish/model.ts`; per-brand state in `src/features/schedule/posts-store.tsx`. Do not rename the folder: Vercel's Root Directory is `packages/web-next`. |
| `packages/core` | A generic core with one door, `POST /ops/{pack}/{op}`. It checks each call and runs a pack's move under row-level security. No business words (`purity.test.ts`). Imports no other package. |
| `packs/brandbase` | The BrandBase pack: manifest, migrations, moves (`ops/*.json`), rules, tests. `packages/core/src/packs.test.ts` runs `tests/*.json`. |
| `packages/connect` | Per-brand OAuth and the server entry. `src/brandbase/host.ts` (the Dockerfile's entry) starts the core with the account routes beside it. Pinterest, TikTok (upload only) and Google Business Profile sign in. Instagram and Facebook post through Make (`make.ts`) until the Meta app passes review. Launchpad routes: `launchpad-calendar.ts`. |
| `packages/bubbles` | Bubbles, the agent people talk to: DeepSeek's harness runtime over stdio, the model through a local gateway to OpenRouter, the tools from the core's `POST /mcp/{pack}`. Plan: `docs/executing/bubbles-plan.md`. |

Required reading before backend work:

- `docs/completions/packs-core-proposal.md`, `packs-core-plan.md`, `packs-core-phases-1-to-8.md`
- `docs/executing/brandbase-backend-handoff.md` (what the UI relies on)
- `docs/cloud-sessions.md` (how a cloud session works here)
- The archive branch `archive/main-2026-10-07` for old server code. Never create a new Fly app,
  Supabase project or database when one exists.

---

## 4. Commands and the gate

```bash
pnpm typecheck
pnpm lint
pnpm format:check
pnpm test
pnpm -F @brandfactory/web-next build
```

- The owner asked for **faster checks**: run the affected tests plus typecheck, lint and format
  during work. The full gate runs in CI before a merge.
- CI (`lint · typecheck · format · test`) takes about **35 minutes** now. Plan merges around it.
- One test: `pnpm vitest run <file>` or `pnpm vitest run -t "<name>"`. `pnpm dev` starts the demo on :3002.
- `tsc` in a fresh worktree reports `LayoutProps` missing in `src/app/layout.tsx`. `next build`
  generates that type. It is not a real error.

---

## 5. Releases and deploys

GitHub Actions does what a cloud session cannot (the proxy blocks Postgres and Fly):

```bash
gh api -X POST repos/missiongroupsystems/brandfactory/actions/workflows/production.yml/dispatches -f ref=main -f 'inputs[task]=<task>' [-f 'inputs[version]=1.43.0']
```

| `production.yml` task | Does |
| --- | --- |
| `check` | Read only: health, live pack version, how each account is linked |
| `release` | The pack: publish, test, migrate, promote `version`. Loadouts follow. |
| `deploy` | The server: `fly deploy`, then `/health` |
| `meta`, `pinterest`, `reviews`, `google-locations` | Platform jobs and reads |
| `review-drafts` | One-off AI drafts for reviews, input `max_usd` (default 10, at most 20) |
| `agent-loadout` | Adds moves to an agent (input `ops`) |
| `roster-pictures`, `export-users`, `export-brands` | Data tasks |

`staging.yml` tasks: `setup`, `release`, `seed`, `deploy`.

Order of a release:

1. Merge to `main`. The web app deploys on Vercel by itself.
2. If the pack changed: `release` with the new version (migrate, then promote).
3. If `packages/core`, `packages/connect` or `fly.toml` changed: `deploy`.
4. Test the live app in a real browser.
5. Move staging: `git push origin <sha>:refs/heads/staging`, then run staging `release` and `deploy`.

Useful calls:

- Merge: `gh api -X PUT repos/missiongroupsystems/brandfactory/pulls/<n>/merge -f merge_method=squash -f sha=<sha>`
- Vercel state of a commit: `gh api repos/missiongroupsystems/brandfactory/commits/<sha>/statuses`, context `Vercel`
- Redeploy on Vercel (from the Mac): `npx --yes vercel@latest redeploy <dpl_id> --scope missionsystems`
- Vercel logs (from the Mac): `npx vercel inspect <dpl> --logs --scope missionsystems`

Differences between staging and production: `REVIEWS_DEMO=on` only in `fly.staging.toml`, so staging
has demo reviews and production has none.

---

## 6. Secrets and settings (names and places only)

- **Fly `brandfactory`:** `DATABASE_URL` (login `core_server`, not a superuser), `SUPABASE_JWKS_URL`,
  `SUPABASE_JWT_ISSUER`, `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, `FILES_BUCKET`, `FILES_SECRET`,
  `AGENT_SECRET`, `PUBLIC_URL`, `CORS_ALLOWED_ORIGINS`, platform keys, and Launchpad's
  `LAUNCHPAD_SECRET`, `LAUNCHPAD_AS`, `LAUNCHPAD_WEB_URL` (see section 8). The full list is in
  the comments at the top of `fly.toml` and `fly.staging.toml`.
- **GitHub Actions (repository):** secrets `CORE_LOGIN_PASSWORD`, `CORE_MIGRATOR_PASSWORD`,
  `RELEASE_PASSWORD`, `FLY_API_TOKEN`; variables `RELEASE_EMAIL`, `SUPABASE_ANON_KEY`.
- **Mac Keychain:** service `brandbase-supabase-db` holds the database passwords.
- **Cloud environment `brandfactory`:** `QA_EMAIL`, `QA_PASSWORD` for browser tests. The owner
  sets them; a session never asks for them in chat.

Rules:

- Never print, log or commit a secret, and never ask for one in chat.
- On the Mac, read a secret from the clipboard (`"$(pbpaste)"`), then clear it (`pbcopy </dev/null`).
- The auto-mode classifier blocks production database reads, secret reads, and Fly or GitHub
  secret writes. Do not work around it: give the owner the command to run, or build a workflow task.
- Set a spend limit before a paid API call, and report the spend.

---

## 7. Product areas and where they stand

| Area | State | Key files |
| --- | --- | --- |
| Schedule (calendar: week, month, day, All brands) | Live. Google events now show Google's four-colour G (2.99.4). | `features/schedule/*`, `calendar-look.tsx` |
| New post / composer | Live. "Set up publishing" link (2.99.3); Instagram-only marks on Collaborators and Tag people; photos convert to JPEG on add with a ring animation (2.100.0); drafts save themselves (2.101.0). | `features/publish/composer.tsx`, `jpeg.ts`, `jpeg-adds.tsx`, `unsaved.ts` |
| Publishing | Instagram and Facebook through Make (the `social` connector); our own Meta app is not yet through review. TikTok upload only. The Graph API version is on `feat/real-publishing`. | `packages/connect/src/brandbase/make.ts`, `meta-post.ts` |
| Ideas / moodboard | Live. "No ideas yet" placeholder; "Pick boards" only when Pinterest is linked. | `features/ideate/*` |
| Inbox and reviews | Live. Google Business Profile reviews read with tech@missiongroup.com's OAuth (no scraping). Reviewer photos, a per-outlet "Open on Google" link, old reviews come in as read, AI drafts (DeepSeek v4.1 Flash on OpenRouter). | `features/reviews/*`, `connect/src/brandbase/google*.ts`, `review-drafts-now.ts` |
| Creators / roster | Live. | `features/creators/*` |
| Bubbles | Live on its own Fly app. | `packages/bubbles` |
| Launchpad calendar | Live (pack 1.40.0, 1.41.0). See section 8. | `connect/src/brandbase/launchpad-calendar.ts`, `packs/brandbase/ops/launchpad.*` |

Platform setup notes are in `docs/executing/third-party-setup-status.md` (dated October; parts of
it are out of date).

Model rule from the owner: **DeepSeek only for AI work.** No Claude or other expensive models,
and no fallbacks other than DeepSeek.

---

## 8. Launchpad integration

The contract is Launchpad's `packages/shared/src/module-calendars.ts`. BrandBase answers in its
shapes (snake case). The full write-up is `docs/completions/launchpad-calendar-phases-1-to-1.md`.

**What Launchpad sees:** a Launchpad shared calendar links one brand. Launchpad's server reads the
brand's posts that have a day (one way), and the team's own events and the shoots (both ways). It
does this as the person who linked the calendar, under that person's row rules. Mission Events and
Google Calendar copies stay in BrandBase. Times are on the brand's wall clock
(`brands.timezone`): a day, a last day, `HH:MM`.

**Routes** (in `launchpad-calendar.ts`, mounted in `host.ts`):
`GET /launchpad/calendars`, `GET /launchpad/items`, `POST /launchpad/items`,
`POST /launchpad/items/remove`, `POST /launchpad/replies`.

- Key: header `x-launchpad-secret`. The person: `?user=<email>`.
- 503 when the secrets are unset; 401 for a wrong key; 403 for an unknown email.
- Errors in Launchpad's words: 404 `calendar_gone` and `not_found`, 409 `stale` (with the current
  item), 422 `shape`, 410 `cursor_expired`.
- Cursor: `w~<fingerprint>~<last key>` while paging, then `f~<fingerprint>`. No change-log
  trigger exists (the core allows none), so the fingerprint is Launchpad's place between reads.
- Items are cut to Launchpad's caps by UTF-16 units (`fitted`).
- `launchpad.seen` is written at most once an hour.

**Pack side** (migrations `0042_launchpad_calendar.sql`, `0043_launchpad_thumb.sql`):

- Moves: `launchpad.person`, `.calendars`, `.window`, `.fingerprint`, `.item`, `.seen`,
  `.event_write`, `.shoot_write`, `.event_drop`, `.shoot_drop`, `.reply`, `.shoot_hours`.
- Each write checks the version twice (rule and `WHERE`); the second of two writes at one
  version gets `STALE`.
- `shoot.invite` marks the crew as invited and needs a Launchpad read in the last day
  (`shoot.launchpad_linked`). Launchpad then sends Google Calendar invites; answers come back
  through `launchpad.reply`.
- A post carries its cover to Launchpad (2.98.0): the pack names the key of the post's first
  file; connect signs the address with the core's own origin.

**Settings:** a service person with no sign-in and an agent for Launchpad, whose id is in
`brandbase.launchpad_readers` and which holds only `launchpad.person`. Fly secrets
`LAUNCHPAD_SECRET` (same value as Launchpad's `BRANDBASE_CALENDAR_SECRET`), `LAUNCHPAD_AS`,
`LAUNCHPAD_WEB_URL`: all three or none. Staging has its own key.

**Web side:** links open `/post/<id>?brand=<brand>`, `/shoot/<id>?brand=<brand>` or
`/?brand=<brand>`. The web app takes `?brand=` once and removes it (`posts-store.tsx`,
`linkedBrand`). A signed-out person returns to the link after sign-in (`lib/after-sign-in.ts`).

---

## 9. Done in this session (21 to 22 Dec)

| PR | Version | What | Verified |
| --- | --- | --- | --- |
| 82 | 2.96.1, pack 1.38.0 | Old reviews come in as read; 4 visual fixes | Production |
| 83 | 2.96.2, pack 1.39.0 | One-off `review-drafts` task: 2,111 drafts, $0.14 | Production run |
| 85 | 2.99.0, pack 1.42.0 | Reviewer photos; "Open on Google" per outlet; header tags removed | Production, Casa Vostra and Willow |
| 86 | 2.99.1 | Four-colour G beside the reviewer | Production |
| 87 | 2.99.2 | "No ideas yet"; "Pick boards"; centred Inbox empty states | Production |
| 88 | 2.99.3 | "Set up publishing" link (owner or admin only, brand's own platforms); "Publishing not set up" otherwise; Instagram-only logos; `/platforms` keeps its last answer on a failed reload; a CI timeout fix for a Google test | Production, Carlitos |
| 89 | 2.99.4 | Four-colour G on Google Calendar events | Demo in Chromium; Vercel deploy |
| 90 | 2.100.0, 2.101.0 | JPEG conversion on add (ring look c, picked by the owner); drafts save themselves | Production, Carlitos: PNG became JPEG; draft auto-saved with caption and photo; test draft deleted |

Auto-save rules to keep (2.101.0):

- A new post or a draft saves 2 s after a change, on a hidden tab, on `pagehide`, when the
  network returns, and on leave.
- A scheduled, failed or posted post is never auto-saved; it gets a local copy only.
- Each auto-save sends `ifVersion`; STALE stops it with "This post changed elsewhere."
- The local copy key is `brandbase.unsaved.<account>.<brand>.<key>`; sign-out clears all copies.
- A failed first create takes the post off the calendar (`forget`); a NOT_FOUND does the same.

---

## 10. Open items

| Item | Notes |
| --- | --- |
| CI build: Google font download fails at times | `next/font/google` in a Turbopack build fails with "Can't resolve '@vercel/turbopack-next/internal/font/google/font'" (3 times on 21 to 22 Dec: CI, Vercel, a worktree). Fix: self-host the fonts with `next/font/local`. |
| Duplicate shoot on Carlitos, Wed 23 Dec | "Shoot · Carlitos Jan Shoot · 15:00" shows twice in the week view. Not caused by recent PRs. Reproduce before you fix. |
| Expired Pinterest sign-in still shows "Pick boards" | Known nit from PR 87's review. |
| Four-colour G not seen on production | Production had no Google Calendar events that week. Check when one shows. |
| "Draft saved" toast not seen on production | The browser check did not catch the toast. The draft did save. |
| Meta app review | Instagram and Facebook post through Make until our Meta app passes review. |
| Single-review Google links | Not possible: the Business Profile API gives none, and the Places API gives 5 reviews and is paid. |
| `docs/executing/third-party-setup-status.md` | Out of date (October). Refresh it. |
| Mac settings | The Mac reports Claude Code settings not accepted for cloud sessions. The owner runs `claude apply-project-settings` there. |

---

## 11. How the owner works

These rules come from the owner's own instructions. Put them in the project's instructions.

- **Language:** Simplified Technical English (ASD-STE100 style) in all chat and thinking. Short
  sentences, active voice, one word for one meaning, no idioms. The prose in `docs/` keeps its own
  style.
- **Replies:** short, result first. When the owner must act, end with a "🟧 **Your actions**"
  checklist of commands or clicks. Final reports end with a table: item, status, how verified,
  what is left.
- **Orchestrator:** the main agent talks, plans, and gives builds, reviews and browser tests to
  subagents. It does small things itself. It runs independent work in parallel and reports each
  result as it arrives.
- **Review loop:** before each merge, run an adversarial review of the whole diff. Fix the
  findings and review again until a pass is clean. (Auto-save needed 5 passes.)
- **UI:** minimal, a very clear hierarchy, no word or badge the person does not need. For a new
  layout or a large visual change, build 2 to 4 options behind `?look=`, let the owner pick, ship
  only that one.
- **Visual test before "done":** Playwright with headless Chromium at laptop width, screenshots of
  the real flow, looked at and sent to the owner. Videos for animations.
- **Bugs:** reproduce first. If you cannot reproduce, stop and report.
- **Production:** with no users, merge and deploy without asking, and report. With real users,
  ask first.
- **Docs pipeline:** proposal and plan in `docs/executing/` before code; plan to
  `docs/completions/` with a `<feature>-phases-<first>-to-<last>.md` after it lands; to
  `docs/archive/` after production verification. Every release: a one-line index entry at the top
  of `docs/changelog.md` and a full entry below, with the test count.

---

## 12. When to do what (the owner's usual asks)

### Visual review

Do a visual review at each of these points. Use Playwright with headless Chromium at 1440×900
(laptop width). Look at every screenshot yourself before you send it.

| When | What |
| --- | --- |
| A UI change is built, before you call it done | Screenshots of the real flow, step by step, on the branch (demo or a local core). Fix cut-off text, overlap, alignment, spacing, empty boxes and hierarchy. Send the screenshots. |
| A new layout or a large visual change | Build 2 to 4 options behind `?look=a`, `b`, `c`. Send screenshots of each, or **videos** for motion. The owner picks one. Delete the others before the merge. |
| An animation | Record an mp4 (Playwright `recordVideo`, then ffmpeg to H.264), a full page and a close-up. Slow the step in the test script only, so the motion shows. |
| After a merge and deploy | Check on **production** in the owner's Chrome (section 13), on real brands with real data. Check one brand and **All brands**. Send or open the screenshot. |
| A large UI change | Test the changed pages, then one full pass of the main flow. |
| Data per brand (reviews, posts, ideas) | Check every brand, not one. Counts and screenshots per brand. |
| Mobile work, or when the owner asks | Also WebKit at iPhone 15 and iPad Mini sizes (type with `pressSequentially`). The iOS Simulator on the Mac for real Safari. Say which checks ran. |

Subagents return screenshot paths. The main agent sends the files (SendUserFile), or runs
`open <png>` on the Mac when the file is there.

### Adversarial review

- **Before every merge.** Give the diff to a separate review agent. Give it the code and the
  intent, not your conclusion. Ask it to hunt for real bugs and to confirm each one with code or a
  throwaway test.
- **Loop until a pass is clean.** Send each finding back to the build agent. Then review only the
  fix commit. Five passes for one feature is normal (auto-save took five). Do not merge on
  "medium" or "high" findings. A small "low" finding that is rare can merge with a note, but fix
  it when it is cheap.
- Ask the reviewer to check these too:
  - races
  - unmount and brand switch
  - offline, and a request that never answers
  - stale state and versions
  - duplicate data
  - other callers of a changed function
  - tests that pass for the wrong reason
  - the changelog format
- Ask the reviewer for merge conflicts with other open branches (`git merge-tree`).
- Review security-relevant parts on purpose: secrets, sign-out, data that one person can see of
  another.

### UI choices the owner made (follow them)

- **Minimal.** Remove tags, badges and labels the person does not need (the owner removed
  "Draft ready" and the template tags from reviews).
- **Real brand marks.** Use the real four-colour Google "G" (`GoogleG`), not a one-colour mark.
  Use real profile photos, not initials, where a photo exists.
- **Actions, not statuses.** "Set up publishing" (a link to where you fix it), not "Not available
  yet". Show a control only when it works for this person (owner or admin, linked account).
- **Do not duplicate a screen.** "Pick boards" on Ideas, not "Connect Pinterest": connect already
  has its own view.
- **Empty states.** A calm icon, a short title ("No ideas yet"), one line, at most one button.
  Centre it in the space it fills.
- **Mark platform-only options.** A small platform logo beside the label ("Instagram only" on
  Collaborators and Tag people).
- **Show that a link leaves the site.** On hover, a small lift and a ↗ arrow (the Google link on a
  review).
- **Premium, minimal motion.** No spinner and no text in a loading state. A thin ring that draws,
  turns into a check and fades (photo conversion). Respect reduced motion.
- **Do the work for the person.** Convert photos to JPEG instead of a warning. Save drafts by
  themselves instead of losing work.
- **Never lose the person's work.** Auto-save, keep a local copy, and say plainly when a save
  failed.

### Status and reporting

- "updates?", "whats going on": a few lines, with what is running, what is done and what is next.
  Never guess a result that has not come back.
- "is everything merged / deployed?": check git, open PRs, workflow runs and Vercel, then answer
  with a table. Include work that other sessions merged.
- "ping me when done" or "updates every 20 min": schedule check-ins and keep to them.
- "send me the screenshots / video": send the files when they are ready, without a second ask.

### Cost, data and infrastructure

- "how much would it cost": estimate first. Set a spend limit before the call. Report the spend
  after.
- A one-time job: make a workflow task (as `review-drafts` was), not permanent product code,
  unless the owner asks for the feature.
- AI: DeepSeek only (DeepSeek v4.1 Flash on OpenRouter). No Claude or other expensive models.
- Database: Supabase only. No Fly database.
- Secrets on the Mac: the Keychain or the clipboard (section 6).
- Keep the full scope the owner asked for. Do not cut scope to finish sooner.
- Update staging when a change touches data or the server.

### Speed

- During work, run the affected tests, typecheck, lint and format. CI runs the full gate.
- CI takes about 35 minutes. When several branches are reviewed and clean, combine them into one
  PR (PR 90 held the JPEG change and auto-save).
- A CI test that times out on a slow runner: find the cause (for example, three database setups
  in one test), then fix the timeout. Do not just run CI again and again.
- Test data on production: delete it after the check, and say so.

---

## 13. Browser checks on production

- The owner's Mac (`Pranavs-MacBook-Air`, folder `projects`) runs Chrome with a debug port 9333
  and the profile `/Users/pranavp/projects/.bb-visual/profile`, signed in to production.
- Chrome 159 does not work with Playwright's `connectOverCDP`. Drive it with raw CDP over a
  WebSocket (Node 24's global `WebSocket`). Scripts are in `/Users/pranavp/projects/.bb-visual`
  (`pub.mjs`, `gcal.mjs`, `jpegsave.mjs`, `deldraft*.mjs` are the newest).
- If `/json/list` has no page, open one: `curl -X PUT "http://127.0.0.1:9333/json/new?<url>"`.
- To switch brand: click the header brand button, then the `[role=menu]` item with the brand's name.
- To upload in a check: `DOM.setFileInputFiles` on `input[type=file]`.
- Delete any test data you make on production (for example, a test draft) and say so.
- Brands: Casa Vostra, Chin Mee Chin, temper., Petra, Firebird by Suetomi, Willow, Ungrafted Vines,
  Carlitos.

---

## 14. Environment setup

Use this section to set up the cloud environment for the new project. The values come from the
existing personal environment `brandfactory`, read on 22 Dec 2026.

### Repositories

- `missiongroupsystems/brandfactory`, with push access. Work on a `claude/<topic>` branch, then
  open a PR to `main`.
- `missiongroupsystems/launchpad`, for the Launchpad integration. A personal environment
  `Launchpad` already exists. It allows `*.vercel.app` only, and has no setup script.

### Network (limited, with package managers and MCP servers allowed)

Allow these exact hosts:

| Group | Hosts |
| --- | --- |
| Production | `branding.missionsystems.ai`, `brandfactory.fly.dev`, `brandbase-bubbles.fly.dev`, `qcxikcauwonrbftqiitp.supabase.co` |
| Staging | `staging.brandbase.missionsystems.ai`, `brandfactory-staging.fly.dev`, `brandbase-staging.vercel.app`, `brandfactory-web-git-staging-missionsystems.vercel.app` |
| Tools | `nodejs.org` (the setup script downloads Node from it), `cdn.playwright.dev` |
| Platform docs | `developers.facebook.com`, `developers.google.com` |
| Instagram images (roster and posts) | `scontent-sin11-1.xx.fbcdn.net`, `scontent-sin11-2.xx.fbcdn.net`, `scontent-sin6-1.xx.fbcdn.net`, `scontent-sin6-2.xx.fbcdn.net`, `scontent-sin6-3.xx.fbcdn.net`, `scontent-sin2-1.xx.fbcdn.net`, `scontent-sin2-2.xx.fbcdn.net`, `scontent-sin2-3.xx.fbcdn.net` |
| Slack | `mcp.slack.com` |

Add Launchpad's hosts (its web app and API) for live checks of the integration. Find them in the
Launchpad repository; the existing Launchpad environment uses `*.vercel.app`.

The proxy blocks Postgres and `fly` from a cloud session. Use the GitHub workflows for those
(section 5).

### Environment variables

- `QA_EMAIL`, `QA_PASSWORD`: a test sign-in for browser tests on the live app. The owner enters
  the values in the environment's settings.
- No other secret goes in the environment. Server secrets stay on Fly and in GitHub Actions
  (section 6).

### Setup script

The current script does three things. Copy it from the `brandfactory` environment (Settings, the
environment, Setup script), and add the Launchpad step:

1. It writes the owner's global rules to `~/.claude/CLAUDE.md`. The text is the "How the owner
   works (all projects)" rules: replies, orchestrator, changes and production, UI work, visual
   test, Safari, new projects, review and hand-off. Section 11 and section 12 restate them.
2. It installs Node 24.13.0 (the `.nvmrc` version) from `nodejs.org` into `/opt/node24` when the
   image has another version, and links `node`, `npm` and `npx` into `/root/.local/bin`.
3. It runs `pnpm install --frozen-lockfile` in `brandfactory` when that folder is there.

Add:

- `if [ -d launchpad ]; then (cd launchpad && pnpm install --frozen-lockfile); fi`, after you
  check how the Launchpad repository installs.
- Optional: `apt-get install -y ffmpeg`, for the animation videos (section 12). Without it, an
  agent installs it each time.

Chromium and Playwright are already in the image. Do not run `playwright install`.

### Tools on the owner's Mac (through Remote Control)

- Computer `Pranavs-MacBook-Air`, folder `projects`. It holds the signed-in Chrome profile for
  production checks (section 13), `ffmpeg`, `gh`, `psql`, `npx vercel`, and the Keychain.
- To attach it: list the computer folders, then request the folder `projects`. The owner approves
  each request.
- The Mac reports Claude Code settings not accepted for cloud sessions. The owner runs
  `claude apply-project-settings` on the Mac, so commands are not blocked.

---

## 15. Suggested project instructions

Paste this into the Claude project's instructions:

> You own all work on BrandBase (`missiongroupsystems/brandfactory`) and its Launchpad integration
> (`missiongroupsystems/launchpad`). Read `/CLAUDE.md`, `docs/brandbase-project-handoff.md` and
> the top of `docs/changelog.md` before you start. Write in Simplified Technical English. Keep
> replies short, result first, and end with a "🟧 Your actions" checklist only when the owner must
> act. Work as an orchestrator: delegate builds, reviews and browser tests to subagents, and run
> independent work in parallel. Follow section 12 for when to run visual and adversarial reviews,
> the owner's UI choices and the usual asks. Set up the cloud environment from section 14. Run an
> adversarial review loop until clean before each merge. Test each UI change in a real browser and
> send screenshots. Use DeepSeek only for AI features. Never
> print, log or commit a secret, and never ask for one in chat. The repository is public. There
> are no users yet: merge and deploy without asking, and report what you did.
