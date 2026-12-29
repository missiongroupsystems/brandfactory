import { Refused } from '@brandfactory/core/src/errors'
import { authenticate, call, type CoreDeps } from '@brandfactory/core/src/run'
import { type Context, Hono } from 'hono'
import { bound, PACK, readAccount, type Who } from './accounts'
import { type Discovery, discovery } from './discovery'
import { type MetaApp, MetaError, MetaReconnect } from './meta'
import { viaMeta } from './meta-routes'
import { type Due, pictureCopier, recordRead } from './picture-copy'
import { REVIEW_ORG } from './review-org'

/**
 * The roster's profile pictures (docs/completions/influencers-phases-1-to-1.md): for each
 * Instagram account on the company's roster, Business Discovery through a brand's Instagram
 * account linked by our own Meta app reads the account's `profile_picture_url` and
 * `followers_count`, and the picture is copied into our files, since Meta's address expires.
 * The same run reads the brands' saved Instagram collaborators no one on the roster holds, with
 * their display `name` too, which fills the name only where the account has none yet
 * (`influencer.profile_*`). Only a business or creator account answers; for anyone else the
 * screens show initials.
 *
 * The picture job (`picture-job.ts`) reads every new account by itself. This is the run a person
 * starts by hand, and `POST /roster/profiles` for profiles read elsewhere.
 *
 * One run at a time, as the person who started it (`POST /roster/pictures`), in the background:
 * the Production workflow's `roster-pictures` task starts it as the release person and reads
 * `GET /roster/pictures` until it ends. A run reads at most `limit` accounts (those never read
 * first, then those not read for 30 days: `influencer.picture_due`), one Graph call every
 * `gapMs`, and stops at Meta's first rate limit. The log holds counts only, never a handle.
 */

/**
 * Business Discovery's calls count against the Instagram account's hourly limit (about 200),
 * which the brand's own reads (the Inbox, the Feed) share: a run takes a small part of it.
 */
export const DEFAULT_LIMIT = 30
export const MAX_LIMIT = 150
const DEFAULT_GAP_MS = 2_000
/** Meta's rate limits: application, user, Page, custom and Instagram's own. */
const RATE_LIMITED = new Set([4, 17, 32, 613, 80002])
/** Meta's code for "Cannot find User" on Business Discovery (subcode 2207013). */
const NOT_FOUND = 110
const USERNAME = /^[a-z0-9._]{1,30}$/

/** What one run did, in counts. */
export interface PictureRun {
  running: boolean
  startedAt: string
  finishedAt: string | null
  due: number
  /** Accounts Meta answered for. */
  read: number
  /** Pictures copied into our files. */
  pictures: number
  /** Meta answered but showed no picture, or the picture did not copy (initials stay). */
  noPicture: number
  /** Not a business or creator account, or no such user: initials stay. */
  notFound: number
  /** Graph calls that failed for another reason; the account is read again next run. */
  failed: number
  /** Why the run stopped early, if it did. */
  stopped: 'rate limit' | 'reconnect' | 'no linked account' | null
}

export interface RosterPictureOptions {
  /** For tests: the picture reads and the storage writes. */
  fetch?: typeof fetch
  /** For tests: the wait between two Graph calls. */
  gapMs?: number
  sleep?: (ms: number) => Promise<void>
  /** For tests: the Business Discovery counter the jobs share (discovery.ts). */
  discovery?: Discovery
}

export function rosterPictureRoutes(
  core: CoreDeps,
  meta: MetaApp | undefined,
  opts: RosterPictureOptions = {},
) {
  const copy = pictureCopier(opts.fetch ?? fetch)
  const gapMs = opts.gapMs ?? DEFAULT_GAP_MS
  const sleep = opts.sleep ?? ((ms: number) => new Promise((r) => setTimeout(r, ms)))
  const calls = opts.discovery ?? discovery
  let last: PictureRun | null = null
  let current: Promise<void> | null = null

  const move = (who: Who, op: string, input: Record<string, unknown>) =>
    call(core, { authorization: who.authorization, pack: PACK, op, input, internal: true })
  const asWho = (who: Who) => (op: string, input: Record<string, unknown>) => move(who, op, input)

  /**
   * The companies the caller is an owner or an admin of (`account.me`): only they start a picture
   * run or bring in profiles, which spend the company's Meta calls and write its files.
   */
  async function managed(who: Who): Promise<string[]> {
    const me = (await call(core, {
      authorization: who.authorization,
      pack: PACK,
      op: 'account.me',
      input: {},
    })) as { companies?: { id: string; role: string }[] }
    return (me.companies ?? [])
      .filter((c) => c.role === 'owner' || c.role === 'admin')
      .map((c) => c.id)
  }

  /** The first of the caller's brands (or the one named) with Instagram linked through Meta. */
  async function linked(who: Who, brand: string | undefined) {
    const brands = brand
      ? [brand]
      : (
          (await call(core, {
            authorization: who.authorization,
            pack: PACK,
            op: 'brand.list',
            input: {},
          })) as { id: string; orgId: string }[]
        )
          .filter((b) => b.orgId !== REVIEW_ORG)
          .map((b) => b.id)
    for (const id of brands) {
      const account = await readAccount(core, who, id, 'instagram')
      if (!viaMeta(account)) continue
      try {
        return {
          igId: account.accountId,
          token: meta!.openToken(account.tokens, bound('instagram', id, account.accountId)),
        }
      } catch {
        // Its token no longer opens: try the next brand.
      }
    }
    return null
  }

  async function run(who: Who, run: PictureRun, limit: number, brand: string | undefined) {
    const from = await linked(who, brand)
    if (!from) {
      run.stopped = 'no linked account'
      return
    }
    const due = (await move(who, 'influencer.picture_due', { limit })) as Due[]
    run.due = due.length
    const record = (account: Due, src: string | null, followers: number | null, name: unknown) =>
      recordRead(asWho(who), account, src, followers, name)
    for (const [n, account] of due.entries()) {
      if (n > 0) await sleep(gapMs)
      if (!USERNAME.test(account.handle)) continue
      // Another job met Meta's rate limit on this account within the hour: the run waits too.
      if (!calls.note(from.igId, 'pictures')) {
        run.stopped = 'rate limit'
        return
      }
      let found:
        | { profile_picture_url?: unknown; followers_count?: unknown; name?: unknown }
        | undefined
      try {
        const got = await meta!.graph<{ business_discovery?: typeof found }>(`/${from.igId}`, {
          fields: `business_discovery.username(${account.handle}){name,profile_picture_url,followers_count}`,
          access_token: from.token,
        })
        found = got.business_discovery
      } catch (err) {
        if (err instanceof MetaReconnect) {
          run.stopped = 'reconnect'
          return
        }
        if (err instanceof MetaError && err.code !== null && RATE_LIMITED.has(err.code)) {
          calls.pause(from.igId, err.code)
          run.stopped = 'rate limit'
          return
        }
        if (err instanceof MetaError && err.code === NOT_FOUND) {
          run.notFound++
          await record(account, null, null, null)
          continue
        }
        // Read again in 30 days, not first in every run: the run moves on to the others.
        run.failed++
        await record(account, null, null, null).catch(() => undefined)
        continue
      }
      run.read++
      const followers =
        typeof found?.followers_count === 'number' && Number.isInteger(found.followers_count)
          ? found.followers_count
          : null
      let src: string | null = null
      if (typeof found?.profile_picture_url === 'string') {
        try {
          src = await copy(asWho(who), account, found.profile_picture_url)
        } catch {
          // Not "no picture": a failed copy. The read waits like any failed one, and its picture
          // stays as it was; the followers and the name Meta gave are kept.
          run.failed++
          await record(account, null, followers, found?.name).catch(() => undefined)
          continue
        }
      }
      if (src) run.pictures++
      else run.noPicture++
      await record(account, src, followers, found?.name)
    }
  }

  return new Hono()
    .post('/roster/profiles', async (c: Context) => {
      // Profiles read elsewhere through Business Discovery (one JSON object a line, as a read
      // made on the server prints them): each picture is copied into our files from Meta's hosts, and the
      // name fills only an empty one. A roster account is matched by its handle in the company;
      // any other handle is a saved account of the company.
      const who: Who = { authorization: c.req.header('authorization') }
      await authenticate(core.auth, who.authorization)
      const org = c.req.query('org') ?? ''
      if (!/^[A-Za-z0-9_-]{1,80}$/.test(org)) throw new Refused(400, 'VALIDATION', 'send org')
      if (!(await managed(who)).includes(org)) {
        throw new Refused(
          403,
          'FORBIDDEN',
          "only the company's owners and admins bring in profiles",
        )
      }
      const body = (await c.req.json().catch(() => null)) as { profiles?: unknown } | null
      const list = Array.isArray(body?.profiles)
        ? (body.profiles as Record<string, unknown>[])
        : null
      if (!list || list.length > MAX_LIMIT) {
        throw new Refused(400, 'VALIDATION', `send profiles, at most ${MAX_LIMIT}`)
      }
      const roster = (await call(core, {
        authorization: who.authorization,
        pack: PACK,
        op: 'influencer.list',
        input: {},
      })) as { id: string; orgId: string; accounts: { platform: string; handle: string }[] }[]
      const held = new Map<string, string>()
      for (const p of roster) {
        if (p.orgId !== org) continue
        for (const a of p.accounts) if (a.platform === 'instagram') held.set(a.handle, p.id)
      }
      const counts = { read: 0, pictures: 0, noPicture: 0, skipped: 0, failed: 0 }
      for (const p of list) {
        const handle = String(p.handle ?? '')
          .replace(/^@+/, '')
          .toLowerCase()
        if (!USERNAME.test(handle)) {
          counts.skipped++
          continue
        }
        const id = held.get(handle)
        const due: Due = id ? { id, handle } : { org, handle }
        const followers =
          typeof p.followers === 'number' && Number.isInteger(p.followers) && p.followers >= 0
            ? p.followers
            : null
        try {
          const src =
            // A failed copy throws: the profile counts as failed, not as one with no picture.
            typeof p.picture === 'string' ? await copy(asWho(who), due, p.picture) : null
          if (src) counts.pictures++
          else counts.noPicture++
          await recordRead(asWho(who), due, src, followers, p.name)
          counts.read++
        } catch {
          counts.failed++
        }
      }
      console.info('roster profiles:', JSON.stringify(counts))
      return c.json(counts)
    })
    .post('/roster/pictures', async (c: Context) => {
      if (!meta) throw new Refused(503, 'PLATFORM_OFF', 'Facebook and Instagram are not set up')
      const who: Who = { authorization: c.req.header('authorization') }
      await authenticate(core.auth, who.authorization)
      if ((await managed(who)).length === 0) {
        throw new Refused(
          403,
          'FORBIDDEN',
          "only a company's owners and admins start a picture run",
        )
      }
      if (current) throw new Refused(409, 'RUNNING', 'a picture run is on its way')
      const asked = Number(c.req.query('limit') ?? DEFAULT_LIMIT)
      const limit =
        Number.isInteger(asked) && asked >= 1 ? Math.min(asked, MAX_LIMIT) : DEFAULT_LIMIT
      const brand = c.req.query('brand')
      if (brand !== undefined && !/^[A-Za-z0-9_-]{1,80}$/.test(brand)) {
        throw new Refused(400, 'VALIDATION', 'send a brand id')
      }
      // The caller's reach is checked before the run starts: one who reaches nothing is refused.
      await move(who, 'influencer.picture_due', { limit: 1 })
      const state: PictureRun = {
        running: true,
        startedAt: core.now().toISOString(),
        finishedAt: null,
        due: 0,
        read: 0,
        pictures: 0,
        noPicture: 0,
        notFound: 0,
        failed: 0,
        stopped: null,
      }
      last = state
      current = run(who, state, limit, brand)
        .catch((err: unknown) => {
          state.failed++
          console.error('roster pictures: the run failed', (err as Error).message)
        })
        .finally(() => {
          state.running = false
          state.finishedAt = core.now().toISOString()
          current = null
          const { running: _r, startedAt: _s, finishedAt: _f, ...counts } = state
          console.info('roster pictures:', JSON.stringify(counts))
        })
      return c.json(state, 202)
    })
    .get('/roster/pictures', async (c) => {
      await authenticate(core.auth, c.req.header('authorization'))
      c.header('cache-control', 'no-store')
      return c.json(last ?? { running: false })
    })
}
