import { deriveKey, openExpiring, seal, sealExpiring, unseal } from './crypto'

// Google Business Profile (docs/completions/google-reviews-proposal.md, "The API calls"), checked
// against Google's documentation on 1 December 2026.
const AUTHORIZE = 'https://accounts.google.com/o/oauth2/v2/auth'
const TOKEN = 'https://oauth2.googleapis.com/token'
const ACCOUNTS = 'https://mybusinessaccountmanagement.googleapis.com/v1'
const INFORMATION = 'https://mybusinessbusinessinformation.googleapis.com/v1'
const REVIEWS = 'https://mybusiness.googleapis.com/v4'
export const SCOPE = 'https://www.googleapis.com/auth/business.manage'
/** `openid` adds an ID token to the code exchange: its subject is the Google user's own id. */
const SCOPES = `openid ${SCOPE}`
/** How long a connect link stays good. */
const STATE_TTL_MS = 10 * 60 * 1000
/** Every call ends inside this, so a route answers inside the core's own limit. */
const CALL_MS = 15_000
/** Google's maximum page sizes: accounts 20, locations 100, reviews 50. */
const ACCOUNT_PAGE = 20
const LOCATION_PAGE = 100
export const REVIEW_PAGE = 50
/** The most pages of accounts and of one account's locations a picker reads. */
const MAX_PAGES = 5
/** A reply's comment, at most, in bytes (ReviewReply.comment). */
export const MAX_REPLY_BYTES = 4096

export interface GoogleConfig {
  clientId: string
  clientSecret: string
  /** The web app's `/connect/google`, as registered on the OAuth client. */
  redirectUrl: string
  /** `TOKEN_ENCRYPTION_KEY`, decoded. */
  masterKey: Buffer
  fetch?: typeof fetch
}

export interface Tokens {
  access: string
  refresh: string
  /** Epoch milliseconds, on the server's clock. */
  expiresAt: number
}

/** A location a brand can pick: the account that lists it, its own id, its name and address. */
export interface GoogleLocation {
  account: string
  id: string
  title: string
  address: string
}

/** A review as the pack keeps it (`review.upsert`). */
export interface GoogleReview {
  id: string
  stars: number
  author: string
  anonymous: boolean
  text: string
  createdAt: string
  updatedAt: string
  replyText: string | null
  replyAt: string | null
  replyState: 'PENDING' | 'REJECTED' | 'APPROVED' | null
  /** The reviewer's profile photo: an https address on a googleusercontent.com host, else null. */
  photo: string | null
}

export interface ReviewPage {
  reviews: GoogleReview[]
  /** Reviews Google gave that the pack cannot keep (no stars, an id it does not take). */
  skipped: number
  total: number | null
  average: number | null
  next: string | null
}

/** Who a sign-in started for: one brand, or every brand of a Connect on All brands. */
export type SignIn =
  | { userId: string; brandId: string }
  | { userId: string; brandIds: string[]; skipped: string[] }

/** A Google answer, by its status and Google's own status word, never its message. */
export class GoogleError extends Error {
  constructor(
    readonly status: number,
    /** Google's `error.status` (`PERMISSION_DENIED`), or `-`. */
    readonly word: string,
    what: string,
  ) {
    super(`Google ${what}: HTTP ${status} ${word}`)
  }
  /** A short code for the pack and the production check. */
  get code() {
    if (this.status === 429) return 'GOOGLE_LIMITED'
    if (this.status >= 500) return 'GOOGLE_5XX'
    if (this.status === 403) return 'GOOGLE_REFUSED'
    if (this.status === 404) return 'GOOGLE_NOT_FOUND'
    return 'GOOGLE_ERROR'
  }
}
/** The token is dead (401, or `invalid_grant` on a refresh): someone must sign in again. */
export class GoogleReconnect extends Error {
  readonly code = 'GOOGLE_RECONNECT'
}
/** No answer in time, or no connection: the call may or may not have reached Google. */
export class GoogleNoAnswer extends Error {
  readonly code = 'GOOGLE_NO_ANSWER'
}

const STARS: Record<string, number> = { ONE: 1, TWO: 2, THREE: 3, FOUR: 4, FIVE: 5 }
const REPLY_STATES = new Set(['PENDING', 'REJECTED', 'APPROVED'])
/** As the pack's review id. */
const REVIEW_ID = /^[A-Za-z0-9_=.-]{1,400}$/
const DIGITS = /^[0-9]{1,40}$/
/** A reviewer's photo the page may show: https, on one of Google's image hosts, no odd characters. */
const PHOTO = /^https:\/\/[a-z0-9-]+\.googleusercontent\.com\/[^\s"'<>\\]+$/
/** A Maps link from Google: maps.google.com, www.google.com/maps, or Google's short maps.app.goo.gl. */
const MAPS =
  /^https:\/\/(maps\.google\.com\/[^\s"'<>\\]*|www\.google\.com\/maps([/?][^\s"'<>\\]*)?|maps\.app\.goo\.gl\/[^\s"'<>\\]+)$/
const PLACE_ID = /^[A-Za-z0-9_-]{1,300}$/
const MAX_URL = 2048

/** A reviewer's photo as the pack keeps it, or null. */
export function photoOf(v: unknown): string | null {
  const url = str(v)
  return url.length <= MAX_URL && PHOTO.test(url) ? url : null
}

/**
 * Where a location's reviews open on Google, from its Business Information metadata: the reviews
 * of its place id (the page Google Search opens on the Reviews tab), else its Maps link, else ''.
 * The API names no page for one review.
 */
export function linkOf(metadata: unknown): string {
  const m = obj(metadata)
  const place = str(m.placeId)
  if (PLACE_ID.test(place)) return `https://search.google.com/local/reviews?placeid=${place}`
  const maps = str(m.mapsUri)
  return maps.length <= MAX_URL && MAPS.test(maps) ? maps : ''
}

type Json = Record<string, unknown>
const obj = (v: unknown): Json => (v && typeof v === 'object' ? (v as Json) : {})
const str = (v: unknown) => (typeof v === 'string' ? v : '')
/** An RFC 3339 time as the pack takes it (UTC, Z), or null. */
function stamp(v: unknown): string | null {
  const t = Date.parse(str(v))
  return Number.isNaN(t) ? null : new Date(t).toISOString()
}
/** Strips the characters Postgres refuses or that break a line (NUL, lone surrogates). */
export const plain = (s: string) =>
  s
    .replaceAll(String.fromCharCode(0), '')
    .replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '')

/** Google's `error.status` word from a failed answer. */
export async function wordOf(res: Response) {
  const body = (await res.json().catch(() => null)) as { error?: unknown } | null
  const e = obj(body?.error)
  const word =
    typeof e.status === 'string' ? e.status : typeof body?.error === 'string' ? body.error : '-'
  return /^[A-Za-z_]{1,40}$/.test(word) ? word : '-'
}

/** One review as the pack keeps it, or null when it cannot be kept. */
export function reviewOf(r: unknown): GoogleReview | null {
  const x = obj(r)
  const id = str(x.reviewId)
  const stars = STARS[str(x.starRating)]
  const createdAt = stamp(x.createTime)
  if (!REVIEW_ID.test(id) || !stars || !createdAt) return null
  const reviewer = obj(x.reviewer)
  const reply = x.reviewReply ? obj(x.reviewReply) : null
  const anonymous = reviewer.isAnonymous === true
  const state = str(reply?.reviewReplyState)
  return {
    id,
    stars,
    author: plain(str(reviewer.displayName).trim()).slice(0, 200) || 'A Google user',
    anonymous,
    text: plain(str(x.comment)).slice(0, 10000),
    createdAt,
    updatedAt: stamp(x.updateTime) ?? createdAt,
    replyText: reply ? plain(str(reply.comment)).slice(0, 10000) : null,
    replyAt: reply ? stamp(reply.updateTime) : null,
    replyState: REPLY_STATES.has(state) ? (state as GoogleReview['replyState']) : null,
    // An anonymous reviewer's photo is Google's stand-in, not theirs.
    photo: anonymous ? null : photoOf(reviewer.profilePhotoUrl),
  }
}

/** A location's postal address in one line. */
function addressOf(v: unknown) {
  const a = obj(v)
  const lines = Array.isArray(a.addressLines)
    ? a.addressLines.filter((l) => typeof l === 'string')
    : []
  return [...lines, str(a.locality)].filter(Boolean).join(', ').slice(0, 300)
}

/**
 * Google's OAuth for one client: the calls with a time limit, the code exchange and the refresh
 * (`token`), and the Google user's own id from the ID token. Shared by Business Profile (this file)
 * and Calendar (`google-calendar.ts`), which use the same OAuth client with their own scopes.
 */
export function googleTokens(config: GoogleConfig) {
  const doFetch = config.fetch ?? fetch

  async function send(url: string, init: RequestInit, what: string): Promise<Response> {
    try {
      return await doFetch(url, { ...init, signal: AbortSignal.timeout(CALL_MS) })
    } catch {
      throw new GoogleNoAnswer(`Google ${what}: no answer`)
    }
  }

  async function token(params: Record<string, string>, now: number, previous: string | null) {
    const res = await send(
      TOKEN,
      {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: config.clientId,
          client_secret: config.clientSecret,
          ...params,
        }),
      },
      'token',
    )
    if (!res.ok) {
      const word = await wordOf(res)
      // `invalid_grant`: the refresh token is revoked, expired or replaced.
      if (
        params.grant_type === 'refresh_token' &&
        (word === 'invalid_grant' || res.status === 401)
      ) {
        throw new GoogleReconnect('Google refresh refused')
      }
      throw new GoogleError(res.status, word, 'token')
    }
    const body = obj(await res.json().catch(() => null))
    const access = str(body.access_token)
    const refresh = str(body.refresh_token) || previous
    const expiresIn = typeof body.expires_in === 'number' ? body.expires_in : 3600
    if (!access) throw new GoogleError(res.status, 'NO_TOKEN', 'token')
    // A sign-in without a refresh token cannot read on its own: `access_type=offline` and
    // `prompt=consent` ask for one each time.
    if (!refresh) throw new GoogleReconnect('Google gave no refresh token')
    const tokens: Tokens = { access, refresh, expiresAt: now + expiresIn * 1000 }
    return { tokens, subject: subjectOf(body.id_token) }
  }

  /**
   * The Google user's own id from the ID token of the code exchange. The token comes straight
   * from Google's token endpoint over TLS, so its claims are read without its signature (OpenID
   * Connect Core 3.1.3.7); its issuer and audience are checked.
   */
  function subjectOf(idToken: unknown): string | null {
    const part = typeof idToken === 'string' ? idToken.split('.')[1] : undefined
    if (!part) return null
    let claims: Json
    try {
      claims = obj(JSON.parse(Buffer.from(part, 'base64url').toString('utf8')))
    } catch {
      return null
    }
    const iss = str(claims.iss)
    if (iss !== 'https://accounts.google.com' && iss !== 'accounts.google.com') return null
    if (str(claims.aud) !== config.clientId) return null
    const sub = str(claims.sub)
    return DIGITS.test(sub) ? sub : null
  }

  return { send, token, subjectOf }
}

/**
 * Google Business Profile, for the Google account each brand links: the sign-in, the tokens, the
 * locations the account manages, a location's reviews and the reply to one. Access tokens last
 * about an hour; Google keeps the refresh token on a refresh, so the one sign-in stays good for
 * every brand holding a copy.
 */
export function googleApp(config: GoogleConfig) {
  const { send, token } = googleTokens(config)
  const stateKey = deriveKey(config.masterKey, 'google-state')
  const tokenKey = deriveKey(config.masterKey, 'google-tokens')

  async function call<T>(access: string, url: string, what: string, init: RequestInit = {}) {
    const res = await send(
      url,
      {
        ...init,
        headers: { authorization: `Bearer ${access}`, ...(init.headers ?? {}) },
      },
      what,
    )
    if (res.status === 401) {
      void res.body?.cancel().catch(() => undefined)
      throw new GoogleReconnect(`Google ${what}: the token was refused`)
    }
    if (!res.ok) throw new GoogleError(res.status, await wordOf(res), what)
    return obj(await res.json().catch(() => null)) as T
  }

  /** Every account the person reaches, the personal one first, as Google lists them. */
  async function accounts(access: string) {
    const out: { id: string; name: string; type: string }[] = []
    let page = ''
    for (let i = 0; i < MAX_PAGES; i++) {
      const q = new URLSearchParams({
        pageSize: String(ACCOUNT_PAGE),
        ...(page && { pageToken: page }),
      })
      const body = await call<Json>(access, `${ACCOUNTS}/accounts?${q}`, 'accounts')
      for (const a of Array.isArray(body.accounts) ? body.accounts : []) {
        const id = str(obj(a).name).replace(/^accounts\//, '')
        if (DIGITS.test(id)) out.push({ id, name: str(obj(a).accountName), type: str(obj(a).type) })
      }
      page = str(body.nextPageToken)
      if (!page) break
    }
    return out
  }

  return {
    authorizeUrl(state: string) {
      const params = new URLSearchParams({
        client_id: config.clientId,
        redirect_uri: config.redirectUrl,
        response_type: 'code',
        scope: SCOPES,
        access_type: 'offline',
        prompt: 'consent',
        state,
      })
      return `${AUTHORIZE}?${params}`
    },

    sealState: (value: SignIn, now: number) =>
      sealExpiring(stateKey, 'google-state', value, now + STATE_TTL_MS),
    openState: (sealed: string, now: number) =>
      openExpiring<SignIn>(stateKey, 'google-state', sealed, now),

    sealTokens: (tokens: Tokens, bound: string) => seal(tokenKey, JSON.stringify(tokens), bound),
    openTokens: (sealed: string, bound: string) =>
      JSON.parse(unseal(tokenKey, sealed, bound)) as Tokens,

    /**
     * The code from the redirect, for the tokens and the Google user: the user's own id (the ID
     * token's subject) names the sign-in, never a business account two people may share; the
     * user's personal account's name shows on Connections.
     */
    async exchange(code: string, now: number) {
      const { tokens, subject } = await token(
        { grant_type: 'authorization_code', code, redirect_uri: config.redirectUrl },
        now,
        null,
      )
      if (!subject) throw new GoogleError(200, 'NO_SUBJECT', 'token')
      const own = (await accounts(tokens.access)).find((a) => a.type === 'PERSONAL')
      return { accountId: subject, name: own?.name.slice(0, 200) || 'Google account', tokens }
    },

    refresh: async (tokens: Tokens, now: number) =>
      (
        await token(
          { grant_type: 'refresh_token', refresh_token: tokens.refresh },
          now,
          tokens.refresh,
        )
      ).tokens,

    /**
     * Every location the person manages, each once, by name: a personal account lists only the
     * locations it owns directly, so each account of the sign-in is read.
     */
    async locations(access: string): Promise<GoogleLocation[]> {
      const seen = new Map<string, GoogleLocation>()
      for (const a of await accounts(access)) {
        let page = ''
        for (let i = 0; i < MAX_PAGES; i++) {
          const q = new URLSearchParams({
            readMask: 'name,title,storefrontAddress',
            pageSize: String(LOCATION_PAGE),
            ...(page && { pageToken: page }),
          })
          const body = await call<Json>(
            access,
            `${INFORMATION}/accounts/${a.id}/locations?${q}`,
            'locations',
          )
          for (const l of Array.isArray(body.locations) ? body.locations : []) {
            const id = str(obj(l).name).replace(/^locations\//, '')
            if (!DIGITS.test(id) || seen.has(id)) continue
            seen.set(id, {
              account: a.id,
              id,
              title: plain(str(obj(l).title)).slice(0, 300) || 'Unnamed location',
              address: plain(addressOf(obj(l).storefrontAddress)),
            })
          }
          page = str(body.nextPageToken)
          if (!page) break
        }
      }
      return [...seen.values()].sort((x, y) => x.title.localeCompare(y.title))
    },

    /** Where the location's reviews open on Google (`linkOf`): one Business Information call. */
    async link(access: string, location: { id: string }): Promise<string> {
      const q = new URLSearchParams({ readMask: 'metadata' })
      const body = await call<Json>(
        access,
        `${INFORMATION}/locations/${location.id}?${q}`,
        'location',
      )
      return linkOf(body.metadata)
    },

    /** One page of a location's reviews, the latest change first. */
    async reviews(
      access: string,
      location: { account: string; id: string },
      page: string | null,
    ): Promise<ReviewPage> {
      const q = new URLSearchParams({
        pageSize: String(REVIEW_PAGE),
        orderBy: 'updateTime desc',
        ...(page && { pageToken: page }),
      })
      const body = await call<Json>(
        access,
        `${REVIEWS}/accounts/${location.account}/locations/${location.id}/reviews?${q}`,
        'reviews',
      )
      const raw = Array.isArray(body.reviews) ? body.reviews : []
      const reviews = raw.flatMap((r) => reviewOf(r) ?? [])
      const average =
        typeof body.averageRating === 'number' && body.averageRating >= 0 && body.averageRating <= 5
          ? Math.round(body.averageRating * 100) / 100
          : null
      return {
        reviews,
        skipped: raw.length - reviews.length,
        total:
          typeof body.totalReviewCount === 'number' && Number.isInteger(body.totalReviewCount)
            ? body.totalReviewCount
            : null,
        average,
        next: str(body.nextPageToken) || null,
      }
    },

    /** Makes or replaces the brand's reply to a review; Google's reply as it answers it. */
    async reply(
      access: string,
      location: { account: string; id: string },
      reviewId: string,
      comment: string,
    ) {
      const body = await call<Json>(
        access,
        `${REVIEWS}/accounts/${location.account}/locations/${location.id}/reviews/${encodeURIComponent(reviewId)}/reply`,
        'reply',
        {
          method: 'PUT',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ comment }),
        },
      )
      const state = str(body.reviewReplyState)
      return {
        text: plain(str(body.comment) || comment),
        at: stamp(body.updateTime),
        state: REPLY_STATES.has(state) ? (state as GoogleReview['replyState']) : null,
      }
    },
  }
}

export type GoogleApp = ReturnType<typeof googleApp>
