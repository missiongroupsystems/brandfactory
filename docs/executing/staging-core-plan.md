# Staging core: proposal and plan

Branch `feat/staging-core`. Changelog 2.93.0.

## Proposal

The staging web app (https://brandbase-staging.vercel.app, Vercel branch `staging`) needs a core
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
   `reviewDrafts: true` when an OpenRouter key is set and `gbp: false`. The server refuses to
   start with `REVIEWS_DEMO=on` and `CORE_ENVIRONMENT=production`, or with `GOOGLE_CLIENT_ID` set.
2. **Post reply refuses** on staging (409 `STAGING`, "Staging does not post to Google."). It
   is safer and simpler than a reply marked posted locally: nothing is claimed or written, no
   code path that sends to Google is reached, and the person reads why.
3. **Staging seed** (`packs/brandbase/demo/staging.ts`, logic in `staging-seed.ts`): one fake
   `google` account per demo brand with its own location (digits, `9100000000000000001` up),
   the demo's reviews (`packages/web-next/src/data/reviews.ts`) as rows on that location (ages
   counted back from the seed's time; a posted review keeps its reply; no drafts, so the model
   writes them), the people from `SEED_MEMBERS`, and the drafts' ledger person `staging-reviews`
   (`REVIEWS_AS`), a member of `demo` with every move. Every step is idempotent. `seed.ts` gets
   `SEED_ONCE=on`, which leaves a seeded database as it is.
4. **People from production** (`export-users`, a read-only task of the Production workflow):
   the row rules show a person only their own `users` row, and the CLI's login cannot pass them.
   So for each person principal the task reads that person's own row as a call does (their
   claims, then the runtime role) in a transaction that is rolled back. It writes
   `uuid:email:name` lines to a file, uploads it as the artifact `production-users` kept for one
   day, and prints a count only. The staging `seed` task downloads it by run id. **Not verified
   on production:** it needs the CLI's login (`core_login`) to be a member of `pack_runtime`. If
   the task fails with a permission error, use the manual fallback: the secret `SEED_MEMBERS`
   with `uuid:email[:name]` entries, one per line, and no `users_run`.
5. **The database** is a Supabase project of its own, "BrandBase Staging" (ap-southeast-1),
   used as Postgres only; sign-in stays on production's Passport project. It works as
   production's: the app reaches `core_server` on the direct host over IPv6 with
   `sslmode=verify-full` and Supabase's root (`/etc/supabase-ca.crt`, the `[[files]]` entry); the
   workflow reaches each login on the session pooler (IPv4) with the same root on the runner. No
   proxy. `setup` runs `core migrate`, `core setup-login core_server` and `core setup-migrator
   core_migrator` as production did, with the passwords taken from their URL secrets, checks the
   server's login (`core check-login`) and stages the app's `DATABASE_URL`. The core's migrations
   install without a superuser (`0010` skips what only a superuser may do). The CLI's login is
   the project's `postgres`: the seed writes past the row rules, which needs `BYPASSRLS`, and
   Supabase's `postgres` has it (believed, not verified on this project).
6. **Files**: `FILES_PROVIDER=supabase` with a placeholder service key and bucket: an upload
   fails, and nothing else does. Staging holds no key to production's Storage.

### Risks

- The artifact holds people's emails for up to a day, readable by anyone who can read the
  repository's workflow runs. Delete it from the run's page once staging is seeded.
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

Fly app secrets (`fly secrets set -a brandfactory-staging`):

| Name | How the value is made |
| --- | --- |
| `DATABASE_URL` | staged by the `setup` task: the value of `STAGING_SERVER_DATABASE_URL` |
| `FILES_SECRET` | `openssl rand -base64 32` |
| `AGENT_SECRET` | `openssl rand -base64 32` |
| `REVIEWS_OPENROUTER_API_KEY` | a new OpenRouter key with a credit limit, staging only |

Plain settings in `fly.staging.toml` `[env]`: `CORE_ENVIRONMENT=staging`,
`AUTH_PROVIDER=supabase`, `SUPABASE_URL`, `SUPABASE_JWKS_URL`, `SUPABASE_JWT_ISSUER` (production's
public addresses), `FILES_PROVIDER=supabase`, `FILES_BUCKET`, `SUPABASE_SERVICE_KEY` (a
placeholder), `PUBLIC_URL`, `CORS_ALLOWED_ORIGINS`, `REVIEWS_DEMO=on`,
`REVIEWS_AS=staging-reviews`, `REVIEWS_DAILY_USD=1`.

GitHub secrets for `staging.yml`:

| Name | How the value is made |
| --- | --- |
| `STAGING_DATABASE_URL` | the `postgres` login on the session pooler: `postgres://postgres.<ref>:<db password>@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres` |
| `STAGING_MIGRATOR_DATABASE_URL` | `postgres://core_migrator.<ref>:<pw>@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres`, `<pw>` from `openssl rand -hex 24` |
| `STAGING_SERVER_DATABASE_URL` | `postgres://core_server:<pw>@db.<ref>.supabase.co:5432/postgres?sslmode=verify-full&sslrootcert=/etc/supabase-ca.crt`, `<pw>` from `openssl rand -hex 24` (the app's `DATABASE_URL`) |
| `FLY_STAGING_API_TOKEN` | `fly tokens create deploy -a brandfactory-staging` |
| `RELEASE_PASSWORD` | exists (production's) |
| `SEED_MEMBERS` | optional fallback: `uuid:email[:name]` per line |

GitHub variables: `RELEASE_EMAIL`, `SUPABASE_ANON_KEY` (exist). Vercel, branch `staging`:
`NEXT_PUBLIC_CORE_URL=https://brandfactory-staging.fly.dev`, with the same public Supabase
settings as production.

### Runs, in order

0. Merge this branch to `main`. GitHub offers a manual run only of a workflow on the default
   branch, and the Production workflow checks out `main`, where `export-users.ts` must be.
1. Owner or orchestrator: `fly apps create brandfactory-staging`; the Supabase project
   "BrandBase Staging"; the Fly secrets (but `DATABASE_URL`) and GitHub secrets above. The
   workflow sets `sslmode` and `sslrootcert` on the pooler URLs itself.
2. Production workflow, task `export-users`. Note its run id.
3. Staging workflow, task `setup`.
4. Staging workflow, task `release` (version empty: the manifest's).
5. Staging workflow, task `seed`, with `users_run` = the run id of step 2.
6. Staging workflow, task `deploy`.
7. Delete the `production-users` artifact from step 2's run.
8. Check in the browser: sign in on https://brandbase-staging.vercel.app, edit a brand's voice,
   open the Inbox's reviews and see a draft, press Post reply and read "Staging does not post to
   Google."

A later release: `release` with the new version, then `deploy`. A new person: `export-users`
again, then `seed` with its run id (only the missing rows are added).
