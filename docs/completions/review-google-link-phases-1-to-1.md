# Review photos and a link to Google: phases 1 to 1

Plan: `docs/completions/review-google-link-plan.md`. Pack 1.42.0, migration
`0044_review_photos_links.sql` (additive). Changelog 2.99.0.

## Phase 1: the photo, the link and a quieter head

### The pack

- `reviews.reviewer_photo`: the reviewer's photo. A check keeps it to an https address on a
  `googleusercontent.com` host, at most 2048 characters; `review.upsert`'s input pattern is the
  same, so anything else is refused before the database sees it.
- `review.upsert` keeps `photo` (optional, so a server on 1.41.0 still calls it). A review that is
  stored unchanged (stars, words, update time, reply, its state and its location) is found first
  (CTE `o`, read from the statement's snapshot). For such a review the update sets only the photo:
  author, anonymous, created and reply times and `synced_at` keep their values. It is left out of
  the answer, so the job counts no change and still stops at that page. The photo is set in the
  same `ON CONFLICT` update, never by a second update of the same row in one statement, which
  Postgres does not support.
- `review_syncs.link`: where the location's reviews open on Google; '' once asked when Google gave
  none, null before it is asked. `review.synced` takes `link` (a Google https address, or '') and
  keeps the one before when a read sends none.
- `review_syncs.full_read_at`: when the job last read every page of the location. `review.synced`
  sets it on a good read sent with `full: true`. Null on each location kept before 1.42.0.
- `account.google_list` gives `link` and `fullAt`; `review.list` gives each review `photo` and
  `link` (null for '').

### The job (`packages/connect`)

- `reviewOf` keeps `reviewer.profilePhotoUrl` through `photoOf` (https, a googleusercontent.com
  host, no quote or angle bracket, at most 2048 characters); an anonymous reviewer gets none, as
  Google's photo for one is a stand-in.
- `google.link(token, location)`: `GET mybusinessbusinessinformation/v1/locations/{id}?readMask=metadata`,
  then `linkOf`: the place id's reviews page, else `mapsUri` on google.com, else ''.
- The backfill. The job stops at the first page with a review stored unchanged, so old reviews
  would never get a photo. A location with `fullAt` null is read as on its first read: up to
  `FIRST_PAGES` (10) pages, not stopping at an unchanged review; the good read then sends
  `full: true`. Every location kept before 1.42.0 has a null `full_read_at`, so each is read in
  full once, on the first run after the deploy, and never again. A read that fails part way sends
  no `full`, so the next run tries the full read again. A pack before 1.42.0 gives no `fullAt`:
  then only a first read is full, as before.
- The link is asked once per location, before its reviews, when `link` is null. Google's 403 or
  404 keeps '' (not asked again); any other failure (429, 5xx, no answer) leaves it null for the
  next run. A failure of the link never stops the reviews.
- Quota. Each API has 300 requests a minute. The one-time full read of 30 locations makes at most
  300 reviews calls, `gapMs` (1 second) apart, so about 5 minutes in one run and under the limit;
  the link is one Business Information call per location, once. A location Google limits backs off
  as before.

### The page (`packages/web-next`)

- `Face` in `reviews/parts.tsx`: a round `<img>` (no `next/image`, so no domain list; web-next has
  no CSP) with `referrerPolicy="no-referrer"`, `loading="lazy"` and the initials on `onError`. The
  store accepts only a googleusercontent.com https photo. Used by the list rows (`combined.tsx`)
  and the open review's head.
- `OnGoogle`: Google's logo (Simple Icons, in ink) beside the reviewer's name, a link with
  `aria-label` and `title` "Open on Google", `target="_blank"` and `rel="noopener noreferrer"`.
  The review (its head and words, not the reply box) is `group/review`: on hover the logo lifts
  2 px (`motion-safe` only) and a small up-right arrow fades in; the link's keyboard focus shows
  the same state. Hidden when no link is known. Only the open review links; the rows do not.
- The open review's head carries no status tag: "Draft ready", the template's name, "Needs reply"
  and "Posted" are gone (`StatusMark` and `templateOf` are deleted). The reply box below still
  shows a posted reply as "Posted on Google". The list rows had no such tag.

### Release, in order

1. `release` 1.42.0 (migrate 0044, then promote). Additive: 1.41.0 keeps running between them.
2. `deploy` connect. On its first run each location reads in full once and asks its link once.
3. No workflow to dispatch.

### Verified

- Pack: 3 new cases in `tests/reviews.json` (photo only on an unchanged review, refused photos,
  the link and the full read); all 34 reviews cases pass.
- connect: 5 new tests (`photoOf`, `linkOf`, photos and the link once, the one-time full read of
  an old location, a refused and a limited link); `google-reviews.test.ts` and `google.test.ts`
  pass (58).
- web-next: 2 new tests (photo and fallback, the link and its absence); the head-tag tests
  changed; reviews and inbox tests pass.
- Screenshots at 1440 px on a local core (`packs/brandbase/demo/web.sh`) with Google's image host
  and the connect routes faked: the list with photos, the open review at rest, on hover and with
  the keyboard's focus, a review with no photo and no link, and a photo that fails to load.
