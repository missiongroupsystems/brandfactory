import { Refused } from '@brandfactory/core/src/errors'
import { call } from '@brandfactory/core/src/run'
import { Hono } from 'hono'
import { describe, expect, it, vi } from 'vitest'
import { fakeOpenRouter, gReview, type Json, setup } from './google-fakes'
import {
  capOf,
  draftAllDue,
  type DraftsNowRun,
  draftsNowRoutes,
  runLine,
} from './review-drafts-now'

/** Casa with `n` reviews with words and no reply, stored by the job with no drafter. */
async function withReviews(n: number, opts: Parameters<typeof setup>[0] = {}) {
  const t = await setup(opts)
  await t.connect()
  await t.pick()
  t.g.state.reviews = Array.from({ length: n }, (_, i) =>
    gReview(`r${i}`, 'FOUR', new Date(Date.UTC(2026, 9, 5, 0, i)).toISOString()),
  )
  await t.job(null).once()
  // The routes with the core's own answer to a refusal, as the host mounts them on the core.
  const routes = new Hono()
    .onError((err, c) =>
      err instanceof Refused ? c.json(err.toJSON(), err.status as 400) : c.json({}, 500),
    )
    .route('/', draftsNowRoutes(t.core, { as: 'both', drafter: t.holder.drafter }))
  /** One request to the run's routes, as the host mounts them beside the core. */
  async function send(method: string, path: string, token = 'owner') {
    const res = await routes.request(path, {
      method,
      headers: { authorization: `Bearer ${token}` },
    })
    const text = await res.text()
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return { status: res.status, data: (text ? JSON.parse(text) : null) as any }
  }
  /** Starts a run as `token` and waits for its end. */
  async function runNow(query = '?max_usd=10', token = 'owner') {
    const started = await send('POST', `/reviews/drafts-now${query}`, token)
    if (started.status !== 202) return started
    for (let i = 0; i < 200; i++) {
      const now = await send('GET', '/reviews/drafts-now', token)
      if (!now.data.running) return now
      await new Promise((r) => setTimeout(r, 20))
    }
    throw new Error('the run did not end')
  }
  const drafts = async () =>
    (await t.db.query<{ n: number }>('select count(*)::int as n from brandbase.review_drafts'))[0]!
      .n
  const ledger = async () =>
    (
      await t.db.query<{ usd: number }>(
        'select coalesce(sum(usd), 0)::float8 as usd from brandbase.review_spend',
      )
    )[0]!.usd
  return { ...t, send, runNow, drafts, ledger }
}

describe('the one-off draft run', () => {
  it('drafts every due review over several pages, past the brand’s share and the day’s cap', async () => {
    // $0.02 each: 60 drafts are $1.20, past the $1 day and the brand's $0.50 share.
    const t = await withReviews(60, { drafts: fakeOpenRouter('Thank you!', 0.02) })
    const res = await t.runNow()
    expect(res.data).toMatchObject({ drafted: 60, free: 0, failed: 0, skipped: 0, stopped: 'done' })
    expect(res.data.usd).toBeCloseTo(1.2, 6)
    expect(await t.drafts()).toBe(60)
    // The run's spend is in the day's ledger and in the job's own count after it.
    expect(await t.ledger()).toBeCloseTo(1.2, 6)
    expect(await t.holder.drafter!.spentToday()).toBeCloseTo(1.2, 6)
    // So the job asks no model for the rest of the day.
    t.or!.fetch.mockClear()
    await t.call('POST', '/brands/casa/reviews/r0/draft')
    expect(t.or!.fetch).not.toHaveBeenCalled()
  })

  it('drafts a review older than 30 days, which the job leaves', async () => {
    const t = await withReviews(0)
    t.g.state.reviews = [
      gReview('new', 'FOUR', '2026-10-05T10:00:00Z'),
      gReview('old', 'FOUR', '2025-01-01T10:00:00Z'),
    ]
    await t.job(null).once()
    // The job's drafts stay in their 30 days.
    expect(await t.job().once()).toMatchObject({ drafted: 1 })
    expect((await t.runNow()).data).toMatchObject({ drafted: 1, stopped: 'done' })
    expect(await t.drafts()).toBe(2)
  })

  it('stops at its cap, never past it, with requests at once', async () => {
    const t = await withReviews(40, { drafts: fakeOpenRouter('Thank you!', 0.02, 5) })
    const res = await t.runNow('?max_usd=0.1')
    expect(res.data.stopped).toBe('cap')
    expect(res.data.usd).toBeLessThanOrEqual(0.1)
    expect(await t.ledger()).toBeLessThanOrEqual(0.1)
    expect(res.data.drafted).toBeGreaterThan(0)
    expect(res.data.drafted).toBeLessThan(40)
    expect(await t.drafts()).toBe(res.data.drafted)
  })

  it('asks at most four drafts at once', async () => {
    let out = 0
    let most = 0
    const or = fakeOpenRouter('Thank you!', 0.0003, 5)
    const inner = or.fetch.getMockImplementation()!
    or.fetch.mockImplementation(async (...a: Parameters<typeof inner>) => {
      most = Math.max(most, ++out)
      try {
        return await inner(...a)
      } finally {
        out--
      }
    })
    const t = await withReviews(12, { drafts: or })
    expect((await t.runNow()).data).toMatchObject({ drafted: 12, stopped: 'done' })
    expect(most).toBe(4)
  })

  it('skips a review whose draft is on its way, and stops when OpenRouter is down', async () => {
    const t = await withReviews(3)
    const drafter = t.holder.drafter!
    const capped = drafter.capped(10)
    const state: DraftsNowRun = {
      running: true,
      startedAt: null,
      finishedAt: null,
      drafted: 0,
      free: 0,
      failed: 0,
      skipped: 0,
      usd: 0,
      capUsd: 10,
      stopped: null,
    }
    const move = (op: string, input: Record<string, unknown>) =>
      call(t.core, {
        authorization: undefined,
        as: 'both',
        internal: true,
        pack: 'brandbase',
        op,
        input,
      })
    let n = 0
    await draftAllDue(
      move,
      {
        ...capped,
        spentUsd: 0,
        write: async (d, brand, id) => {
          n++
          // A stand-in for the job's own press on r2 while the run asks for it.
          if (id === 'r2') return 'busy'
          if (id === 'r0') return 'down'
          return capped.write(d, brand, id)
        },
      },
      state,
    )
    // Newest first: r2 is busy and skipped, r1 is drafted, r0 finds OpenRouter down.
    expect(n).toBe(3)
    expect(state).toMatchObject({ drafted: 1, skipped: 1, failed: 0, stopped: 'down' })
  })

  it('shares one lock on a review with the job: its draft on the way makes the run’s busy', async () => {
    const t = await withReviews(1, { drafts: fakeOpenRouter('Thank you!', 0.0003, 50) })
    const drafter = t.holder.drafter!
    const input = { brandName: 'B', voice: {}, stars: 4, author: 'A', anonymous: false, text: 'x' }
    const job = drafter.write(input, 'casa', 'r0')
    expect(await drafter.capped(1).write(input, 'casa', 'r0')).toBe('busy')
    await job
  })

  it('counts a draft that fails and goes on', async () => {
    const t = await withReviews(3, { drafts: fakeOpenRouter('') })
    expect((await t.runNow()).data).toMatchObject({ drafted: 0, failed: 3, stopped: 'done' })
  })

  it('only an owner or admin starts it, with a cap above 0 and at most $20, one run at a time', async () => {
    const t = await withReviews(1)
    expect((await t.runNow('?max_usd=10', 'member')).status).toBe(403)
    // Meta's reviewer owns their company, and still starts no paid run over everyone's reviews.
    await t.db.exec(`insert into brandbase.organizations (id, name) values ('meta-review', 'Test');
      insert into brandbase.org_members (user_id, org_id, role) values ('member', 'meta-review', 'owner')`)
    expect((await t.runNow('?max_usd=10', 'member')).status).toBe(403)
    for (const bad of ['0', '-1', '21', 'abc', '1e3', '20.00001'])
      expect((await t.runNow(`?max_usd=${bad}`)).status).toBe(400)
    expect(capOf(undefined)).toBe(10)
    expect(capOf('20')).toBe(20)
    expect(capOf('0.5')).toBe(0.5)
    const first = await t.send('POST', '/reviews/drafts-now?max_usd=1')
    expect(first.status).toBe(202)
    expect((await t.send('POST', '/reviews/drafts-now')).status).toBe(409)
  })

  it('is off without the drafter', async () => {
    const t = await withReviews(1, { drafts: null })
    expect((await t.runNow()).data).toMatchObject({ code: 'DRAFTS_OFF' })
  })

  it('logs and answers counts and dollars only: no words, names, brands or ids', async () => {
    const logs: string[] = []
    const keep = (...a: unknown[]) => void logs.push(a.map(String).join(' '))
    const spies = (['info', 'warn', 'error', 'log'] as const).map((k) =>
      vi.spyOn(console, k).mockImplementation(keep),
    )
    try {
      const t = await withReviews(3)
      const res = await t.runNow()
      const said = [...logs, JSON.stringify(res.data as Json), runLine(res.data)].join('\n')
      expect(logs.some((l) => l.startsWith('review drafts now: drafted=3 '))).toBe(true)
      for (const word of ['Words of', 'Wei', 'Ling', 'casa', 'Casa', 'r0', 'r1', 'r2', 'or-key'])
        expect(said).not.toContain(word)
    } finally {
      for (const s of spies) s.mockRestore()
    }
  })
})
