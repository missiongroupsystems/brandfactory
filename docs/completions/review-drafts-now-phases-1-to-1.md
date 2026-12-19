# Review drafts now — phase 1

## Phase 1: one run for every due draft

**Ask.** The owner wanted an AI reply draft for every Google review on production with none
(about 1,541), at once. The reviews job drafts at most 10 reviews a run, every 15 minutes, and a
brand may spend at most half of the day's cap.

**Built.**

- `packages/connect/src/brandbase/review-drafts-now.ts`: `POST /reviews/drafts-now?max_usd=N`
  starts one run on the server; `GET /reviews/drafts-now` reads the last one. Only a company's
  owner or admin starts it. It runs as the reviews job's principal (`REVIEWS_AS`) with the job's
  drafter, so it needs no new secret.
- Pack 1.39.0: `review.draft_due` takes an optional `all`. With it, a review of any age is due;
  the job keeps its 30 days. The run sends `all: true`.
- The run reads `review.draft_due` in pages of 50 and drafts four reviews at a time until none is
  due. A review that is `busy` (the job or a person drafts it now) or failed goes on the skip list.
  It stops at its cap, on `down` or `lost` (OpenRouter or the ledger), past 500 skipped reviews
  (the most `review.draft_due` leaves out), or after 400 pages.
- `review-drafts.ts`: `drafter.capped(usd)` shares the model (DeepSeek only), the lock on a
  review, the day's count and the ledger with the job. Each request out is held at the dearest
  answer of the run so far (at least `HOLD_USD`) against the run's cap. The day's cap and a brand's
  share do not stop it. Its spend goes into the day's ledger and count, so after the run the job
  and Regenerate stop at the day's cap if the run passed it.
- `google-reviews.ts`: `draftDue` and `draftOne` are the job's steps, shared with the run.
- `.github/workflows/production.yml`: the task `review-drafts`, input `max_usd` (default 10, above
  0, at most 20, checked in the workflow and on the server). It prints one line:
  `drafted free failed skipped usd cap stopped`.

**Run it.**

1. Release the pack 1.39.0 (the `release` task, `version` 1.39.0).
2. Deploy the server (the `deploy` task).
3. Dispatch `review-drafts` with `max_usd`.

**Limits.**

- The cap holds as long as no answer costs more than the dearest answer seen so far; the first
  four answers are held at `HOLD_USD` ($0.005). A DeepSeek answer costs about $0.0003.
- A run that passes the day's cap (`REVIEWS_DAILY_USD`, $10 on production) leaves no paid draft
  for the job or Regenerate until the next UTC day.

**Tests.** `review-drafts-now.test.ts` (10), `google-reviews.test.ts` (29) and the pack tests (`packs.test.ts`, with a case for `all`) pass.
