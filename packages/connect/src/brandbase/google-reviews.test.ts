import { describe, expect, it, vi } from 'vitest'
import { bound } from './accounts'
import { readFileSync } from 'node:fs'
import type { Op } from '@brandfactory/core/src/pack'
import type { LiveVersion } from '@brandfactory/core/src/registry'
import { validate } from '@brandfactory/core/src/run'
import { reviewOf } from './google'
import { fakeOpenRouter, gReview, HOUR, setup, type Json } from './google-fakes'
import { itemsFor } from './google-reviews'
import { NOW } from './test-core'

describe('Post reply', () => {
  async function withReview() {
    const t = await setup()
    await t.connect()
    await t.pick()
    t.g.state.reviews = [
      gReview('r1', 'TWO', '2026-10-05T10:00:00Z'),
      gReview('r2', 'FIVE', '2026-10-04T10:00:00Z'),
    ]
    await t.job(null).once()
    t.g.calls.length = 0
    return t
  }

  it('sends the reply to Google and keeps Google’s answer on the review', async () => {
    const t = await withReview()
    const res = await t.call('POST', '/brands/casa/reviews/r1/reply', {
      text: '  Sorry, Wei Ling.  ',
    })
    expect(res.data).toEqual({
      status: 'sent',
      reply: { text: 'Sorry, Wei Ling.', at: '2026-10-06T04:00:02.000Z', state: 'PENDING' },
    })
    expect(t.g.state.replies).toEqual([
      { location: '9001', review: 'r1', comment: 'Sorry, Wei Ling.' },
    ])
    const r1 = (await t.list()).reviews.find((r: { id: string }) => r.id === 'r1')
    expect(r1).toMatchObject({
      reply: { text: 'Sorry, Wei Ling.', state: 'PENDING' },
      job: { status: 'sent' },
    })
  })

  it('an edit replaces the reply', async () => {
    const t = await withReview()
    await t.call('POST', '/brands/casa/reviews/r1/reply', { text: 'Sorry.' })
    t.setNow(new Date(NOW.getTime() + 60_000))
    const res = await t.call('POST', '/brands/casa/reviews/r1/reply', {
      text: 'Sorry, Wei Ling. Come back.',
    })
    expect(res.status).toBe(200)
    expect(t.g.state.replies.map((r) => r.comment)).toEqual([
      'Sorry.',
      'Sorry, Wei Ling. Come back.',
    ])
    const r1 = (await t.list()).reviews.find((r: { id: string }) => r.id === 'r1')
    expect(r1.reply.text).toBe('Sorry, Wei Ling. Come back.')
  })

  it('a refusal keeps a short reason and the words, never Google’s message, and a Retry sends it', async () => {
    const t = await withReview()
    t.g.state.replyStatus = 403
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const res = await t.call('POST', '/brands/casa/reviews/r1/reply', { text: 'Sorry.' })
    expect(res).toMatchObject({ status: 502, data: { code: 'GOOGLE_REFUSED' } })
    expect(JSON.stringify(errors.mock.calls)).not.toContain('secret words')
    errors.mockRestore()
    const r1 = (await t.list()).reviews.find((r: { id: string }) => r.id === 'r1')
    expect(r1).toMatchObject({
      reply: null,
      job: { status: 'failed', reason: 'GOOGLE_REFUSED', text: 'Sorry.' },
    })
    t.g.state.replyStatus = null
    t.setNow(new Date(NOW.getTime() + 10_000))
    expect((await t.call('POST', '/brands/casa/reviews/r1/reply', { text: 'Sorry.' })).status).toBe(
      200,
    )
  })

  it('no answer from Google says the reply may be up, and allows a Retry', async () => {
    const t = await withReview()
    t.g.state.replyHangs = true
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const res = await t.call('POST', '/brands/casa/reviews/r1/reply', { text: 'Sorry.' })
    vi.restoreAllMocks()
    expect(res).toMatchObject({ status: 504, data: { code: 'GOOGLE_NO_ANSWER' } })
    const r1 = (await t.list()).reviews.find((r: { id: string }) => r.id === 'r1')
    expect(r1.job).toMatchObject({ status: 'failed', reason: 'GOOGLE_NO_ANSWER' })
  })

  it('a second press while the first is on its way sends nothing', async () => {
    const t = await withReview()
    await t.call('POST', '/ops/brandbase/brand.state', { brand: 'casa' })
    // The first press's claim, held.
    const { call } = await import('@brandfactory/core/src/run')
    await call(t.core, {
      authorization: 'Bearer member',
      pack: 'brandbase',
      op: 'review.reply_claim',
      input: { brand: 'casa', id: 'r1', text: 'Sorry.' },
      internal: true,
    })
    const res = await t.call('POST', '/brands/casa/reviews/r1/reply', { text: 'Sorry.' })
    expect(res).toMatchObject({ status: 409, data: { code: 'SENDING' } })
    expect(t.g.state.replies).toEqual([])
  })

  it('refuses a reply past Google’s 4096 bytes, an empty one, and one for a brand with no location', async () => {
    const t = await withReview()
    expect(
      (await t.call('POST', '/brands/casa/reviews/r1/reply', { text: 'é'.repeat(2049) })).status,
    ).toBe(400)
    expect((await t.call('POST', '/brands/casa/reviews/r1/reply', { text: '   ' })).status).toBe(
      400,
    )
    expect(await t.call('POST', '/brands/osteria/reviews/r1/reply', { text: 'Hi' })).toMatchObject({
      status: 409,
      data: { code: 'GOOGLE_NOT_LINKED' },
    })
    expect((await t.call('POST', '/brands/temper/reviews/r1/reply', { text: 'Hi' })).status).toBe(
      404,
    )
    expect(t.g.state.replies).toEqual([])
  })
})

describe('Regenerate', () => {
  async function withReview(opts: Parameters<typeof setup>[0] = {}) {
    const t = await setup(opts)
    await t.connect()
    await t.pick()
    t.g.state.reviews = [gReview('r1', 'TWO', '2026-10-05T10:00:00Z')]
    await t.job(null).once()
    return t
  }

  it('writes a draft in the brand’s voice and keeps it with its cost', async () => {
    const t = await withReview()
    const res = await t.call('POST', '/brands/casa/reviews/r1/draft')
    expect(res.data).toEqual({
      text: 'Grazie, Wei Ling! See you soon.',
      n: 1,
      template: null,
      free: false,
    })
    const sent = t.or!.bodies[0] as { messages: { content: string }[]; max_tokens: number }
    const input = JSON.parse(sent.messages[1]!.content) as Json
    // The reviewer's first name only; the words and stars; the brand and its voice.
    expect(input).toMatchObject({
      brand: 'Casa Vostra',
      review: { stars: 2, reviewer: 'Wei', words: 'Words of r1' },
    })
    expect(JSON.stringify(input)).not.toContain('Ong')
    expect(sent.max_tokens).toBe(400)
    expect((await t.list()).reviews[0].draft).toEqual({
      text: 'Grazie, Wei Ling! See you soon.',
      n: 1,
      template: null,
      free: false,
    })
    expect(await t.db.query('select cost_usd::text as c from brandbase.review_drafts')).toEqual([
      { c: '0.000300' },
    ])
  })

  it('a first-draft ask returns the stored draft and pays for no new one; with none it writes one', async () => {
    const t = await withReview()
    const first = await t.call('POST', '/brands/casa/reviews/r1/draft', { first: true })
    expect(first).toMatchObject({
      status: 200,
      data: { text: 'Grazie, Wei Ling! See you soon.', n: 1 },
    })
    expect(t.or!.fetch).toHaveBeenCalledTimes(1)
    // The list was stale: the review has its draft now, so the second ask gives it back.
    const again = await t.call('POST', '/brands/casa/reviews/r1/draft', { first: true })
    expect(again).toMatchObject({
      status: 200,
      data: { text: 'Grazie, Wei Ling! See you soon.', n: 1 },
    })
    expect(t.or!.fetch).toHaveBeenCalledTimes(1)
    // Regenerate still writes a new one.
    expect(await t.call('POST', '/brands/casa/reviews/r1/draft')).toMatchObject({
      status: 200,
      data: { n: 2 },
    })
    expect(t.or!.fetch).toHaveBeenCalledTimes(2)
  })

  it('stops at the cap per review', async () => {
    const t = await withReview()
    for (let i = 0; i < 3; i++)
      expect((await t.call('POST', '/brands/casa/reviews/r1/draft')).status).toBe(200)
    expect(await t.call('POST', '/brands/casa/reviews/r1/draft')).toMatchObject({
      status: 409,
      data: { code: 'DRAFT_CAP' },
    })
    expect(t.or!.fetch).toHaveBeenCalledTimes(3)
  })

  it('stops at the day’s cap, counted from the stored drafts after a restart', async () => {
    const t = await withReview({ spent: 0.999 })
    expect(await t.call('POST', '/brands/casa/reviews/r1/draft')).toMatchObject({
      status: 503,
      data: { code: 'DRAFTS_BUDGET' },
    })
    expect(t.or!.fetch).not.toHaveBeenCalled()
  })

  it('one draft at a time per review: a second press meanwhile asks nothing', async () => {
    const t = await withReview({ drafts: fakeOpenRouter('Grazie!', 0.0003, 200) })
    const [a, b] = await Promise.all([
      t.call('POST', '/brands/casa/reviews/r1/draft'),
      t.call('POST', '/brands/casa/reviews/r1/draft'),
    ])
    expect([a.status, b.status].sort()).toEqual([200, 409])
    expect([a.data.code, b.data.code]).toContain('DRAFTING')
    expect(t.or!.fetch).toHaveBeenCalledTimes(1)
  })

  it('an answer with no reply still counts against the cap per review', async () => {
    const or = fakeOpenRouter('')
    const t = await withReview({ drafts: or })
    for (let i = 0; i < 3; i++) {
      expect(await t.call('POST', '/brands/casa/reviews/r1/draft')).toMatchObject({
        status: 502,
        data: { code: 'DRAFTS_EMPTY' },
      })
    }
    expect(await t.call('POST', '/brands/casa/reviews/r1/draft')).toMatchObject({
      status: 409,
      data: { code: 'DRAFT_CAP' },
    })
    expect(or.fetch).toHaveBeenCalledTimes(3)
    // Each paid call is in the ledger, though no draft was kept (written beside the answer).
    await vi.waitFor(async () => {
      const spent = await t.db.query<{ n: number }>(
        'select count(*)::int as n from brandbase.review_spend',
      )
      expect(spent[0]!.n).toBe(3)
    })
  })

  it('one brand may spend at most half of the day’s cap', async () => {
    const t = await withReview({ spent: 0.5, brands: { casa: 0.5 } })
    expect(await t.call('POST', '/brands/casa/reviews/r1/draft')).toMatchObject({
      status: 503,
      data: { code: 'DRAFTS_BUDGET' },
    })
    expect(t.or!.fetch).not.toHaveBeenCalled()
  })

  it('keeps each paid call in the ledger, which outlives a Disconnect', async () => {
    const t = await withReview()
    await t.call('POST', '/brands/casa/reviews/r1/draft')
    const read = () =>
      t.db.query<{ usd: string }>(
        "select usd::text from brandbase.review_spend where brand_id = 'casa'",
      )
    await vi.waitFor(async () => expect(await read()).toHaveLength(1))
    await t.call('DELETE', '/brands/casa/google')
    expect(await read()).toEqual([{ usd: '0.000300' }])
  })

  it('writes no draft for a brand the ledger’s principal does not reach, and asks nothing', async () => {
    const t = await setup()
    const start = await t.call('POST', '/google/connect-all', { brands: ['temper'] }, 'both')
    const st = new URL(start.data.url as string).searchParams.get('state')!
    await t.call('POST', '/google/callback', { code: 'code-111', state: st }, 'both')
    await t.call('PUT', '/brands/temper/google/location', { account: '111', id: '9001' }, 'both')
    t.g.state.reviews = [gReview('r1', 'TWO', '2026-10-05T10:00:00Z')]
    await t.job(null).once()
    expect(
      await t.call('POST', '/brands/temper/reviews/r1/draft', undefined, 'both'),
    ).toMatchObject({
      status: 503,
      data: { code: 'DRAFTS_OFF' },
    })
    expect(t.or!.fetch).not.toHaveBeenCalled()
  })

  it('the job and a person’s press share one lock: one draft call in flight for a review', async () => {
    const or = fakeOpenRouter('Grazie!', 0.0003, 200)
    const t = await withReview({ drafts: or })
    const [press] = await Promise.all([
      t.call('POST', '/brands/casa/reviews/r1/draft'),
      // The job starts while the press waits for the model.
      new Promise((r) => setTimeout(r, 50)).then(() => t.job().once()),
    ])
    expect(press.status).toBe(200)
    expect(or.fetch).toHaveBeenCalledTimes(1)
  })

  it('counts the cap per review by the day: the next day gives new drafts', async () => {
    const t = await withReview()
    for (let i = 0; i < 3; i++) await t.call('POST', '/brands/casa/reviews/r1/draft')
    expect((await t.call('POST', '/brands/casa/reviews/r1/draft')).status).toBe(409)
    t.setNow(new Date(NOW.getTime() + 24 * HOUR))
    expect((await t.call('POST', '/brands/casa/reviews/r1/draft')).status).toBe(200)
  })

  it('keeps no draft when its spend could not be kept in the ledger', async () => {
    const t = await withReview({ ledgerFails: true })
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const res = await t.call('POST', '/brands/casa/reviews/r1/draft')
    vi.restoreAllMocks()
    expect(res).toMatchObject({ status: 502, data: { code: 'DRAFTS_DOWN' } })
    expect(await t.db.query('select * from brandbase.review_drafts')).toEqual([])
  })

  it('is off without a key', async () => {
    const t = await withReview({ drafts: null })
    expect(await t.call('POST', '/brands/casa/reviews/r1/draft')).toMatchObject({
      status: 503,
      data: { code: 'DRAFTS_OFF' },
    })
  })
})

describe('several locations for one brand', () => {
  it('reads each location, keeps each review with its outlet, and posts a reply to its own location', async () => {
    const t = await setup({ drafts: null })
    await t.connect()
    const put = await t.call('PUT', '/brands/casa/google/location', {
      locations: [
        { account: '111', id: '9001' },
        { account: '111', id: '9003' },
      ],
    })
    expect(put.status).toBe(200)
    t.g.state.reviews = [gReview('orchard-1', 'FOUR', '2026-10-05T10:00:00Z')]
    t.g.state.jemReviews = [
      gReview('jem-1', 'TWO', '2026-10-05T11:00:00Z'),
      gReview('jem-2', 'FIVE', '2026-10-04T11:00:00Z'),
    ]
    const run = await t.job().once()
    expect(run).toMatchObject({ brands: 1, locations: 2, read: 2, added: 3, failed: 0 })
    expect(
      t.g.calls.filter((c) => c.endsWith('/reviews')).map((c) => c.split('/locations/')[1]),
    ).toEqual(['9003/reviews', '9001/reviews'])
    const list = await t.list()
    expect(list).toMatchObject({
      linked: true,
      locations: ['Casa Vostra Jem', 'Casa Vostra Orchard'],
      reviews: [
        { id: 'jem-1', location: 'Casa Vostra Jem' },
        { id: 'orchard-1', location: 'Casa Vostra Orchard' },
        { id: 'jem-2', location: 'Casa Vostra Jem' },
      ],
    })
    expect(
      await t.db.query(
        'select location, synced_at is not null as read from brandbase.review_syncs order by location',
      ),
    ).toEqual([
      { location: '9001', read: true },
      { location: '9003', read: true },
    ])
    expect(
      (await t.call('POST', '/brands/casa/reviews/jem-1/reply', { text: 'Sorry.' })).status,
    ).toBe(200)
    t.setNow(new Date(NOW.getTime() + 60_000))
    expect(
      (await t.call('POST', '/brands/casa/reviews/orchard-1/reply', { text: 'Thanks.' })).status,
    ).toBe(200)
    expect(t.g.state.replies).toEqual([
      { location: '9003', review: 'jem-1', comment: 'Sorry.' },
      { location: '9001', review: 'orchard-1', comment: 'Thanks.' },
    ])
  })

  it('a location Google limits waits on its own; the brand’s other location reads on', async () => {
    const t = await setup({ drafts: null })
    await t.connect()
    await t.call('PUT', '/brands/casa/google/location', {
      locations: [
        { account: '111', id: '9001' },
        { account: '111', id: '9003' },
      ],
    })
    t.g.state.reviews = [gReview('orchard-1', 'FOUR', '2026-10-05T10:00:00Z')]
    t.g.state.jemReviews = [gReview('jem-1', 'TWO', '2026-10-05T11:00:00Z')]
    t.g.state.limitLocation = '9003'
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    expect(await t.job().once()).toMatchObject({ read: 1, failed: 1, added: 1 })
    errors.mockRestore()
    t.g.state.limitLocation = null
    t.setNow(new Date(NOW.getTime() + 5 * 60_000))
    expect(await t.job().once()).toMatchObject({ locations: 2, waiting: 1, read: 1, added: 0 })
    t.setNow(new Date(NOW.getTime() + 16 * 60_000))
    expect(await t.job().once()).toMatchObject({ locations: 2, waiting: 0, read: 2, added: 1 })
    expect((await t.list()).reviews.map((r: { id: string }) => r.id)).toEqual([
      'jem-1',
      'orchard-1',
    ])
  })
})

describe('the reviews job', () => {
  it('reads every page on a first read, then stops at the first page with a review stored unchanged', async () => {
    const t = await setup({ drafts: null })
    await t.connect()
    await t.pick()
    t.g.state.reviews = Array.from({ length: 120 }, (_, i) =>
      gReview(`r${i}`, 'FOUR', new Date(Date.UTC(2026, 8, 1) + i * HOUR).toISOString()),
    )
    const infos = vi.spyOn(console, 'info').mockImplementation(() => undefined)
    const first = await t.job().once()
    expect(first).toMatchObject({
      brands: 1,
      locations: 1,
      read: 1,
      added: 120,
      changed: 0,
      failed: 0,
    })
    expect(t.g.calls.filter((c) => c.endsWith('/reviews'))).toHaveLength(3)
    // The log holds counts only.
    expect(JSON.stringify(infos.mock.calls)).not.toMatch(/Words of|Wei Ling|access:|refresh:/)
    infos.mockRestore()
    t.g.calls.length = 0
    // One review changed on Google (its reply), one new: the first page holds both, and stored ones.
    t.g.state.reviews[5] = {
      ...t.g.state.reviews[5]!,
      updateTime: '2026-10-06T03:00:00Z',
      reviewReply: {
        comment: 'Thanks',
        updateTime: '2026-10-06T03:00:00Z',
        reviewReplyState: 'APPROVED',
      },
    }
    t.g.state.reviews.push(gReview('new', 'ONE', '2026-10-06T03:30:00Z'))
    t.setNow(new Date(NOW.getTime() + 16 * 60_000))
    const second = await t.job().once()
    expect(second).toMatchObject({ read: 1, added: 1, changed: 1 })
    expect(t.g.calls.filter((c) => c.endsWith('/reviews'))).toHaveLength(1)
    const list = await t.list()
    expect(list.reviews).toHaveLength(121)
    expect(list.reviews[0]).toMatchObject({ id: 'new', stars: 1 })
    // The first read's reviews came in as read; the one a later read added is unread. A change on
    // Google keeps the mark.
    expect(
      list.reviews.filter((r: { read: boolean }) => !r.read).map((r: { id: string }) => r.id),
    ).toEqual(['new'])
    expect(list.reviews.find((r: { id: string }) => r.id === 'r5').read).toBe(true)
    expect(list.reviews.find((r: { id: string }) => r.id === 'r5').reply).toMatchObject({
      text: 'Thanks',
      state: 'APPROVED',
    })
    expect(list.sync.error).toBe(null)
    const [sync] = await t.db.query<{ total: number }>('select total from brandbase.review_syncs')
    expect(sync!.total).toBe(121)
  })

  it('keeps each reviewer’s photo, and asks the location’s link on Google once', async () => {
    const t = await setup({ drafts: null })
    await t.connect()
    await t.pick()
    t.g.state.reviews = [
      gReview('r1', 'FOUR', '2026-10-05T10:00:00Z'),
      gReview('r2', 'TWO', '2026-10-04T10:00:00Z', {
        reviewer: {
          displayName: 'Anon',
          isAnonymous: true,
          profilePhotoUrl: 'https://lh3.googleusercontent.com/a/x',
        },
      }),
      gReview('r3', 'FIVE', '2026-10-03T10:00:00Z', {
        reviewer: { displayName: 'Evil', profilePhotoUrl: 'https://evil.example/a.png' },
      }),
    ]
    await t.job().once()
    expect(t.g.calls.filter((c) => c.endsWith('/v1/locations/9001'))).toHaveLength(1)
    const link = 'https://search.google.com/local/reviews?placeid=ChIJcasaOrchard'
    expect((await t.list()).reviews).toMatchObject([
      { id: 'r1', photo: 'https://lh3.googleusercontent.com/a/photo-r1=s120-c-rp-mo-br100', link },
      { id: 'r2', photo: null, link },
      { id: 'r3', photo: null, link },
    ])
    t.g.calls.length = 0
    t.setNow(new Date(NOW.getTime() + 16 * 60_000))
    await t.job().once()
    expect(t.g.calls.filter((c) => c.includes('/v1/locations/'))).toEqual([])
  })

  it('reads a location kept before 1.42.0 in full once, so old reviews get their photos, and counts no change', async () => {
    const t = await setup({ drafts: null })
    await t.connect()
    await t.pick()
    t.g.state.reviews = Array.from({ length: 120 }, (_, i) =>
      gReview(`r${i}`, 'FOUR', new Date(Date.UTC(2026, 8, 1) + i * HOUR).toISOString()),
    )
    await t.job().once()
    // As a location read on 1.41.0 stands after the migration: no photos, no full read, no link.
    await t.db.query('update brandbase.review_syncs set full_read_at = null, link = null')
    await t.db.query('update brandbase.reviews set reviewer_photo = null')
    t.g.calls.length = 0
    t.setNow(new Date(NOW.getTime() + 16 * 60_000))
    expect(await t.job().once()).toMatchObject({ read: 1, added: 0, changed: 0, failed: 0 })
    expect(t.g.calls.filter((c) => c.endsWith('/reviews'))).toHaveLength(3)
    const { reviews } = await t.list()
    expect(
      reviews.every((r: { photo: string | null }) => r.photo?.startsWith('https://lh3.')),
    ).toBe(true)
    // The next run is as before: one page, stopped at a review stored unchanged.
    t.g.calls.length = 0
    t.setNow(new Date(NOW.getTime() + 32 * 60_000))
    expect(await t.job().once()).toMatchObject({ read: 1, added: 0, changed: 0 })
    expect(t.g.calls.filter((c) => c.endsWith('/reviews'))).toHaveLength(1)
  })

  it('a location Google does not find keeps no link; a refusal or a limit is asked again; neither stops the reviews', async () => {
    const t = await setup({ drafts: null })
    await t.connect()
    await t.pick()
    t.g.state.reviews = [gReview('r1', 'FOUR', '2026-10-05T10:00:00Z')]
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const asked = () => t.g.calls.filter((c) => c.endsWith('/v1/locations/9001')).length
    const stored = async () =>
      (await t.db.query<{ link: string | null }>('select link from brandbase.review_syncs'))[0]!
        .link
    t.g.state.linkStatus = 429
    expect(await t.job().once()).toMatchObject({ read: 1, added: 1, failed: 0 })
    expect(await stored()).toBe(null)
    t.g.state.linkStatus = 403
    t.setNow(new Date(NOW.getTime() + 16 * 60_000))
    expect(await t.job().once()).toMatchObject({ read: 1, failed: 0 })
    expect(await stored()).toBe(null)
    t.g.state.linkStatus = 404
    t.setNow(new Date(NOW.getTime() + 32 * 60_000))
    expect(await t.job().once()).toMatchObject({ read: 1, failed: 0 })
    vi.restoreAllMocks()
    expect(asked()).toBe(3)
    expect(await stored()).toBe('')
    expect((await t.list()).reviews[0].link).toBe(null)
    t.g.state.linkStatus = null
    t.setNow(new Date(NOW.getTime() + 48 * 60_000))
    await t.job().once()
    expect(asked()).toBe(3)
  })

  it('keeps a link it got when the reviews then fail to read', async () => {
    const t = await setup({ drafts: null })
    await t.connect()
    await t.pick()
    t.g.state.reviewsStatus = 429
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    expect(await t.job().once()).toMatchObject({ read: 0, failed: 1 })
    vi.restoreAllMocks()
    const [sync] = await t.db.query<{ link: string }>('select link from brandbase.review_syncs')
    expect(sync!.link).toBe('https://search.google.com/local/reviews?placeid=ChIJcasaOrchard')
  })

  it('sends no photo to a pack before 1.42.0, whose review.upsert refuses any key it does not name', () => {
    const op = JSON.parse(
      readFileSync(
        new URL('../../../../packs/brandbase/ops/review.upsert.json', import.meta.url),
        'utf8',
      ),
    ) as Op
    // 1.41.0's schema is this one without `photo`.
    const old = structuredClone(op)
    const item = (old.input as { properties: { items: { items: { properties: Json } } } })
      .properties.items.items
    delete item.properties.photo
    const reviews = [reviewOf(gReview('r1', 'FOUR', '2026-10-05T10:00:00Z'))!]
    expect(reviews[0]!.photo).toMatch(/^https:\/\/lh3\.googleusercontent\.com\//)
    const input = (newer: boolean) => ({
      brand: 'casa',
      location: '9001',
      items: itemsFor(reviews, newer),
    })
    const live = (hash: string) => ({ hash }) as LiveVersion
    expect(() => validate(live('old-1'), old, input(false))).not.toThrow()
    expect(() => validate(live('old-2'), old, input(true))).toThrow('validation failed')
    expect(() => validate(live('new'), op, input(true))).not.toThrow()
  })

  it('finishes a first read that stopped part way, on the next run', async () => {
    const t = await setup({ drafts: null })
    await t.connect()
    await t.pick()
    t.g.state.reviews = Array.from({ length: 120 }, (_, i) =>
      gReview(`r${i}`, 'FOUR', new Date(Date.UTC(2026, 8, 1) + i * HOUR).toISOString()),
    )
    t.g.state.failPage = '50'
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    expect(await t.job().once()).toMatchObject({ added: 50, failed: 1 })
    vi.restoreAllMocks()
    t.g.state.failPage = null
    t.setNow(new Date(NOW.getTime() + 16 * 60_000))
    expect(await t.job().once()).toMatchObject({ read: 1, added: 70, failed: 0 })
    const { reviews } = await t.list()
    expect(reviews).toHaveLength(120)
    // Both runs were the first good read: every review came in as read.
    expect(reviews.every((r: { read: boolean }) => r.read)).toBe(true)
  })

  it('backs off a location Google limits, and reads it again once the wait is over', async () => {
    const t = await setup({ drafts: null })
    await t.connect()
    await t.pick()
    t.g.state.reviewsStatus = 429
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    expect(await t.job().once()).toMatchObject({ read: 0, failed: 1 })
    expect((await t.list()).sync).toEqual({ at: null, error: 'GOOGLE_LIMITED' })
    t.g.calls.length = 0
    t.setNow(new Date(NOW.getTime() + 10 * 60_000))
    expect(await t.job().once()).toMatchObject({ waiting: 1, read: 0 })
    expect(t.g.calls).toEqual([])
    t.g.state.reviewsStatus = null
    t.setNow(new Date(NOW.getTime() + 16 * 60_000))
    expect(await t.job().once()).toMatchObject({ read: 1, failed: 0 })
    vi.restoreAllMocks()
  })

  it('refreshes a token that runs out, as its principal, and keeps it', async () => {
    const t = await setup({ drafts: null })
    await t.connect()
    await t.pick()
    t.setNow(new Date(NOW.getTime() + 2 * HOUR))
    expect(await t.job().once()).toMatchObject({ read: 1 })
    expect(t.g.calls.filter((c) => c.includes('/token'))).toHaveLength(2)
    const [row] = (await t.accounts()).filter((a) => a.platform === 'google')
    const open = t.g.app.openTokens(row!.tokens, bound('google', 'casa', '111'))
    expect(open.expiresAt).toBe(NOW.getTime() + 2 * HOUR + 3599 * 1000)
  })

  it('a dead token is recorded as one to connect again', async () => {
    const t = await setup({ drafts: null })
    await t.connect()
    await t.pick()
    t.g.state.refreshRefused = true
    t.setNow(new Date(NOW.getTime() + 2 * HOUR))
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    await t.job().once()
    vi.restoreAllMocks()
    expect((await t.list()).sync.error).toBe('GOOGLE_RECONNECT')
  })

  it('drafts each new review with words or stars and no reply, once, and stops at the day’s cap', async () => {
    const or = fakeOpenRouter('Thank you!', 0.2)
    const t = await setup({ drafts: or })
    await t.connect()
    await t.pick()
    t.g.state.reviews = [
      gReview('a', 'FIVE', '2026-10-05T10:00:00Z'),
      gReview('b', 'ONE', '2026-10-05T11:00:00Z'),
      gReview('c', 'THREE', '2026-10-05T12:00:00Z'),
      gReview('d', 'FOUR', '2026-10-05T13:00:00Z'),
      gReview('replied', 'FIVE', '2026-10-05T09:00:00Z', {
        reviewReply: { comment: 'Thanks', updateTime: '2026-10-05T09:30:00Z' },
      }),
    ]
    const run = await t.job().once()
    // $0.20 each, newest first: one brand may spend half of the $1 day; a draft is asked while the
    // brand is under its share (it may pass it by one answer's cost), then the cap stops the run.
    expect(run).toMatchObject({ added: 5, drafted: 3, stopped: 'budget' })
    const drafted = await t.db.query<{ review_id: string }>(
      'select review_id from brandbase.review_drafts order by review_id',
    )
    expect(drafted.map((d) => d.review_id)).toEqual(['b', 'c', 'd'])
    // The next run asks nothing more of the drafted ones, and the cap still holds.
    or.fetch.mockClear()
    await t.job().once()
    expect(or.fetch).not.toHaveBeenCalled()
  })

  it('forgets a failed draft’s wait once it is over, so the list of waits cannot grow for good', async () => {
    const or = fakeOpenRouter('')
    const t = await setup({ drafts: or })
    await t.connect()
    await t.pick()
    t.g.state.reviews = [gReview('a', 'FIVE', '2026-10-05T10:00:00Z')]
    const job = t.job()
    await job.once()
    expect(job.waits).toBe(1)
    // Google now shows a reply: the review is no longer due, and its wait is long over.
    t.g.state.reviews = [
      gReview('a', 'FIVE', '2026-10-05T10:00:00Z', {
        updateTime: '2026-10-06T05:00:00Z',
        reviewReply: { comment: 'Thanks', updateTime: '2026-10-06T05:00:00Z' },
      }),
    ]
    t.setNow(new Date(NOW.getTime() + 25 * HOUR))
    await job.once()
    expect(job.waits).toBe(0)
  })

  it('skips a review Google gives no stars', async () => {
    const t = await setup({ drafts: null })
    await t.connect()
    await t.pick()
    t.g.state.reviews = [
      gReview('a', 'STAR_RATING_UNSPECIFIED', '2026-10-05T10:00:00Z'),
      gReview('b', 'FIVE', '2026-10-05T10:00:00Z'),
    ]
    expect(await t.job().once()).toMatchObject({ added: 1, skipped: 1 })
  })
})
