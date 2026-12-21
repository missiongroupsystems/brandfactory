# Review photos and a link to Google: plan

Pack 1.42.0, migration `0044_review_photos_links.sql`. Changelog 2.99.0.

## What the owner asked

On the Inbox's Reviews tab (production, Casa Vostra):

1. A small link on the open review that opens the review on Google, beside the reviewer's name,
   with Google's logo. When the pointer is over the review, the logo lifts a little and an arrow
   shows, so the person sees that it opens Google.
2. The reviewer's profile photo in place of the initials, in the list and in the open review.
3. No small tags in the open review's head ("Draft ready", the template's name).

## What Google gives

- **Photo.** The v4 `Review.reviewer` has `profilePhotoUrl` and `isAnonymous`. The photo is an
  https address on a `googleusercontent.com` host.
- **Link.** The API names no page for one review: `Review.name` is an API resource
  (`accounts/…/locations/…/reviews/…`), not a page. Business Information `Location.metadata`
  (`readMask=metadata`) gives `placeId`, `mapsUri` (the place on Google Maps) and `newReviewUri`
  (the page to *write* a review). The best page to *read* a location's reviews is
  `https://search.google.com/local/reviews?placeid=<placeId>`, which opens the place with its
  reviews in view. With no place id the link is `mapsUri`; with neither, no link shows.
  `newReviewUri` is not used: it opens the form to write a review.

## The steps

1. Migration 0044: `reviews.reviewer_photo` (checked: https on a googleusercontent.com host),
   `review_syncs.link` ('' when asked and Google gave none), `review_syncs.full_read_at`.
2. `review.upsert` takes `photo` on each item; a review stored unchanged takes a new photo, and only
   the photo, and is not answered (so the job's count and its stop are as before).
3. `review.synced` takes `link` and `full`; `account.google_list` gives `link` and `fullAt`;
   `review.list` gives `photo` and `link` on each review.
4. connect: `reviewOf` keeps the photo (none for an anonymous reviewer); `google.link()` reads the
   location's metadata once; the job reads a location with no `fullAt` in full once.
5. web-next: `Face` (photo, or initials when there is none or it fails to load) in the list rows
   and the open review; `OnGoogle` beside the name; the head's status tag goes.
