import { createHash } from 'node:crypto'
import { Refused } from '@brandfactory/core/src/errors'
import { authenticate, type CoreDeps } from '@brandfactory/core/src/run'
import { type Context, Hono } from 'hono'
import {
  type Account,
  accountHolders,
  boardsOf,
  bound,
  forgetAccount,
  keepBoards,
  keepTokens,
  linkAccount,
  readAccount,
  type Who,
} from './accounts'
import { type GoogleApp } from './google'
import { googleRoutes } from './google-routes'
import { type GoogleCalendarApp } from './google-calendar'
import { googleCalendarRoutes } from './google-calendar-routes'
import { type MakeApp } from './make'
import { makeRoutes } from './make-routes'
import { type MetaApp } from './meta'
import { metaHandler, type MetaHandler } from './meta-capture'
import { saveRoutes } from './save-routes'
import { metaInboxRoutes } from './meta-inbox'
import { metaCollabRoutes } from './meta-collabs'
import { metaInsightsRoutes } from './meta-insights'
import { metaPictureRoutes } from './meta-pictures'
import { metaRoutes } from './meta-routes'
import { type MetaHooks, metaWebhookRoutes } from './meta-webhooks'
import { type PinterestApp, PinterestReconnect, PinterestRefused, type Tokens } from './pinterest'
import { type MakeReadings, readingsRoutes } from './readings'
import { type ReviewDrafter } from './review-drafts'
import { rosterPictureRoutes } from './roster-pictures'
import { type TikTokApp } from './tiktok'
import { tiktokRoutes } from './tiktok-routes'

/** Refresh a Pinterest token when less than a day is left, so it never runs out mid-request. */
const REFRESH_MARGIN_MS = 24 * 60 * 60 * 1000
/** The most boards one moodboard reads, as `account.board` allows. */
const MAX_BOARDS = 5
/** The most brands one Connect on All brands links: the state that names them stays small. */
const MAX_BRANDS = 100
/** A brand id, as the pack's moves take it. */
const BRAND_ID = /^[A-Za-z0-9_-]{1,80}$/

export interface Platforms {
  /** Instagram and Facebook, posted to through Make. */
  make?: MakeApp
  /** What went out on Instagram and Facebook, as Make reads it back. */
  readings?: MakeReadings
  /** Instagram and Facebook through our own Meta app: its sign-in, and posting through Graph. */
  meta?: MetaApp
  /** Meta's webhooks for the brands' Pages and Instagram accounts. */
  metaHooks?: MetaHooks
  pinterest?: PinterestApp
  tiktok?: TikTokApp
  /** Google Business Profile: each brand's location, its reviews and the replies. */
  google?: GoogleApp
  /** Google Calendar: each brand's calendars, read into its calendar (the same Google client). */
  gcal?: GoogleCalendarApp
  /** AI drafts of the replies to Google reviews (set by the host, which owns the day's cap). */
  drafts?: ReviewDrafter
  /**
   * `REVIEWS_DEMO=on` (staging only, `env.ts`): seeded reviews with real AI drafts, no Google
   * client, and Post reply refused.
   */
  reviewsDemo?: boolean
}

const reconnect = () =>
  new Refused(409, 'PINTEREST_RECONNECT', 'the Pinterest account needs connecting again')

/** What the person reads when Pinterest refuses the account's data, and what to do. */
export const REFUSED_WORDS =
  'Pinterest refused access to this account. Connect Pinterest again. If it still fails, tell the Brand Base team'
/** What the person reads when Pinterest fails, and what to do. */
export const NO_ANSWER_WORDS = 'Pinterest did not answer. Try again in a few minutes'

function appOf(app: PinterestApp | undefined): PinterestApp {
  if (!app) throw new Refused(503, 'PLATFORM_OFF', 'Pinterest is not set up')
  return app
}

/**
 * A call to Pinterest; a dead token says to reconnect. The log keeps Pinterest's status and its
 * own error code and words, never a token.
 */
async function ask<T>(call: () => Promise<T>): Promise<T> {
  try {
    return await call()
  } catch (err) {
    if (err instanceof PinterestReconnect) throw reconnect()
    console.error(err)
    if (err instanceof PinterestRefused) throw new Refused(502, 'PINTEREST_REFUSED', REFUSED_WORDS)
    throw new Refused(502, 'PLATFORM', NO_ANSWER_WORDS)
  }
}

/** A JSON body whose named fields are all strings. */
async function strings<K extends string>(c: Context, ...keys: K[]): Promise<Record<K, string>> {
  const value = (await c.req.json().catch(() => null)) as Record<string, unknown> | null
  if (!value || keys.some((k) => typeof value[k] !== 'string' || value[k] === '')) {
    throw new Refused(400, 'VALIDATION', `send ${keys.join(' and ')}`)
  }
  return value as Record<K, string>
}

/**
 * The brands' own accounts: which platforms the server can sign in to, Pinterest's sign-in, its
 * boards and pins read live, and forgetting the account. The browser comes back from Pinterest to
 * the web app, which posts the code here with its session: the sealed state names the person who
 * started, so a connect link sent to someone else fails, with no cookie needed. Every read and
 * write of an account is one of the pack's internal moves, run as the person, so the pack's row
 * rules decide which brands they reach.
 */
export function accountRoutes(
  core: CoreDeps,
  platforms: Platforms,
  /** The webhook's handler: the host shares it with the regular DM read. */
  meta: MetaHandler = metaHandler(core, platforms.meta, platforms.metaHooks),
) {
  const now = () => core.now().getTime()
  const who = (c: Context): Who => ({ authorization: c.req.header('authorization') })
  const person = (c: Context) => authenticate(core.auth, c.req.header('authorization'))
  const brandOf = (c: Context) => c.req.param('brand')!
  /** The refreshes on their way, by account and grant. */
  const refreshing = new Map<
    string,
    Promise<{ next: Tokens; kept: Set<string>; failed: unknown }>
  >()

  /**
   * Keeps refreshed tokens for the brand, and for every other brand the person reaches that held
   * the same tokens: Connect on All brands seals one sign-in to each brand, and Pinterest may void
   * a refresh token once it is spent, so a copy left behind would die. A brand with the tokens of
   * its own sign-in keeps them. Answers the brands kept, and the read brand's own failure, if
   * any: only that read fails, never a read that joined the refresh.
   */
  async function keepRefreshed(
    c: Context,
    pinterest: PinterestApp,
    brand: string,
    accountId: string,
    was: Tokens,
    next: Tokens,
  ) {
    // Scoped to the account: a sign-in with another account meanwhile keeps its own tokens. The
    // old refresh token is spent: the brand read keeps the new tokens first, then every brand that
    // held the same ones; the brand read's own failure, if any, fails only its request.
    const keep = (b: string) =>
      keepTokens(
        core,
        who(c),
        b,
        'pinterest',
        accountId,
        pinterest.sealTokens(next, bound('pinterest', b, accountId)),
      )
    let failed: unknown = null
    await keep(brand).catch((err: unknown) => (failed = err ?? new Error('not kept')))
    const kept = new Set([brand])
    const holders = was.refresh
      ? await accountHolders(core, who(c), 'pinterest', accountId).catch((err: unknown) => {
          console.error('pinterest holders not read', brand, err)
          return []
        })
      : []
    const same = holders.flatMap((h) => {
      if (h.brand === brand) return []
      try {
        const theirs = pinterest.openTokens(h.tokens, bound('pinterest', h.brand, accountId))
        return theirs.refresh === was.refresh ? [h.brand] : []
      } catch {
        return []
      }
    })
    for (const b of same) {
      // A brand gone or refused meanwhile is left out; the others still get the new tokens.
      try {
        await keep(b)
        kept.add(b)
      } catch (err) {
        console.error('pinterest tokens not kept for another brand', b, err)
      }
    }
    return { kept, failed }
  }

  /** The brand's Pinterest access token, refreshed and stored first when it is about to run out. */
  async function pinterestAccess(
    c: Context,
    pinterest: PinterestApp,
    brand: string,
    account: Account,
  ) {
    const seal = bound('pinterest', brand, account.accountId)
    let tokens: Tokens
    try {
      tokens = pinterest.openTokens(account.tokens, seal)
    } catch (err) {
      // The stored tokens no longer open (TOKEN_ENCRYPTION_KEY changed): only a new sign-in helps.
      console.error('pinterest tokens did not open', brand, err)
      throw reconnect()
    }
    if (tokens.expiresAt - now() > REFRESH_MARGIN_MS) return tokens.access
    // One refresh at a time per grant (the core runs as one process): two reads at once, such as
    // the setup's boards and the moodboard's pins, or two brands of one Connect on All brands,
    // would otherwise both spend the same refresh token, and Pinterest may refuse the second. The
    // key holds a hash of the refresh token, never the token.
    const grant = createHash('sha256')
      .update(tokens.refresh ?? tokens.access)
      .digest('base64url')
    const key = `${account.accountId}:${grant}`
    let running = refreshing.get(key)
    const started = !running
    if (!running) {
      running = (async () => {
        const next = await ask(() => pinterest.refresh(tokens, now()))
        const done = await keepRefreshed(c, pinterest, brand, account.accountId, tokens, next)
        return { next, ...done }
      })().finally(() => refreshing.delete(key))
      refreshing.set(key, running)
    }
    let got
    try {
      got = await running
    } catch (err) {
      // A read that held the old tokens while another read's refresh finished and stored new
      // ones: the stored tokens, not a second spend of the old refresh token.
      const again = await readAccount(core, who(c), brand, 'pinterest')
      if (again && again.accountId === account.accountId && again.tokens !== account.tokens) {
        try {
          const stored = pinterest.openTokens(again.tokens, seal)
          if (stored.expiresAt - now() > REFRESH_MARGIN_MS) return stored.access
        } catch {
          // The stored tokens do not open: the refresh's own error stands.
        }
      }
      throw err
    }
    const { next, kept, failed } = got
    if (started && failed) throw failed
    // A refresh another person started may not reach this brand: this person keeps its copy.
    if (!kept.has(brand)) {
      await keepTokens(
        core,
        who(c),
        brand,
        'pinterest',
        account.accountId,
        pinterest.sealTokens(next, seal),
      )
    }
    return next.access
  }

  /** The brand ids a body names: a list of distinct ids, at most `MAX_BRANDS`. */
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

  /**
   * The brands the person may change, in order, and the ones skipped: a brand they do not reach
   * (the pack's row rules) or one gone. Any other refusal stops the request; none reached is 404.
   */
  async function reachable(c: Context, brands: string[]) {
    const kept: string[] = []
    const skipped: string[] = []
    for (const brand of brands) {
      try {
        await readAccount(core, who(c), brand, 'pinterest')
        kept.push(brand)
      } catch (err) {
        if (!(err instanceof Refused && err.status === 404)) throw err
        skipped.push(brand)
      }
    }
    if (kept.length === 0) throw new Refused(404, 'NOT_FOUND', 'brand not found')
    return { kept, skipped }
  }

  return (
    new Hono()
      // Which platforms have an app set up on this server: the web app offers Connect only for
      // these. It names no account and needs no sign-in.
      .get('/platforms', (c) =>
        c.json({
          pinterest: Boolean(platforms.pinterest),
          tiktok: Boolean(platforms.tiktok),
          // Posting, through our own Meta app or Make: the moodboard stays off for both.
          instagram: Boolean(platforms.meta || platforms.make),
          facebook: Boolean(platforms.meta || platforms.make),
          // How Instagram and Facebook connect: Facebook's sign-in, or typed ids for Make.
          meta: Boolean(platforms.meta),
          // Google Business Profile (the Connections key `gbp`), and its reviews' AI drafts.
          gbp: Boolean(platforms.google),
          reviewDrafts: Boolean((platforms.google || platforms.reviewsDemo) && platforms.drafts),
          // Google Calendar, read into each brand's calendar.
          gcal: Boolean(platforms.gcal),
        }),
      )

      // Each brand's Instagram account and Facebook Page, as Make posts to them.
      .route('/', makeRoutes(core, platforms.make))

      // Make's hourly read-back of each brand's posts, stories and counts, with its own key.
      .route('/', readingsRoutes(core, platforms.readings))

      // Each brand's Facebook Page and Instagram account, by Facebook's sign-in.
      .route('/', metaRoutes(core, platforms.meta, platforms.metaHooks, meta.capture))

      // The pictures of a brand's Instagram account and Page, for Connections.
      .route('/', metaPictureRoutes(core, platforms.meta))

      // Meta's webhooks: no person's session, Meta's own signature instead.
      .route('/', metaWebhookRoutes(platforms.metaHooks, meta.handle))

      // Saving by DM: each company's save accounts and who may save, for the Ideas page.
      .route('/', saveRoutes(core, platforms.meta, meta.capture, platforms.metaHooks))

      // Replies to the comments and DMs the webhook brought, and hiding a comment.
      .route('/', metaInboxRoutes(core, platforms.meta))

      // The newest posts of each account linked through Meta, with their counts, for the Feed.
      .route('/', metaInsightsRoutes(core, platforms.meta))

      // Where each collaborator's invite on a post that went out on Instagram stands.
      .route('/', metaCollabRoutes(core, platforms.meta))

      // The roster's Instagram profile pictures and followers, read through Business Discovery.
      .route('/', rosterPictureRoutes(core, platforms.meta))

      // TikTok's sign-in and the send of a planned video to the brand's TikTok inbox.
      .route('/', tiktokRoutes(core, platforms.tiktok))

      // Google Business Profile: the sign-in, each brand's location, Post reply and Regenerate.
      .route('/', googleRoutes(core, platforms.google, platforms.drafts, platforms.reviewsDemo))
      // Google Calendar: the sign-in, the calendars each brand reads, Disconnect.
      .route('/', googleCalendarRoutes(core, platforms.gcal))

      // The start of a sign-in for a brand the person reaches (the account read refuses others).
      .post('/brands/:brand/pinterest/connect', async (c) => {
        const pinterest = appOf(platforms.pinterest)
        const brand = brandOf(c)
        await readAccount(core, who(c), brand, 'pinterest')
        const state = pinterest.sealState({ userId: await person(c), brandId: brand }, now())
        return c.json({ url: pinterest.authorizeUrl(state) })
      })

      // Connect on All brands: one sign-in for every brand named that the person reaches. The
      // answer names the brands skipped, which keep what they have.
      .post('/pinterest/connect-all', async (c) => {
        const pinterest = appOf(platforms.pinterest)
        const { kept, skipped } = await reachable(c, await brandIdsOf(c))
        const state = pinterest.sealState(
          { userId: await person(c), brandIds: kept, skipped },
          now(),
        )
        return c.json({ url: pinterest.authorizeUrl(state), skipped })
      })

      .post('/pinterest/callback', async (c) => {
        const pinterest = appOf(platforms.pinterest)
        const { code, state } = await strings(c, 'code', 'state')
        // The brand a sign-in started for, if the state is this person's and still fresh.
        const was = pinterest.openState(state, now())
        if (!was || was.userId !== (await person(c))) {
          throw new Refused(
            400,
            'PINTEREST_STATE',
            'this Pinterest link is not valid. Start again.',
          )
        }
        if ('brandIds' in was) {
          // The person may have lost a brand in the ten minutes: it is skipped, the rest go on.
          const { kept, skipped: lost } = await reachable(c, was.brandIds)
          // The answer names every brand left as it was, from the start on.
          const skipped = [...was.skipped, ...lost]
          const got = await ask(() => pinterest.exchange(code, now()))
          // One sign-in, one copy of its tokens per brand, each sealed to its own row. Another
          // account replaces the brand's old one and its boards; the same account keeps them.
          const linked: string[] = []
          for (const brand of kept) {
            try {
              await linkAccount(core, who(c), brand, 'pinterest', {
                accountId: got.accountId,
                username: got.username,
                tokens: pinterest.sealTokens(got.tokens, bound('pinterest', brand, got.accountId)),
                details: {},
              })
              linked.push(brand)
            } catch (err) {
              // Pinterest's code is spent and the brands before are linked: a brand that fails
              // keeps what it has, and the answer names it.
              if (!(err instanceof Refused)) console.error('pinterest link failed', brand, err)
              skipped.push(brand)
            }
          }
          return c.json({ brandIds: linked, skipped, username: got.username })
        }
        const brand = was.brandId
        // The person may have lost the brand in the ten minutes.
        await readAccount(core, who(c), brand, 'pinterest')
        const got = await ask(() => pinterest.exchange(code, now()))
        // An account other brands hold joins this brand in its own row, with its own tokens (0035);
        // the same account keeps its boards, another starts clean.
        await linkAccount(core, who(c), brand, 'pinterest', {
          accountId: got.accountId,
          username: got.username,
          tokens: pinterest.sealTokens(got.tokens, bound('pinterest', brand, got.accountId)),
          details: {},
        })
        return c.json({ brandId: brand, username: got.username })
      })

      .get('/brands/:brand/pinterest', async (c) => {
        const pinterest = appOf(platforms.pinterest)
        const brand = brandOf(c)
        const account = await readAccount(core, who(c), brand, 'pinterest')
        if (!account) return c.json({ account: null, boards: [] })
        const access = await pinterestAccess(c, pinterest, brand, account)
        const boards = await ask(() => pinterest.boards(access, account.username))
        const picked = boardsOf(account)
        return c.json({
          account: { username: account.username },
          boards: boards.map((b) => ({ ...b, picked: picked.includes(b.id) })),
        })
      })

      // The whole list of boards the moodboard reads, in order: the app adds or removes one by
      // sending the list without it. An empty list turns Pinterest off and keeps the account.
      .put('/brands/:brand/pinterest', async (c) => {
        const pinterest = appOf(platforms.pinterest)
        const brand = brandOf(c)
        const body = (await c.req.json().catch(() => null)) as { boardIds?: unknown } | null
        const ids = body?.boardIds
        if (
          !Array.isArray(ids) ||
          ids.some((id) => typeof id !== 'string' || id === '') ||
          new Set(ids).size !== ids.length ||
          ids.length > MAX_BOARDS
        ) {
          throw new Refused(400, 'VALIDATION', `send boardIds: up to ${MAX_BOARDS} board ids`)
        }
        const account = await readAccount(core, who(c), brand, 'pinterest')
        if (!account) {
          throw new Refused(409, 'PINTEREST_NO_ACCOUNT', 'connect the brand’s Pinterest first')
        }
        if (ids.length > 0) {
          const access = await pinterestAccess(c, pinterest, brand, account)
          const boards = await ask(() => pinterest.boards(access, account.username))
          if (!ids.every((id) => boards.some((b) => b.id === id))) {
            throw new Refused(404, 'NOT_FOUND', 'board not found')
          }
        }
        return c.json(await keepBoards(core, who(c), brand, ids as string[]))
      })

      .delete('/brands/:brand/pinterest', async (c) => {
        const brand = brandOf(c)
        // Pinterest has no revoke for a user's token: once our only copy is gone (the log never
        // keeps one), nothing uses it.
        const account = await readAccount(core, who(c), brand, 'pinterest')
        if (account) await forgetAccount(core, who(c), brand, 'pinterest', account.accountId)
        return c.body(null, 204)
      })

      // Each board the moodboard reads, in its order, with its newest pins and the sections they are
      // in. One read of the account's boards (for names and addresses), one per board, and one more
      // for a board with a pin in a section, so at most eleven reads (six with no sections): a
      // board deleted on Pinterest since it was picked, or one whose pins do not load, is left
      // out. Each board reads a full page of 250 whatever the number of boards: a page costs one
      // read at any size, and a smaller one hid the older sections of a brand with several boards.
      .get('/brands/:brand/pinterest/pins', async (c) => {
        const pinterest = appOf(platforms.pinterest)
        const brand = brandOf(c)
        const account = await readAccount(core, who(c), brand, 'pinterest')
        const picked = account ? boardsOf(account) : []
        if (!account || picked.length === 0) {
          throw new Refused(404, 'NOT_FOUND', 'this brand reads no Pinterest board')
        }
        const access = await pinterestAccess(c, pinterest, brand, account)
        const all = await ask(() => pinterest.boards(access, account.username))
        const boards = picked.flatMap((id) => all.find((b) => b.id === id) ?? [])
        // A dead token still asks for a reconnect; any other failure drops only that board.
        const pins = await ask(() =>
          Promise.all(
            boards.map((b) =>
              pinterest.pins(access, b.id).catch((err: unknown) => {
                if (err instanceof PinterestReconnect) throw err
                console.error('pinterest board did not load', brand, b.id, err)
                return null
              }),
            ),
          ),
        )
        // Only the sections with a pin to show. A board whose sections do not load keeps its pins.
        const sections = await ask(() =>
          Promise.all(
            boards.map(async (b, i) => {
              const used = new Set(pins[i]?.map((p) => p.section))
              used.delete(null)
              if (used.size === 0) return []
              try {
                return (await pinterest.sections(access, b.id)).filter((s) => used.has(s.id))
              } catch (err) {
                if (err instanceof PinterestReconnect) throw err
                console.error('pinterest sections did not load', brand, b.id, err)
                return []
              }
            }),
          ),
        )
        return c.json({
          boards: boards.flatMap((b, i) => {
            const got = pins[i]
            return got
              ? [{ id: b.id, name: b.name, url: b.url, sections: sections[i], pins: got }]
              : []
          }),
        })
      })
  )
}
