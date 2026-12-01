# Google Reviews: phases 1 to 2

Proposal: `google-reviews-proposal.md` (phase 2 checked against Google’s documentation).
Plan: `google-reviews-plan.md`.

## Phase 1: the Reviews page on demo data

**What shipped.** A Reviews page at `/reviews`, with a nav entry after Inbox (header and phone tab
bar, with a star glyph). It lists the brand's Google reviews with the reply to post beside each:
an AI draft in the brand's voice, edited in place, Regenerate for another, Post reply, and the
posted reply as Google shows it ("Posted on Google · Just now"). The header's brand switcher
offers All brands on this page, with the page's own flag (`features/reviews/reviews-all.ts`),
cleared when the person leaves, as Connections does. On All brands every review leads with its
brand's coin and name, and a strip above the list gives each brand's rating and what it has
left to reply to.

**The layout: list and pane.** Three looks went up behind `?look=a|b|c`: A, side by side (one
row per review, its reply on the right); B, list and pane; C, cards grouped by status. The owner
picked **B**, and A, C and the `?look=` flag are gone (`list-and-pane.tsx`, `ListAndPane`). A list
on the left, worst first; the open review on the right, its reply under it, as the Inbox. A desktop
always shows one open (the first, until the person picks another); a phone shows the list first
and opens a tapped review full screen, with "Reviews" to go back. A review posted in this visit
stays in "To reply", ticked, until the view changes.

**Data.** `src/data/reviews.ts`: 22 invented reviews (Casa Vostra 8, Temper 7, Carlitos 7), each
brand with reviews in all three states; two are ratings with no words (Casa Vostra, Temper). Each open review carries
two drafts written from the brand kit's voice (`src/data/brand-kit.ts`), the Inbox's pattern of
replies already written per message. A test checks that no draft uses a word the kit says to
avoid.

**Logic.** `src/features/reviews/model.ts`: `statusOf`, `draftOf`, `replyOf`, `ordered` (two
stars or fewer that need a reply first, then newest first, the posted last; a review posted in
this visit stays where it was), `filtered` (To reply, Posted, All; and 1 to 3 stars only),
`counts`, `average`, and `googleAgo` ("a week ago", as Google says it). `reviews-store.ts` holds
the work in memory, outside React, as the Inbox's store; the header's quiet count reads it.

**Filters.** Two only: the status tabs (To reply, Posted, All) and one "1–3 ★"
toggle for the critical ratings, which a team reads first.

**On the core.** `reviewsOf` reads the demo through `demoOf`, so a real brand shows no invented
review; the page says "No reviews yet." with "Google reviews arrive once Google Business Profile
is connected." (`reviews-remote.test.tsx`).

**Tests.** `model.test.ts` (21), `reviews-store.test.ts` (6, with Regenerate after the team's own
words), `reviews-page.test.tsx` (14: the list worst first with the first review open and the
nav's count, a picked review opens, a draft with the focus on it, Regenerate, an edit posted,
All brands with each review's brand and the nav's count for every brand, leaving All brands for
a picked brand and when the person leaves the page, the critical filter, the posted last on All,
the tab counts under the filter and its empty state, a review posted here kept in view, and a
phone's list then full screen with the focus and closed on Escape, the focus kept where the person went while the AI
writes, and the mean rating read as its figure), `reviews-remote.test.tsx` (1). 42 new tests.

**Review.** A fresh review of the diff (a separate cloud session) found: no changelog entry yet;
the keyboard focus lost after Draft reply and Regenerate (the box now stays mounted, read only
while the AI writes, and takes the focus after); the nav's count on All brands named one brand;
the empty state and the tab counts ignored the 1–3 star filter; the toggle's name; a "Writing"
status with no text; tests that did not check what they named; and plan and data figures in
these documents. Each is fixed. A second review found three low items: the changelog's "two
drafts each" (only open reviews carry drafts), look C's group counts (gone with C), and
Regenerate after the team's own words skipping the first AI draft (`ReviewWork.shown` now
records an AI draft on screen; a test fails without it). A third review, of the B-only diff,
found: the focus lost after Post reply (the posted reply now takes it), the phone's full screen
not taking the focus (it is now a dialog that focuses Back, makes the page under it inert and gives
the focus back to the row), the empty text under "1–3 ★" on All, and two stale lines in these
documents. Each is fixed, with tests. A fourth review found two low items: the new draft took the
focus back from wherever the person had gone meanwhile (it now takes it only from the button
pressed), and the mean rating's stars read as a rounded figure (they now read "3.6 out of 5
stars"). Both are fixed, with tests. A fifth review found that Escape did not close the phone's
full screen; it does now, with a test.

**Visual check.** Playwright, at 1440 × 900 (Chromium), on a Pixel 7 (Chromium) and an iPhone 15
(WebKit), for each look and then again for B alone: one brand, All brands, a review with its
draft, after Post. Fixes made from the screenshots: an empty reply box made "Draft reply" the one
dark button (Post shows once there is text), the list rows show the status as a mark alone so the
reviewer and age are not cut, a status never wraps on a phone, the phone list lines up with the
page edge, the open review names its status in words, and seven nav items fit at 800 px.

**Not done.** No Google call, server, pack or migration (phase 2, in the proposal). Editing or
deleting a reply once posted.

## Phase 2: Google Business Profile for real

**What shipped.** Each brand links one Google Business Profile location through a Google
sign-in, a server job reads its reviews every 15 minutes, each new review gets an AI draft in the
brand's Brand Kit voice, and a person's Post reply goes to Google. The Reviews page keeps the
phase 1 layout. Built and tested against a fake Google and a fake OpenRouter: no real call was
made. It waits for the owner's steps in the proposal ("What Google needs first").

**API facts.** Checked against Google's live documentation on 1 December 2026; the proposal's
"The API calls (checked)" holds them with links. Corrections to the first draft: the access
application also needs a website on the profile, and Google answers within 14 days; a reply has a
moderation state (`reviewReplyState`: PENDING, REJECTED, APPROVED); the "10 edits a minute per
profile" limit is listed under the Business Information API, not for replies; Google keeps the
refresh token on a refresh; revoking a token ends the whole grant of the project, so Disconnect
never revokes; an External consent screen in Testing gets refresh tokens that last 7 days.

**Pack 1.30.0, migration `0036_google_reviews.sql`** (additive). `google` joins the accounts'
platforms and, as Pinterest, may link to several brands (the unique index now leaves out both).
`account_keys` turns `gbp` on once a location is picked. Four tables, each with forced row rules by
brand: `reviews`, `review_drafts` (each draft with its cost), `review_replies` (sending, sent,
failed with a reason code), `review_syncs` (last read, Google's count and mean, the last error,
the backoff) and `review_spend` (the ledger of every paid model call, which a Disconnect keeps). Moves: `review.list` (the page), and internal `account.google_location`,
`account.google_list`, `review.upsert`, `review.synced`, `review.draft_due`, `review.voice`,
`review.draft_add`, `review.spend_add`, `review.spend_today`, `review.reply_claim`,
`review.reply_done`. The reviews' and the drafts' words stay out of the call log (`secret`). Rules:
`review.found`, `review.linked`, `review.reply_pace` (one reply every six seconds per brand) and
`review.draft_room` (20 drafts a review at most). `account.*` take `google`; `account.forget` drops
the brand's reviews, drafts, replies and read state; `brand.state` names the Google account and
its location; `account.link` clears a Google brand's wait after failures. Tests:
`packs/brandbase/tests/reviews.json` (27 cases).

**Server** (`packages/connect/src/brandbase/`). `google.ts`: the sign-in URL
(`business.manage`, `access_type=offline`, `prompt=consent`), the sealed state, the code exchange
(the person's own account names the sign-in), the refresh, every account's locations, a page of
reviews, the reply; errors keep Google's status and status word only. `google-routes.ts`: Connect
for one brand and for every brand, the callback, the brand's locations with a suggested match by
name, the location, Disconnect, Post reply (claim, Google, record; a refusal keeps a short code,
and Retry claims again; an edit replaces the reply) and Regenerate (one draft at a time per
review; the day's asks count with the stored drafts; no draft for a brand the ledger's principal
does not reach). The web app keys a review by its brand and Google's id, since two brands may link
one location. Refreshes are shared per grant in the
process. A new sign-in renews the tokens of every brand the person reaches that holds the same
account, since Google drops the oldest past 100 live refresh tokens per account and client. `google-reviews.ts`: the job, as `REVIEWS_AS` (else `META_WEBHOOK_AS`): one location
at a time, 1 second between calls, 10 pages on a first read and 3 after, stop at the first page
with a stored review; a limit, a server error or no answer backs off 15 minutes doubled to 6
hours; any other failure (a sign-in to renew, a refusal) waits 6 hours, and a new sign-in clears
the wait; counts only in the log. A location's first read takes
its 500 newest reviews (10 pages), and the page lists at most 500; a review deleted on Google
stays stored until the brand's location changes or the account is disconnected.
`review-drafts.ts`: OpenRouter, `REVIEWS_DAILY_USD` (default 1), at most half of it for one brand,
counted from the ledger after a restart; `REVIEWS_DRAFTS_PER_REVIEW` (default 5) AI drafts a
review in all, counted from its stored drafts and, in a day, its asks; the model gets
the brand, its voice, the stars, the words and the reviewer's first name only. A draft is asked only while the day is under
the cap, so the day can pass it by one answer's cost. `env.ts`: `GOOGLE_CLIENT_ID`,
`GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URL` (all or none; the redirect must be an https
`/connect/google`). `GET /platforms` says `gbp` and `reviewDrafts`.

**Web.** `core-routes.ts` maps `GET /brands/:b/reviews` to `review.list`, and `ACCOUNT_ROUTES` names
the eight Google routes (tested). The reviews store loads each brand's reviews from the core; Draft
reply and Regenerate ask the server; Post reply waits for Google and shows "Posting…", then the
posted reply, or the reason in a whole line with Retry; a posted reply has Edit. Without the drafts'
key the page offers no AI draft ("Write a reply"). A brand with no location shows "Connect Google
Business Profile" with Open Connections; All brands marks each such brand "Not connected" in its
strip. Connections has a Reviews group with the Google Business Profile row (Connect; Pick location;
Change location, Use another account, Disconnect) and, on All brands, a Google card (one sign-in,
then a location for each brand). `/connect/google` is the return page, which opens the picker.

**Production check.** `.github/workflows/production.yml` has a read-only `reviews` task: whether
Google and the drafts are set up, then per brand linked or not, the review count, the last read and
its error code, then the server's Google log lines.

**Visual check.** Playwright on a local core with the demo's data and a fake Google, at 1440 × 900
(Chromium), on a Pixel 7 (Chromium) and an iPhone 15 (WebKit): Reviews with the connect state,
Connections with the Google row, the location picker, the row linked, Reviews after a read, a
review with its draft, a reply posted, a refusal with Retry, the retried reply, and All brands.
Fixes made from the screenshots: the refusal's reason was cut to one line (it is now a whole line
above Retry), and the Google card's name was cut on a phone (its buttons now go under it).

**Release** (the owner's steps, in this order; the core holds no Google client until the owner
sets one, so the release changes nothing anyone sees before that):

1. Run the Production workflow's `release` task with version 1.30.0.
2. Run its `deploy` task.
3. Run its `agent-loadout` task with these moves: `account.read account.google_list
   account.retoken review.upsert review.synced review.draft_due review.draft_add review.spend_add
   review.spend_today`. A release does not widen an agent's loadout; without this step every run
   of the job is refused, and Regenerate says the day's drafts are used up. The task widens the
   agents that hold `inbox.meta_receive`, which is the webhook's principal: leave `REVIEWS_AS`
   unset, so the job runs as `META_WEBHOOK_AS`. A `REVIEWS_AS` of another principal needs its
   loadout set by hand (`core loadout`).
4. The job's principal reads only the brands its person reaches: its person must be in every
   company whose brands link Google. A brand it does not reach gets no AI draft (its spend could
   not be kept).
5. Run the `reviews` task to check: each brand, linked or not, its count, last read and error.

**Review.** A fresh review of the whole diff (a separate cloud session) found: the job's principal
needs the new moves in its loadout (the release steps above); the reviews' and the drafts' words
were logged in the call log; Regenerate could be pressed in parallel past the cap per review, an
answer with no reply did not count, and one company could spend the whole day's cap; a restart
counted only kept drafts; every failure backed off, a sign-in to renew too; Google's limit of 100
refresh tokens; and the changelog's test count. Each is fixed, with tests, or written down here. A
second fresh review found: the `agent-loadout` step widens only the webhook's principal; a brand
outside the ledger principal's reach could spend with no ledger row; the cap per review is for all
time, not a day; a sign-in to renew was read again every 15 minutes; and one review id held by two
brands shared its edits on All brands. Each is fixed, with tests, or written down here. A third
fresh review found no high or medium item, and four low ones: a draft could be asked for a review
of a location no longer linked (`review.voice` now asks `review.linked`); a reply Google took whose
record failed stayed "sending" (the next read marks it sent once Google shows the reply); a reach
or ledger read that failed read as "not set up" or "used up" (both now say to try again); and one
log line wrote a whole error. Each is fixed, with tests. A fourth review found one medium item, a
first read that stopped part way was never finished (a first read now goes on to its last page
until one read succeeds), and three low ones: a reply left "sending" was marked sent when Google
still showed the old reply (now only when Google's words are the claimed words); a press that
reached no AI used up an ask; and drafts that failed a moment ago could fill the job's list (they
are now left out). Each is fixed, with tests. A fifth review found no high or medium item, and four
low ones, written down here as known limits: a location with more than 500 reviews keeps only the
newest 500, and more than 150 changes during a long wait may leave some unread until they change
again (the page's mean is of the stored reviews; Google's own count and mean are in
`review_syncs`); Connect on All brands seals the brand ids into Google's `state`, so very many long
ids could pass Google's address length (as Pinterest's); Regenerate does not refuse a review with a
reply on Google (it is capped as any draft); and a review deleted on Google stays stored, and a
reply to it says Google no longer has it.

A review of PR #60 then found six items, each fixed with a test that failed first:

- Any member who reached the brand could list every location of the stored sign-in and pick one.
  Now only the person who signed in, or an owner or admin of the brand's company, lists and picks
  (`account.google_manager`); anyone else sees the chosen location's name only.
- The job and a person's Draft press could both pay for a first draft of one review. The drafter
  now holds one lock per review, which both share: one draft call in flight for a review.
- The cap per review counted every draft ever stored; it now counts the day's (`review.voice`).
- The ledger write did not hold back the draft. The drafter now waits for it, and a draft whose
  spend was not kept is not stored.
- With no personal account, the sign-in took the first business account, which two people may
  share. The sign-in now asks for `openid` too, and is named by the ID token's subject (the
  Google user's own id); the ID token's issuer and audience are checked.
- The job's list of reviews that wait after a failed draft never shrank; a wait that is over is
  now forgotten.

Known limits, not fixed:

- Drafts asked at the same moment each hold only `HOLD_USD` ($0.005) until they answer. A
  costlier `REVIEWS_MODEL` can pass the daily cap and the brand's share by the answers' cost
  above the hold.
- Two Post reply claims for one brand at the same moment can both pass the six-second pace.
- A later read can miss a change of a reply's moderation state when Google does not change the
  review's `updateTime`.

**Not done.** Several locations for one brand. Deleting a reply. Google's push messages
(Pub/Sub) in place of the 15-minute read. A real call to Google, which waits for API access.
