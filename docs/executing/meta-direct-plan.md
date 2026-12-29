# Plan: brand base's own Meta app (Facebook and Instagram)

## Why

Dani (Owner) set up the Meta app "Mission Brandbase": Facebook Login for Business, Page and
Instagram content, messaging and insights. With it, brand base posts to a brand's Facebook Page and
Instagram account itself, Stories included (Make cannot post Stories), and reads comments, DMs and
counts. Make stays the path for an account linked through Make, and the whole path when `META_*` is
not set.

## Data shape

- **Accounts.** `brandbase.accounts` keeps one row per brand and platform, as now. Linked through
  Meta: the `facebook` row is the Page (`account_id` = Page id, `username` = Page name) and the
  `instagram` row is the Page's Instagram business account (`account_id` = IG user id, `username` =
  IG username). Each row's `tokens` is the Page token, sealed to that row (`bound(platform, brand,
  account)`). `details` = `{ "via": "meta", "pageId": … }`. A Page token read with a long-lived user
  token does not expire. No new table for accounts.
- **Payload.** `post.publish_job` adds `via` (`meta` or `make`, from the account's details).
  Graph takes no idempotency key, so there is no `since`: the core uses a person's yes once.
- **Incoming.** Comments and DMs from webhooks go into `brandbase.inbox_messages` (exists), with the
  platform's id as a unique key per brand, so Meta's retries store each event once.

## Routes (packages/connect/src/brandbase)

| Route | Who | Does |
| --- | --- | --- |
| `GET /webhooks/meta` | Meta | Answers `hub.challenge` when `hub.verify_token` matches |
| `POST /webhooks/meta` | Meta | Checks `X-Hub-Signature-256` (HMAC-SHA256 of the raw body, app secret), stores events, 200 |
| `POST /brands/:brand/meta/connect` | owner or admin | The Facebook Login for Business URL (`config_id`) |
| `POST /meta/callback` | the same person | Code → long-lived user token → `/me/accounts`; a sealed choice of Pages |
| `POST /meta/select` | the same person | Links the picked Page and its Instagram account, subscribes the Page to webhooks |
| `DELETE /brands/:brand/meta` | owner or admin | Unsubscribes the Page, forgets both rows |
| `GET /brands/:brand/meta/pictures` | member | The two accounts' profile pictures, read live |
| `POST /brands/:brand/inbox/:id/meta-reply` | member | Replies to a DM (24 h window) or a comment; hides a comment |
| `GET /brands/:brand/meta/insights` | member | Post and account counts, read live |

## Security

- Every account move runs as the person (pack walls). Linking and forgetting Meta accounts keeps
  `account.make_managed`: owners and admins of a company on the operator's list only.
- The OAuth state and the Page choice are sealed (AES-256-GCM, 10 minutes) and name the person who
  started. A Page token reaches the browser only inside the sealed choice.
- Webhook bodies are refused without a valid signature (constant-time compare over the raw bytes).
  The verify token is compared in constant time too.
- Webhook writes run as one principal the settings name (`META_WEBHOOK_AS`, as Make's read-back
  does): the pack's walls still apply to it.
- Secrets live only in Fly's secrets and the Keychain; no test calls Meta.

## Failure semantics (posting)

As `make.ts`: `NotSent` when nothing went out (a refusal Meta stated before publishing, a check on
our side); `MayHavePosted` once the publish call left and its answer was lost. A job is never marked
live that did not post. Graph has no idempotency key: the core uses a person's yes once, so the core
never sends one job twice under one yes; a person's retry is a new yes and posts again.

## Meta's rules that shape the design

Read 3 Nov 2026. Each rule names the page, its date and the words that bind us.

| Rule | Source | What we do |
| --- | --- | --- |
| A privacy policy that says what we process and "how Users may request deletion of that data" | Platform Terms §4.b, developers.facebook.com/terms, 3 Feb 2026 | Privacy page, section "Facebook and Instagram" (`/privacy#facebook-and-instagram`), shipped with phase 3; each later phase adds what it processes |
| "Update or delete Platform Data promptly after receiving a request … and give Users an easily accessible and clearly marked way to ask" | Platform Terms §3.d.i.1 | Disconnect on Connections forgets the Page, the Instagram account and the token at once; the Privacy section says so |
| "Developers need to specify either a data deletion callback instruction URL or a callback URL" | Data Deletion Request Callback, developers.facebook.com/docs/development/create-an-app/app-dashboard/data-deletion-callback, 7 Nov 2025 | Instructions URL: `https://branding.missionsystems.ai/privacy#facebook-and-instagram`. A callback would get an app-scoped Facebook user id, which we do not keep; not built |
| User tokens are for "actions in real time, based on input from the user"; system user tokens for "programmatic, automated actions … without having to rely on input from an app user" | Facebook Login for Business, 15 Oct 2026 | User token: every post is a person's yes, given for that post; the scheduler only times it. Revisit before App Review if Meta reads scheduled posts as automated |
| "If the app user was granted a role on the Page … via the Business Manager, your app will also need: `ads_management`, `ads_read`" | Instagram Content Publishing, 20 Oct 2026 | Dani adds both to the configuration if a brand's Page is reached through a business portfolio role |
| Tech Provider: an App "whose primary purpose is to enable Users … to access and use Platform"; data only "at the direction of your Client" | Platform Terms §5.b | Each brand's accounts and messages are behind the pack's brand walls; one brand's data is never used for another |
| "We recommend that your app also enforce the publishing rate limit" | Instagram Content Publishing, 20 Oct 2026 | Not enforced: Meta's own refusal is shown in its words. Read `content_publishing_limit` later if brands near 100 a day |
| Logos per the Brand Resource Center | Developer Policies §2.4 | The app's Instagram and Facebook marks are to be checked against Meta's brand guide before App Review |
| Instagram media `impressions` "For media created after July 2, 2024, this metric is deprecated"; `views` replaces it | Instagram Media Insights, developers.facebook.com/documentation/instagram-platform/reference/instagram-media/insights, 11 Sep 2026 | The Feed asks for `views` only |
| Page and post insights: "By June 15, 2026, a number of the Page Insights metrics will be deprecated"; `post_impressions` "Deprecated above Graph API v25" | Graph API Insights reference, v26.0 | A Page post shows reactions, comments and shares from the post's own fields, no views |
| "Protect and not transfer, share, or solicit Meta user IDs, access tokens, or app secrets" | Platform Terms §6.a.iv | Page tokens sealed per row (AES-256-GCM), never sent to the browser in the clear, never logged; `appsecret_proof` on each call |
| "Obtain consent from people before publishing content or taking any other action on their behalf" | Developer Policies §1.7, developers.facebook.com/devpolicy, 3 Feb 2026 | A post goes out only with a person's yes (`post.schedule` stores it, the core uses it once); a reply goes only when a person presses Send |
| Standard messaging window: "For most user actions, it lasts 24 hours" | Messenger Platform and IG Messaging API policy, developers.facebook.com/documentation/business-messaging/messenger-platform/policy, 28 Sep 2026 | A DM reply after 24 hours is refused in words; no message tags (phase 4) |
| "Don't prefill any content in messages unless (a) it was created by the person using your App or (b) … by a business whose employees use your App" | Developer Policies, Messenger section 2.d | Replies are what the team writes or picks in the brand's voice; nothing is sent by a machine |
| Instagram: "100 API-published posts within a 24-hour moving period"; "JPEG is the only image format supported" | Instagram Content Publishing, developers.facebook.com/documentation/instagram-platform/content-publishing, 20 Oct 2026 | JPEG only, checked before Meta; Meta's limit refusal is shown in its words |
| Page Reels: "limited to 30 API-published posts within a 24-hour moving period"; 3 to 90 s, 9:16 | Reels Publishing API, developers.facebook.com/documentation/video-api/guides/reels-publishing, 30 Jul 2026 | Meta's refusal is shown in its words; nothing marked live |
| Page stories: photo uploaded unpublished then `photo_stories`; video story up to 60 s | Facebook Stories API, developers.facebook.com/documentation/video-api/page-stories-api, 30 Jul 2026 | As built in `meta-post.ts` |
| Page webhooks need the `pages_manage_metadata` permission and a Page token | Page Subscribed Apps reference, v26.0 | Dani adds the permission; a Page links without it, and says so |
| Instagram webhooks need the app to be Live, Advanced Access for `comments`, and a public account | Set up Instagram Webhooks, developers.facebook.com/documentation/instagram-platform/webhooks/setup, 20 Oct 2026 | App Review before comments reach real brands |
| Advanced Access via App Review to serve businesses we do not own or manage | Facebook Login for Business, developers.facebook.com/documentation/facebook-login/facebook-login-for-business, 15 Oct 2026 | Until then only Pages whose people have a role on the app link (Mission Group's) |

## Phases

1. **Webhook endpoint** (independent): `GET`/`POST /webhooks/meta`, `META_APP_SECRET` and
   `META_WEBHOOK_VERIFY_TOKEN` (both or none). A handler stub logs the events.
2. **Connect**: Facebook Login for Business, Page pick, sealed Page token, disconnect, Connections
   rows for Instagram and Facebook when the server has Meta.
3. **Posting**: the `social` connector posts through Graph when `via` is `meta` (feed, carousel,
   Reels, Stories on both), Make otherwise; the composer sends Stories when Meta is on.
4. **Comments and DMs**: stored from webhooks, shown in the Inbox, replies sent through Graph.
5. **Insights**: post and account counts on the Feed for Meta-linked accounts.

## Release

### Phase 1: the webhook (deploy on its own)

1. Make a verify token: `openssl rand -hex 24 | pbcopy`. Keep it in the Keychain (service
   `meta`, account `webhook-verify-token`).
2. Set it on Fly from the clipboard:
   `fly secrets set -a brandfactory META_WEBHOOK_VERIFY_TOKEN="$(pbpaste)" >/dev/null && echo OK; pbcopy </dev/null`.
3. Deploy the server from this branch (`fly deploy`, the owner's yes first). No pack change.
4. Dani, in the Meta app's Webhooks settings: callback URL
   `https://brandfactory.fly.dev/webhooks/meta`, the same verify token, Verify and save. Page
   fields `messages` and `feed`; Instagram fields `messages` and `comments`.
5. Later, once the app secret is in the Keychain (`meta`/`app-secret`), set `META_APP_SECRET` the
   same way: deliveries are refused (503) until then. Meta sends a failed delivery again, and
   after an hour of failures it unsubscribes the Page (Messenger Platform, Webhooks), so a Page
   connects only once this is set.

### Phases 2 and 3: the sign-in and posting (pack 1.15.0, no migration)

Release these two together: before phase 3, a Page linked by the sign-in is still posted to
through Make, which may hold no connection to it.


1. Dani, in the Meta app: add `pages_manage_metadata` to the configuration. Meta needs it to turn
   a Page's webhooks on (`POST /{page-id}/subscribed_apps`); without it a Page links and posts, and
   the inbox gets nothing from it (the link answers `webhooks: false` and the server logs it).
2. Dani: Facebook Login for Business, Settings, Valid OAuth Redirect URIs:
   `https://branding.missionsystems.ai/connect/meta`. Note the configuration's id. Its access token type must be "User access token": the sign-in reads the person's Pages from `/me/accounts`.
3. Keychain items (service `meta`): `app-id`, `app-secret`, `config-id`. Set each on Fly through
   the clipboard, as in phase 1, with `META_REDIRECT_URL=https://branding.missionsystems.ai/connect/meta`.
   The server stops at start if one of the four is missing, so set them in one `fly secrets set`.
4. Check that no job waits to be sent: the payload gains `via`, so a yes stored before 1.15.0 no
   longer matches and such a job fails with "Waiting for a person to approve this send"
   (`select count(*) from brandbase.post_jobs where status = 'scheduled'`, read only). Ask the
   team to schedule those again after the release, or release when there are none.
5. Pack: `core publish packs/brandbase`, `core test brandbase 1.15.0`, `core migrate brandbase
   1.15.0`, `core promote brandbase 1.15.0` (the state names how each account is linked; the
   payload names `via`). This applies 0024 and 0025 too if 1.14.0 never reached production.
6. `core loadout <uid> brandbase all` for every person (not the agents): Connect calls
   `account.meta_check`, new in 1.15.0, and a person without it sees "account.meta_check is not in
   the loadout" (found on 6 Nov).
7. Deploy the server, then the web app.
8. Connect a test brand on Connections (Meta, Connect): Facebook's dialog, the Page, back on
   Connections with the Meta row open on both accounts. Before phase 4 the Page links and can post, and the page
   says its comments and DMs will not reach the Inbox; continue to Connections from there.
9. On the test brand: one Instagram photo, one carousel, one Reel and one story; one Facebook photo,
   several photos, one Reel and one story. Check each on the platform before any real brand.

### Phase 4: comments and DMs (pack 1.15.0, migration 0026)

Release before the first Page links. `/meta/select` turns a Page's webhooks on only when the
principal can keep its messages, and says so if not; a Page linked earlier connects again.

1. Make the webhook's principal: `core principal <owner-id>/meta --agent-of <owner-id>` (an owner of Mission
   Group), `core loadout <owner-id>/meta brandbase inbox.meta_receive`.
2. `fly secrets set -a brandfactory META_WEBHOOK_AS=<owner-id>/meta` (not a secret, but kept with
   the others).
3. Done in phase 2, step 6 (`core loadout <uid> brandbase all`): the new moves `account.meta_check`,
   `inbox.meta_read`, `inbox.meta_claim`, `inbox.meta_done`, `inbox.meta_hidden`,
   `inbox.meta_forget`.
4. On the test brand: send the Page a Messenger message and the Instagram account a DM and a
   comment; each shows in the Inbox within seconds; answer each; hide a comment. Check each on
   the platform. An Instagram account must allow Connected Tools (Settings, Messages, Allow
   Access to Messages), or its DMs do not arrive. An Instagram comment may not arrive before App
   Review (check 5 below). Until the app is Live with Advanced Access, only people with a role on the app
   reach it (Meta: "Apps with Standard Access can only send messages to people that have a role
   on the app", Instagram Messaging, Send a message, 2 Jul 2026).

### The review's fixes (pack 1.15.1, no migration)

1. `core publish packs/brandbase`, `core test brandbase 1.15.1`, `core migrate brandbase 1.15.1`,
   `core promote brandbase 1.15.1`. The pack keeps comments, DMs and replies out of
   `packs.op_calls` from here on.
2. `fly deploy` the server, then merge to main for the web app.
3. Run phase 4, steps 1 and 2, in that order: the loadout first. A principal without the move
   answers Meta 403, and an hour of that unsubscribes the Page.
4. Check that no earlier words are kept. Read only:
   `BEGIN; SET TRANSACTION READ ONLY; select op, version, count(*) from packs.op_calls where (op = 'inbox.meta_receive' and input ? 'items' and input ->> 'items' <> '(secret)') or (op = 'inbox.meta_claim' and input ? 'text' and input ->> 'text' <> '(secret)') group by op, version; ROLLBACK;`
   Expect no rows: `META_WEBHOOK_AS` was not set while 1.15.0 was live, so the webhook called
   neither move. Rows need a separate delete, with the owner's yes.

**If Meta sends a Webhooks Disabled alert, or a person writes that the Inbox is off:** fix the
cause, then connect each affected brand again in Connections. That subscribes the Page again.
Messages sent while it was off do not come back.

**What stays only in the log:** a batch the webhook cannot store answers Meta 200 and logs
`meta webhook: dropped`. This also happens when the principal's person leaves a company or is
deactivated. A principal that is removed, or loses `inbox.meta_receive` from its loadout, answers
Meta 403 instead, so Meta sends again: fix it within the hour, or Meta unsubscribes the Pages
(see the alert above). Search the Fly logs for these lines after any change to those people.

### App Review: what each permission's screencast shows

Meta's Permissions Reference (developers.facebook.com/docs/permissions/reference, 19 Oct 2026)
says "Selecting unneeded permissions is a common reason for rejection during app review". The
list in `packages/connect/README.md` ("Meta for brand base") is what the code uses; Dani's
configuration names `pages_read_user_engagement`, which does not exist: it is
`pages_read_user_content`, and `pages_manage_metadata` is missing. Screencasts, on a test brand:

1. Sign-in: Connections, Connect Meta, Facebook's dialog, the Page picked, both accounts
   connected (`pages_show_list`, `business_management`, `instagram_basic`).
2. Posting: a photo, a carousel, a Reel and a story scheduled and live on Instagram and on the
   Page (`instagram_content_publish`, `pages_manage_posts`). `publish_video` is not asked for:
   Meta's Reels and Page Stories docs need only `pages_show_list`, `pages_read_engagement` and
   `pages_manage_posts`.
3. Comments: a comment made on Instagram and on the Page shows in the Inbox; the reply shows
   under it on the platform; Hide hides it (`instagram_manage_comments`,
   `pages_read_user_content`, `pages_manage_engagement`).
4. Messages: a DM to the Instagram account and a Messenger message to the Page show in the Inbox;
   the reply arrives in the person's Instagram and Messenger ("Demonstrate your app sending a
   message to an Instagram user, and … receiving and displaying the sent message"), with the
   cURL request Meta asks for (`instagram_manage_messages`, `pages_messaging`).
5. Webhooks on for the Page (`pages_manage_metadata`).
6. Feed: the account's posts with their views, likes and comments (`instagram_manage_insights`,
   `pages_read_engagement`). Nothing reads Page insights, so `read_insights` is not asked for.

The webhook's principal (`META_WEBHOOK_AS`) reaches only its own company's brands: every company
on the operator's list (`make_orgs`) must have that principal's person as a member, or its
messages are refused (logged, never stored). Only those companies may link Meta
(`account.make_managed`).

### Phase 5: the Feed's counts (no pack change)

Release with phase 4. Nothing to set. On the test brand, the Feed's Instagram and Facebook tabs
show the account's newest 20 posts with their counts, read from Meta each time
(`GET /brands/:brand/meta/:platform/posts`); Make's read-back stays for accounts linked through
Make.

### Checks before release (the final review)

1. **Agents that fire posts.** A job runs as the principal that scheduled it; for an account
   linked through Meta the send reads the account as that principal, so an agent that schedules
   posts needs `account.read`: `core loadout <agent> brandbase <its moves> account.read`. Without
   it the job fails in words and nothing is sent.
2. **The webhook principal's reach.** Every company on the operator's list must have the
   principal's person as a member, or that company's messages are refused and logged as errors
   ("dropped, no brand within reach"). Read only:
   `BEGIN; SET TRANSACTION READ ONLY; select o.org_id, exists (select 1 from brandbase.org_members m where m.org_id = o.org_id and m.user_id = '<owner-id>') as reached from brandbase.make_orgs o; ROLLBACK;`
   Every row must say `reached = true`.
3. **Meta fetches our files.** On the test brand, post one photo, one Reel and one large Reel
   (near Meta's 90 s limit) to both platforms, and check that Meta fetched each signed Supabase
   link (Meta reads with `facebookexternalhit/1.1`, and refuses files a robots.txt blocks). Keep
   "Require App Secret" off in the app's settings until this passes; every call already sends
   `appsecret_proof`.
4. **Deleted messages.** A Facebook comment removed on the Page and an Instagram DM its writer
   deletes are deleted here when Meta's webhook says so. Instagram sends no event for a deleted
   comment, so one stays until the brand disconnects or asks.
5. **Instagram comments.** In the Webhooks settings, tick Instagram `comments` and `messages` at
   app level. Instagram sends comments only to apps with Advanced Access for `comments`, so
   outside brands get no comments until App Review.
6. **A Reel that takes long.** Instagram's processing must end within 150 s of the send, and
   the publish must start by 165 s, inside the core's 240 s limit; a longer one is not posted and
   says to try again with a shorter or smaller file.
