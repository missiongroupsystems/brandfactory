# Google Reviews: proposal

## What the client asked

> "A Reviews page would be good: it lists all Google Reviews and, side by side, the AI responses
> to post. AI responses are drafted in the tone of voice of the brand's Brand Kit."

The owner adds: every brand's Google reviews in one place; the switch between brands (outlets)
is the header's brand switcher, as on every other page; an **All brands** view of the same page
where the team replies and each review shows its brand clearly; its own page, `/reviews`, with a
nav entry; a minimal, premium UI in the current theme with a strong hierarchy, above all on All
brands.

## Phase 1: the page on demo data (shipped, 2.83.0)

UI only, in `packages/web-next`. No server, pack or Google call.

- **Data** (`src/data/reviews.ts`): seven or eight invented Google reviews per demo brand, in the
  style of the Inbox's demo data: stars, author, text (two reviews have stars only, as Google
  allows), age, and where the reply stands: _needs reply_ (no draft yet), _drafted_ (an AI draft
  waits), _posted_ (the brand's reply is on Google). Each review that is not posted carries two
  drafts in the brand's voice, written from the brand kit (`src/data/brand-kit.ts`: Casa Vostra
  warm and cheeky, Temper low-lit and unhurried, Carlitos loud and Spanish at heart). The Inbox
  does the same: each message carries replies already written in the brand's voice, and picking
  one "writes" it after a short pause (`WRITE_MS`).
- **Logic** (`src/features/reviews/model.ts`): the status of a review given what the team did,
  the order (low stars that need a reply first, then the rest newest first, posted last), the
  filters (status and rating), the counts, the average rating, and Google's own way of saying
  an age ("2 weeks ago").
- **State** (`src/features/reviews/reviews-store.ts`): drafts the team edited, which draft a
  Regenerate reached, and the posted replies, in memory and outside React, as the Inbox's store.
  A reload starts over.
- **All brands**: Reviews keeps its own All brands flag, as Connections does
  (`connections-all.ts`): the switcher offers it on `/reviews`, and it clears when the person
  leaves the page, so the pill on other pages names the brand they see.
- **Three looks** behind `?look=a|b|c`, as the calendar, Creators and the brand page did before
  the owner picked one. Each has brand switching, All brands with the brand's coin and name on
  every review, an editable draft, Regenerate, Post reply and a clear posted state, and works on
  a phone. (The owner picked B, list and pane; A and C are gone.)
- **On the core** (`NEXT_PUBLIC_CORE_URL` set), the demo's reviews never show for a real brand
  (`demoOf`): the page says reviews arrive once Google Business Profile is connected.

## What Google auth exists today

There is **no Google Business Profile access** anywhere, on `main` or on the archive.

- **Archive (`origin/archive/main-2026-10-07`)**: Google appears only as a **sign-in method**,
  Supabase's Google OAuth provider. `packages/web-next/src/auth/providers/supabase.tsx`
  (`handleGoogle`, lines 127-138) and `packages/web/src/auth/providers/supabase.tsx` (lines
  110-120) call `client.auth.signInWithOAuth({ provider: 'google', … })`, which asks Google only
  for the person's identity (Supabase's default scopes: `openid`, `email`, `profile`). The
  archive's changelog, 1.27.0 (2026-08-13, "Caveats"), says the provider is dashboard state:
  Google enabled in Supabase project `spffglhadlkfrkmbhzdv`, a Google Cloud OAuth client whose
  redirect is `https://spffglhadlkfrkmbhzdv.supabase.co/auth/v1/callback`, consent screen
  Internal. The scope `https://www.googleapis.com/auth/business.manage` appears nowhere in the
  archive (`git grep -i "business.manage\|mybusiness"` finds nothing). The archive's `CLAUDE.md`
  names no Google integration.
- **Main**: no Google sign-in either (`packages/web-next/src/components/sign-in.tsx` has none;
  `git grep -i "signInWithOAuth\|business.manage"` finds nothing in code). The docs hold:
  - `docs/executing/third-party-setup-status.md`: a Google Cloud project **BrandBase**
    (`brandbase-512413`, number 809586683205, organisation missiongroup.com, owned through
    tech@missiongroup.com) with the Drive API on and an **Internal** consent screen, no OAuth
    client yet; and **Google Business Profile, pinned**: Google's "Application For Basic API
    Access" answers "There's no Business Profile linked to tech@missiongroup.com". The
    application must come from an account that manages at least one brand's profile. Do not
    create new profiles (duplicates can get the real listing merged or suspended). The owner of
    the profiles is unknown.
  - `docs/archive/brandbase-marketing-call-plan.md` and the Insights demo name Google Business
    Profile as a future source of searches and map views; nothing was built.

## Phase 2: reading and replying for real

The facts below were checked against Google's live documentation on 1 December 2026 (links in
"Sources"). No Google API was called. Where the first draft of this proposal was wrong, the
correction says so.

### What Google needs first (the owner)

1. **Find who owns each brand's Business Profile** (Casa Vostra, Temper, Carlitos and the rest),
   on business.google.com. Do not create new profiles: a duplicate can get the real listing
   merged or suspended.
2. **Have that owner add tech@missiongroup.com as a Manager** on each profile (Business Profile,
   People and access, Add, Manager).
3. **Apply for API access** from tech@missiongroup.com once it manages a profile: the GBP API
   contact form, "Application for Basic API Access", with project number 809586683205. Google
   asks for a profile that is **verified and active for 60 days or more** and **a website for the
   business listed on that profile**, and the email must be an owner or manager of that profile.
   Google reviews requests within 14 days. Until approval the quota in the Cloud Console reads
   0 requests a minute; approved, it reads 300. (Correction: the first draft did not name the
   website rule or the 14 days.)
4. **Enable the APIs** on project `brandbase-512413`. Google lists seven: Google My Business API
   (v4.9, which serves reviews), My Business Account Management API, My Business Business
   Information API, My Business Notifications API, My Business Verifications API, My Business
   Lodging API and My Business Place Actions API. This feature calls only the first three. The
   Google My Business API shows in the Console only after approval. If tech@missiongroup.com is a
   Workspace account, Google Business Profile must be on for it in the Workspace admin console,
   or every call answers 403 PERMISSION_DENIED.
5. **Create the OAuth client** (Web application) with the redirect
   `https://branding.missionsystems.ai/connect/google`. The consent screen stays Internal: then
   only missiongroup.com accounts can sign in. Caution: an External consent screen in "Testing"
   gets refresh tokens that expire in 7 days, so every brand would need a new sign-in each week.
6. **Put the client on Fly** (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URL`),
   and the drafts' key (`REVIEWS_OPENROUTER_API_KEY`, with `REVIEWS_DAILY_USD`), through the
   clipboard method. `TOKEN_ENCRYPTION_KEY` already exists.

### The API calls (checked)

| Purpose | Call |
|---|---|
| Sign in | `https://accounts.google.com/o/oauth2/v2/auth` with `scope=openid https://www.googleapis.com/auth/business.manage` (`openid` gives an ID token whose subject names the Google user), `access_type=offline` (a refresh token), `prompt=consent` (a refresh token again on a second sign-in), `state` |
| Tokens | `POST https://oauth2.googleapis.com/token`, form body: `authorization_code` with `code` and `redirect_uri`, or `refresh_token`. The answer has `access_token`, `expires_in` (about an hour), `refresh_token` (code exchange only) and `scope` |
| Accounts | `GET https://mybusinessaccountmanagement.googleapis.com/v1/accounts?pageSize=20` (20 is the maximum). The person's own account (`PERSONAL`) is always first: its `name` (`accounts/{id}`) is the sign-in's id |
| Locations | `GET https://mybusinessbusinessinformation.googleapis.com/v1/accounts/{id}/locations?readMask=name,title,storefrontAddress&pageSize=100` (100 is the maximum; `readMask` is required). A location's `name` is `locations/{id}`. A `PERSONAL` account lists only the locations it owns directly, so every account of the sign-in is read |
| Reviews | `GET https://mybusiness.googleapis.com/v4/accounts/{a}/locations/{l}/reviews?pageSize=50&orderBy=updateTime desc` (50 is the maximum; `updateTime desc` is the default). The answer has `reviews`, `averageRating`, `totalReviewCount` and `nextPageToken` (absent on the last page). Only a verified location answers |
| Post or edit a reply | `PUT https://mybusiness.googleapis.com/v4/accounts/{a}/locations/{l}/reviews/{r}/reply` with `{ "comment": "…" }`: it makes the reply or replaces it. The comment is at most **4096 bytes** |
| Delete a reply | `DELETE …/reviews/{r}/reply` (not used in this phase) |
| Several locations | `POST https://mybusiness.googleapis.com/v4/accounts/{a}/locations:batchGetReviews`, up to 50 locations a call (not used: one brand has one location) |

All of these need `https://www.googleapis.com/auth/business.manage`.

**A review** has `name`, `reviewId`, `reviewer` (`displayName`, `profilePhotoUrl`, `isAnonymous`;
an anonymous reviewer has no real name or photo), `starRating` (`ONE` … `FIVE`, or
`STAR_RATING_UNSPECIFIED`), `comment` (absent for stars only), `createTime`, `updateTime`,
`reviewReply`, `reviewMediaItems` and `reviewReplyUrl`. **A reply** has `comment`, `updateTime`,
and two fields the first draft did not name: `reviewReplyState` (`PENDING`, `REJECTED`,
`APPROVED`: Google moderates replies) and `policyViolation` (set when the reply is rejected).

**Limits (checked).** The quota page lists 300 queries a minute for each Business Profile API,
and the FAQ says an approved project gets "a standard default quota for all seven APIs". The page
names no separate figure for the v4 Google My Business API (reviews and replies). "Edits: 10 per
minute per Google Business Profile (cannot be increased)" is listed under the Business
Information API. Correction: the first draft said this limit covers replies; the docs do not say
so. This feature keeps inside both all the same: the sync reads one location at a time with a
gap between calls, and a brand posts at most one reply every 6 seconds. Over quota, Google
answers 429; Google asks for exponential backoff with jitter.

**Tokens (checked).** Google keeps the refresh token on a refresh (the answer has no new one), so
the tokens of one sign-in stay good for every brand that holds a copy. A refresh token stops
working when the person revokes access, after six months unused, past 100 live refresh tokens per
account per client (the oldest goes, without warning), or in a "Testing" External app after 7
days. **Revoking a token removes the whole grant of the project** for that person, so a
Disconnect of one brand must not revoke at Google: the other brands of the same sign-in would
lose access. Disconnect drops our copy only, as Pinterest's does.

### How it fits the code

- **Account link** (`packages/connect/src/brandbase/google.ts`, routes in `google-routes.ts`):
  as Pinterest's. A sealed, expiring `state` names the person and the brand, or every brand
  (Connect on All brands). The code exchange gives the tokens and the person's account; the
  tokens are sealed per brand with `bound('google', brand, account)`. A brand then picks one of
  the sign-in's locations (a picker that suggests the location whose name is closest to the
  brand's). The account lives in the pack's `brandbase.accounts` (platform `google`, which may
  link to several brands, as Pinterest), the location in its `details`.
- **Pack 1.30.0, migration `0036_google_reviews.sql`** (additive): `reviews` (Google's review id,
  brand, location, stars, author, words, created and updated time, Google's reply with its time
  and state), `review_drafts` (each AI draft and its cost), `review_replies` (the reply job:
  `sending`, `sent`, `failed`, with a short reason code) and `review_syncs` (per brand: the
  location, the last sync, the count, the last error code, when the next try may run). Each table
  has row-level security keyed by the brand, as the others.
- **Sync** (`google-reviews.ts`): a server job every 15 minutes, as one principal
  (`REVIEWS_AS`, else `META_WEBHOOK_AS`), reads each linked location's reviews newest change
  first and stops at the first page that holds a review it has already stored unchanged. It
  stores them, backs off on 429 and server errors, and logs counts only.
- **Drafts**: after a sync, one AI draft for each new review with no reply, through OpenRouter,
  in the brand kit's voice. A daily cap in dollars (`REVIEWS_DAILY_USD`, default 1) and a cap per
  review (`REVIEWS_DRAFTS_PER_REVIEW`, default 5). Regenerate uses the same path. Off without
  `REVIEWS_OPENROUTER_API_KEY`: the page then offers no AI draft and says nothing is broken.
- **Reply**: Post reply claims the reply job, sends it to Google, and records what came back. A
  failure keeps the words, shows a short reason, and offers Retry. Nothing posts without a
  person's click.
- **Web**: on the core the Reviews page loads `GET /brands/:b/reviews` (`review.list`) and keeps
  the phase 1 layout. A brand with no location linked shows "Connect Google Business Profile",
  which leads to Connections. Connections gets a Google Business Profile row, and the All brands
  card gets a Google section beside Pinterest's.

### Open questions

- Who owns the profiles, and are they all under one Google account?
- One location per brand, or brands with several outlets? This phase links one location per
  brand; a brand with several outlets is a later phase.

### Sources

- Reviews list: https://developers.google.com/my-business/reference/rest/v4/accounts.locations.reviews/list
- Review resource and reply state: https://developers.google.com/my-business/reference/rest/v4/accounts.locations.reviews
- Update reply: https://developers.google.com/my-business/reference/rest/v4/accounts.locations.reviews/updateReply
- Batch reviews: https://developers.google.com/my-business/reference/rest/v4/accounts.locations/batchGetReviews
- Accounts list: https://developers.google.com/my-business/reference/accountmanagement/rest/v1/accounts/list
- Locations list: https://developers.google.com/my-business/reference/businessinformation/rest/v1/accounts.locations/list
- Quotas: https://developers.google.com/my-business/content/limits
- Access rules: https://developers.google.com/my-business/content/prereqs
- APIs to enable: https://developers.google.com/my-business/content/basic-setup
- FAQ (14 days, seven APIs): https://developers.google.com/my-business/content/faq
- OAuth for web servers: https://developers.google.com/identity/protocols/oauth2/web-server
- Refresh token expiry: https://developers.google.com/identity/protocols/oauth2
