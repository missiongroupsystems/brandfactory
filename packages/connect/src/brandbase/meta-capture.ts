import { createHash } from 'node:crypto'
import { Refused } from '@brandfactory/core/src/errors'
import { call, clean, type CoreDeps } from '@brandfactory/core/src/run'
import { PACK } from './accounts'
import { type MetaApp, MetaError, MetaReconnect } from './meta'
import { inboxHandler, type Named, readSenderName } from './meta-inbox'
import { type MetaDelivery, type MetaHooks } from './meta-webhooks'

/**
 * Instagram capture (docs/completions/save-accounts-plan.md): someone DMs a reel or a post to one of
 * their company's save accounts, taps a brand, and it lands in that brand's Ideas, under Shared,
 * added by their @handle, opening the post on Instagram. A company adds its save accounts and says
 * who may save on the Ideas page (`save-routes.ts`); each is a row of the pack's
 * `capture_accounts` with its own Page token. The webhook side runs as the webhook's principal
 * (`META_WEBHOOK_AS`), which reaches every company it serves, so the company is never taken from
 * what it reaches: `capture.take` answers the brands of the account's own company only.
 *
 * Who may save: the people the company lists, by Instagram username. A share from anyone else gets
 * no answer and no brand name. On an account that is also a brand's own it is the Inbox's, as any
 * DM; on one that only saves, their ask waits on the Ideas page.
 *
 * The webhook's handler runs `route` first. On a save account it takes out what is the capture's (a
 * share, a brand tap) and leaves the rest for the Inbox. The claim is written before Meta's 200;
 * replies, the post's address and the copy of the media run after it, as jobs.
 */

/** The largest reel or post copied: a 90-second reel fits. */
export const MAX_CAPTURE_BYTES = 100 * 1024 * 1024
/** A post's media may take this long to copy, every address tried. */
const COPY_WAIT_MS = 120_000
/** How long a share waits for its sender's name while Meta does not give it. */
const UNNAMED_MS = 10 * 60 * 1000
/** How long the save accounts are kept in memory before they are read again. */
const ACCOUNT_TTL_MS = 60_000
/** How long a sender's name is kept before it is read again. */
const NAME_TTL_MS = 10 * 60 * 1000
/** A name that did not read is asked again this soon: it decides whether someone may save. */
const DAY_MS = 24 * 60 * 60 * 1000
const NO_NAME_TTL_MS = 60_000
/** Meta gives no profile for this person: their settings, no consent, or no such user. */
const NOT_GIVEN = new Set([10, 100, 200, 230])
/** Instagram shows at most 13 quick replies, each title at most 20 characters. */
const MAX_CHOICES = 13
const MAX_TITLE = 20
/** A brand choice waits this long for a tap, or a typed brand name. */
const CHOICE_MS = 24 * 60 * 60 * 1000
/**
 * Posts shared within this long of each other are one answer: Instagram hides a question's buttons
 * when the next message comes, so one tap answers for all of them.
 */
const TOGETHER_MS = 10 * 60 * 1000
/** The quick reply that shows the next brands, when a company has more than fit. */
const MORE = 'More brands'
const MORE_TAP = /^capmore:([A-Za-z0-9_-]{1,80}):([0-9]{1,4})$/
/** The most of a post's caption kept for its tile. */
const MAX_CAPTION = 140
const TAP = /^cap:([A-Za-z0-9_-]{1,80}):([A-Za-z0-9_-]{1,80})$/
/** Attachments that carry a post to keep: shares, and a photo or a video sent as it is. */
const SHARES = new Set(['ig_reel', 'reel', 'ig_post', 'post', 'share', 'image', 'video'])
/** The ones that are a video, for a post whose copy Meta does not give. */
const REELS = new Set(['ig_reel', 'reel', 'video'])
/** Meta's media hosts: media is read from nowhere else, a redirect included. */
const META_MEDIA = /(^|\.)(fbcdn\.net|cdninstagram\.com|fbsbx\.com)$/
/** A post's own address on Instagram, anywhere in a text. */
const PERMALINK = /https?:\/\/(?:www\.)?instagram\.com\/(reels?|p|tv)\/([A-Za-z0-9_-]{1,64})/
const TYPES: Record<string, 'video' | 'image'> = {
  'image/jpeg': 'image',
  'image/png': 'image',
  'image/webp': 'image',
  'video/mp4': 'video',
  'video/quicktime': 'video',
  'video/webm': 'video',
}

/** The pack's words for a brand the account does not offer (`capture.brand_reached`). */
const NO_BRAND = 'brand not found'

/** What the account says, in plain words. */
export const SAY = {
  pick: 'Which brand is this for?',
  saved: (brand: string, posts = 1) =>
    posts > 1
      ? `Saved ${posts} posts to ${brand}. They are in Ideas, under Shared.`
      : `Saved to ${brand}. It is in Ideas, under Shared.`,
  /** The company has none, or none the sender may save to through this account. */
  noBrand: 'You cannot save to a brand here yet. Ask your admin.',
  failed: 'This post did not save. Share it again.',
}

/** Our id for Meta's: the same as `meta-inbox.ts`'s, so a capture and a DM never share one. */
export const idOf = (metaId: string) =>
  `meta-${createHash('sha256').update(metaId).digest('base64url').slice(0, 40)}`

/** What a save account's token is sealed to: it opens only in that company's row for it. */
export const saveBound = (org: string, accountId: string) => `save:${org}:${accountId}`

/** A save account, with its Page token open. */
export interface CaptureAccount {
  id: string
  handle: string
  pageId: string
  token: string
  linkedAt: string
  /** Also a brand's own Instagram account: what is not a save is that brand's Inbox's. */
  shared: boolean
}

type Json = Record<string, unknown>
const obj = (v: unknown): Json => (v && typeof v === 'object' ? (v as Json) : {})
const str = (v: unknown) => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '')

/** A brand offered for a share: its quick reply's title and its name. */
interface Choice {
  brand: string
  name: string
  title: string
}

/** A title Instagram shows whole. */
const titleOf = (name: string) =>
  [...name].length > MAX_TITLE ? `${[...name].slice(0, MAX_TITLE - 1).join('')}…` : name

/**
 * The choices with titles that differ: two long names cut alike would leave a tap unread. A title
 * does not depend on the order, which changes with the brand saved to last.
 */
function titled(choices: { brand: string; name: string }[]): Choice[] {
  const seen = new Set<string>()
  const titles = new Map<string, string>()
  const cut = choices.map((c) => titleOf(c.name).toLowerCase())
  for (const c of [...choices].sort((a, b) => (a.brand < b.brand ? -1 : 1))) {
    const plain = titleOf(c.name)
    const letters = [...c.name]
    // The end of the name too, then a number.
    const tries = [
      ...(cut.filter((t) => t === plain.toLowerCase()).length > 1 ? [] : [plain]),
      `${letters.slice(0, 8).join('')}…${letters.slice(-11).join('')}`,
    ]
    let title = tries.find((t) => !seen.has(t.toLowerCase()))
    for (let n = 2; !title; n++) {
      const end = ` ${n}`
      const t = letters.slice(0, MAX_TITLE - end.length).join('') + end
      if (!seen.has(t.toLowerCase())) title = t
    }
    seen.add(title.toLowerCase())
    titles.set(c.brand, title)
  }
  return choices.map((c) => ({ ...c, title: titles.get(c.brand)! }))
}

/** The choices one message shows: all of them when they fit, else a page with room for More. */
const pageOf = (choices: Choice[], from: number) =>
  choices.length <= MAX_CHOICES ? choices : choices.slice(from, from + MAX_CHOICES - 1)

/** Every text in a JSON answer. */
function stringsIn(value: unknown): string[] {
  if (typeof value === 'string') return [value]
  if (!value || typeof value !== 'object') return []
  return Object.values(value).flatMap(stringsIn)
}

/** A post's address on Instagram in its one form, from any text that holds one; else null. */
export function permalinkIn(text: string): string | null {
  const m = PERMALINK.exec(text)
  if (!m) return null
  const kind = m[1] === 'reels' ? 'reel' : m[1]!
  return `https://www.instagram.com/${kind}/${m[2]}/`
}

/** How the post's address was found, for the log: (a) to (d) of the plan. */
export type LinkPath = 'payload' | 'message' | 'media' | 'copy'

/** An Instagram username as the pack keeps it (lower case, no @), or null when it is not one. */
export function handleOf(s: string): string | null {
  const h = s.trim().replace(/^@/, '').toLowerCase()
  return /^(?=.*[a-z0-9_])[a-z0-9._]{1,30}$/.test(h) ? h : null
}

/** The start of a post's caption, on one line, whole words only; null when there is none. */
export function captionOf(title: string): string | null {
  const line = clean(title).replace(/\s+/g, ' ').trim()
  if (!line) return null
  const chars = [...line]
  if (chars.length <= MAX_CAPTION) return line
  const start = chars.slice(0, MAX_CAPTION - 1).join('')
  const space = start.lastIndexOf(' ')
  return `${space > MAX_CAPTION / 2 ? start.slice(0, space) : start}…`
}

/** Whether an address is on one of Meta's media hosts, so its media may be read. */
function isMetaMedia(address: string) {
  try {
    const url = new URL(address)
    return url.protocol === 'https:' && url.port === '' && META_MEDIA.test(url.hostname)
  } catch {
    return false
  }
}

export interface CaptureOptions {
  /** `META_WEBHOOK_AS`: the principal that reads the save accounts and saves the captures. */
  as?: string
  /** For tests: Meta's media reads and the storage writes. */
  fetch?: typeof fetch
  maxBytes?: number
}

/**
 * The capture side of the webhook. Off (every delivery left as it is) until the principal and our
 * own Meta app are set and a company adds a save account.
 */
export function metaCapture(core: CoreDeps, meta: MetaApp | undefined, opts: CaptureOptions) {
  const get = opts.fetch ?? fetch
  const maxBytes = opts.maxBytes ?? MAX_CAPTURE_BYTES
  const asAgent = (op: string, input: Json) =>
    call(core, { authorization: undefined, as: opts.as, internal: true, pack: PACK, op, input })

  type Accounts = Map<string, CaptureAccount>
  let cached: { at: number; accounts: Accounts } | null = null
  /** Raised by each change (`refresh`): a read from before it is not kept. */
  let changes = 0
  /** When the people who asked over 30 days ago were last forgotten. */
  let forgot = 0
  let warned = ''
  /** Save accounts Meta no longer takes our token for: someone must add them again. */
  const dead = new Set<string>()
  /**
   * Brand choices waiting for a tap, by account and sender: every brand on offer, the first one
   * shown now, the shares one answer is for (the newest last), and the share the question on
   * screen names, which may be gone since.
   */
  const pending = new Map<
    string,
    {
      ids: string[]
      /** When each was asked about. */
      asked: Map<string, number>
      last: string
      choices: Choice[]
      from: number
      at: number
    }
  >()
  /** Senders' names, by account and sender; a lookup that failed is kept too. */
  const names = new Map<string, { at: number; named: Named | null; refused: boolean }>()
  /** How each post's address was found, counted for the log. */
  const paths: Record<LinkPath, number> = { payload: 0, message: 0, media: 0, copy: 0 }
  /**
   * Meta's ids of the messages the capture took lately: the webhook and the DM read may both bring
   * one, and a tap read the second time no longer finds its question.
   */
  const taken = new Set<string>()
  /** Shares whose sender's name did not read, and when each came first. */
  const unnamed = new Map<string, number>()
  const remember = (mid: string) => {
    taken.add(mid)
    if (taken.size > 5000) taken.delete(taken.values().next().value!)
  }
  /**
   * The jobs that run after Meta's 200: one after another for one sender. Their copies are a queue
   * of their own (`copies`), so a slow one holds up no question.
   */
  const queues = new Map<string, Promise<void>>()
  /** One copy at a time for the server: a file with no length is held in memory whole. */
  let copying: Promise<unknown> = Promise.resolve()
  const later = (
    acc: CaptureAccount,
    sender: string,
    name: string,
    job: () => Promise<void>,
    copies = false,
  ) => {
    const key = `${acc.id}:${sender}${copies ? ':copies' : ''}`
    const next: Promise<void> = (queues.get(key) ?? Promise.resolve())
      .then(job)
      .catch((err: unknown) => {
        console.error('meta capture:', name, 'failed', (err as Error).message)
      })
      .then(() => {
        if (queues.get(key) === next) queues.delete(key)
      })
    queues.set(key, next)
  }

  const warnOnce = (why: string) => {
    if (warned === why) return
    warned = why
    console.error('meta capture: off,', why)
  }

  /** The save accounts by their Instagram id; none while capture is off. */
  async function accounts(): Promise<Accounts> {
    if (!opts.as || !meta) return new Map()
    const now = core.now().getTime()
    if (cached && now - cached.at < ACCOUNT_TTL_MS) return cached.accounts
    const found: Accounts = new Map()
    const started = changes
    if (now - forgot > DAY_MS) {
      // Again in an hour when it does not go.
      forgot = now - DAY_MS + 60 * 60 * 1000
      void asAgent('capture.forget_people', {}).then(
        () => (forgot = now),
        (err: unknown) =>
          console.error('meta capture: old names were not forgotten', (err as Error).message),
      )
    }
    let rows: {
      id: string
      org: string
      username: string
      pageId: string
      tokens: string
      linkedAt: string
      shared: boolean
    }[]
    try {
      rows = (await asAgent('capture.accounts', {})) as typeof rows
      warned = ''
    } catch (err) {
      // A failure that passes: the accounts read last stand; with none read yet, Meta sends again.
      if (!(err instanceof Refused && err.status < 500)) {
        if (cached) return cached.accounts
        throw err
      }
      warnOnce(`the save accounts do not read: ${err.message}`)
      rows = []
    }
    for (const row of rows) {
      try {
        const token = meta.openToken(row.tokens, saveBound(row.org, row.id))
        const { id, username, pageId, linkedAt, shared } = row
        found.set(id, { id, handle: username, pageId, linkedAt, shared, token })
      } catch {
        dead.add(row.id)
        console.error('meta capture: a save account’s token does not open', row.id)
      }
    }
    if (started !== changes) return accounts()
    cached = { at: now, accounts: found }
    return found
  }

  /** A call to Meta for a save account; a dead token marks the account, for the Ideas page. */
  async function asAccount<T>(id: string, run: () => Promise<T>): Promise<T> {
    try {
      const got = await run()
      dead.delete(id)
      return got
    } catch (err) {
      if (err instanceof MetaReconnect) dead.add(id)
      throw err
    }
  }

  /** The sender's Instagram name and @handle (the Inbox's lookup), kept some minutes: a new one counts soon. */
  async function nameOf(acc: CaptureAccount, sender: string) {
    const key = `${acc.id}:${sender}`
    const had = names.get(key)
    const ttl = had?.named?.username ? NAME_TTL_MS : NO_NAME_TTL_MS
    if (had && core.now().getTime() - had.at < ttl) return had.named
    let refused = false
    const named = await readSenderName(meta!, acc.token, sender, (err) => {
      // Neither passes: the account's sign-in died, or Meta does not give this name.
      if (err instanceof MetaReconnect) dead.add(acc.id)
      refused =
        err instanceof MetaReconnect ||
        (err instanceof MetaError && NOT_GIVEN.has(err.code ?? 0) && !err.transient)
    })
    if (names.size >= 2000) names.delete(names.keys().next().value!)
    names.set(key, { at: core.now().getTime(), named, refused })
    return named
  }

  /** A DM from the save account, within Instagram's 24-hour window of the sender's message. */
  async function reply(
    acc: CaptureAccount,
    sender: string,
    text: string,
    ask?: { id: string; choices: Choice[]; from: number },
  ) {
    const message: Json = { text }
    // Each tap names the capture and the brand: a resend, or a restart, still finds both.
    if (ask) {
      const shown = pageOf(ask.choices, ask.from)
      message.quick_replies = shown.map((c) => ({
        content_type: 'text',
        title: c.title,
        payload: `cap:${ask.id}:${c.brand}`,
      }))
      if (shown.length < ask.choices.length) {
        const next = ask.from + shown.length
        ;(message.quick_replies as Json[]).push({
          content_type: 'text',
          title: MORE,
          payload: `capmore:${ask.id}:${next < ask.choices.length ? next : 0}`,
        })
      }
    }
    await asAccount(acc.id, () =>
      meta!.graph(
        `/${acc.pageId}/messages`,
        {
          recipient: JSON.stringify({ id: sender }),
          message: JSON.stringify(message),
          messaging_type: 'RESPONSE',
          access_token: acc.token,
        },
        'POST',
      ),
    )
  }

  /** What `capture.take` answers. */
  interface Taken {
    allowed: boolean
    claimed: boolean
    /** It was claimed before. */
    kept: boolean
    choices: { brand: string; name: string }[]
    /** The sender's posts with no brand yet that were shared within ten minutes of this one. */
    waiting: string[]
  }

  /**
   * Claims a share for its sender, or asks again what they may pick (More): the pack checks each
   * time that the company still lists them, and answers its own brands only. Asked again, a post
   * deleted since is not claimed anew.
   */
  async function claim(
    acc: CaptureAccount,
    sender: string,
    id: string,
    named: Named | null,
    /** When it was sent. */
    sent?: number,
    /** For a post claimed before; with sent, the posts shared before then. */
    again = sent === undefined,
  ) {
    const got = (await asAgent('capture.take', {
      account: acc.id,
      sender,
      id,
      handle: handleOf(named?.username ?? ''),
      name: named?.name || null,
      ...(sent === undefined ? {} : { sent: new Date(sent).toISOString() }),
      ...(again ? { again } : {}),
    })) as Taken
    return { ...got, choices: titled(got.choices) }
  }

  /** What the message itself says of the post: its address on Instagram, and its media. */
  interface Found {
    link: string | null
    path: LinkPath
    /** Addresses of its media on Meta's hosts, to try one after another. */
    media: string[]
  }

  /**
   * The post's own address on Instagram, by the first way that finds one: (a) the attachment's
   * URL itself (a shared reel: Meta sends its address and no video); (b) the message read with
   * the Page token (Conversations API: its shares and attachments); (c) the media id the payload
   * names, read for its permalink (only media our account may see); else (d) none, and the tile
   * opens our copy. The message is also where another address of the media may stand.
   */
  async function look(acc: CaptureAccount, mid: string, payloads: Json[]): Promise<Found> {
    const media = payloads.map((p) => str(p.url)).filter(isMetaMedia)
    let link = payloads.map((p) => permalinkIn(str(p.url))).find(Boolean) ?? null
    let path: LinkPath = link ? 'payload' : 'copy'
    if (link && media.length > 0) return { link, path, media }
    // Media ids to read a permalink for, as the Feed reads its own posts (`meta-insights.ts`).
    const ids = payloads.flatMap((p) => [str(p.reel_video_id), str(p.id), str(p.ig_post_media_id)])
    try {
      const read = await asAccount(acc.id, () =>
        meta!.graph<Json>(`/${encodeURIComponent(mid)}`, {
          fields: 'shares{id,link,name,description},attachments',
          access_token: acc.token,
        }),
      )
      for (const text of stringsIn(read)) {
        if (isMetaMedia(text)) media.push(text)
        const found = link ? null : permalinkIn(text)
        if (found) {
          link = found
          path = 'message'
        }
      }
      for (const edge of [obj(read.shares).data, obj(read.attachments).data]) {
        for (const item of Array.isArray(edge) ? edge : []) ids.push(str(obj(item).id))
      }
    } catch {
      // Meta may not serve the message: the next way.
    }
    if (link) return { link, path, media: [...new Set(media)] }
    for (const id of [...new Set(ids)].filter((i) => /^[0-9]{1,30}$/.test(i)).slice(0, 3)) {
      try {
        const read = await meta!.graph<{ permalink?: unknown }>(`/${id}`, {
          fields: 'permalink',
          access_token: acc.token,
        })
        link = permalinkIn(str(read.permalink))
        if (link) return { link, path: 'media', media: [...new Set(media)] }
      } catch {
        // Another creator's media: our account may not read it.
      }
    }
    return { link: null, path: 'copy', media: [...new Set(media)] }
  }

  /** Meta's media read: its hosts only, redirects checked one by one. */
  async function readMedia(address: string, signal: AbortSignal): Promise<Response> {
    let at = address
    for (let hop = 0; hop < 4; hop++) {
      if (!isMetaMedia(at)) throw new Error(`not a Meta media host: ${new URL(at).host}`)
      const res = await get(at, { redirect: 'manual', signal })
      const next = res.headers.get('location')
      if (res.status >= 300 && res.status < 400 && next) {
        void res.body?.cancel().catch(() => undefined)
        at = new URL(next, at).toString()
        continue
      }
      return res
    }
    throw new Error('too many redirects')
  }

  interface Saved {
    saved: boolean
    brand: string | null
    brandName: string | null
    stored: boolean
  }

  /**
   * Copies the shared media into our files, streamed (the server has 512 MB). Answers its stable
   * address and its kind. `only` answers 'cover' for another kind, with
   * nothing stored.
   */
  async function copy(id: string, address: string, signal: AbortSignal, only?: 'video') {
    const got = await readMedia(address, signal)
    const drop = (why: string) => {
      void got.body?.cancel().catch(() => undefined)
      return new Error(why)
    }
    if (!got.ok || !got.body) throw drop(`media ${got.status}`)
    const mime = (got.headers.get('content-type') ?? '').split(';')[0]!.trim().toLowerCase()
    const kind = TYPES[mime]
    if (!kind) throw drop(`media is ${mime || 'of no type'}`)
    if (only && kind !== only) {
      drop('')
      return 'cover' as const
    }
    const length = Number(got.headers.get('content-length') ?? NaN)
    if (length > maxBytes) throw drop('media too large')
    const made = (await asAgent('capture.file', { id, mime })) as {
      src: string
      upload: { url: string; headers: Record<string, string> }
    }
    let sent = 0
    const counted = got.body.pipeThrough(
      new TransformStream<Uint8Array, Uint8Array>({
        transform(chunk, out) {
          sent += chunk.byteLength
          if (sent > maxBytes) out.error(new Error('media too large'))
          else out.enqueue(chunk)
        },
      }),
    )
    // Storage needs the length to take a stream; without one the body is read first, capped.
    const body = Number.isFinite(length)
      ? counted
      : new Uint8Array(await new Response(counted).arrayBuffer())
    const put = await get(made.upload.url, {
      method: 'PUT',
      headers: {
        ...made.upload.headers,
        'content-length': String(Number.isFinite(length) ? length : (body as Uint8Array).length),
      },
      body,
      // A stream goes as it reads (Node's fetch needs it named).
      ...({ duplex: 'half' } as object),
      signal,
    })
    if (!put.ok) throw new Error(`upload ${put.status}`)
    return { src: made.src, kind }
  }

  const inTurn = <T>(run: () => Promise<T>): Promise<T> => {
    const next = copying.then(run)
    copying = next.catch(() => undefined)
    return next
  }

  /** Copies the first of a post's media that copies: null when none does. */
  async function copyOf(id: string, media: string[], reel: boolean) {
    const signal = AbortSignal.timeout(COPY_WAIT_MS)
    const attempt = async (address: string, only?: 'video') => {
      try {
        return await copy(id, address, signal, only)
      } catch (err) {
        console.error('meta capture: media not copied', (err as Error).message)
        return null
      }
    }
    // A reel's message may hold its cover too: the video first, the cover when no video copies.
    let cover: string | null = null
    for (const address of media) {
      const got = await attempt(address, reel ? 'video' : undefined)
      if (got === 'cover') cover ??= address
      else if (got) return got
    }
    const got = cover ? await attempt(cover) : null
    return got === 'cover' ? null : got
  }

  /** One `capture.save`: what is not named stays as it is. */
  const save = (id: string, sender: string, what: Json) =>
    asAgent('capture.save', {
      id,
      sender,
      brand: null,
      src: null,
      kind: null,
      name: null,
      handle: null,
      link: null,
      title: null,
      ...what,
    }) as Promise<Saved>

  /**
   * Says these posts saved. Only the last message shows its buttons, so a question that still
   * stands goes again.
   */
  function told(acc: CaptureAccount, sender: string, text: string, ids: string[]) {
    later(acc, sender, 'saved', async () => {
      await reply(acc, sender, text)
      const wait = waiting(acc, sender)
      const id = wait?.ids.filter((i) => !ids.includes(i)).at(-1)
      if (!wait || !id) return
      wait.last = id
      await reply(acc, sender, SAY.pick, { id, choices: wait.choices, from: wait.from })
    })
  }

  /** After a share is claimed: ask which brand (or save at once), and copy its media. */
  function afterShare(
    acc: CaptureAccount,
    sender: string,
    choices: Choice[],
    together: string[],
    named: Named | null,
    id: string,
    mid: string,
    shares: Json[],
  ) {
    /** The post did not save: the sender hears it, and the ones shared before it are asked again. */
    const lost = async () => {
      const wait = pending.get(`${acc.id}:${sender}`)
      if (wait) wait.ids = wait.ids.filter((i) => i !== id)
      await reply(acc, sender, SAY.failed)
      // The posts shared just before it still need their brand, and its buttons were the last.
      const left = wait?.ids.at(-1)
      if (wait && left) {
        wait.last = left
        await reply(acc, sender, SAY.pick, { id: left, choices: wait.choices, from: wait.from })
      }
    }
    const ask = async () => {
      if (choices.length === 1) await save(id, sender, { brand: choices[0]!.brand })
      else {
        const now = core.now().getTime()
        // Questions nobody answered within a day go, so the map stays small.
        for (const [key, wait] of pending) if (now - wait.at > CHOICE_MS) pending.delete(key)
        const key = `${acc.id}:${sender}`
        // None asked in this run: the pack has the posts shared before the server started again.
        // Read now: a tap may have saved some since this one came, or this one with them.
        const kept = together.length > 0 ? (await claim(acc, sender, id, named)).waiting : null
        const before = pending.get(key)
        const held = !before ? (kept ?? []) : now - before.at < TOGETHER_MS ? before.ids : []
        const ids = [...held.filter((i) => i !== id), id]
        const asks = !kept || kept.includes(id)
        const asked = new Map(ids.map((i) => [i, (i !== id && before?.asked.get(i)) || now]))
        if (asks) pending.set(key, { ids, asked, last: id, choices, from: 0, at: now })
        // A question that did not go must not stop the copy: a typed brand name still answers it.
        if (asks) {
          await reply(acc, sender, SAY.pick, { id, choices, from: 0 }).catch((err: unknown) =>
            console.error('meta capture: the question did not go', (err as Error).message),
          )
        }
      }
    }
    const keep = async () => {
      const payloads = shares.map((s) => obj(s.payload))
      const { link, path, media } = await look(acc, mid, payloads)
      paths[path]++
      console.info('meta capture: post address', JSON.stringify(paths))
      const reel = shares.some((s) => REELS.has(str(s.type))) || Boolean(link?.includes('/reel/'))
      const copied = await inTurn(() => copyOf(id, media.slice(0, 3), reel))
      if (!copied && !link) {
        if (media.length === 0) console.error('meta capture: Meta sent no media and no address')
        later(acc, sender, 'lost', lost)
        return
      }
      // With no copy, the post is kept by its address: the tile opens it on Instagram.
      const saved = await save(id, sender, {
        src: copied?.src ?? null,
        kind: copied?.kind ?? (reel ? 'video' : 'image'),
        name: named?.name || null,
        handle: handleOf(named?.username ?? ''),
        link,
        title: payloads.map((p) => captionOf(str(p.title))).find(Boolean) ?? null,
      })
      // The post is kept from here on: an answer that does not go is not a lost post.
      if (saved.saved) {
        told(acc, sender, SAY.saved(saved.brandName ?? 'the brand'), [id])
      }
    }
    const failed = (err: unknown) => {
      console.error('meta capture: share failed', (err as Error).message)
      // Deleted while it was copied: there is nothing to say.
      if (err instanceof Refused && err.status === 404 && err.message !== NO_BRAND) return
      later(acc, sender, 'lost', lost)
    }
    if (choices.length === 0) {
      later(acc, sender, 'share', () => reply(acc, sender, SAY.noBrand))
      return
    }
    later(acc, sender, 'share', async () => {
      try {
        await ask()
      } catch (err) {
        failed(err)
        return
      }
      later(acc, sender, 'copy', () => keep().catch(failed), true)
    })
  }

  /**
   * A brand picked for a waiting share, by its quick reply or by its name typed: the shares sent
   * just before it take the same brand.
   */
  async function picked(
    acc: CaptureAccount,
    sender: string,
    id: string,
    brand: string,
    /** The posts words answer; none: a tap, for its own question's. */
    only?: string[],
  ) {
    const key = `${acc.id}:${sender}`
    const wait = pending.get(key)
    // Only while the question tapped is one of them: an older question answers for itself.
    const together = wait?.ids.includes(id) || wait?.last === id
    let others = only ?? (together ? wait!.ids : [])
    if (!wait && !only) {
      // The server started again since it asked: the pack still has the posts.
      const { waiting } = await claim(acc, sender, id, await nameOf(acc, sender))
      if (waiting.includes(id)) others = waiting
    }
    const done: Saved[] = []
    const all = [...new Set([id, ...others])]
    for (const one of all) {
      // One gone since (its message deleted) does not stop the rest.
      const saved = await save(one, sender, { brand }).catch((err: unknown) => {
        if (err instanceof Refused && err.status === 404 && err.message !== NO_BRAND) return null
        throw err
      })
      if (saved) done.push(saved)
    }
    // One shared while these were saved keeps its question.
    const left = pending.get(key)
    if (left) {
      left.ids = left.ids.filter((i) => !all.includes(i))
      if (left.ids.length === 0) pending.delete(key)
    }
    const saved = done.filter((d) => d.saved)
    if (saved.length > 0) {
      const name = saved[0]!.brandName ?? 'the brand'
      told(acc, sender, SAY.saved(name, saved.length), all)
    }
  }

  /** The next brands, for a sender the company still lists. */
  async function more(acc: CaptureAccount, sender: string, id: string, from: number) {
    const { allowed, choices, waiting } = await claim(acc, sender, id, await nameOf(acc, sender))
    if (!allowed || choices.length === 0) return
    const start = from < choices.length ? from : 0
    const wait = pending.get(`${acc.id}:${sender}`)
    if (wait && (wait.ids.includes(id) || wait.last === id))
      Object.assign(wait, { last: id, choices, from: start })
    else {
      // The server started again since it asked: the pack still has the posts shared with it.
      const ids = !wait && waiting.includes(id) ? waiting : [id]
      const at = core.now().getTime()
      const asked = new Map(ids.map((i) => [i, at]))
      pending.set(`${acc.id}:${sender}`, { ids, asked, last: id, choices, from: start, at })
    }
    later(acc, sender, 'more', () => reply(acc, sender, SAY.pick, { id, choices, from: start }))
  }

  /** The sender's waiting question, while it may still be answered. */
  function waiting(acc: CaptureAccount, sender: string) {
    const wait = pending.get(`${acc.id}:${sender}`)
    if (!wait || wait.ids.length === 0 || core.now().getTime() - wait.at > CHOICE_MS) return null
    return wait
  }

  /**
   * The question a text answers when the server started again since it asked: the DM read brings a
   * tap as its words alone. Null for any other text, which is a DM.
   */
  async function askedBefore(
    acc: CaptureAccount,
    sender: string,
    mid: string,
    text: string,
    sent: number,
  ) {
    if (text.length > 200) return null
    // With no name, the sender is known by the username they last shared with.
    const { choices, waiting: ids } = await claim(acc, sender, idOf(mid), null, sent, true)
    const more = choices.length > MAX_CHOICES && text.trim() === MORE
    if (ids.length === 0 || !(more || typedChoice(choices, text))) return null
    // Each was shared, and asked about, before the text.
    const asked = new Map(ids.map((i) => [i, 0]))
    const wait = { ids, asked, last: ids.at(-1)!, choices, from: 0, at: core.now().getTime() }
    pending.set(`${acc.id}:${sender}`, wait)
    return wait
  }

  /**
   * The brand a typed text names among the waiting choices, or null. The DM read brings a tap as
   * its title only, so a title two long names share is no answer.
   */
  function typedChoice(choices: Choice[], text: string) {
    const t = text.trim().toLowerCase()
    const whole = choices.filter((c) => c.name.toLowerCase() === t)
    const named = whole.length > 0 ? whole : choices.filter((c) => c.title.toLowerCase() === t)
    return named.length === 1 ? named[0]!.brand : null
  }

  /** A message deleted on Instagram: what it saved goes too. */
  async function forget(mid: string) {
    const id = idOf(mid)
    for (const wait of pending.values()) wait.ids = wait.ids.filter((i) => i !== id)
    await asAgent('capture.drop', { id }).catch((err: unknown) => {
      if (!(err instanceof Refused && err.status < 500)) throw err
    })
  }

  /**
   * One message to a save account: true when it is the capture's, so the Inbox never keeps it;
   * 'again' when Meta must send it once more.
   */
  async function take(acc: CaptureAccount, event: Json): Promise<boolean | 'again'> {
    const message = obj(event.message)
    const sender = str(obj(event.sender).id)
    const mid = str(message.mid)
    if (!mid || !sender || sender === acc.id || message.is_echo === true) return false
    const text = str(message.text)

    // A message deleted on Instagram takes its capture with it; the Inbox removes its own too.
    if (message.is_deleted === true) {
      await forget(mid)
      return false
    }

    const attachments = (Array.isArray(message.attachments) ? message.attachments : []).map(obj)
    // One post may come as two attachments, `share` (the older name) and `ig_post`.
    const shares = attachments.filter((a) => SHARES.has(str(a.type)) && str(obj(a.payload).url))
    if (shares.length > 0) {
      const named = await nameOf(acc, sender)
      const id = idOf(mid)
      const { allowed, claimed, kept, choices, waiting } = await claim(
        acc,
        sender,
        id,
        named,
        Number(event.timestamp) || core.now().getTime(),
      )
      // Someone the company does not list gets no answer: their share is a DM.
      if (!allowed) {
        // Taken while they were listed, and read again since.
        if (kept) return true
        // Nor does someone whose username did not read; but they may be on the list, so Meta
        // sends it again, for ten minutes, before they count as a stranger. Not when Meta gives no
        // username for them at all: that does not pass, and their DM goes on to the Inbox.
        const now = core.now().getTime()
        const first = unnamed.get(mid) ?? now
        const key = `${acc.id}:${sender}`
        if (!named && !names.get(key)?.refused && now - first < UNNAMED_MS) {
          if (unnamed.size > 1000) unnamed.clear()
          unnamed.set(mid, first)
          names.delete(key)
          return 'again'
        }
        return false
      }
      // Claimed before: Meta sent it again, or the DM read found it too.
      if (claimed) afterShare(acc, sender, choices, waiting, named, id, mid, shares)
      return true
    }

    const payload = str(obj(message.quick_reply).payload)
    const tapped = TAP.exec(payload)
    const next = MORE_TAP.exec(payload)
    // The DM read gives whole seconds.
    const sent = (Number(event.timestamp) || core.now().getTime()) + 1000
    const asked = waiting(acc, sender)
    // Words answer only what was asked before they were sent: the DM read may bring them after the
    // next question, or, when the server started again, once more hours later.
    const ids = asked?.ids.filter((i) => asked.asked.get(i)! <= sent) ?? []
    const wait =
      payload || !text
        ? asked
        : !asked
          ? await askedBefore(acc, sender, mid, text, sent)
          : ids.length > 0
            ? { ...asked, ids }
            : null
    const id = tapped?.[1] ?? next?.[1] ?? wait?.ids.at(-1)
    const brand = tapped ? tapped[2]! : wait && text ? typedChoice(wait.choices, text) : null
    // The DM read brings a tap on More as its words.
    const typedMore =
      !next && !brand && wait && wait.choices.length > MAX_CHOICES && text.trim() === MORE
    if (!id || !(brand || next || typedMore)) return false
    try {
      if (brand) {
        const only = tapped ? undefined : wait!.ids
        await picked(acc, sender, id, brand, only).catch(async (err: unknown) => {
          // The sender's username changed, or the account offers other brands since it asked: the
          // brand they meant takes the posts, or the only one, or the question goes again.
          if (!(err instanceof Refused && err.message === NO_BRAND)) throw err
          const now = await claim(acc, sender, id, await nameOf(acc, sender))
          const one = now.choices.length === 1 ? now.choices[0]!.brand : null
          const meant = now.choices.some((c) => c.brand === brand) ? brand : one
          if (now.allowed && meant) await picked(acc, sender, id, meant, only)
          else await more(acc, sender, id, 0)
        })
      } else {
        const shown = typedMore ? pageOf(wait.choices, wait.from).length : 0
        await more(acc, sender, id, next ? Number(next[2]) : wait!.from + shown)
      }
      return true
    } catch (err) {
      // A brand out of reach, or a capture gone: nothing to save.
      if (err instanceof Refused && err.status === 404) return true
      throw err
    }
  }

  return {
    accounts,

    /** The save accounts are read again at the next use: one was added, removed or shared. */
    refresh: () => {
      changes++
      cached = null
    },

    /** Whether a save account takes shared posts through a Page. */
    usesPage: async (page: string) =>
      [...(await accounts()).values()].some((a) => a.pageId === page),

    /** Whether Meta stopped taking a save account's token, so it must be added again. */
    isDead: (id: string) => dead.has(id),
    /** Added again with a new token, or removed. */
    revived: (id: string) => void dead.delete(id),
    asAccount,

    /** Waits for the jobs queued so far (tests, and a clean stop). */
    idle: async () => {
      while (queues.size > 0) await Promise.all(queues.values())
    },

    /**
     * The delivery without the capture's messages, and whether Meta must send it once more for one
     * of them. Anything else is left as it is.
     */
    async route(delivery: MetaDelivery): Promise<{ rest: MetaDelivery; again: boolean }> {
      if (delivery.object !== 'instagram' || !opts.as || !meta) {
        return { rest: delivery, again: false }
      }
      const all = await accounts()
      let count = 0
      let again = false
      const entry: Json[] = []
      for (const e of delivery.entry) {
        const acc = all.get(str(e.id))
        if (!acc) {
          // A brand's own account that was a save account once: a delete still takes what it saved.
          for (const m of Array.isArray(e.messaging) ? e.messaging : []) {
            const message = obj(obj(m).message)
            if (message.is_deleted === true && str(message.mid)) await forget(str(message.mid))
          }
          entry.push(e)
          continue
        }
        if (!Array.isArray(e.messaging)) {
          // Comments: no brand's Inbox keeps those of an account that only saves.
          if (acc.shared) entry.push(e)
          continue
        }
        const kept: unknown[] = []
        for (const m of e.messaging) {
          const message = obj(obj(m).message)
          const mid = str(message.mid)
          // A delete names the message it deletes: it always runs.
          let mine: boolean | 'again' = message.is_deleted !== true && taken.has(mid)
          try {
            if (!mine) mine = await take(acc, obj(m))
          } catch (err) {
            if (!(err instanceof Refused && err.status < 500)) throw err
            console.error('meta capture: refused', err.code)
          }
          if (mine === 'again') again = true
          else if (mine) {
            count++
            remember(mid)
          } else kept.push(m)
        }
        if (acc.shared) entry.push({ ...e, messaging: kept })
      }
      if (count > 0) console.info('meta capture:', count, 'taken')
      return { rest: { ...delivery, entry }, again }
    },
  }
}

export type MetaCapture = ReturnType<typeof metaCapture>

/**
 * What the webhook does with a delivery, and what the regular DM read hands it too: the capture
 * takes its messages first, then the Inbox keeps the rest (`inbox.meta_receive`).
 */
export function metaHandler(
  core: CoreDeps,
  meta: MetaApp | undefined,
  hooks?: MetaHooks,
  /** For tests: Meta's media reads and the storage writes. */
  fetchFor?: typeof fetch,
) {
  const capture = metaCapture(core, meta, {
    as: hooks?.as,
    fetch: fetchFor,
  })
  const inbox = inboxHandler(core, hooks?.as, meta)
  return {
    capture,
    handle: async (delivery: MetaDelivery) => {
      const { rest, again } = await capture.route(delivery)
      await inbox(rest)
      // Only now: one share that waits for its sender's name holds nothing else back.
      if (again) throw new Error('a sharer’s username did not read: Meta sends it again')
    },
  }
}

export type MetaHandler = ReturnType<typeof metaHandler>
