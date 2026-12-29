# @brandfactory/connect

Connects a brand's social accounts (Meta Pages with their Instagram business accounts,
Pinterest, TikTok) to that brand, and only to that brand. It runs the OAuth flows, stores the
tokens encrypted, refreshes them, and handles the platforms' removal and deletion callbacks.
It does not publish anything.

The research behind it (flows, scopes, token lifetimes, review requirements) is in
`docs/executing/brandbase-accounts-integration.md`, the brief of 7 Oct 2026. The facts
this package depends on are repeated below, so this file stands on its own.

## What runs: `src/brandbase/`

The server deployed to Fly is `src/brandbase/host.ts`: the core (`packages/core`) with this
package's account routes added. Everything else in `src/` is the earlier standalone service
described below; it is not deployed.

- **Accounts** are rows of the pack's `brandbase.accounts`, read and written only through the
  pack's internal moves (`account.link`, `account.read`, `account.retoken`, `account.board`,
  `account.forget`), run as the signed-in person. The pack's row rules decide which brands they
  reach; a screen or an agent cannot call these moves. Pinterest and TikTok sign in; Meta does not
  yet. TikTok uploads drafts and reads the account's own public videos (`user.info.basic`,
  `video.upload`, `video.list`): a planned video goes to the brand's TikTok inbox as a draft
  (`post.tiktok_start`, `post.tiktok_done`, `post.tiktok_read`), and the Feed shows the videos,
  read live and never stored.
- **Routes** (on the core's address, called by the web app with the person's session):
  `GET /platforms` (no sign-in: which platforms have an app set up),
  `POST /brands/:brand/pinterest/connect`, `POST /pinterest/callback`,
  `GET|PUT|DELETE /brands/:brand/pinterest`, `GET /brands/:brand/pinterest/pins`,
  `POST /brands/:brand/tiktok/connect`, `POST /tiktok/callback`, `DELETE /brands/:brand/tiktok`,
  `POST|GET /brands/:brand/posts/:post/tiktok` (send to the inbox, and how the send stands),
  `GET /brands/:brand/tiktok/videos` (the account's newest 20 public videos with their counts).
  `POST /brands/:brand/inbox/:id/meta-reply` and `meta-hide` (answer a comment or a DM that came
  through Meta, hide a comment), `GET /brands/:brand/meta/:platform/posts` (the Feed's newest
  posts and counts, read live), `POST /brands/:brand/meta/connect`, `POST /meta/callback` (the person's Pages and a sealed
  choice), `POST /meta/select` (links the Page and its Instagram account, turns the Page's
  webhooks on), `DELETE /brands/:brand/meta`,
  `GET /brands/:brand/meta/pictures` (the two accounts' profile pictures, read live),
  `GET|POST /webhooks/meta` (Meta's webhook: the check when it is saved, and the signed
  deliveries; no person's session).
- **Environment** (`src/brandbase/env.ts`): `TOKEN_ENCRYPTION_KEY`, and `PINTEREST_APP_ID`,
  `PINTEREST_APP_SECRET`, `PINTEREST_REDIRECT_URL`, all three or none. The redirect is the web
  app's `/connect/pinterest` page. `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET`,
  `TIKTOK_REDIRECT_URL` (the web app's `/connect/tiktok`), all three or none. `META_WEBHOOK_VERIFY_TOKEN`
  turns the Meta webhook on: alone, it answers Meta's check and refuses deliveries; with
  `META_APP_SECRET` it takes deliveries whose `X-Hub-Signature-256` holds. `META_WEBHOOK_AS` names
  the principal that keeps the comments and DMs (an agent of an owner of a company on the
  operator's list, with `inbox.meta_receive`); without it they are only counted. `META_APP_ID`,
  `META_APP_SECRET`, `META_CONFIG_ID` (the Facebook Login for Business configuration) and
  `META_REDIRECT_URL` (the web app's `/connect/meta`), all four or none, turn on Facebook's
  sign-in for each brand's Page and Instagram account. `META_CAPTURE_BRAND` names the brand whose
  Instagram account, linked through Meta, is the capture account (`meta-capture.ts`; capture is off
  without it). `META_CAPTURE_SENDERS` (optional, comma-separated Instagram usernames) captures only
  those senders. `META_POLL_DMS=off` stops the DM read every 30 seconds (`meta-poll.ts`), which stands in
  while Meta sends no webhooks. `TAGS_OPENROUTER_API_KEY` turns on the creator tags job
  (`creator-tags.ts`): every five minutes it tags up to five creators with an OpenRouter model,
  as `TAGS_AS` (else `META_WEBHOOK_AS`); off without the key. `TAGS_DAILY_USD` (default 1) caps the
  spend per UTC day, `TAGS_MODEL` (default `deepseek/deepseek-v4.1-flash`) and `TAGS_PROVIDERS`
  pick the model and its hosts. The insights job (`insights-job.ts`) reads each linked Instagram
  account's stories, posts and day every 20 minutes for the Insights page, as `INSIGHTS_AS` (else
  `META_WEBHOOK_AS`); `INSIGHTS_JOB=off` stops it. `pnpm -F @brandfactory/connect serve` starts it with the core's
  own variables too.

## The brand rule

- A connection belongs to one brand. `UNIQUE(platform, external_account_id)` is in the schema,
  so the database itself refuses a second brand, whatever code path writes.
- An account that another brand already holds is refused with `409 account_taken`. It is never
  moved. The message does not say which brand holds it.
- Every brand-facing store method takes the brand id and touches only that brand's rows.
- Each token is encrypted with AES-256-GCM and bound to its row (brand, platform, account). A
  ciphertext copied into another brand's row does not decrypt.
- Only the platform webhooks act across brands. They name a platform user, not a brand, and
  they return only a count.

## Stack

Hono on Node, because the service is a handful of JSON routes and two bare HTML forms. Next.js
would add React and a build for nothing, and Hono's `app.request()` lets the tests run every
route without a server. The monorepo's server uses Hono already.

Storage is PGlite: real Postgres compiled to WebAssembly, in process, persisted to a folder.
It needs no database server and no native build. pnpm 10 blocks build scripts unless the
workspace root allows them, which rules out `better-sqlite3`, and `node:sqlite` is not in Node 20. The UNIQUE rule and the guarded upsert are plain Postgres, so `pglite-store.ts` ports to the
monorepo database unchanged.

## Run it

This package lives at `packages/connect` and imports no other workspace package. The root
`vitest.workspace.ts` already lists it.

1. Copy `.env.example` to `packages/connect/.env` and fill it in. For the key, run
   `openssl rand -base64 32`.
2. Run `pnpm -F @brandfactory/connect dev`, then open <http://localhost:3010>.

The root `typecheck`, `lint`, `format:check` and `test` cover the package with no other change.
The root `.gitignore` already ignores `.env` and `.data/`, where the database is kept.

## Routes

| Route                                     | Purpose                                                                            |
| ----------------------------------------- | ---------------------------------------------------------------------------------- |
| `GET /`                                   | Bare test page: connect links for three demo brands                                |
| `GET /brands/:brandId/connect/:platform`  | Sets a nonce cookie and redirects to the platform                                  |
| `GET /callback/:platform`                 | Checks the state and exchanges the code. Meta shows a Page picker; the others save |
| `POST /callback/:platform/select`         | Saves the Pages picked on the Meta picker                                          |
| `GET /brands/:brandId/connections`        | Lists a brand's connections, without tokens                                        |
| `DELETE /brands/:brandId/connections/:id` | Revokes where possible, then deletes                                               |
| `POST /webhooks/meta/deauthorize`         | Marks that person's Meta connections `needs_reauth`                                |
| `POST /webhooks/meta/data-deletion`       | Deletes them and returns `{ url, confirmation_code }`                              |
| `GET /meta/deletion-status`               | The status page that `url` points to                                               |
| `POST /webhooks/tiktok`                   | Checks `TikTok-Signature`; `authorization.removed` marks `needs_reauth`            |

The state is sealed with AES-256-GCM, so its contents (brand, user, PKCE verifier) cannot be
read or edited. It expires after 10 minutes and is valid only on its own platform's callback.
It is also bound to the nonce cookie of the browser that started the flow. Without that binding,
a person could send their own connect link to someone else and attach that person's account to
their own brand.

`authorize(request, brandId)` decides who may act for a brand, and its user id is stored as
`connected_by`. `main.ts` passes a development stub that allows everyone. It refuses to start
when `NODE_ENV=production`. The host app's session and brand-grant check must replace it.

## Environment

See `.env.example`. The server stops at startup and names every missing variable.

| Variable                                           | Required | Notes                                                            |
| -------------------------------------------------- | -------- | ---------------------------------------------------------------- |
| `PUBLIC_BASE_URL`                                  | yes      | Redirect URIs are `${PUBLIC_BASE_URL}/callback/{platform}`       |
| `TOKEN_ENCRYPTION_KEY`                             | yes      | 32 bytes, base64. Changing it makes all stored tokens unreadable |
| `META_APP_ID`, `META_APP_SECRET`, `META_CONFIG_ID` | yes      | Config id of the Login for Business configuration                |
| `PINTEREST_APP_ID`, `PINTEREST_APP_SECRET`         | yes      |                                                                  |
| `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET`        | yes      | The secret also checks webhook signatures                        |
| `PORT`                                             | no       | Default 3010                                                     |
| `DATABASE_PATH`                                    | no       | Default `.data/connect`                                          |

## Platform app setup

Replace `https://connect.example.com` with `PUBLIC_BASE_URL`.

**Meta** (developers.facebook.com, Business type app):

1. Add **Facebook Login for Business**.
2. Create a configuration with a **User access token** and these permissions:
   `pages_show_list`, `pages_read_engagement`, `instagram_basic`, `instagram_content_publish`,
   `instagram_manage_comments`, `instagram_manage_insights`, `pages_manage_posts`,
   `pages_manage_engagement`, `pages_read_user_engagement`, and `ads_read`
   when the Page role comes through Business Manager.
3. Put its id in `META_CONFIG_ID`. The dialog sends `config_id` and no `scope`.
4. Under Valid OAuth Redirect URIs, add `https://connect.example.com/callback/meta`.
5. Set the deauthorize callback to `/webhooks/meta/deauthorize`.
6. Set the data deletion request URL to `/webhooks/meta/data-deletion`.

The service uses Graph API `v26.0`.

**Meta for brand base** (the core's host, `src/brandbase`; app "Mission Brandbase"):

1. A Facebook Login for Business configuration with a **User access token** and these
   permissions: `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`,
   `pages_manage_metadata` (turns a Page's webhooks on), `business_management`,
   `instagram_basic`, `instagram_content_publish`, `instagram_manage_comments`,
   `instagram_manage_messages`, `instagram_manage_insights`, `pages_messaging`,
   `pages_manage_engagement`, `pages_read_user_content`; and `ads_management`
   with `ads_read` when a Page role comes through a business portfolio. Meta has no
   `pages_read_user_engagement`.
2. Valid OAuth Redirect URI: the web app's `/connect/meta`.
3. Webhooks: `https://brandfactory.fly.dev/webhooks/meta` with `META_WEBHOOK_VERIFY_TOKEN`; Page
   fields `messages` and `feed`, Instagram fields `messages` and `comments`.
4. Data deletion: the instructions URL `https://branding.missionsystems.ai/privacy#facebook-and-instagram`.
   The `/webhooks/meta/deauthorize` and `/data-deletion` routes above are this standalone
   service's, not brand base's.

**Pinterest** (developers.pinterest.com, My apps, Trial access):

1. Add the redirect URI `https://connect.example.com/callback/pinterest`.
2. The service asks for the scopes `boards:read`, `pins:read`, `pins:write` and
   `user_accounts:read`.

**TikTok** (developers.tiktok.com, web app):

1. Add Login Kit, the Content Posting API and the Display API.
2. Add the redirect URI `https://connect.example.com/callback/tiktok`. It must be https, so use
   a tunnel for local tests.
3. The service asks for the scopes `user.info.basic`, `video.list` and `video.upload`.
4. Set the webhook URL to `/webhooks/tiktok`.

## Per-platform behaviour

|                      | Meta                                        | Pinterest                              | TikTok                                                  |
| -------------------- | ------------------------------------------- | -------------------------------------- | ------------------------------------------------------- |
| One connection per   | selected Page (with IG business account id) | account                                | account                                                 |
| Access token         | Page token, no expiry                       | 30 days                                | 2 hours                                                 |
| Refresh              | Health check; error 190 sets `needs_reauth` | Refresh token, 60 days, renewed on use | Refresh token, 180 days, rotates: the new one is stored |
| Revoke on disconnect | No                                          | No                                     | Yes, then delete                                        |
| PKCE                 | No                                          | No                                     | No (mobile and desktop only)                            |

Meta has no revoke because Meta can revoke only a person's whole grant
(`DELETE /{user-id}/permissions`). That would also cut every other brand's Page that the same
staff member connected. Pinterest's revoke endpoint accepts only system-user tokens. When a
revoke fails, the row is deleted anyway, and the response says `revoked: false`. The person
asked to disconnect, and once our only copy of the token is gone, nothing can use the grant.

The PKCE path (`provider.pkce`) works and has a test, but no current platform's web flow uses
it. YouTube (Google) will.

`refreshConnection(store, providers, brandId, id)` refreshes one connection. A scheduler must
call it daily for TikTok and Pinterest connections. That job is not part of this package.

To add YouTube or LinkedIn, add the platform to `PLATFORMS` in `src/platforms.ts`, write a
`Provider` in `src/providers/`, and add it to `createProviders`.

## Tests

`pnpm -F @brandfactory/connect test` runs the tests. A fake `fetch` stands in for every
platform, and any request it was not told to expect fails the test, so the tests never reach
the network.

## Not done

- Publishing, the publish job queue and the daily refresh scheduler.
- Meta App Review, Business Verification and Advanced Access. Until then, only people with a
  role on the Meta app can connect.
- Pinterest Standard access. Until then, Trial pins are visible only to their creator.
- The TikTok app review and the Direct Post audit. Unaudited, `video.upload` sends drafts only.
- A real `authorize` check, and a return redirect to the host app after a connect.
- Paging past 100 Pages in `/me/accounts`.
- Key rotation for `TOKEN_ENCRYPTION_KEY`.
- A test against a real platform. Nothing here has run against Meta, Pinterest or TikTok.
