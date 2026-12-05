import { googleApp } from './google'
import { googleCalendarApp } from './google-calendar'
import { type MakeApp } from './make'
import { metaApp } from './meta'
import { type MetaHooks } from './meta-webhooks'
import { pinterestApp } from './pinterest'
import { tiktokApp } from './tiktok'
import { type Platforms } from './routes'

/** Each platform's variables: all of them or none, with the key that seals the tokens. */
const GROUPS = {
  Pinterest: ['PINTEREST_APP_ID', 'PINTEREST_APP_SECRET', 'PINTEREST_REDIRECT_URL'],
  TikTok: ['TIKTOK_CLIENT_KEY', 'TIKTOK_CLIENT_SECRET', 'TIKTOK_REDIRECT_URL'],
  Google: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_REDIRECT_URL'],
} as const

/**
 * `REVIEWS_DEMO=on`: the staging core's Google reviews with no Google client. The reviews are seed
 * rows (`packs/brandbase/demo/staging.ts`), the AI drafts are real, nothing reads from or posts to
 * Google, and the reviews job does not run. Off unless `on`. Allowed only with
 * `CORE_ENVIRONMENT=staging` (an allow list: any other environment, or none, stops the server) and
 * never beside a Google client, so it can never stand in for the real thing.
 */
export function reviewsDemoFromEnv(env: NodeJS.ProcessEnv = process.env): boolean {
  const value = env.REVIEWS_DEMO
  if (!value || value === 'off') return false
  const problems: string[] = []
  if (value !== 'on') problems.push(`REVIEWS_DEMO: on or off, not ${value}`)
  if (env.CORE_ENVIRONMENT !== 'staging') {
    problems.push(
      `REVIEWS_DEMO: only with CORE_ENVIRONMENT=staging, not ${env.CORE_ENVIRONMENT ?? 'unset'}`,
    )
  }
  if (env.GOOGLE_CLIENT_ID) problems.push('REVIEWS_DEMO: refused with GOOGLE_CLIENT_ID set')
  if (problems.length > 0) {
    throw new Error(`invalid environment:\n${problems.map((p) => `  - ${p}`).join('\n')}`)
  }
  return true
}

/**
 * The platform apps the environment sets up, checked once at startup: a platform with only some
 * of its variables, or without a 32-byte `TOKEN_ENCRYPTION_KEY`, stops the server and names them.
 */
export function platformsFromEnv(env: NodeJS.ProcessEnv = process.env): Platforms {
  const problems: string[] = []
  // Make holds the Meta tokens: its two settings, both or none, and no key of ours.
  const makeKeys = ['MAKE_WEBHOOK_URL', 'MAKE_WEBHOOK_SECRET'] as const
  if (makeKeys.some((k) => env[k])) {
    for (const k of makeKeys.filter((k) => !env[k])) problems.push(`${k}: Make needs both`)
    if (env.MAKE_WEBHOOK_URL && !/^https:\/\//.test(env.MAKE_WEBHOOK_URL)) {
      problems.push('MAKE_WEBHOOK_URL: an https address')
    }
  }
  // Make's read-back: its own key (Make sends it to us) and the principal its moves run as.
  const readingKeys = ['MAKE_READINGS_SECRET', 'MAKE_READINGS_AS'] as const
  if (readingKeys.some((k) => env[k])) {
    for (const k of readingKeys.filter((k) => !env[k]))
      problems.push(`${k}: the read-back needs both`)
    if (env.MAKE_READINGS_SECRET && env.MAKE_READINGS_SECRET.length < 32) {
      problems.push('MAKE_READINGS_SECRET: 32 characters or more')
    }
  }
  // Our own Meta app's sign-in: all four, with the key. The app secret alone belongs to the webhook.
  const metaKeys = ['META_APP_ID', 'META_APP_SECRET', 'META_CONFIG_ID', 'META_REDIRECT_URL']
  if (['META_APP_ID', 'META_CONFIG_ID', 'META_REDIRECT_URL'].some((k) => env[k])) {
    for (const k of [...metaKeys, 'TOKEN_ENCRYPTION_KEY'].filter((k) => !env[k])) {
      problems.push(`${k}: Meta needs all its variables`)
    }
  }
  if (env.META_REDIRECT_URL && !/^https:\/\//.test(env.META_REDIRECT_URL)) {
    problems.push('META_REDIRECT_URL: an https address')
  }
  if (
    env.GOOGLE_REDIRECT_URL &&
    !/^https:\/\/[^/]+\/connect\/google$/.test(env.GOOGLE_REDIRECT_URL)
  ) {
    problems.push("GOOGLE_REDIRECT_URL: the web app's https address of /connect/google")
  }
  for (const [name, keys] of Object.entries(GROUPS)) {
    if (!keys.some((k) => env[k])) continue
    for (const k of [...keys, 'TOKEN_ENCRYPTION_KEY'].filter((k) => !env[k])) {
      problems.push(`${k}: ${name} needs all its variables`)
    }
  }
  const key = env.TOKEN_ENCRYPTION_KEY
  const masterKey = key ? Buffer.from(key, 'base64') : undefined
  if (masterKey && masterKey.length !== 32) problems.push('TOKEN_ENCRYPTION_KEY: 32 bytes, base64')
  if (problems.length > 0) {
    throw new Error(`invalid environment:\n${problems.map((p) => `  - ${p}`).join('\n')}`)
  }
  return {
    pinterest: env.PINTEREST_APP_ID
      ? pinterestApp({
          appId: env.PINTEREST_APP_ID,
          appSecret: env.PINTEREST_APP_SECRET!,
          redirectUrl: env.PINTEREST_REDIRECT_URL!,
          masterKey: masterKey!,
        })
      : undefined,
    make:
      env.MAKE_WEBHOOK_URL && env.MAKE_WEBHOOK_SECRET
        ? ({ url: env.MAKE_WEBHOOK_URL, secret: env.MAKE_WEBHOOK_SECRET } satisfies MakeApp)
        : undefined,
    readings:
      env.MAKE_READINGS_SECRET && env.MAKE_READINGS_AS
        ? { secret: env.MAKE_READINGS_SECRET, as: env.MAKE_READINGS_AS }
        : undefined,
    meta: env.META_APP_ID
      ? metaApp({
          appId: env.META_APP_ID,
          appSecret: env.META_APP_SECRET!,
          configId: env.META_CONFIG_ID!,
          redirectUrl: env.META_REDIRECT_URL!,
          masterKey: masterKey!,
        })
      : undefined,
    // The webhook stands on its verify token alone, so Meta's check passes before the app secret
    // is set; deliveries need the secret too.
    metaHooks: env.META_WEBHOOK_VERIFY_TOKEN
      ? ({
          verifyToken: env.META_WEBHOOK_VERIFY_TOKEN,
          appSecret: env.META_APP_SECRET || undefined,
          as: env.META_WEBHOOK_AS || undefined,
          captureBrand: env.META_CAPTURE_BRAND || undefined,
          captureSenders: env.META_CAPTURE_SENDERS
            ? env.META_CAPTURE_SENDERS.split(',')
                .map((s) => s.trim())
                .filter(Boolean)
            : undefined,
          // On unless "off": Meta may send no webhook while the app is in Development mode.
          pollDms: env.META_POLL_DMS !== 'off',
        } satisfies MetaHooks)
      : undefined,
    google: env.GOOGLE_CLIENT_ID
      ? googleApp({
          clientId: env.GOOGLE_CLIENT_ID,
          clientSecret: env.GOOGLE_CLIENT_SECRET!,
          redirectUrl: env.GOOGLE_REDIRECT_URL!,
          masterKey: masterKey!,
        })
      : undefined,
    // The same OAuth client, with its own grant (calendar.readonly), state and tokens.
    gcal: env.GOOGLE_CLIENT_ID
      ? googleCalendarApp({
          clientId: env.GOOGLE_CLIENT_ID,
          clientSecret: env.GOOGLE_CLIENT_SECRET!,
          redirectUrl: env.GOOGLE_REDIRECT_URL!,
          masterKey: masterKey!,
        })
      : undefined,
    tiktok: env.TIKTOK_CLIENT_KEY
      ? tiktokApp({
          clientKey: env.TIKTOK_CLIENT_KEY,
          clientSecret: env.TIKTOK_CLIENT_SECRET!,
          redirectUrl: env.TIKTOK_REDIRECT_URL!,
          masterKey: masterKey!,
        })
      : undefined,
  }
}
