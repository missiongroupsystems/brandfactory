# Review reply templates: implementation plan

The proposal is `review-templates-proposal.md`. Branch `feat/review-templates`, pack 1.31.0,
migration `0037_review_guides.sql` (additive). No real OpenRouter call: every test uses a fake.

## Phase 1: the guide, the drafts and three looks of the edit screen

1. **Data.** `packages/web-next/src/data/review-guides.ts`: the doc's guides by brand id (petra,
   casa-vostra, chin-mee-chin, carlitos, temper), every template's words exactly as written, the
   😊 in Carlitos's kept. Firebird and Willow had none in the first export; the second export added them (10 and 17
   templates), and the seed loads them too.
2. **Pack.** Migration 0037: `brand_kits.review_guide` (jsonb, null for none),
   `review_guide_versions` (row rules by brand, insert only), `review_drafts.template`, and
   `review_guide_edited` (trims, drops blank parts, orders a star range). Moves:
   `kit.review_guide` (the guide and its versions) and `kit.review_guide_save` (a new version;
   `base` refuses a save over a newer one, rule `kit.guide_current`; rule `kit.guide_ids_free`).
   `review.voice` and `review.draft_due` add the guide, the review's location and the location's
   name; `review.draft_add` keeps `template`; `review.list` shows it. Cases in
   `tests/review-guides.json`.
3. **Seed.** The end of migration 0037 loads each guide into its brand when the brand exists and
   has none, as version 1 by "Brand Autoreply Templates". `packs/brandbase/demo/review-guides.ts`
   writes that SQL from the data file; `packs/brandbase/review-guides.test.ts` keeps the two the
   same and runs the migration on a database with brands. `demo/seed.ts` loads them too.
4. **Drafts.** `packages/connect/src/brandbase/review-drafts.ts`: with a guide, `GUIDE_SYSTEM` and
   the guide in the prompt, the email from `emailFor` (the location's id, then the outlet's name in
   the location's name, then the default); a rating with no words takes `noTextCase` filled by
   `filled` with no model call; `flawOf` rejects a placeholder left or an email the guide does not
   give, and the drafter asks once more under the caps. The job and Regenerate pass `template` to
   `review.draft_add`. Tests in `review-guides.test.ts`.
5. **Reviews page.** `Review.templates`; `templateOf` names the template of the draft on screen;
   `StatusMark` shows "Draft ready · Food · Casa Vostra template". The demo's Casa Vostra drafts
   follow its guide.
6. **Brand page.** `features/brand/replies/`: the store (`guide-store.ts`; routes
   `GET`/`PUT /brands/:b/kit/review-guide`), the shared parts, and looks A, B and C behind
   `?look=`. Tests in `replies.test.tsx`.
7. **Checks.** Playwright at 1440x900 on the demo: the Reviews page with a positive template
   draft, a negative with the outlet's email and a rating with no words; each look on Casa Vostra
   and on Temper. A fresh review of the whole diff until a pass has no high or medium item. The
   full gate.

## Phase 2: after the owner's pick

The owner picked **C**, the index.

1. Keep look C as the only layout; delete A, B, the `?look=` flag and their tests.
2. Label each draft by the template the draft itself used, beside "Draft ready". Remove the
   "In … voice" line beside Regenerate (the owner's ask).
3. Move this plan and the proposal to `docs/completions/` beside the completion document
   (`review-templates-phases-1-to-2.md`).

## After the merge

1. Release pack 1.31.0 and deploy; check on production that the seed loaded Petra, Casa Vostra,
   Chin Mee Chin and Temper. Casa Vostra's outlet email is found by the outlet's name in its
   linked location's name: check that name, or add a default email on the Brand page. A picker
   that ties an outlet to a location id (`emails[].location`, which the drafter reads first) is
   not built yet.
