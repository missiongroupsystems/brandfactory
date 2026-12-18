import { createHash } from 'node:crypto'
import { Refused } from '@brandfactory/core/src/errors'
import { authenticate, call, type CoreDeps } from '@brandfactory/core/src/run'
import { type Context, Hono } from 'hono'
import {
  type Account,
  accountHolders,
  bound,
  forgetAccount,
  keepTokens,
  linkAccount,
  PACK,
  readAccount,
  type Who,
} from './accounts'
import {
  type GoogleApp,
  GoogleError,
  type GoogleLocation,
  GoogleNoAnswer,
  GoogleReconnect,
  MAX_REPLY_BYTES,
  type Tokens,
} from './google'
import { type DraftInput, freeDraft, type ReviewDrafter } from './review-drafts'

/** Refresh a Google access token when less than five minutes are left (it lasts about an hour). */
export const REFRESH_MARGIN_MS = 5 * 60 * 1000
/** The most brands one Connect on All brands links. */
const MAX_BRANDS = 100
const BRAND_ID = /^[A-Za-z0-9_-]{1,80}$/
const DIGITS = /^[0-9]{1,40}$/

/** What the person reads, and what to do, for each way Google fails. */
export const WORDS = {
  reconnect: 'Google needs you to connect Google Business Profile again',
  refused: 'Google refused access to this profile. Check that the account still manages it',
  limited: 'Google is busy. Try again in a minute',
  notFound: 'Google no longer has this review or location',
  noAnswer: 'Google did not answer. The reply may be up already: try again to make sure',
  failed: 'Google did not answer. Try again in a few minutes',
} as const

/** What Post reply says on the staging core (`REVIEWS_DEMO=on`). */
export const STAGING_NO_POST = 'Staging does not post to Google.'

/** A location as the account's details keep it, or null for anything else. */
function placeOf(v: unknown) {
  const l = v as { account?: unknown; id?: unknown; title?: unknown } | null | undefined
  return l && typeof l.account === 'string' && typeof l.id === 'string'
    ? { account: l.account, id: l.id, title: typeof l.title === 'string' ? l.title : '' }
    : null
}

/**
 * The account's locations, as `account.google_location` keeps them in the account's details
 * (1.37.0). An account last picked on 1.36.0 or before has its one location under the old key.
 */
export const locationsOf = (a: Account | null) => {
  const list = a?.details.locations
  if (Array.isArray(list)) return list.flatMap((l) => placeOf(l) ?? [])
  const one = placeOf(a?.details.location)
  return one ? [one] : []
}

/** The most locations one brand reads. */
export const MAX_LOCATIONS = 50

/** A Google failure as the person reads it; the log keeps Google's status and word only. */
export function refusalOf(err: unknown): Refused {
  if (err instanceof Refused) return err
  if (err instanceof GoogleReconnect) return new Refused(409, 'GOOGLE_RECONNECT', WORDS.reconnect)
  console.error('google:', (err as Error).message)
  if (err instanceof GoogleError) {
    if (err.status === 403) return new Refused(502, 'GOOGLE_REFUSED', WORDS.refused)
    if (err.status === 429) return new Refused(503, 'GOOGLE_LIMITED', WORDS.limited)
    if (err.status === 404) return new Refused(404, 'GOOGLE_NOT_FOUND', WORDS.notFound)
  }
  return new Refused(502, 'PLATFORM', WORDS.failed)
}

/** The short code a failure keeps on a reply job or a read. */
export function codeOf(err: unknown): string {
  if (err instanceof GoogleError || err instanceof GoogleReconnect || err instanceof GoogleNoAnswer)
    return err.code
  return 'FAILED'
}

/**
 * Opens a brand's Google tokens and refreshes them when they are about to run out, keeping the
 * new ones for that brand only: Google keeps the refresh token, so every other brand of the same
 * sign-in keeps working with its own copy. One refresh at a time per grant in this process.
 */
export function googleAccess(
  core: CoreDeps,
  google: Pick<GoogleApp, 'openTokens' | 'refresh' | 'sealTokens'>,
  platform: 'google' | 'gcal' = 'google',
) {
  const refreshing = new Map<string, { running: Promise<Tokens>; until: number | null }>()
  return async (who: Who, brand: string, account: Account): Promise<string> => {
    const seal = bound(platform, brand, account.accountId)
    let tokens: Tokens
    try {
      tokens = google.openTokens(account.tokens, seal)
    } catch {
      // The stored tokens no longer open (TOKEN_ENCRYPTION_KEY changed): only a new sign-in helps.
      throw new GoogleReconnect('the stored Google tokens do not open')
    }
    const now = core.now().getTime()
    if (tokens.expiresAt - now > REFRESH_MARGIN_MS) return tokens.access
    // The key holds a hash of the refresh token, never the token.
    const key = createHash('sha256').update(tokens.refresh).digest('base64url')
    // A refresh on its way, or one done while its access token is still good: a read that held
    // the old tokens meanwhile takes the new ones and does not refresh again.
    const held = refreshing.get(key)
    if (held && held.until !== null && held.until - now <= REFRESH_MARGIN_MS) {
      refreshing.delete(key)
    }
    let entry = refreshing.get(key)
    if (!entry) {
      const fresh = { running: google.refresh(tokens, now), until: null as number | null }
      refreshing.set(key, fresh)
      fresh.running.then(
        (t) => (fresh.until = t.expiresAt),
        () => refreshing.delete(key),
      )
      entry = fresh
    }
    const next = await entry.running
    await keepTokens(core, who, brand, platform, account.accountId, google.sealTokens(next, seal))
    return next.access
  }
}

/** The location of `locations` whose name is closest to the brand's, or null. */
export function suggest(brandName: string, locations: GoogleLocation[]): string | null {
  const words = (s: string) =>
    new Set(
      s
        .toLowerCase()
        .normalize('NFKD')
        .replace(/[̀-ͯ]/g, '')
        .split(/[^\p{L}\p{N}]+/u)
        .filter((w) => w.length > 1),
    )
  const want = words(brandName)
  if (want.size === 0) return null
  let best: { id: string; score: number } | null = null
  for (const l of locations) {
    const have = words(l.title)
    const shared = [...want].filter((w) => have.has(w)).length
    // The share of the brand's words the location's name holds.
    const score = shared / want.size
    if (score >= 0.5 && (!best || score > best.score)) best = { id: l.id, score }
  }
  return best?.id ?? null
}

/**
 * Google Business Profile: the sign-in for one brand or for every brand at once, the locations
 * each brand's reviews come from, forgetting the account, and the two things a person does to a review
 * (Post reply and Regenerate). Every read and write of an account or a review is one of the pack's
 * internal moves, run as the person, so the pack's row rules decide which brands they reach.
 */
export function googleRoutes(
  core: CoreDeps,
  google: GoogleApp | undefined,
  drafter: ReviewDrafter | undefined,
  /** `REVIEWS_DEMO=on` (staging): the reviews are seed rows, and Post reply never goes out. */
  demo = false,
) {
  const now = () => core.now().getTime()
  const who = (c: Context): Who => ({ authorization: c.req.header('authorization') })
  const person = (c: Context) => authenticate(core.auth, c.req.header('authorization'))
  const move = (c: Context, op: string, input: Record<string, unknown>) =>
    call(core, { authorization: who(c).authorization, pack: PACK, op, input, internal: true })
  const access = google && googleAccess(core, google)
  /** Each review's draft asks today, by brand and id. */
  const asks = { day: '', counts: new Map<string, number>() }

  const appOf = () => {
    if (!google) throw new Refused(503, 'PLATFORM_OFF', 'Google Business Profile is not set up')
    return google
  }
  /** A call to Google, its failure as the person reads it. */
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
        await readAccount(core, who(c), brand, 'google')
        kept.push(brand)
      } catch (err) {
        if (!(err instanceof Refused && err.status === 404)) throw err
        skipped.push(brand)
      }
    }
    if (kept.length === 0) throw new Refused(404, 'NOT_FOUND', 'brand not found')
    return { kept, skipped }
  }

  /** Whether the person may list the sign-in's locations and pick one (`account.google_manager`). */
  async function manages(c: Context, brand: string) {
    try {
      await move(c, 'account.google_manager', { brand })
      return true
    } catch (err) {
      if (err instanceof Refused && err.status === 403) return false
      throw err
    }
  }

  /** The brand's account and its locations, or a refusal that says to connect first. */
  async function linked(c: Context, brand: string) {
    const account = await readAccount(core, who(c), brand, 'google')
    const locations = locationsOf(account)
    if (!account || locations.length === 0) {
      throw new Refused(
        409,
        'GOOGLE_NOT_LINKED',
        'connect Google Business Profile for this brand first',
      )
    }
    return { account, locations }
  }

  /** The locations a pick names: `{ locations: [{ account, id }] }`, or one `{ account, id }`. */
  async function picksOf(c: Context) {
    const body = (await c.req.json().catch(() => null)) as Record<string, unknown> | null
    const raw: unknown[] = Array.isArray(body?.locations) ? body.locations : body ? [body] : []
    const want = raw.map((l) => l as { account?: unknown; id?: unknown })
    if (
      want.length === 0 ||
      want.length > MAX_LOCATIONS ||
      want.some(
        (l) =>
          typeof l?.account !== 'string' ||
          typeof l.id !== 'string' ||
          !DIGITS.test(l.account) ||
          !DIGITS.test(l.id),
      ) ||
      new Set(want.map((l) => l.id)).size !== want.length
    ) {
      throw new Refused(
        400,
        'VALIDATION',
        `send locations: 1 to ${MAX_LOCATIONS}, each an account and an id, each once`,
      )
    }
    // One `{ account, id }` is the shape of a web app from before several locations: a stale tab
    // must not cut a brand's outlets to one.
    return {
      want: want as { account: string; id: string }[],
      single: !Array.isArray(body?.locations),
    }
  }

  return (
    new Hono()
      .post('/brands/:brand/google/connect', async (c) => {
        const g = appOf()
        const brand = c.req.param('brand')
        await readAccount(core, who(c), brand, 'google')
        const state = g.sealState({ userId: await person(c), brandId: brand }, now())
        return c.json({ url: g.authorizeUrl(state) })
      })

      // One sign-in for every brand named that the person reaches; the answer names the skipped.
      .post('/google/connect-all', async (c) => {
        const g = appOf()
        const { kept, skipped } = await reachable(c, await brandIdsOf(c))
        const state = g.sealState({ userId: await person(c), brandIds: kept, skipped }, now())
        return c.json({ url: g.authorizeUrl(state), skipped })
      })

      .post('/google/callback', async (c) => {
        const g = appOf()
        const body = (await c.req.json().catch(() => null)) as Record<string, unknown> | null
        const code = typeof body?.code === 'string' ? body.code : ''
        const state = typeof body?.state === 'string' ? body.state : ''
        if (!code || !state) throw new Refused(400, 'VALIDATION', 'send code and state')
        const was = g.openState(state, now())
        if (!was || was.userId !== (await person(c))) {
          throw new Refused(400, 'GOOGLE_STATE', 'this Google link is not valid. Start again.')
        }
        const brands = 'brandIds' in was ? was.brandIds : [was.brandId]
        // The person may have lost a brand in the ten minutes: it is skipped, the rest go on.
        const { kept, skipped: lost } =
          'brandIds' in was
            ? await reachable(c, brands)
            : (await readAccount(core, who(c), was.brandId, 'google'),
              { kept: brands, skipped: [] })
        const skipped = [...('brandIds' in was ? was.skipped : []), ...lost]
        const got = await ask(() => g.exchange(code, now()))
        const done: string[] = []
        for (const brand of kept) {
          try {
            // The same account keeps the brand's location; another account starts with none.
            await linkAccount(core, who(c), brand, 'google', {
              accountId: got.accountId,
              username: got.name,
              tokens: g.sealTokens(got.tokens, bound('google', brand, got.accountId)),
              details: {},
            })
            done.push(brand)
          } catch (err) {
            if (!('brandIds' in was)) throw err
            if (!(err instanceof Refused)) {
              console.error('google link failed', brand, (err as Error).message)
            }
            skipped.push(brand)
          }
        }
        // Google keeps at most 100 live refresh tokens per account and client and drops the
        // oldest without a word: every other brand the person reaches that holds this account
        // takes the new sign-in's tokens too, so no brand is left on a token Google may drop.
        const holders = await accountHolders(core, who(c), 'google', got.accountId).catch(
          (err: unknown) => {
            console.error('google holders not read', (err as Error).message)
            return []
          },
        )
        for (const h of holders.filter((x) => !done.includes(x.brand))) {
          await keepTokens(
            core,
            who(c),
            h.brand,
            'google',
            got.accountId,
            g.sealTokens(got.tokens, bound('google', h.brand, got.accountId)),
          ).catch((err: unknown) =>
            console.error('google tokens not kept for another brand', (err as Error).message),
          )
        }
        return c.json(
          'brandIds' in was
            ? { brandIds: done, skipped, name: got.name }
            : { brandId: was.brandId, name: got.name },
        )
      })

      // The brand's account and the locations it reads (`picked`; `location` is the first, for a web
      // app from before 1.37.0). For the person who signed in, or an owner or admin of the brand's
      // company, also every location the account manages, with the one whose name is closest to
      // the brand's; anyone else sees the chosen locations' names only.
      .get('/brands/:brand/google', async (c) => {
        const g = appOf()
        const brand = c.req.param('brand')
        const account = await readAccount(core, who(c), brand, 'google')
        if (!account)
          return c.json({
            account: null,
            location: null,
            picked: [],
            locations: [],
            suggested: null,
            canPick: false,
          })
        if (!(await manages(c, brand))) {
          return c.json({
            account: { name: account.username },
            location: locationsOf(account)[0] ?? null,
            picked: locationsOf(account),
            locations: [],
            suggested: null,
            canPick: false,
          })
        }
        const token = await ask(() => access!(who(c), brand, account))
        const locations = await ask(() => g.locations(token))
        const brands = (await move(c, 'brand.list', {})) as { id: string; name: string }[]
        const name = brands.find((b) => b.id === brand)?.name
        return c.json({
          account: { name: account.username },
          location: locationsOf(account)[0] ?? null,
          picked: locationsOf(account),
          locations,
          suggested: suggest(name ?? '', locations),
          canPick: true,
        })
      })

      // The locations the brand's reviews come from: one or more, in place of the ones before.
      .put('/brands/:brand/google/location', async (c) => {
        const g = appOf()
        const brand = c.req.param('brand')
        const { want, single } = await picksOf(c)
        const account = await readAccount(core, who(c), brand, 'google')
        if (!account) {
          throw new Refused(409, 'GOOGLE_NO_ACCOUNT', 'connect Google Business Profile first')
        }
        if (single && locationsOf(account).length > 1) {
          throw new Refused(
            409,
            'SEVERAL_LOCATIONS',
            'this brand reads several locations: reload the page and pick them again',
          )
        }
        // The person who signed in, or an owner or admin, before anything is read from Google.
        await move(c, 'account.google_manager', { brand })
        // Only locations this sign-in manages, each with its name as Google gives it, in the
        // order Google lists them.
        const token = await ask(() => access!(who(c), brand, account))
        const managed = await ask(() => g.locations(token))
        const found = managed.filter((l) =>
          want.some((w) => w.account === l.account && w.id === l.id),
        )
        if (found.length !== want.length) throw new Refused(404, 'NOT_FOUND', 'location not found')
        const locations = found.map((l) => ({ account: l.account, id: l.id, title: l.title }))
        const rows = (await move(c, 'account.google_location', {
          brand,
          accountId: account.accountId,
          locations,
        })) as unknown[]
        // Another sign-in replaced the account meanwhile.
        if (rows.length === 0)
          throw new Refused(409, 'GOOGLE_CHANGED', 'the Google account changed. Try again')
        return c.json({ location: locations[0], locations })
      })

      // Google's revoke ends the whole grant, for every brand of the sign-in: only our copy goes.
      .delete('/brands/:brand/google', async (c) => {
        const brand = c.req.param('brand')
        const account = await readAccount(core, who(c), brand, 'google')
        if (account) await forgetAccount(core, who(c), brand, 'google', account.accountId)
        return c.body(null, 204)
      })

      // A person's Post reply: claimed, sent to Google, and recorded. An edit replaces the reply.
      .post('/brands/:brand/reviews/:id/reply', async (c) => {
        // Staging's seeded reviews are no one's on Google: nothing is claimed or sent.
        if (demo) throw new Refused(409, 'STAGING', STAGING_NO_POST)
        const g = appOf()
        const brand = c.req.param('brand')
        const id = c.req.param('id')
        const body = (await c.req.json().catch(() => null)) as { text?: unknown } | null
        const text = typeof body?.text === 'string' ? body.text.trim() : ''
        if (!text) throw new Refused(400, 'VALIDATION', 'send the reply text')
        if (Buffer.byteLength(text) > MAX_REPLY_BYTES) {
          throw new Refused(400, 'VALIDATION', 'Google takes a reply of up to 4096 bytes')
        }
        const { account, locations } = await linked(c, brand)
        const claimed = (await move(c, 'review.reply_claim', { brand, id, text })) as {
          location?: string | null
        }[]
        if (claimed.length === 0) {
          throw new Refused(409, 'SENDING', 'this reply is on its way already')
        }
        let reply
        try {
          // The reply goes to the location the review came from.
          const location = locations.find((l) => l.id === claimed[0]!.location)
          if (!location) throw new GoogleError(404, 'NO_LOCATION', 'reply')
          const token = await access!(who(c), brand, account)
          reply = await g.reply(token, location, id, text)
        } catch (err) {
          // Google's reply is a replace: a Retry of one that went changes nothing.
          await move(c, 'review.reply_done', {
            brand,
            id,
            status: 'failed',
            reason: codeOf(err),
            reply: null,
          }).catch((e: unknown) =>
            console.error('google reply: not recorded', (e as Error).message),
          )
          if (err instanceof GoogleNoAnswer) {
            console.error('google:', err.message)
            throw new Refused(504, 'GOOGLE_NO_ANSWER', WORDS.noAnswer)
          }
          throw refusalOf(err)
        }
        const done = () =>
          move(c, 'review.reply_done', { brand, id, status: 'sent', reason: null, reply })
        // Google took it: the person sees it posted whatever happens to the record; the next read
        // of the location brings the reply in all the same.
        await done()
          .catch(done)
          .catch((e: unknown) =>
            console.error('google reply: sent, not recorded', (e as Error).message),
          )
        return c.json({ status: 'sent', reply })
      })

      // Regenerate (and Draft reply): a new AI draft in the brand's voice, or by its guide for review
      // replies, under the day's caps.
      // One draft at a time per review, and the review's asks today count with its stored drafts,
      // so parallel presses and answers with no reply cannot pass the cap per review.
      .post('/brands/:brand/reviews/:id/draft', async (c) => {
        if (!drafter) throw new Refused(503, 'DRAFTS_OFF', 'AI drafts are not set up')
        const brand = c.req.param('brand')
        const id = c.req.param('id')
        const input = (await move(c, 'review.voice', { brand, id })) as DraftInput & {
          drafts: number
        }
        // `{ first: true }`: the web app's own ask when a review opens with no draft. A draft the
        // job (or another person) already wrote is the answer, so a stale list never pays twice.
        const body = (await c.req.json().catch(() => null)) as { first?: unknown } | null
        if (body?.first === true) {
          const got = (await move(c, 'review.list', { brand })) as {
            reviews: Array<{ id: string; draft: unknown }>
          }
          const draft = got.reviews.find((r) => r.id === id)?.draft
          if (draft) return c.json(draft)
        }
        const key = `${brand}/${id}`
        const day = core.now().toISOString().slice(0, 10)
        if (asks.day !== day) Object.assign(asks, { day, counts: new Map<string, number>() })
        const asked = asks.counts.get(key) ?? 0
        // A template filled with no model call costs nothing: no cap holds it back.
        if (!freeDraft(input) && Math.max(input.drafts, asked) >= drafter.perReview) {
          throw new Refused(
            409,
            'DRAFT_CAP',
            'this review has had all its AI drafts. Write the reply',
          )
        }
        asks.counts.set(key, asked + 1)
        // The drafter's lock is the job's too: one draft call in flight for a review.
        const out = await drafter.write(input, brand, id)
        // Nothing was asked of the model, or no answer came: the press does not use up an ask.
        // A template filled with no model call costs nothing: it uses up no ask either.
        if (
          out === 'budget' ||
          out === 'unreached' ||
          out === 'down' ||
          out === 'busy' ||
          (typeof out === 'object' && out.free)
        ) {
          asks.counts.set(key, asked)
        }
        if (out === 'busy') {
          throw new Refused(409, 'DRAFTING', 'a draft of this reply is on its way already')
        }
        if (out === 'unreached') {
          throw new Refused(503, 'DRAFTS_OFF', 'AI drafts are not set up for this brand')
        }
        if (out === 'budget') {
          throw new Refused(
            503,
            'DRAFTS_BUDGET',
            'today’s AI drafts are used up. Write the reply, or try tomorrow',
          )
        }
        if (out === 'down' || out === 'lost') {
          throw new Refused(502, 'DRAFTS_DOWN', 'the AI did not answer. Try again in a minute')
        }
        if (out === 'malformed') {
          throw new Refused(502, 'DRAFTS_EMPTY', 'the AI gave no reply. Try again')
        }
        return c.json(
          await move(c, 'review.draft_add', {
            brand,
            id,
            text: out.text,
            cost: out.cost,
            template: out.template ?? null,
            free: out.free === true,
          }),
        )
      })
  )
}
