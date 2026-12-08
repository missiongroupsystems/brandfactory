# Staging core: proposal and plan

Branch `feat/staging-core`. Changelog 2.93.0. Review fixes: branch `fix/staging-review`,
changelog 2.93.1 (see "Review fixes" at the end).

## Proposal

The staging web app (https://staging.brandbase.missionsystems.ai, also
https://brandbase-staging.vercel.app; Vercel branch `staging`) needs a core
of its own, so the team can try a change on real screens before production. On it, people:

- sign in with their production Passport (Supabase) accounts;
- edit a brand's page (voice, review reply templates) and see the edit kept;
- open the Inbox's Google reviews and get real AI drafts from OpenRouter (DeepSeek, the default
  `deepseek/deepseek-v4.1-flash`) in the brand's voice or by its reply templates.

Staging holds no production secret and no production data except the people's id, email and
name. It never calls Google, and Post reply says "Staging does not post to Google."

### What the code already does

- The core checks a Supabase token by its JWKS (`packages/core/src/auth.ts`) and refuses a
  caller with no principal as `NO_ACCOUNT` (`run.ts`, `admit`). `account.me` needs a
  `brandbase.users` row and an `org_members` row. So each person needs a principal, a loadout,
  a user row and a company row, as `docs/completions/first-sign-in-plan.md` lists.
- The draft route (`packages/connect/src/brandbase/google-routes.ts`, `POST
  /brands/:brand/reviews/:id/draft`) calls no Google API, but its move `review.voice` runs the
  rule `review.linked`: the review's location must be the `details.location.id` of the brand's
  `google` account row.
- `host.ts` built the drafter only with a Google client, and `/platforms` said `reviewDrafts`
  only with one; the web's `draftsOn()` reads it.
- `seed.ts` loads the demo's company `demo` and its brands, kits and reply guides, but no reviews
  and no Google account, and it refuses a database that holds a brand.

### Decisions

1. **`REVIEWS_DEMO=on`** (packages/connect): the reviews config and the drafter are built with
   no Google client; the reviews job does not start (it needs Google); `/platforms` says
   `reviewDrafts: true` when an OpenRouter key is set and `gbp: false`. It is allowed only with
   `CORE_ENVIRONMENT=staging` (an allow list: any other environment, or none, stops the server)
   and never with `GOOGLE_CLIENT_ID` set. The wiring is one tested function,
   `reviews-setup.ts`.
2. **Post reply refuses** on staging (409 `STAGING`, "Staging does not post to Google."). It
   is safer and simpler than a reply marked posted locally: nothing is claimed or written, no
   code path that sends to Google is reached, and the person reads why.
3. **Staging seed** (`packs/brandbase/demo/staging.ts`, logic in `staging-seed.ts`): one fake
   `google` account per demo brand with its own location (digits, `9100000000000000001` up),
   the demo's reviews (`packages/web-next/src/data/reviews.ts`) as rows on that location (ages
   counted back from the seed's time; a posted review keeps its reply; no drafts, so the model
   writes them), the people from the export or `SEED_MEMBERS` (role `member` unless
   `SEED_MEMBERS_ROLE` says otherwise), and the drafts' ledger person `staging-reviews`
   (`REVIEWS_AS`), a member of `demo` with every move. The list is the whole set of people: a
   member it no longer names loses their place and every move (an empty list removes no one). A
   bad entry is skipped and counted; a person whose email another account holds is skipped and
   counted. Before it writes, the seed refuses `CORE_ENVIRONMENT=production`, a database address
   that names production's project (`qcxikcauwonrbftqiitp`), and a login with no `BYPASSRLS`.
   Every step is idempotent. `seed.ts` gets `SEED_ONCE=on`, which leaves a seeded database as it
   is.
4. **People from production** (`export-users`, a read-only task of the Production workflow):
   the row rules show a person only their own `users` row, and the CLI's login cannot pass them.
   So for each person principal the task reads that person's own row as a call does (their
   claims, then the runtime role, checked as `pack_runtime`) in a transaction that is rolled
   back. It writes `uuid:email:name` lines to a file and prints a count only. **The repository is
   public**, so anyone may download a run's artifacts: the file is sealed before the upload
   (`demo/users-crypt.sh`: `openssl enc -aes-256-cbc -pbkdf2` under a key that is HMAC-SHA256 of
   the label `brandbase-staging/export-users` keyed by `STAGING_DB_PASSWORD`, derived in node from
   the environment and masked), with an HMAC-SHA256 tag of the sealed bytes under a second
   labelled key beside it. The plain file is deleted, and only a file that starts with openssl's
   `Salted__`, with its tag, is uploaded as the artifact `production-users`, kept one day. The
   staging `seed` task downloads it by run id, checks the tag, then opens it with the same
   secret; an export in which no line reads as a person stops the seed before it prunes anyone.
   The `export-users` task runs only after this branch is merged to `main`. **Not verified
   on production:** it needs the CLI's login (`core_login`) to be a member of `pack_runtime`. If
   the task fails with a permission error, use the manual fallback: the secret `SEED_MEMBERS`
   with `uuid:email[:name]` entries, one per line, and no `users_run`.
5. **The database** is a Supabase branch of the production project (ref
   `xndgmqtyektqvnaxfpky`), not a project of its own, used as Postgres only; sign-in stays on
   production's project. **Never merge the staging branch into production in Supabase**: a merge
   applies staging's changes to production's database. It works as
   production's: the app reaches `core_server` on the direct host over IPv6 with
   `sslmode=verify-full` and Supabase's root (`/etc/supabase-ca.crt`, the `[[files]]` entry); the
   workflow reaches each login on the session pooler (IPv4) with the same root on the runner. No
   proxy. `setup` runs `core migrate`, `core setup-login core_server` and `core setup-migrator
   core_migrator` as production did, with passwords derived from `STAGING_DB_PASSWORD` (see
   Names), checks the server's login (`core check-login`) and stages the app's `DATABASE_URL`. The core's migrations
   install without a superuser (`0010` skips what only a superuser may do). The CLI's login is
   the branch's `postgres`: the seed writes past the row rules, which needs `BYPASSRLS`, and
   Supabase's `postgres` has it (believed, not verified on this branch).
6. **Files**: `FILES_PROVIDER=supabase` on the staging branch's own address
   (`SUPABASE_URL=https://xndgmqtyektqvnaxfpky.supabase.co`, read for files only), with a
   placeholder service key and bucket: an upload fails, and nothing else does. The core has two
   providers, `disk` and `supabase`, and refuses `disk` on a remote database, so `supabase` it is.
   A key put on the app reaches the branch's Storage at most, never production's. A test
   (`packs/brandbase/staging.test.ts`) and the Staging workflow's `deploy` refuse a
   `SUPABASE_URL` that names production.
7. **Staging never changes a production account.** Sign-in is production's Supabase Auth, so a
   staging person is their real account. With `NEXT_PUBLIC_STAGING=1` the web asks for no
   password on a first sign-in, shows the name and email on the profile page to read with one
   line to change them on https://branding.missionsystems.ai, and `setPassword` and `saveName`
   (`web-next/src/lib/remote.ts`) refuse with `STAGING` before any request.

### Risks

- **Shared tokens.** Staging and production accept the same Passport tokens: same JWKS, issuer
  and audience. A token that reaches the staging server opens production too, until it expires
  (Supabase's default is one hour). So the staging server must never log or keep a request's
  headers. It does not: no log line names a header, there is no request logger, and the call log
  keeps the principal, the move and the input only (`no-header-logs.test.ts` checks this). A
  person signed in to staging is signed in with a production session in that browser tab. A
  separate Passport project for staging would end this risk, at the cost of separate accounts.
- The sealed artifact is downloadable for a day by anyone. It opens only with
  `STAGING_DB_PASSWORD`. Delete it from the run's page once staging is seeded, all the same.
  Changing `STAGING_DB_PASSWORD` makes an older artifact unreadable.
- People who sign in to staging use their production passwords on a second server. The server
  only verifies tokens; it never sees a password.
- The OpenRouter key must be staging's own with a credit limit. `REVIEWS_DAILY_USD=1` caps a day
  in the process, and the per-review cap holds.

## Plan

### Code (this branch)

1. `packages/connect/src/brandbase/env.ts`: `reviewsDemoFromEnv`.
2. `host.ts`: the reviews config and the drafter with Google or with the demo; the job with
   Google only. `routes.ts`: `Platforms.reviewsDemo`, and `reviewDrafts` for it.
3. `google-routes.ts`: Post reply refuses with `STAGING_NO_POST` on the demo.
4. `reviews-demo.test.ts`: the flag, the two refusals at start, `/platforms`, a real draft of a
   seeded review, and the refused reply.
5. `packs/brandbase/demo/staging-seed.ts`, `staging.ts`, `export-users.ts`, `seed.ts`
   (`SEED_ONCE`), and `packs/brandbase/staging.test.ts`.
6. `fly.staging.toml`; `.github/workflows/staging.yml`; the `export-users` task in
   `production.yml`.

### Names

The owner has web dashboards only, so the owner sets four values and the workflow makes the rest.

| Where | Name | The value |
| --- | --- | --- |
| GitHub secret | `STAGING_DB_PASSWORD` | the staging branch's database password (Supabase, Database settings, "Generate a password") |
| GitHub variable | `STAGING_SUPABASE_REF` | the branch's ref, the 20 characters in `https://<ref>.supabase.co` (`xndgmqtyektqvnaxfpky`) |
| GitHub secret | `FLY_STAGING_API_TOKEN` | a deploy token for `brandfactory-staging` (Fly dashboard, the app's Tokens) |
| Fly secret | `REVIEWS_OPENROUTER_API_KEY` | a new OpenRouter key with a credit limit, staging only (Fly dashboard, the app's Secrets) |

Optional: the GitHub variable `STAGING_POOLER_HOST` (the session pooler's host from Supabase's
Connect dialog) and the GitHub secret `SEED_MEMBERS` (`uuid:email[:name]` per line, the fallback
when no `users_run` is given). Reused from production: the secret `RELEASE_PASSWORD` and the
variables `RELEASE_EMAIL` and `SUPABASE_ANON_KEY`. Both workflows read `RELEASE_EMAIL` as a secret
first, else as the variable, and mask it in their first step: GitHub masks no variable, and the
logs are public. The mask step's own header still lists a variable's value, so keep the email as
a secret.

What the workflow makes (`staging.yml`, step "Database logins"; each value masked with
`::add-mask::` before any use):

- The passwords of `core_migrator` and `core_server`: HMAC-SHA256 under `STAGING_DB_PASSWORD`
  of the labels `brandbase-staging/core_migrator` and `brandbase-staging/core_server` (openssl,
  64 hex characters). Every run gives the same ones. A new database password gives new ones:
  run `setup` again, then `deploy`.
- The pooler URLs (IPv4, for the runner): `postgres.<ref>`, `core_migrator.<ref>` and
  `core_server.<ref>` on the session pooler, port 5432, `sslmode=verify-full` with Supabase's
  root. The pooler host is `STAGING_POOLER_HOST` when set; else the step tries
  `aws-1-ap-southeast-1.pooler.supabase.com`, then `aws-0-ap-southeast-1.pooler.supabase.com`
  (production's), and keeps the one where `postgres.<ref>` signs in. Supabase puts a project on
  one of the two (not checked for this branch).
- The app's `DATABASE_URL`: `core_server` on `db.<ref>.supabase.co:5432` (IPv6), with
  `/etc/supabase-ca.crt`. `setup` stages it on the app.
- `FILES_SECRET` and `AGENT_SECRET` on the app: random, staged by `setup` or `deploy` only when
  the app does not hold them, so a run never replaces one.

Values go to Fly through `flyctl secrets import --stage` on stdin rather than `fly secrets set
--stage NAME=value`: the same staged result, with no value in a command line.

Plain settings in `fly.staging.toml` `[env]`: `CORE_ENVIRONMENT=staging`,
`AUTH_PROVIDER=supabase`, `SUPABASE_URL` (the branch's own), `SUPABASE_JWKS_URL`,
`SUPABASE_JWT_ISSUER` (production's public addresses), `FILES_PROVIDER=supabase`, `FILES_BUCKET`, `SUPABASE_SERVICE_KEY` (a
placeholder), `PUBLIC_URL`, `CORS_ALLOWED_ORIGINS` (comma-separated:
`https://staging.brandbase.missionsystems.ai,https://brandbase-staging.vercel.app`),
`REVIEWS_DEMO=on`, `REVIEWS_AS=staging-reviews`, `REVIEWS_DAILY_USD=1`. `SUPABASE_URL` is the
staging branch's own address (files only); `SUPABASE_JWKS_URL` and `SUPABASE_JWT_ISSUER` are
production's (sign-in). Vercel, branch `staging`, as branch-scoped variables:
`NEXT_PUBLIC_CORE_URL=https://brandfactory-staging.fly.dev`, `NEXT_PUBLIC_STAGING=1`, and the
preview-wide `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` (production's public
settings). The `staging` branch is main itself: all staging behaviour lives in main behind
`NEXT_PUBLIC_STAGING`.

### Runs, in order

0. Merge this branch to `main`. GitHub offers a manual run only of a workflow on the default
   branch, and the Production workflow checks out `main`, where `export-users.ts` must be.
1. The Fly app `brandfactory-staging` and the Supabase branch `xndgmqtyektqvnaxfpky` of the
   production project exist. The owner sets the four values above in the dashboards.
2. Production workflow, task `export-users`. Note its run id.
3. Staging workflow, task `setup`, run from `main` (the workflow stops on any other ref).
4. Staging workflow, task `release` (version empty: the manifest's).
5. Staging workflow, task `seed`, with `users_run` = the run id of step 2.
6. Staging workflow, task `deploy`.
7. Delete the `production-users` artifact from step 2's run.
8. Check in the browser: sign in on https://staging.brandbase.missionsystems.ai, edit a brand's voice,
   open the Inbox's reviews and see a draft, press Post reply and read "Staging does not post to
   Google."

A later release: `release` with the new version, then `deploy`. A new person: `export-users`
again, then `seed` with its run id (only the missing rows are added).

## Review fixes (`fix/staging-review`, 2.93.1)

1. **Production accounts.** Staging signs in with production's Supabase Auth. With
   `NEXT_PUBLIC_STAGING=1`, `needsPassword()` is false, `setPassword` and `saveName` refuse with
   `STAGING` and send nothing, and the profile page shows the name and email to read with one
   line to change them on https://branding.missionsystems.ai (no name or password form).
2. **`fly.staging.toml`.** `CORS_ALLOWED_ORIGINS` names both staging web addresses
   (`env.ts` splits on `,` and trims). `SUPABASE_URL` (files only) is the staging branch's address,
   so no key on the app can reach production's Storage; `disk`, the core's other provider, is
   refused on a remote database. The comments say "a branch of the production project" and warn
   never to merge it into production.
3. **Workflows.** `staging.yml` stops unless `github.ref` is `refs/heads/main`, and its `deploy`
   refuses a files address that names production. Both workflows mask `RELEASE_EMAIL` in their
   first step and again in each step that reads it, and read it as a secret first. A branch can
   still edit its own copy of a workflow; a GitHub environment limited to `main` is the rule no
   branch can change.
4. **`next.config.ts`.** No change: `images.unoptimized` follows `NEXT_PUBLIC_CORE_URL`, which the
   `staging` branch sets.

## The brand copy (`feat/staging-prod-brands`, 2.95.0)

Staging shows production's brands and their setup, so the team can try the review drafts on the
real brand kits and the templates of the Google Doc "Brand Autoreply Templates". It follows the
people's copy (`export-users`) step for step: a read-only production task, a sealed artifact kept
one day, counts only in the public log, and the staging `seed` that opens it.

### What is copied

`packs/brandbase/demo/staging-brands.ts`, `EXPORTED`, names every table and column. The export
reads nothing else.

| Table | Columns |
| --- | --- |
| `organizations` | `id`, `name`, `created_at` |
| `org_members` | `user_id`, `org_id`, `role`, `created_at` |
| `brands` | `id`, `org_id`, `name`, `handle`, `line`, `position`, `timezone`, `locations`, `collaborators`, `created_at` |
| `brand_kits` | `brand_id`, `org_id`, `voice`, `colours`, `logo`, `logos`, `review_guide`, `version`, `updated_at` |
| `voice_versions` | `brand_id`, `n`, `by`, `note`, `voice`, `created_at` |
| `review_guide_versions` | `brand_id`, `n`, `by`, `note`, `guide`, `created_at` |
| `reviews` | `brand_id`, `review_id`, `location`, `stars`, `author`, `anonymous`, `text`, `created_at`, `updated_at`, `reply_text`, `reply_at`, `reply_state` |
| `review_drafts` | `brand_id`, `review_id`, `n`, `text`, `template`, `free`, `made_by`, `created_at` |

Left out: the columns `brands.linked` (live links), `brands.tiktok_defaults`, `reviews.synced_at`
and `review_drafts.cost_usd` (a spend); and the whole tables `accounts` (sealed tokens, every
sign-in: Google, Meta, TikTok, Pinterest, Make), `connections`, `make_orgs`, `calendar_feeds`,
`gcal_calendars`, `gcal_events`, `event_feeds`, `event_orgs`, `posts`, `post_jobs`, `post_sends`,
`post_readings`, `ideas`, `media`, `brand_files`, the inbox, capture and moodboard tables, the
influencer tables, `users` (the people come from `export-users`), `review_replies`,
`review_syncs` and `review_spend`. The schema has no font column: the kit has no fonts to copy.

**How it reads.** The database login cannot pass the row rules, so `productionBrands` reads as
`productionPeople` does: for each person principal, with their claims and the runtime role, in a
transaction that is rolled back. An active person sees the brands of their companies and their own
places in them; the views are joined. A brand that no active person reaches is not copied.

**Logos.** A kit's logos are addresses. An uploaded logo is production's stable file address,
`https://brandfactory.fly.dev/files/<signature>/brandbase/<uuid>.<ext>`: production's core checks
its own signature and sends the browser on to a short-lived URL in production's Storage. Staging's
core cannot sign or serve that file, and staging's Storage has no copy. The copy keeps every
address as it is, so the staging page shows the logo, which the browser reads from production's
core. No file is copied, and staging never writes to production's files. A path such as
`/brands/x.png` stays a path on the staging web, which has the same files.

**The Google Doc's templates.** Migration 0037 loaded the doc into production's brands, so they
come over in `brand_kits.review_guide` and `review_guide_versions`, word for word with their
outlet emails. A production brand with no guide takes the repository's copy of the doc
(`packages/web-next/src/data/review-guides.ts`, `REVIEW_GUIDES`) by its id, else by its name in
the id's form ("Casa Vostra" is `casa-vostra`), as version 1 by "Brand Autoreply Templates".

### What the staging seed does with it

`staging.ts` with `SEED_BRANDS_FILE` (CORE_ENVIRONMENT=staging only; the other guards stay), in
one transaction, after the people:

1. Clears a demo brand whose id production also has (casa-vostra, temper, carlitos): its
   creators' engagements, then the brand with every row tied to it (posts, ideas, shoots,
   comments, connections, live links), then any row left with its id. Then upserts the
   companies, the brands (a new brand has no live link) and their kits by id. A brand with no
   kit gets a blank one.
2. Makes each brand's voice versions and guide versions production's; a demo version goes.
3. Makes a brand's reviews production's when production has any, with their drafts.
4. Gives each person staging has (from `users_run`) their production places, and the drafts'
   ledger person (`REVIEWS_AS`) a place in each company. Anyone else in those companies leaves.
5. Removes the demo company's brands that production does not have, with all their demo data.
6. Gives each production brand a staging-only Google account: tokens `staging-demo-no-tokens`,
   `connected_by` `staging-seed`. A brand with real reviews links production's location of its
   latest review, so its reviews show; Post reply still says "Staging does not post to Google."
   (409 `STAGING`), as the server runs with `REVIEWS_DEMO=on`. A brand with no reviews links a
   made-up location and gets demo reviews: its own demo list, else every demo review that names
   no demo brand, with no reply.
7. Names each location for an outlet of the brand's guide: "Casa Vostra Raffles City (staging)".
   The drafter's `emailFor` then finds the outlet's email by name (or by the location id that the
   guide ties to an outlet). Before, the title was "<Brand> (staging)" and the outlet's email was
   dropped for the default.

A second run adds and changes nothing (`staging-brands.test.ts`).

Guards: before any download the `seed` checks that `users_run` and `brands_run` are digits and
name a successful hand-started run of this repository's Production workflow on `main` whose one
job is `export-users` or `export-brands`. Each export is sealed under keys of its own kind
(`users-crypt.sh … users|brands`), so one file cannot open as the other. On an error, the
scripts print only the code, table, column and constraint (`safe-exit.ts`), never a row. A later `seed` with no
`brands_run` (a new person only) links and fills the demo company's brands only, so it leaves
production's brands as the copy made them.

### Runs, in order

1. Merge to `main` (both workflows run from `main`).
2. Production workflow, task `export-users`. Note its run id.
3. Production workflow, task `export-brands`. Note its run id.
4. Staging workflow, task `seed`, with `users_run` = step 2's id and `brands_run` = step 3's id.
5. Delete the `production-users` and `production-brands` artifacts of steps 2 and 3.
6. Check in the browser: the brand switcher on https://staging.brandbase.missionsystems.ai lists
   production's brands; a brand's page shows its logos and its review templates; a review's
   draft follows a template with the outlet's email; Post reply says "Staging does not post to
   Google."

```bash
gh api -X POST repos/missiongroupsystems/brandfactory/actions/workflows/production.yml/dispatches \
  -f ref=main -f 'inputs[task]=export-users'
gh api -X POST repos/missiongroupsystems/brandfactory/actions/workflows/production.yml/dispatches \
  -f ref=main -f 'inputs[task]=export-brands'
# The two run ids, newest first:
gh api 'repos/missiongroupsystems/brandfactory/actions/workflows/production.yml/runs?per_page=2' \
  --jq '.workflow_runs[] | [.id, .display_title, .conclusion] | @tsv'
gh api -X POST repos/missiongroupsystems/brandfactory/actions/workflows/staging.yml/dispatches \
  -f ref=main -f 'inputs[task]=seed' -f 'inputs[users_run]=<id>' -f 'inputs[brands_run]=<id>'
```
