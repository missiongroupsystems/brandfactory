# Several Google locations per brand — completion

Plan: `docs/completions/gbp-multi-location-plan.md`.

## Phase 1 — several outlets per brand

- **Pack 1.37.0**, migration `0040_google_locations.sql` (additive). `details.locations` holds
  the brand's locations; the old `details.location` is copied into it and stays until the next
  pick. `review_syncs` is keyed by brand and location. Moves changed: `account.google_location`
  (input `locations`, 1 to 50), `account.google_list` (one row per location), `review.list`
  (`locations`, each review's `location` name, `sync` over every location), `review.synced`,
  `review.upsert`, `review.voice`, `review.draft_due`, `review.reply_claim` (answers the
  location id), `brand.state` (`google.locations`), and the rule `review.linked`.
- **Connect.** `google-routes.ts`: `locationsOf`, `PUT /brands/:b/google/location` with
  `locations`, `GET` with `picked` (and `location`, the first, for an older web app), Post reply to
  the review's own location. `google-reviews.ts`: the run counts `brands` and `locations`.
- **Web.** `google-picker.tsx`: checkboxes, a row per brand on All brands that opens the list;
  `google.ts`: `pickLocations`, `suggestAll`, `locationsLabel`, and a state reader that also takes
  1.36.0's one location. Connections says "Pick locations" and "Change locations". The Inbox
  names a review's outlet where the brand reads several (`Review.outlet`).
- **Staging.** `stagingLocations` (`demo/staging-brands.ts`): one location per outlet of the
  brand's guide, or every production location with reviews; `seedReviews` spreads the demo
  reviews over them. Casa Vostra on staging gets its four outlets once its guide is in.
- **Checked.** Playwright, headless Chromium, 1440 × 900 at 2×, on a local Postgres 16 with the
  core, the account routes, a stand-in for Google with the owner's seven locations, and the real
  reviews job: the dialog with the four Casa Vostra outlets ticked, a fifth ticked, the connected
  row, the Inbox with the six reviews of the four outlets each named, an open review, the dialog
  again on the saved set, Carlitos with its one location's review and no outlet name, and Temper
  with none. A reply to a Raffles City review went to that location only.
