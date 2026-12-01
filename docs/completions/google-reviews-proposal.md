# Google Reviews: proposal

## What the client asked

> "A Reviews page would be good: it lists all Google Reviews and, side by side, the AI responses
> to post. AI responses are drafted in the tone of voice of the brand's Brand Kit."

The owner adds: every brand's Google reviews in one place; the switch between brands (outlets)
is the header's brand switcher, as on every other page; an **All brands** view of the same page
where the team replies and each review shows its brand clearly; its own page, `/reviews`, with a
nav entry; a minimal, premium UI in the current theme with a strong hierarchy, above all on All
brands.

## Phase 1 (this branch): the page on demo data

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

Not built in this phase. Nothing below was checked against Google in this session: the
session's network does not reach `developers.google.com`, and no Google API was called. The
endpoints and limits are from Google's public Business Profile documentation as known at the
time of writing; check each against the live docs before phase 2 starts.

### What Google needs first (the owner)

1. **Find who owns each brand's Business Profile** (Casa Vostra, Temper, Carlitos and the rest),
   on business.google.com. Marketing or Dani may know.
2. **Have that owner add tech@missiongroup.com as a Manager** on each profile (Business Profile
   settings, People and access, Add, Manager). Do not create new profiles.
3. **Apply for Business Profile API access** from tech@missiongroup.com, with project number
   809586683205 (support.google.com, "Application For Basic API Access"). Google expects the
   profile the application names to be verified and active for about 60 days (not every brand's). Approval takes days to weeks. Until
   then the project's quota for these APIs is 0 requests a minute, so no call can succeed.
4. **Enable the APIs** on project `brandbase-512413`: My Business Account Management API, My
   Business Business Information API, and the Google My Business API (its listed name; the v4 API that still serves
   reviews). Optionally My Business Notifications API, for new-review messages.
5. **Create the OAuth client** (Web application) with the redirect
   `https://branding.missionsystems.ai/connect/google` and scope
   `https://www.googleapis.com/auth/business.manage`. The consent screen is Internal, so only
   missiongroup.com accounts can sign in and Google needs no app verification; a manager account
   outside that Workspace would need the consent screen made External and the sensitive scope
   verified.
6. **Put the client id and secret on Fly** (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`,
   `GOOGLE_REDIRECT_URL`) through the clipboard method. `TOKEN_ENCRYPTION_KEY` already exists.

### The API calls

| Purpose | Call |
|---|---|
| Sign in | `https://accounts.google.com/o/oauth2/v2/auth` with `scope=…/business.manage`, `access_type=offline`, `prompt=consent` (for a refresh token), a sealed `state` |
| Tokens | `POST https://oauth2.googleapis.com/token` (code, then refresh; access tokens live 1 hour) |
| Accounts the person manages | `GET https://mybusinessaccountmanagement.googleapis.com/v1/accounts` |
| Locations of an account | `GET https://mybusinessbusinessinformation.googleapis.com/v1/accounts/{accountId}/locations?readMask=name,title,storefrontAddress` |
| A location's reviews | `GET https://mybusiness.googleapis.com/v4/accounts/{accountId}/locations/{locationId}/reviews?pageSize=50&orderBy=updateTime desc` (also `averageRating`, `totalReviewCount`, `nextPageToken`) |
| Several locations at once | `POST https://mybusiness.googleapis.com/v4/accounts/{accountId}/locations:batchGetReviews` |
| Post or edit a reply | `PUT https://mybusiness.googleapis.com/v4/accounts/{accountId}/locations/{locationId}/reviews/{reviewId}/reply` with `{ "comment": "…" }` (at most 4096 bytes) |
| Delete a reply | `DELETE …/reviews/{reviewId}/reply` |
| New-review messages (optional) | `PATCH https://mybusinessnotifications.googleapis.com/v1/accounts/{accountId}/notificationSetting` with a Pub/Sub topic and `NEW_REVIEW`, `UPDATED_REVIEW` |

A review carries `reviewId`, `reviewer` (`displayName`, `profilePhotoUrl`, `isAnonymous`),
`starRating` (`ONE` … `FIVE`), `comment` (absent for stars only), `createTime`, `updateTime` and
`reviewReply` (`comment`, `updateTime`).

**Limits.** Once access is granted the default is 300 requests a minute per project for these
APIs, and edits to one location (a reply is one) are limited to about 10 a minute. A sweep of
every brand every 15 minutes, one paged list per location, stays far inside that. Push
messages through Pub/Sub would need a Google Cloud topic and a subscriber on the core; polling
is enough to start.

### How it fits the code

- **Account link, as Pinterest's.** `packages/connect/src/brandbase/google.ts` mirrors
  `pinterest.ts`: a sealed, expiring `state` (`sealExpiring`) naming who signed in and for which
  brand (or every brand, as Pinterest's Connect on All brands does in `pinterest-all-brands`),
  the code exchange, tokens sealed per brand with `seal` and `bound('google', brandId,
  accountId)`, and a refresh that keeps new tokens for every brand of the sign-in. Routes beside
  the others in `routes.ts` (`GET /google/connect`, `GET /connect/google` return, `POST
  /google/location` to pick the brand's location). `accounts.ts` gains `'google'` in
  `Platform`; the account lives in the pack's `brandbase.accounts`, read and written only
  through the pack's internal moves, with the chosen location id in `details`. One Google
  account usually manages every brand's profile, so the All brands sign-in is the common case.
- **Pack migration** (`packs/brandbase/migrations/00xx_reviews.sql`, additive): a
  `brandbase.reviews` table (brand, Google review id, location, author, photo, stars, text,
  created and updated at, Google's reply and its time) under the same row rules as the inbox's
  messages, a `review_drafts` row per review (the draft, its author, AI or person, and the
  voice it was written from) and a reply job (`queued`, `sent`, `failed`) as the Inbox's Meta
  replies keep. Moves: `review.list`, `review.draft`, `review.reply`, and internal
  `review.upsert` for the sweep. Each move needs `tests/*.json` cases in the pack.
- **Sweep**: a server job beside the Meta poll (`meta-poll.ts`) lists each linked location's
  reviews by `updateTime`, upserts them, and asks for drafts for new ones.
- **Drafts**: the model reads the brand kit's voice (summary, words to use and avoid, example
  lines) and the review, as Bubbles and the creator tags already call OpenRouter, behind a daily
  spend cap (`REVIEWS_DAILY_USD`), off without its key.
- **Web**: the store reads `review.list` through `remote.ts` and writes Post through
  `review.reply`; `core-routes.ts` maps the routes. The page and its layout stay as phase 1 left
  them.

### Open questions

- Who owns the profiles, and are they all under one Google account?
- One location per brand, or brands with several outlets (then the page groups by location
  inside a brand)?
- May a reply post with no human edit, or must a person always press Post (phase 1: always a
  person)?
