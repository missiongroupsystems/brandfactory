import { Refused } from '@brandfactory/core/src/errors'
import { serveCore } from '@brandfactory/core/src/server'
import { calendarFeedRoutes } from './calendar-feed'
import { launchpadCalendarRoutes, launchpadFromEnv } from './launchpad-calendar'
import { creatorStats, startCreatorStats, statsFromEnv } from './creator-stats'
import { creatorTags, startCreatorTags, tagsFromEnv } from './creator-tags'
import { platformsFromEnv } from './env'
import { insightsFromEnv, insightsJob, insightsRoutes, startInsights } from './insights-job'
import { reviewsJob, startReviews } from './google-reviews'
import { calendarFromEnv, calendarJob, startCalendar } from './google-calendar-sync'
import { socialConnector } from './make'
import { metaHandler } from './meta-capture'
import { metaPoll, startMetaPoll } from './meta-poll'
import { metaSender } from './meta-post'
import { pictureJob, startPictures } from './picture-job'
import { reviewDrafter, type Spent } from './review-drafts'
import { draftsNowRoutes } from './review-drafts-now'
import { reviewsSetup } from './reviews-setup'
import { accountRoutes } from './routes'
import { call } from '@brandfactory/core/src/run'
import { PACK } from './accounts'

/**
 * The server: the core, with the brands' own accounts beside it. The routes run the Pinterest
 * sign-in and read the brand's board live, run the TikTok sign-in and send a planned video to the
 * brand's TikTok inbox as a draft, and keep each brand's Instagram account and Facebook Page. The
 * `social` connector posts due Instagram and Facebook jobs through our own Meta app for an account
 * linked by its sign-in, through Make otherwise, and refuses every other account. With an
 * OpenRouter key, a job tags the roster's creators every five minutes. Each person's calendar feed
 * (`calendar-feed.ts`) is an iCalendar address a calendar app reads. With a Google client, each
 * brand links a Business Profile location, and a job reads its reviews every 15 minutes, with an
 * AI draft of each new review's reply when an OpenRouter key is set (`google-reviews.ts`); each
 * brand may also pick Google calendars, whose events a job reads every 15 minutes
 * (`google-calendar-sync.ts`). A job reads each linked Instagram account's posts and stories with
 * their counts for the Insights page (`insights-job.ts`). A job reads the profile picture of each
 * creator and collaborator added (`picture-job.ts`).
 */
const platforms = platformsFromEnv()
// The creator tags' model calls: off without TAGS_OPENROUTER_API_KEY (creator-tags.ts).
const tags = tagsFromEnv()
// The creators' monthly Instagram stats: off with CREATOR_STATS=off or no principal (creator-stats.ts).
const stats = platforms.meta ? statsFromEnv() : undefined
// The Insights page's readings: off with INSIGHTS_JOB=off or no principal (insights-job.ts).
const insights = platforms.meta ? insightsFromEnv() : undefined
// Google reviews: the job's principal, the AI drafts and whether the job runs; with
// REVIEWS_DEMO=on (staging), the drafts without Google and no job (reviews-setup.ts).
const { demo, reviews, drafts, job: reviewsJobOn } = reviewsSetup(platforms)
platforms.reviewsDemo = demo
// Google Calendar: the job's principal (off without one, or with GOOGLE_CALENDAR=off).
const calendar = platforms.gcal ? calendarFromEnv() : undefined
// Launchpad's shared calendars: LAUNCHPAD_SECRET, LAUNCHPAD_AS and LAUNCHPAD_WEB_URL, all three
// or none; with none, the routes answer 503 (launchpad-calendar.ts).
const launchpad = launchpadFromEnv()

await serveCore((core) => {
  const signedReadUrl =
    core.files && ((key: string, ttl: number) => core.files!.store.signedReadUrl(key, ttl))
  const meta = metaHandler(core, platforms.meta, platforms.metaHooks)
  // The regular reads of Instagram comments and, while Meta sends no webhooks, of DMs: Fly runs
  // one machine, so one loop.
  const hooks = platforms.metaHooks
  if (platforms.meta && hooks?.as) {
    startMetaPoll(
      metaPoll(core, platforms.meta, meta.handle, {
        as: hooks.as,
        dms: hooks.pollDms !== false,
        capture: meta.capture,
      }),
    )
  }
  // Off with no principal, or no storage to keep a picture in.
  if (platforms.meta && hooks?.as && core.files) {
    startPictures(pictureJob(core, platforms.meta, { as: hooks.as }))
  }
  if (tags) startCreatorTags(creatorTags(core, platforms.meta, tags))
  const reads = insights && platforms.meta ? insightsJob(core, platforms.meta, insights) : undefined
  if (reads) startInsights(reads)
  if (stats) startCreatorStats(creatorStats(core, platforms.meta, stats))
  // The spend ledger, read and written as the job's principal, which must reach every brand
  // with drafts: the day's spend after a restart counts from it. Without the principal, drafts
  // stay off.
  if (drafts && reviews) {
    const asJob = (op: string, input: Record<string, unknown>) =>
      call(core, {
        authorization: undefined,
        as: reviews.as,
        internal: true,
        pack: PACK,
        op,
        input,
      })
    platforms.drafts = reviewDrafter(drafts, {
      now: core.now,
      spentToday: async () => (await asJob('review.spend_today', {})) as Spent,
      record: (brand, usd) => asJob('review.spend_add', { brand, usd }),
      // `account.read` refuses a brand the principal does not reach as not found; any other
      // failure is no answer.
      reaches: (brand) =>
        asJob('account.read', { brand, platform: 'google' }).then(
          () => true,
          (err: unknown) => {
            if (err instanceof Refused && err.status === 404) return false
            throw err
          },
        ),
    })
  }
  if (reviewsJobOn && platforms.google && reviews) {
    startReviews(reviewsJob(core, platforms.google, reviews, platforms.drafts))
  }
  if (platforms.gcal && calendar) startCalendar(calendarJob(core, platforms.gcal, calendar))
  return {
    connectors: {
      social: socialConnector({
        make: platforms.make,
        meta: platforms.meta && metaSender(core, platforms.meta, signedReadUrl),
        signedReadUrl,
      }),
    },
    routes: (app) => {
      app.route('/', accountRoutes(core, platforms, meta))
      // Refresh on the Insights page: the same job, for one brand, now.
      app.route('/', insightsRoutes(core, reads))
      // Each person's calendar feed, which Google Calendar and Lark read with no sign-in.
      app.route('/', calendarFeedRoutes(core))
      // Each brand's calendar in Launchpad's shared calendars, read and changed by Launchpad's
      // server with its own key, as the person it names.
      app.route('/', launchpadCalendarRoutes(core, launchpad))
      // The owner's one-off run of every due review's draft, with the job's drafter and principal.
      app.route('/', draftsNowRoutes(core, { as: reviews?.as, drafter: platforms.drafts }))
    },
  }
})
