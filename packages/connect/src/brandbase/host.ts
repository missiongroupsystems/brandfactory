import { serveCore } from '@brandfactory/core/src/server'
import { calendarFeedRoutes } from './calendar-feed'
import { creatorStats, startCreatorStats, statsFromEnv } from './creator-stats'
import { creatorTags, startCreatorTags, tagsFromEnv } from './creator-tags'
import { platformsFromEnv } from './env'
import { socialConnector } from './make'
import { metaHandler } from './meta-capture'
import { metaPoll, startMetaPoll } from './meta-poll'
import { metaSender } from './meta-post'
import { accountRoutes } from './routes'

/**
 * The server: the core, with the brands' own accounts beside it. The routes run the Pinterest
 * sign-in and read the brand's board live, run the TikTok sign-in and send a planned video to the
 * brand's TikTok inbox as a draft, and keep each brand's Instagram account and Facebook Page. The
 * `social` connector posts due Instagram and Facebook jobs through our own Meta app for an account
 * linked by its sign-in, through Make otherwise, and refuses every other account. With an
 * OpenRouter key, a job tags the roster's creators every five minutes. Each person's calendar feed
 * (`calendar-feed.ts`) is an iCalendar address a calendar app reads.
 */
const platforms = platformsFromEnv()
// The creator tags' model calls: off without TAGS_OPENROUTER_API_KEY (creator-tags.ts).
const tags = tagsFromEnv()
// The creators' monthly Instagram stats: off with CREATOR_STATS=off or no principal (creator-stats.ts).
const stats = platforms.meta ? statsFromEnv() : undefined

await serveCore((core) => {
  const signedReadUrl =
    core.files && ((key: string, ttl: number) => core.files!.store.signedReadUrl(key, ttl))
  const meta = metaHandler(core, platforms.meta, platforms.metaHooks)
  // The regular reads of Instagram comments and, while Meta sends no webhooks, of DMs: Fly runs
  // one machine, so one loop.
  const hooks = platforms.metaHooks
  if (platforms.meta && hooks?.as) {
    startMetaPoll(
      metaPoll(core, platforms.meta, meta.handle, { as: hooks.as, dms: hooks.pollDms !== false }),
    )
  }
  if (tags) startCreatorTags(creatorTags(core, platforms.meta, tags))
  if (stats) startCreatorStats(creatorStats(core, platforms.meta, stats))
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
      // Each person's calendar feed, which Google Calendar and Lark read with no sign-in.
      app.route('/', calendarFeedRoutes(core))
    },
  }
})
