# Several Google locations per brand — proposal and plan

## Problem

On Connections, Reviews, Google Business Profile, the dialog "Pick the Google location" listed
the account's locations as radio choices. A brand kept one location. Casa Vostra has four outlets
(Jem, Raffles City, Tampines Mall, Wisma Atria) on one Google account, so three outlets' reviews
never came in.

The limit was in every layer (pack 1.36.0, before this change):

- **Web.** `packages/web-next/src/features/connections/google-picker.tsx`: `picked` held one id
  per brand (`Record<string, string>`), the list was a `radiogroup`, and Save called
  `pickLocation` once per brand with one location (`google.ts`, `pickLocation`).
- **Route.** `packages/connect/src/brandbase/google-routes.ts`, `PUT /brands/:b/google/location`
  took one `{ account, id }`; `locationOf` read one `details.location`; Post reply sent every
  reply to that one location.
- **Move.** `packs/brandbase/ops/account.google_location.json` wrote one `details.location` and
  deleted the reviews and read state of every other location.
- **Schema.** `review_syncs` had `brand_id` as its primary key (one read state per brand,
  `migrations/0036_google_reviews.sql`); every review move (`review.list`, `review.upsert`,
  `review.synced`, `review.voice`, `review.draft_due`, the rule `review.linked`) matched
  `details -> 'location' ->> 'id'`.

## Plan

1. **Pack 1.37.0, migration `0040_google_locations.sql`.** The account keeps
   `details.locations`, a list. The migration copies a picked `details.location` into a list of
   one and keeps the old key until the next pick (as 0019 did for Pinterest's boards), so the
   old server's reads and replies keep their location until the deploy. `account_keys` counts
   either key. `review_syncs` gets the primary key `(brand_id, location)`: each location waits on
   its own after a failure. No row is lost. This key breaks 1.36.0's `review.synced` (`on
   conflict (brand_id)`): it fails from the migration until the promote, and a rollback to 1.36.0
   after 0040 breaks it. The `release` task runs migrate and promote back to back, and the deploy
   follows at once.
2. **Moves.** `account.google_location` takes `locations` (1 to 50) and removes the old key; the
   reviews and read state of a location no longer picked go. `account.google_list` answers one
   row per location, so the reviews job reads each location as before. `review.list` answers
   `locations` (names) and each review's `location` (its outlet's name). `brand.state` answers
   `google.locations` (id and name). `review.reply_claim` answers the review's location id.
   The other review moves match any linked location.
3. **Route.** `PUT /brands/:b/google/location` takes `{ locations: [{ account, id }] }` (one
   `{ account, id }` still works) and checks each with Google. `GET` adds `picked`. Post reply
   goes to the review's own location.
4. **Web.** The dialog lists checkboxes; the brand's locations start ticked, else every location
   named for the brand. On All brands each brand's row opens the same list. The row on
   Connections shows "Casa Vostra - Jem + 3 more". Where a brand reads several outlets, a review
   names its outlet in the Inbox list and in the open review.
5. **Staging.** The seed links one made-up location per outlet of a brand's guide (the first keeps
   its old id) and spreads the demo reviews over them; with production's reviews, every location
   that has reviews. `REVIEWS_DEMO` stays as it is: no Google call, Post reply refused.
6. **Tests.** Pack cases, the migration on a 1.36.0 database, the route and the job with a fake
   Google with two locations, the staging seed, and the dialog.
