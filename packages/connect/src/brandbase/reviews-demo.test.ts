import { describe, expect, it } from 'vitest'
import { platformsFromEnv, reviewsDemoFromEnv } from './env'
import { CONFIG, fakeOpenRouter } from './google-fakes'
import { STAGING_NO_POST } from './google-routes'
import { reviewDrafter } from './review-drafts'
import { reviewsSetup } from './reviews-setup'
import { NOW, serve } from './test-core'

const STAGING = { REVIEWS_DEMO: 'on', CORE_ENVIRONMENT: 'staging' }

describe('REVIEWS_DEMO', () => {
  it('is off unless on, and on with CORE_ENVIRONMENT=staging', () => {
    expect(reviewsDemoFromEnv({})).toBe(false)
    expect(reviewsDemoFromEnv({ REVIEWS_DEMO: 'off' })).toBe(false)
    expect(reviewsDemoFromEnv(STAGING)).toBe(true)
    expect(() => reviewsDemoFromEnv({ ...STAGING, REVIEWS_DEMO: 'yes' })).toThrow(
      /REVIEWS_DEMO: on or off/,
    )
  })

  it('stops the server in any environment but staging, or beside a Google client', () => {
    for (const env of ['production', 'local', 'Staging', undefined]) {
      expect(() => reviewsDemoFromEnv({ REVIEWS_DEMO: 'on', CORE_ENVIRONMENT: env })).toThrow(
        /only with CORE_ENVIRONMENT=staging/,
      )
    }
    expect(() => reviewsDemoFromEnv({ ...STAGING, GOOGLE_CLIENT_ID: 'id' })).toThrow(
      /refused with GOOGLE_CLIENT_ID set/,
    )
  })

  it('sets up no Google client', () => {
    expect(platformsFromEnv(STAGING).google).toBeUndefined()
  })
})

describe('the host’s reviews wiring', () => {
  const env = { REVIEWS_AS: 'agent', REVIEWS_OPENROUTER_API_KEY: 'k' }

  it('on the demo: the principal and the drafts, and no reviews job', () => {
    const got = reviewsSetup({}, { ...env, ...STAGING })
    expect(got).toMatchObject({ demo: true, reviews: { as: 'agent' }, job: false })
    expect(got.drafts).toMatchObject({ apiKey: 'k', model: 'deepseek/deepseek-v4.1-flash' })
  })

  it('without the demo and without Google: nothing, as before', () => {
    expect(reviewsSetup({}, { ...env, CORE_ENVIRONMENT: 'staging' })).toEqual({
      demo: false,
      reviews: undefined,
      drafts: undefined,
      job: false,
    })
  })

  it('stops the server when the demo is asked for outside staging', () => {
    expect(() =>
      reviewsSetup({}, { ...env, REVIEWS_DEMO: 'on', CORE_ENVIRONMENT: 'production' }),
    ).toThrow(/only with CORE_ENVIRONMENT=staging/)
  })
})

describe('the staging reviews', () => {
  /** The core with a seeded Google account and review for casa, as `demo/staging.ts` writes them. */
  async function staging(opts: { demo?: boolean; drafts?: boolean } = {}) {
    const or = fakeOpenRouter()
    const late: { t?: Awaited<ReturnType<typeof serve>> } = {}
    const drafts =
      opts.drafts === false
        ? undefined
        : reviewDrafter(CONFIG, {
            now: () => late.t?.core.now() ?? NOW,
            spentToday: async () => ({ usd: 0, brands: {} }),
            record: async () => undefined,
            reaches: async () => true,
            fetch: or.fetch as unknown as typeof globalThis.fetch,
          })
    const t = await serve({ drafts, reviewsDemo: opts.demo ?? true })
    late.t = t
    await t.db.query(
      `insert into brandbase.accounts (brand_id, platform, account_id, username, tokens, details, connected_by)
       values ('casa', 'google', 'staging-casa', 'Staging demo', 'none',
         '{"locations": [{"account": "0", "id": "9100000000000000001", "title": "Casa Vostra (staging)"}]}', 'staging-seed')`,
    )
    await t.db.query(
      `insert into brandbase.reviews (brand_id, review_id, location, stars, author, text, created_at, updated_at)
       values ('casa', 'cv-r1', '9100000000000000001', 2, 'Wei Ling Ong', 'Cold pasta.', $1, $1)`,
      [new Date(NOW.getTime() - 3_600_000)],
    )
    return { ...t, or }
  }

  it('reports AI drafts on, and no Google Business Profile', async () => {
    const t = await staging()
    const res = await t.call('GET', '/platforms')
    expect(res.data).toMatchObject({ gbp: false, reviewDrafts: true })
  })

  it('reports no AI drafts without the demo', async () => {
    const off = await staging({ demo: false })
    expect((await off.call('GET', '/platforms')).data).toMatchObject({
      gbp: false,
      reviewDrafts: false,
    })
  })

  it('reports no AI drafts on the demo without an OpenRouter key', async () => {
    const noKey = await staging({ drafts: false })
    expect((await noKey.call('GET', '/platforms')).data).toMatchObject({ reviewDrafts: false })
  })

  it('writes a real draft for a seeded review, through the model', async () => {
    const t = await staging()
    const res = await t.call('POST', '/brands/casa/reviews/cv-r1/draft', { first: true })
    expect(res.status).toBe(200)
    expect(res.data).toMatchObject({ n: 1, free: false })
    expect(t.or.fetch).toHaveBeenCalledTimes(1)
  })

  it('refuses Post reply with a plain message, and claims nothing', async () => {
    const t = await staging()
    const res = await t.call('POST', '/brands/casa/reviews/cv-r1/reply', { text: 'Sorry.' })
    expect(res).toMatchObject({ status: 409, data: { code: 'STAGING', message: STAGING_NO_POST } })
    expect(await t.db.query('select * from brandbase.review_replies')).toEqual([])
  })
})
