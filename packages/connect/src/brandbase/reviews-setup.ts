import { reviewsDemoFromEnv } from './env'
import { reviewsFromEnv } from './google-reviews'
import { draftsFromEnv } from './review-drafts'
import { type Platforms } from './routes'

/**
 * The host's Google reviews wiring, read once at startup (`host.ts`): whether this is staging's
 * demo (`REVIEWS_DEMO=on`), the job's principal (`REVIEWS_AS`), the AI drafts' settings, and
 * whether the reviews job runs. With a Google client: all of them, and the job. On the demo: the
 * principal and the drafts, with no job, as nothing may read from Google. Otherwise none.
 */
export function reviewsSetup(
  platforms: Pick<Platforms, 'google'>,
  env: NodeJS.ProcessEnv = process.env,
) {
  const demo = reviewsDemoFromEnv(env)
  const on = Boolean(platforms.google || demo)
  return {
    demo,
    reviews: on ? reviewsFromEnv(env) : undefined,
    drafts: on ? draftsFromEnv(env) : undefined,
    job: Boolean(platforms.google),
  }
}
