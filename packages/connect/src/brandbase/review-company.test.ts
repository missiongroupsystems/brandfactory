import { addPrincipal, setLoadout } from '@brandfactory/core/src/registry'
import { call } from '@brandfactory/core/src/run'
import { describe, expect, it } from 'vitest'
import { parseReviewer, setUpReviewCompany } from '../../../../packs/brandbase/demo/review-company'
import { type MakeApp } from './make'
import { makeRoutes } from './make-routes'
import { testCore } from './test-core'

const REVIEWER = { id: '11111111-2222-3333-4444-555555555555', email: 'reviewer@example.com' }

/** The fixture, with `owner`'s agent taking Meta's webhooks, as on production. */
async function withWebhooks() {
  const t = await testCore()
  await addPrincipal(t.db, 'owner/meta', 'owner')
  await setLoadout(t.db, 'owner/meta', 'brandbase', ['inbox.meta_receive'])
  const ask = (who: string, op: string, input: Record<string, unknown> = {}, internal = false) =>
    call(t.core, { authorization: `Bearer ${who}`, pack: 'brandbase', op, input, internal })
  const brands = async (who: string) =>
    ((await ask(who, 'brand.list')) as { id: string }[]).map((b) => b.id)
  return { ...t, ask, brands }
}

describe('the company for Meta’s reviewers', () => {
  it('holds two brands only its own people see, and a second run adds none and keeps their names', async () => {
    const { core, db, brands, ask } = await withWebhooks()
    const before = await brands('member')
    expect(await setUpReviewCompany(db, db, 'local')).toEqual({
      brands: 2,
      people: 1,
      linkable: true,
    })
    await db.query(
      `update brandbase.brands set name = 'Review A', handle = '@old' where id = 'review-a'`,
    )
    await db.query(
      `update brandbase.organizations set name = 'Meta review' where id = 'meta-review'`,
    )
    const again = await setUpReviewCompany(db, db, 'local', REVIEWER)
    expect(again).toEqual({ brands: 2, people: 2, linkable: true })
    expect(await setUpReviewCompany(db, db, 'local', REVIEWER)).toEqual(again)

    expect(
      await db.query(
        `select id, name, handle from brandbase.brands where org_id = 'meta-review' order by position`,
      ),
    ).toEqual([
      { id: 'review-a', name: 'Brand A', handle: '@testbrandbase' },
      { id: 'review-b', name: 'Brand B', handle: '@brandb' },
    ])

    expect(
      await db.query(`select name from brandbase.organizations where id = 'meta-review'`),
    ).toEqual([{ name: 'Test Company 1' }])

    // An agent with all of its person's moves (Bubbles) is not the webhooks' one.
    await addPrincipal(db, `${REVIEWER.id}/bubbles`, REVIEWER.id)
    await setLoadout(db, `${REVIEWER.id}/bubbles`, 'brandbase', ['inbox.meta_receive'])
    expect(await setUpReviewCompany(db, db, 'local', REVIEWER)).toEqual(again)

    // The reviewer sees the two and nothing real; a member of company A sees what they did.
    expect((await brands(REVIEWER.id)).sort()).toEqual(['review-a', 'review-b'])
    expect(await brands('member')).toEqual(before)
    // The webhooks' person reaches them, so what Meta sends for them is kept.
    expect(await brands('owner')).toEqual(expect.arrayContaining(['review-a', 'review-b']))

    // The reviewer may link Instagram and Facebook there, and nowhere else.
    const check = (brand: string) =>
      ask(REVIEWER.id, 'account.meta_check', { brand, platform: 'facebook' }, true)
    await expect(check('review-b')).resolves.toBeDefined()
    await expect(check('casa')).rejects.toThrow()
    // Never through Make: its login reaches Mission's own Pages, and the id is only typed.
    const app = makeRoutes(core, {} as MakeApp).onError((err, c) =>
      c.json({}, (err as { status?: number }).status === 403 ? 403 : 500),
    )
    const typed = await app.request('/brands/review-b/make/facebook', {
      method: 'PUT',
      headers: { authorization: `Bearer ${REVIEWER.id}`, 'content-type': 'application/json' },
      body: JSON.stringify({ accountId: '99999999999', name: 'A real Page' }),
    })
    expect(typed.status).toBe(403)
    expect(await db.query(`select 1 from brandbase.accounts where brand_id = 'review-b'`)).toEqual(
      [],
    )
    // A brand opens as one made in the app does.
    const state = (await ask(REVIEWER.id, 'brand.state', { brand: 'review-b' })) as {
      instagram: unknown
      kit: { voice: unknown }
    }
    expect(state.instagram).toBeNull()
    expect(state.kit.voice).toEqual({ summary: '', words: [], examples: [] })

    // Every table forces its row rules again.
    expect(
      await db.query(
        `select relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
         where n.nspname = 'brandbase' and c.relkind = 'r' and not c.relforcerowsecurity`,
      ),
    ).toEqual([])
  })

  it('refuses a person of another company, and leaves nothing behind', async () => {
    const { db } = await withWebhooks()
    await expect(
      setUpReviewCompany(db, db, 'local', { id: 'member', email: 'member@example.com' }),
    ).rejects.toThrow('the reviewer is in another company')
    expect(
      await db.query(`select 1 from brandbase.organizations where id = 'meta-review'`),
    ).toEqual([])
  })

  it('stops when it cannot tell who takes the webhooks', async () => {
    const { db } = await testCore()
    await expect(setUpReviewCompany(db, db, 'local')).rejects.toThrow('0 people')
  })
})

it('reads the reviewer, and never repeats a bad one', () => {
  expect(parseReviewer('')).toBeUndefined()
  expect(parseReviewer(` ${REVIEWER.id}:${REVIEWER.email} `)).toEqual(REVIEWER)
  expect(() => parseReviewer('someone@example.com')).toThrow(/^the reviewer is <user id>:<email>$/)
})
