-- brandbase 1.42.0: the reviewer's photo and a link to the reviews on Google
-- (docs/completions/review-google-link-phases-1-to-1.md).
--
-- reviews.reviewer_photo: the reviewer's profile photo as Google lists it (Review.reviewer
-- .profilePhotoUrl), an https address on a googleusercontent.com host, else null.
-- review_syncs.link: where a location's reviews open on Google, made by connect from the
-- location's place id (or its Maps link); '' once asked when Google gives neither; null before.
-- review_syncs.full_read_at: when the job last read every page of a location, past the reviews it
-- keeps unchanged. Null on each location kept before this version, so the job reads each of them
-- in full once and every review it keeps gets its photo.
--
-- Additive. A server on 1.41.0 between this migration and the promote writes none of them.

ALTER TABLE brandbase.reviews ADD COLUMN reviewer_photo text
  CHECK (reviewer_photo ~ '^https://[a-z0-9-]+\.googleusercontent\.com/' AND length(reviewer_photo) <= 2048);
ALTER TABLE brandbase.review_syncs ADD COLUMN link text
  CHECK (link = '' OR (link ~ '^https://(search\.google\.com/local/reviews\?placeid=|maps\.google\.com/|www\.google\.com/maps([/?]|$)|maps\.app\.goo\.gl/)' AND length(link) <= 2048));
ALTER TABLE brandbase.review_syncs ADD COLUMN full_read_at timestamp with time zone;
