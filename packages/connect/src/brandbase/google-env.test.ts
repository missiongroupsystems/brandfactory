import { describe, expect, it, vi } from 'vitest'
import { platformsFromEnv } from './env'
import { reviewsFromEnv } from './google-reviews'
import {
  DEFAULT_DAILY_USD,
  draftsFromEnv,
  firstName,
  replyOf,
  reviewDrafter,
} from './review-drafts'

const KEY = Buffer.alloc(32, 1).toString('base64')
const GOOGLE = {
  GOOGLE_CLIENT_ID: 'id',
  GOOGLE_CLIENT_SECRET: 'secret',
  GOOGLE_REDIRECT_URL: 'https://branding.missionsystems.ai/connect/google',
  TOKEN_ENCRYPTION_KEY: KEY,
}

describe('Google’s settings', () => {
  it('sets Google up with all three variables and the key, and leaves it off with none', () => {
    expect(platformsFromEnv(GOOGLE).google).toBeDefined()
    expect(platformsFromEnv({}).google).toBeUndefined()
  })

  it('stops the server with only some of them, or a redirect that is not /connect/google over https', () => {
    expect(() => platformsFromEnv({ GOOGLE_CLIENT_ID: 'id', TOKEN_ENCRYPTION_KEY: KEY })).toThrow(
      /GOOGLE_CLIENT_SECRET: Google needs all its variables/,
    )
    expect(() =>
      platformsFromEnv({ ...GOOGLE, GOOGLE_REDIRECT_URL: 'http://x.test/connect/google' }),
    ).toThrow(/GOOGLE_REDIRECT_URL/)
    expect(() =>
      platformsFromEnv({ ...GOOGLE, GOOGLE_REDIRECT_URL: 'https://x.test/connect/pinterest' }),
    ).toThrow(/GOOGLE_REDIRECT_URL/)
    const { TOKEN_ENCRYPTION_KEY: _, ...noKey } = GOOGLE
    expect(() => platformsFromEnv(noKey)).toThrow(/TOKEN_ENCRYPTION_KEY/)
  })

  it('turns the drafts on with a key only, with a $1 day by default, and refuses a cap that is no amount', () => {
    expect(draftsFromEnv({})).toBeUndefined()
    expect(draftsFromEnv({ REVIEWS_OPENROUTER_API_KEY: 'k' })).toMatchObject({
      dailyUsd: DEFAULT_DAILY_USD,
      perReview: 5,
    })
    expect(
      draftsFromEnv({
        REVIEWS_OPENROUTER_API_KEY: 'k',
        REVIEWS_DAILY_USD: '0.5',
        REVIEWS_DRAFTS_PER_REVIEW: '3',
      }),
    ).toMatchObject({ dailyUsd: 0.5, perReview: 3 })
    expect(
      draftsFromEnv({
        REVIEWS_OPENROUTER_API_KEY: 'k',
        REVIEWS_MODEL: 'deepseek/deepseek-chat-v3.1',
      }),
    ).toMatchObject({ model: 'deepseek/deepseek-chat-v3.1' })
    expect(draftsFromEnv({ REVIEWS_OPENROUTER_API_KEY: 'k' })).toMatchObject({
      model: 'deepseek/deepseek-v4.1-flash',
    })
    for (const bad of [
      { REVIEWS_DAILY_USD: 'lots' },
      { REVIEWS_DAILY_USD: '-1' },
      { REVIEWS_DRAFTS_PER_REVIEW: '30' },
      // Only DeepSeek's models: no Claude, no other, and no router that picks one.
      { REVIEWS_MODEL: 'anthropic/claude-opus-4' },
      { REVIEWS_MODEL: 'openai/gpt-5' },
      { REVIEWS_MODEL: 'openrouter/auto' },
      { REVIEWS_MODEL: 'deepseek/' },
    ]) {
      expect(() => draftsFromEnv({ REVIEWS_OPENROUTER_API_KEY: 'k', ...bad })).toThrow(
        /invalid environment/,
      )
    }
  })

  it('runs the reviews job as REVIEWS_AS, else the webhook’s principal, and says so when it has none', () => {
    expect(reviewsFromEnv({ REVIEWS_AS: 'a', META_WEBHOOK_AS: 'b' })).toEqual({ as: 'a' })
    expect(reviewsFromEnv({ META_WEBHOOK_AS: 'b' })).toEqual({ as: 'b' })
    expect(reviewsFromEnv({ REVIEWS_AS: 'a', GOOGLE_REVIEWS: 'off' })).toBeUndefined()
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    expect(reviewsFromEnv({})).toBeUndefined()
    expect(warn).toHaveBeenCalledOnce()
    warn.mockRestore()
  })
})

describe('the model’s draft', () => {
  it('takes the reply from the answer’s JSON, and nothing from an answer with none', () => {
    expect(replyOf('```json\n{"reply": " Grazie! "}\n```')).toBe('Grazie!')
    expect(replyOf('{"reply": ""}')).toBe(null)
    expect(replyOf('no json')).toBe(null)
    expect(replyOf('{"text": "x"}')).toBe(null)
  })

  it('gives the model a first name only, and none for an anonymous reviewer', () => {
    expect(firstName('Wei Ling Ong', false)).toBe('Wei')
    expect(firstName('Wei Ling Ong', true)).toBe(null)
    expect(firstName('@@@', false)).toBe(null)
  })
})

describe('the drafter and its ledger', () => {
  const input = {
    brandName: 'Casa',
    voice: {},
    stars: 5,
    author: 'Wei',
    anonymous: false,
    text: '',
  }
  const config = {
    apiKey: 'k',
    model: 'deepseek/deepseek-v4.1-flash',
    providers: [],
    dailyUsd: 1,
    perReview: 5,
    upstream: 'https://or.test',
  }

  it('asks nothing while the ledger or its reach does not read, and asks again on the next press', async () => {
    const answer = vi.fn(
      async () =>
        new Response(
          JSON.stringify({ choices: [{ message: { content: '{"reply": "Grazie!"}' } }] }),
          { status: 200 },
        ),
    )
    let spentFails = true
    let reachFails = true
    const drafter = reviewDrafter(config, {
      now: () => new Date('2026-10-06T04:00:00Z'),
      spentToday: async () => {
        if (spentFails) throw new Error('down')
        return { usd: 0, brands: {} }
      },
      record: async () => undefined,
      reaches: async () => {
        if (reachFails) throw new Error('down')
        return true
      },
      fetch: answer as unknown as typeof fetch,
    })
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    expect(await drafter.write(input, 'casa', 'r1')).toBe('down')
    reachFails = false
    expect(await drafter.write(input, 'casa', 'r1')).toBe('down')
    expect(answer).not.toHaveBeenCalled()
    spentFails = false
    expect(await drafter.write(input, 'casa', 'r1')).toMatchObject({ text: 'Grazie!' })
    errors.mockRestore()
  })
})
