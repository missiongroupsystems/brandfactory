# Review photos and a link to Google: phases 1 to 1

Plan: `docs/completions/review-google-link-plan.md`. Pack 1.42.0, migration
`0044_review_photos_links.sql` (additive). Changelog 2.99.0.

## Phase 1: the photo, the link and a quieter head

### The pack

- `reviews.reviewer_photo`: the reviewer's photo. A check keeps it to an https address on a
  `googleusercontent.com` host, at most 2048 characters; `review.upsert`'s input pattern is the
  same, so anything else is refused before the database sees it.
- `review.upsert` keeps `photo` (optional, so a server on 1.41.0 still calls it; a new connect
  sends it only to a pack that gives `fullAt`, 1.42.0 and after, as 1.41.0's schema refuses it). A review that is
  stored unchanged (stars, words, update time, reply, its state and its location) is found first
  (CTE `o`, read from the statement's snapshot). For such a review the update sets only the photo:
  author, anonymous, created and reply times and `synced_at` keep their values. It is left out of
  the answer, so the job counts no change and still stops at that page. The photo is set in the
  same `ON CONFLICT` update, never by a second update of the same row in one statement, which
  Postgres does not support.
- `review_syncs.link`: where the location's reviews open on Google; '' once asked when Google gave
  none, null before it is asked. `review.synced` takes `link` ('' or one of
  `search.google.com/local/reviews?placeid=…`, `maps.google.com/…`, `www.google.com/maps…`,
  `maps.app.goo.gl/…`; a migration check keeps the same hosts) and keeps the one before when a read
  sends none.
- `review_syncs.full_read_at`: when the job last read every page of the location. `review.synced`
  sets it on a good read sent with `full: true`. Null on each location kept before 1.42.0.
- `account.google_list` gives `link` and `fullAt`; `review.list` gives each review `photo` and
  `link` (null for '').

### The job (`packages/connect`)

- `reviewOf` keeps `reviewer.profilePhotoUrl` through `photoOf` (https, a googleusercontent.com
  host, no quote or angle bracket, at most 2048 characters); an anonymous reviewer gets none, as
  Google's photo for one is a stand-in.
- `google.link(token, location)`: `GET mybusinessbusinessinformation/v1/locations/{id}?readMask=metadata`,
  then `linkOf`: the place id's reviews page, else `mapsUri` on maps.google.com,
  www.google.com/maps or maps.app.goo.gl, else ''.
- The backfill. The job stops at the first page with a review stored unchanged, so old reviews
  would never get a photo. A location with `fullAt` null is read as on its first read: up to
  `FIRST_PAGES` (10) pages, not stopping at an unchanged review; the good read then sends
  `full: true`. Every location kept before 1.42.0 has a null `full_read_at`, so each is read in
  full once, on the first run after the deploy, and never again. A read that fails part way sends
  no `full`, so the next run tries the full read again. A pack before 1.42.0 gives no `fullAt`:
  then only a first read is full, as before.
- The link is asked once per location, before its reviews, when `link` is null. A 404, or an
  answer with no place id and no Maps link, keeps '' (not asked again); any other failure (403,
  429, 5xx, no answer) leaves it null for the next run. A failure of the link never stops the
  reviews, and a link got before the reviews fail is kept by the failed read's `review.synced`.
- `itemsFor` leaves the photo out of each review for a pack before 1.42.0 (no `fullAt` in
  `account.google_list`), so a connect deployed before the release still reads reviews.
- Quota. Each API has 300 requests a minute. The one-time full read of 30 locations makes at most
  300 reviews calls, `gapMs` (1 second) apart, so about 5 minutes in one run and under the limit;
  the link is one Business Information call per location, once. A location Google limits backs off
  as before.

### The page (`packages/web-next`)

- `Face` in `reviews/parts.tsx`: a round `<img>` (no `next/image`, so no domain list; web-next has
  no CSP) with `referrerPolicy="no-referrer"`, `loading="lazy"` and the initials on `onError`. The
  store accepts only a googleusercontent.com https photo. Used by the list rows (`combined.tsx`)
  and the open review's head.
- `OnGoogle`: Google's logo (Simple Icons, in ink, 12 px) beside the reviewer's name (on All
  brands too, where the name is on the second line), a link with `aria-label` "Open on Google
  (opens in a new tab)", `title` "Open on Google", `target="_blank"` and
  `rel="noopener noreferrer"`; its target is at least 24 by 24 px, with a negative margin so the
  line does not grow. The review (its head and words, not the reply box) is `group/review`: on
  hover the logo lifts 2 px (`motion-safe` only) and a small up-right arrow fades in; the link's
  keyboard focus shows the same state. Only the open review links; the rows do not.
- With a link known, the head and words are one click target for a mouse or a pen
  (`cursor-pointer`, `useOpenOnGoogle` in `list-and-pane.tsx`): a single click opens the link in a
  new tab (`window.open`, `noopener,noreferrer`) after 250 ms, unless a second or third click
  (which selects a word or a line) or a selection comes first; a middle click or a click with Ctrl,
  Cmd or Shift opens it at once, as a link would. A click on a link, a button or a field, and any
  touch, opens nothing: on a phone only the logo is the link. The logo stays the real link for the keyboard
  and a screen reader. With no link: no pointer, no cue, no click.
- The open review's head carries no status tag: "Draft ready", the template's name, "Needs reply"
  and "Posted" are gone (`StatusMark` and `templateOf` are deleted). The reply box below still
  shows a posted reply as "Posted on Google". The list rows had no such tag.

### Limits

- The link opens the place's reviews on Google, not the one review: Google's API names no page for
  a review, so the person finds it in the place's list (newest first by default on Google).
- A reviewer's photo is Google's address for it: when the person changes or removes their photo,
  the old address stops loading and the initials show until the review changes on Google or the
  location is read in full again.
- The reviews page for a place id (`search.google.com/local/reviews?placeid=`) is widely used but
  not in Google's documentation; it could not be opened from the sandbox. If it stops working,
  `linkOf` can use `mapsUri` only.

- A Maps link on `maps.google.com` is kept with any path (Google gives `mapsUri` as
  `maps.google.com/maps?cid=…`); only the host is checked there, as every path on it is Google's
  Maps.

### Release, in order

1. `release` 1.42.0 (migrate 0044, then promote). Additive: 1.41.0 keeps running between them.
2. `deploy` connect. On its first run each location reads in full once and asks its link once.
3. No workflow to dispatch.

### Verified

- Pack: 3 new cases in `tests/reviews.json` (photo only on an unchanged review, refused photos,
  the link and the full read); all 34 reviews cases pass.
- connect: 7 new tests (`photoOf`, `linkOf` and its hosts, photos and the link once, the one-time
  full read of an old location, 404 against 403 and 429 for the link, a link kept when the reviews
  fail, no photo for 1.41.0's schema through the core's own validator); `google-reviews.test.ts`
  and `google.test.ts` pass (60).
- web-next: 9 new tests (photo and fallback; the link beside the name and its absence; a click on
  the review opens it, not on a selection, a control or the reply box; the logo beside the
  reviewer's name on All brands); the head-tag tests changed; reviews and inbox tests pass (142).
- Screenshots at 1440 px on a local core (`packs/brandbase/demo/web.sh`) with Google's image host
  and the connect routes faked: the list with photos, the open review at rest, on hover and with
  the keyboard's focus, All brands on hover, a click on the words opening the link, a review with no photo and no link, and a photo that fails to load.
