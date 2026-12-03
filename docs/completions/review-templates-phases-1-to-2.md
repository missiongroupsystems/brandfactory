# Review reply templates: phases 1 to 2

Plan: `review-templates-plan.md` beside this file; proposal: `review-templates-proposal.md`.
Branch `feat/review-templates`; web 2.86.0, pack 1.31.0, migration `0037_review_guides.sql`
(additive, with the seed). Not released or deployed yet.

## Phase 1

### The guide

- Each brand's Brand Kit holds a guide for its replies to Google reviews
  (`brand_kits.review_guide`, null for none): the tone, the adopt and avoid pairs, a default
  email, one email per outlet (with an optional Google location id), and the templates. A
  template has a sentiment, a name, an "applies when" hint and its words; one for a rating with
  no words also has its stars.
- Each save is a new version in `review_guide_versions` (insert only, row rules by brand).
  `kit.review_guide` reads the guide and its versions; `kit.review_guide_save` saves one on top
  of `base`, and refuses a save over a newer version (`kit.guide_current`, `STALE`).
  `review_guide_edited` trims the guide and leaves out its blank parts.
- The source data is `packages/web-next/src/data/review-guides.ts`, the doc's words exactly.

### The seed

- The end of migration 0037 loads each guide into its brand when the brand exists and has none,
  as version 1 by "Brand Autoreply Templates". `packs/brandbase/demo/review-guides.ts` writes that
  SQL from the data file; `packs/brandbase/review-guides.test.ts` keeps the two the same.
- Petra, Casa Vostra, Chin Mee Chin, Carlitos and Temper have guides from the doc's first
  export; Firebird (10 templates) and Willow (17) from its second. The two team notes in the doc
  stay out. Firebird's and Willow's serious-complaint replies keep the manager's signature. The
  client calls Firebird's and Willow's templates not final yet.

### The drafts

- `packages/connect/src/brandbase/review-drafts.ts`: with a guide, the model gets the templates,
  the tone, the pairs and one email (`emailFor`: the location's id, then the outlet's name in the
  location's name, then the default). It fills placeholders from the review only, with the first
  name only.
- A rating with no words takes its template with the name and the email filled, and asks no model
  (`freeDraft`).
- `flawOf` refuses a reply with a placeholder left, an email the guide does not give, or no
  template named; the drafter asks once more under the same caps, ledger and lock.
- Each draft keeps its template (`review_drafts.template`); the Reviews page shows it beside
  "Draft ready".

## Phase 2

### What the owner picked

- Three looks of "Review replies" went up behind `?look=a|b|c`: A, the page; B, tabs by
  sentiment; C, an index. The owner picked **C**. A, B and `?look=` are gone.

### Review replies on the Brand page

- `features/brand/replies/replies-section.tsx` (`RepliesSection`): the template names on the left
  under Positive, Mixed and Negative, with "Tone and contact" first and "+ New template" last; the
  one picked on the right, in full, with Edit in place. A phone has one list ("Pick a template")
  and "+ New" above the picked item instead of the index, and stacks each outlet's name over its
  email and each adopt over its avoid. The adopt and avoid fields grow with their words.
- An open edit of the tone and contact waits under its item while the person picks a template, and
  a template saved meanwhile is kept when the tone saves after it.
- `guide-store.ts` holds the guide outside React (`GET`/`PUT /brands/:b/kit/review-guide` on the
  core); `replies-parts.tsx` holds the fields and the reading of a guide at rest.

### Each draft says what it used

- `templateOf` (`features/reviews/model.ts`) reads the draft on screen: the template it followed
  shows beside "Draft ready"; a draft that followed none shows nothing there.
- The owner asked to remove the "In … voice" line beside Regenerate. It is gone for every draft.

### Checks

- Tests: `replies.test.tsx` (the index, edits, a stale save, a bad email, a new template) and
  `model.test.ts` (what each draft used).
- Playwright at 1440 × 900 and on an iPhone 15: at rest, one template open, an edit, and Temper.
