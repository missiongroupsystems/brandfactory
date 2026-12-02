import { Refused } from '@brandfactory/core/src/errors'
import { authenticate, call, type CoreDeps } from '@brandfactory/core/src/run'
import { type Context, Hono } from 'hono'
import {
  accountHolders,
  bound,
  forgetAccount,
  keepTokens,
  linkAccount,
  PACK,
  readAccount,
  type Who,
} from './accounts'
import { GoogleError, GoogleReconnect } from './google'
import { type GoogleCalendarApp } from './google-calendar'
import { googleAccess } from './google-routes'

/** The most brands one Connect on All brands links, and the most calendars a brand reads. */
const MAX_BRANDS = 100
export const MAX_CALENDARS = 10
const BRAND_ID = /^[A-Za-z0-9_-]{1,80}$/
const CALENDAR_ID = /^[^\s/]{1,1024}$/

/** What the person reads, and what to do, for each way Google fails. */
export const CALENDAR_WORDS = {
  reconnect: 'Google needs you to connect Google Calendar again',
  refused: 'Google refused access to the calendars. Connect Google Calendar again',
  limited: 'Google is busy. Try again in a minute',
  failed: 'Google did not answer. Try again in a few minutes',
} as const

/** A Google failure as the person reads it; the log keeps Google's status and word only. */
function refusalOf(err: unknown): Refused {
  if (err instanceof Refused) return err
  if (err instanceof GoogleReconnect) {
    return new Refused(409, 'GOOGLE_RECONNECT', CALENDAR_WORDS.reconnect)
  }
  console.error('google calendar:', (err as Error).message)
  if (err instanceof GoogleError) {
    if (err.code === 'GOOGLE_LIMITED') {
      return new Refused(503, 'GOOGLE_LIMITED', CALENDAR_WORDS.limited)
    }
    if (err.status === 403) return new Refused(502, 'GOOGLE_REFUSED', CALENDAR_WORDS.refused)
  }
  return new Refused(502, 'PLATFORM', CALENDAR_WORDS.failed)
}

/**
 * Google Calendar: the sign-in for one brand or for every brand at once (its own grant, so it may
 * be another Google account than the reviews'), the calendars each brand reads, and forgetting
 * the account. Every read and write of an account is one of the pack's internal moves, run as the
 * person, so the pack's row rules decide which brands they reach. Read only: nothing goes to
 * Google but reads.
 */
export function googleCalendarRoutes(core: CoreDeps, gcal: GoogleCalendarApp | undefined) {
  const now = () => core.now().getTime()
  const who = (c: Context): Who => ({ authorization: c.req.header('authorization') })
  const person = (c: Context) => authenticate(core.auth, c.req.header('authorization'))
  const move = (c: Context, op: string, input: Record<string, unknown>) =>
    call(core, { authorization: who(c).authorization, pack: PACK, op, input, internal: true })
  const access = gcal && googleAccess(core, gcal, 'gcal')

  const appOf = () => {
    if (!gcal) throw new Refused(503, 'PLATFORM_OFF', 'Google Calendar is not set up')
    return gcal
  }
  const ask = async <T>(fn: () => Promise<T>): Promise<T> => {
    try {
      return await fn()
    } catch (err) {
      throw refusalOf(err)
    }
  }

  async function brandIdsOf(c: Context): Promise<string[]> {
    const body = (await c.req.json().catch(() => null)) as { brands?: unknown } | null
    const ids = body?.brands
    if (
      !Array.isArray(ids) ||
      ids.length === 0 ||
      ids.length > MAX_BRANDS ||
      ids.some((id) => typeof id !== 'string' || !BRAND_ID.test(id)) ||
      new Set(ids).size !== ids.length
    ) {
      throw new Refused(400, 'VALIDATION', `send brands: 1 to ${MAX_BRANDS} brand ids`)
    }
    return ids as string[]
  }

  /** The brands the person reaches, in order, and the ones skipped; none reached is 404. */
  async function reachable(c: Context, brands: string[]) {
    const kept: string[] = []
    const skipped: string[] = []
    for (const brand of brands) {
      try {
        await readAccount(core, who(c), brand, 'gcal')
        kept.push(brand)
      } catch (err) {
        if (!(err instanceof Refused && err.status === 404)) throw err
        skipped.push(brand)
      }
    }
    if (kept.length === 0) throw new Refused(404, 'NOT_FOUND', 'brand not found')
    return { kept, skipped }
  }

  /** Whether the person may list the account's calendars and pick them (`account.gcal_manager`). */
  async function manages(c: Context, brand: string) {
    try {
      await move(c, 'account.gcal_manager', { brand })
      return true
    } catch (err) {
      if (err instanceof Refused && err.status === 403) return false
      throw err
    }
  }

  return (
    new Hono()
      .post('/brands/:brand/gcal/connect', async (c) => {
        const g = appOf()
        const brand = c.req.param('brand')
        await readAccount(core, who(c), brand, 'gcal')
        const state = g.sealState({ userId: await person(c), brandId: brand }, now())
        return c.json({ url: g.authorizeUrl(state) })
      })

      // One sign-in for every brand named that the person reaches; the answer names the skipped.
      .post('/gcal/connect-all', async (c) => {
        const g = appOf()
        const { kept, skipped } = await reachable(c, await brandIdsOf(c))
        const state = g.sealState({ userId: await person(c), brandIds: kept, skipped }, now())
        return c.json({ url: g.authorizeUrl(state), skipped })
      })

      .post('/gcal/callback', async (c) => {
        const g = appOf()
        const body = (await c.req.json().catch(() => null)) as Record<string, unknown> | null
        const code = typeof body?.code === 'string' ? body.code : ''
        const state = typeof body?.state === 'string' ? body.state : ''
        if (!code || !state) throw new Refused(400, 'VALIDATION', 'send code and state')
        const was = g.openState(state, now())
        if (!was || was.userId !== (await person(c))) {
          throw new Refused(400, 'GOOGLE_STATE', 'this Google link is not valid. Start again.')
        }
        const all = 'brandIds' in was
        const { kept, skipped: lost } = all
          ? await reachable(c, was.brandIds)
          : (await readAccount(core, who(c), was.brandId, 'gcal'),
            { kept: [was.brandId], skipped: [] as string[] })
        const skipped = [...(all ? was.skipped : []), ...lost]
        const got = await ask(() => g.exchange(code, now()))
        const done: string[] = []
        for (const brand of kept) {
          try {
            // The same account keeps the brand's calendars; another account starts with none.
            await linkAccount(core, who(c), brand, 'gcal', {
              accountId: got.accountId,
              username: got.name,
              tokens: g.sealTokens(got.tokens, bound('gcal', brand, got.accountId)),
              details: {},
            })
            done.push(brand)
          } catch (err) {
            if (!all) throw err
            if (!(err instanceof Refused)) {
              console.error('google calendar link failed', brand, (err as Error).message)
            }
            skipped.push(brand)
          }
        }
        // Google keeps at most 100 live refresh tokens per account and client: every other brand
        // the person reaches that holds this account takes the new sign-in's tokens too.
        const holders = await accountHolders(core, who(c), 'gcal', got.accountId).catch(
          (err: unknown) => {
            console.error('google calendar holders not read', (err as Error).message)
            return []
          },
        )
        for (const h of holders.filter((x) => !done.includes(x.brand))) {
          await keepTokens(
            core,
            who(c),
            h.brand,
            'gcal',
            got.accountId,
            g.sealTokens(got.tokens, bound('gcal', h.brand, got.accountId)),
            true,
          ).catch((err: unknown) =>
            console.error(
              'google calendar tokens not kept for another brand',
              (err as Error).message,
            ),
          )
        }
        return c.json(
          all
            ? { brandIds: done, skipped, name: got.name }
            : { brandId: was.brandId, name: got.name },
        )
      })

      // The brand's account. For the person who signed in, or an owner or admin of the brand's
      // company, also every calendar the account reads; anyone else sees the account's name only
      // (the picked calendars are in the brand's state).
      .get('/brands/:brand/gcal', async (c) => {
        const g = appOf()
        const brand = c.req.param('brand')
        const account = await readAccount(core, who(c), brand, 'gcal')
        if (!account) return c.json({ account: null, calendars: [], canPick: false })
        if (!(await manages(c, brand))) {
          return c.json({ account: { name: account.username }, calendars: [], canPick: false })
        }
        const token = await ask(() => access!(who(c), brand, account))
        const calendars = await ask(() => g.calendars(token))
        return c.json({ account: { name: account.username }, calendars, canPick: true })
      })

      // The calendars the brand reads, 1 to 10, in order: each one the account reads, with its
      // name and colour as Google gives them.
      .put('/brands/:brand/gcal/calendars', async (c) => {
        const g = appOf()
        const brand = c.req.param('brand')
        const body = (await c.req.json().catch(() => null)) as { calendars?: unknown } | null
        const ids = body?.calendars
        if (
          !Array.isArray(ids) ||
          ids.length === 0 ||
          ids.length > MAX_CALENDARS ||
          ids.some((id) => typeof id !== 'string' || !CALENDAR_ID.test(id)) ||
          new Set(ids).size !== ids.length
        ) {
          throw new Refused(
            400,
            'VALIDATION',
            `send calendars: 1 to ${MAX_CALENDARS} calendar ids, each once`,
          )
        }
        const account = await readAccount(core, who(c), brand, 'gcal')
        if (!account) throw new Refused(409, 'GCAL_NO_ACCOUNT', 'connect Google Calendar first')
        // The person who signed in, or an owner or admin, before anything is read from Google.
        await move(c, 'account.gcal_manager', { brand })
        const token = await ask(() => access!(who(c), brand, account))
        const known = new Map((await ask(() => g.calendars(token))).map((x) => [x.id, x]))
        const picked = (ids as string[]).map((id) => known.get(id))
        if (picked.some((x) => !x)) throw new Refused(404, 'NOT_FOUND', 'calendar not found')
        const rows = (await move(c, 'account.gcal_pick', {
          brand,
          accountId: account.accountId,
          calendars: picked.map((x) => ({ id: x!.id, name: x!.name, colour: x!.colour })),
        })) as unknown[]
        // Another sign-in replaced the account meanwhile.
        if (rows.length === 0) {
          throw new Refused(409, 'GCAL_CHANGED', 'the Google account changed. Try again')
        }
        return c.json({ calendars: rows })
      })

      // Google's revoke ends the whole grant, for every brand of the sign-in: only our copy goes.
      .delete('/brands/:brand/gcal', async (c) => {
        const brand = c.req.param('brand')
        const account = await readAccount(core, who(c), brand, 'gcal')
        if (account) await forgetAccount(core, who(c), brand, 'gcal', account.accountId)
        return c.body(null, 204)
      })
  )
}
