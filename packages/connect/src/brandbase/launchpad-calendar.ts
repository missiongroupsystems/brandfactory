import { Refused } from '@brandfactory/core/src/errors'
import { fileSrc } from '@brandfactory/core/src/files'
import { call, type CoreDeps } from '@brandfactory/core/src/run'
import { type Context, Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { PACK } from './accounts'
import { sameKey } from './readings'

/**
 * A brand's calendar in Launchpad's shared calendars (docs/completions/launchpad-calendar-phases-1-to-1.md).
 * Launchpad's server calls these routes, server to server, with the key both sides keep in
 * `x-launchpad-secret`, and names its person by email in `user=`. Launchpad's side of the
 * contract is its `packages/shared/src/module-calendars.ts`; the answers here are that file's
 * shapes, in its snake case.
 *
 * The person is found as the one principal `LAUNCHPAD_AS` names (an agent listed in
 * `brandbase.launchpad_readers`, with `launchpad.person` in its loadout), and every other move
 * runs as that person, under their own row rules: Launchpad sees only the brands they reach, and
 * an edit there is theirs here. Posts go one way; team events and shoots come back with the
 * version Launchpad saw, and a newer one here wins.
 *
 * Launchpad's place between reads (`cursor`) is a fingerprint of the window: the same one is a
 * page with nothing on it, another one is a 410, and Launchpad reads the window again, which also
 * finds what was deleted. The pack keeps no change log, because the core allows no trigger.
 */
export interface LaunchpadCalendar {
  /** The key Launchpad sends in `x-launchpad-secret`, 32 characters or more. */
  secret: string
  /** The principal that finds a person by email. */
  as: string
  /** The web app's https origin: an item's `open_url` is this and its path. */
  web: string
}

/**
 * `LAUNCHPAD_SECRET`, `LAUNCHPAD_AS` and `LAUNCHPAD_WEB_URL`: all three or none. Some of them
 * stop the server and name the rest; none leaves the routes answering 503.
 */
export function launchpadFromEnv(
  env: NodeJS.ProcessEnv = process.env,
): LaunchpadCalendar | undefined {
  const keys = ['LAUNCHPAD_SECRET', 'LAUNCHPAD_AS', 'LAUNCHPAD_WEB_URL'] as const
  if (!keys.some((k) => env[k])) return undefined
  const problems = keys
    .filter((k) => !env[k])
    .map((k) => `${k}: Launchpad's calendar needs all three`)
  if (env.LAUNCHPAD_SECRET && env.LAUNCHPAD_SECRET.length < 32) {
    problems.push('LAUNCHPAD_SECRET: 32 characters or more')
  }
  let web = ''
  try {
    const url = new URL(env.LAUNCHPAD_WEB_URL ?? '')
    if (url.protocol !== 'https:' || url.pathname !== '/' || url.search || url.hash)
      throw new Error()
    web = url.origin
  } catch {
    if (env.LAUNCHPAD_WEB_URL) problems.push("LAUNCHPAD_WEB_URL: the web app's https origin")
  }
  if (problems.length > 0) {
    throw new Error(`invalid environment:\n${problems.map((p) => `  - ${p}`).join('\n')}`)
  }
  return { secret: env.LAUNCHPAD_SECRET!, as: env.LAUNCHPAD_AS!, web }
}

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,255}$/
const BRAND = /^[A-Za-z0-9_-]{1,80}$/
const DAY = /^\d{4}-\d{2}-\d{2}$/
const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/
const KEY = /^(post|event|shoot):([A-Za-z0-9_-]{1,80})$/

/** What Launchpad may say it could not do for a shoot (`launchpad.problem`). */
const PROBLEMS = new Set([
  'not_made',
  'no_google',
  'google_refused',
  'guests_off',
  'meeting_deleted',
  'cancel_stuck',
])

/** A full read's place: the first page's fingerprint and the last key sent. */
const WINDOW_CURSOR = /^w~([0-9a-f]{32})~((?:post|event|shoot):[A-Za-z0-9_-]{1,80})$/
/** A read after the full one: the fingerprint it ended on. */
const FINGERPRINT_CURSOR = /^f~([0-9a-f]{32})$/
/** Launchpad reads every minute; the brand's "linked" mark needs no more than one write an hour. */
const SEEN_EVERY_MS = 60 * 60 * 1000

interface Person {
  id: string
  name: string | null
  role: string | null
  email: string | null
  invited_at: string | null
  reply: string | null
}

interface Item {
  key: string
  type: 'post' | 'event' | 'shoot'
  deleted: boolean
  title?: string
  detail?: string
  location?: string | null
  path?: string
  open_url?: string
  people?: Person[]
  /** A post's cover: the stable address of its first file on the core (`launchpad_thumb`). */
  thumb?: string | null
}

/** A real calendar day, as Launchpad's `isDay` reads one: `2026-13-45` is not. */
export function isDay(value: string): boolean {
  if (!DAY.test(value)) return false
  const at = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(at.getTime()) && at.toISOString().slice(0, 10) === value
}

/**
 * Text cut to `max` as JavaScript counts it (UTF-16 units, Launchpad's caps), never inside a
 * surrogate pair: Postgres counts characters, and one emoji is two units here.
 */
export function clip(text: string, max: number): string {
  if (text.length <= max) return text
  const cut = text.slice(0, max)
  const last = cut.charCodeAt(cut.length - 1)
  return last >= 0xd800 && last <= 0xdbff ? cut.slice(0, -1) : cut
}

const FALLBACK = { post: 'Post', event: 'Team event', shoot: 'Shoot' } as const

/** A cover as the pack names it: one of the brand's files on the core, and its kind. */
const THUMB = /^brandbase\/[0-9a-f-]{36}\.(?:jpg|png|webp|gif|mp4|mov|webm)#(?:photo|video)$/

/**
 * An item cut to the caps Launchpad's parser holds it to: one item past them would refuse the
 * whole page. Trimmed as JavaScript trims, so a title of only new lines or no-break spaces takes
 * its kind's word instead. An email Launchpad would not read is left out.
 */
export function fitted(item: Item): Item {
  if (item.deleted) return item
  const title = clip((item.title ?? '').trim(), 300).trim() || FALLBACK[item.type]
  const location = item.location ? clip(item.location.trim(), 500).trim() || null : null
  const { thumb, ...rest } = item
  return {
    ...rest,
    title,
    detail: clip(item.detail ?? '', 300),
    location,
    ...(item.type === 'post' && {
      thumb: typeof thumb === 'string' && THUMB.test(thumb) ? thumb : null,
    }),
    people: (item.people ?? []).map((p) => ({
      ...p,
      name: clip(p.name ?? '', 200),
      role: clip(p.role ?? '', 200),
      email: p.email && EMAIL.test(p.email) && p.email.length <= 320 ? p.email : null,
    })),
  }
}

/** A refusal in Launchpad's words: its client reads the status and `code`. */
class Answer extends Error {
  constructor(
    readonly status: 400 | 401 | 403 | 404 | 409 | 410 | 422 | 503,
    readonly body: Record<string, unknown>,
  ) {
    super(String(body.code))
  }
}

/** A cover's address: the key signed on this core, and its kind on the end, as a post's media writes it. */
export function coverOf(files: CoreDeps['files'], thumb: string): string | null {
  const at = thumb.lastIndexOf('#')
  return files && at > 0 ? `${fileSrc(files, thumb.slice(0, at))}${thumb.slice(at)}` : null
}

export function launchpadCalendarRoutes(core: CoreDeps, cfg: LaunchpadCalendar | undefined) {
  const move = (as: string, op: string, input: Record<string, unknown>) =>
    call(core, { authorization: undefined, as, internal: true, pack: PACK, op, input })

  /**
   * An item as Launchpad reads it: within its caps, with its address on the web app, and a post's
   * cover as the file's stable address on this core. The address is signed here, with the core's
   * own origin, from the key the pack found among the brand's files, so a host an edited `src`
   * names never reaches Launchpad's readers. A core that keeps no files sends no cover.
   */
  const withUrl = (raw: Item): Item => {
    const fit = fitted(raw)
    const item =
      typeof fit.thumb === 'string' ? { ...fit, thumb: coverOf(core.files, fit.thumb) } : fit
    return item.deleted || !item.path ? item : { ...item, open_url: `${cfg!.web}${item.path}` }
  }

  /** The key, the email and the person it names; any failure is an `Answer`. */
  async function personOf(c: Context): Promise<string> {
    if (!cfg)
      throw new Answer(503, { code: 'not_configured', message: 'Launchpad is not set up here' })
    if (!sameKey(c.req.header('x-launchpad-secret'), cfg.secret)) {
      throw new Answer(401, { code: 'unauthorized', message: 'wrong or missing key' })
    }
    const email = (c.req.query('user') ?? '').trim()
    if (!EMAIL.test(email)) throw new Answer(400, { code: 'validation', message: 'user: an email' })
    try {
      const found = (await move(cfg.as, 'launchpad.person', { email })) as { person: string }
      return found.person
    } catch (err) {
      if (err instanceof Refused && err.status === 404) {
        throw new Answer(403, {
          code: 'refused',
          message: 'no active person in Brand Base has this email',
        })
      }
      throw err
    }
  }

  function brandOf(c: Context): string {
    const brand = c.req.query('calendar') ?? ''
    if (!BRAND.test(brand))
      throw new Answer(400, { code: 'validation', message: 'calendar: a brand id' })
    return brand
  }

  /** A refusal of a move, as Launchpad's client reads it. */
  async function asAnswer(
    err: unknown,
    person: string,
    brand: string,
    key?: string,
  ): Promise<never> {
    if (!(err instanceof Refused)) throw err
    if (err.code === 'STALE' && key) {
      // With the item as it now is, if it reads; without it Launchpad reads the window again.
      const item = await move(person, 'launchpad.item', { brand, key }).then(
        (raw) => withUrl(raw as Item),
        () => undefined,
      )
      throw new Answer(409, { code: 'stale', message: err.message, ...(item && { item }) })
    }
    if (err.rule === 'brand.reachable') {
      throw new Answer(404, {
        code: 'calendar_gone',
        message: 'this brand is not one the person reaches',
      })
    }
    if (err.rule === 'account.exists' || err.rule === 'account.active' || err.status === 403) {
      throw new Answer(403, { code: 'refused', message: err.message })
    }
    if (err.status === 404) throw new Answer(404, { code: 'not_found', message: err.message })
    if (err.status === 400 || err.status === 422) {
      throw new Answer(422, { code: 'shape', message: err.message })
    }
    throw err
  }

  /** Marks the brand linked at most once an hour; a failure here never fails the read. */
  async function stamp(person: string, brand: string, seen: string | null) {
    if (seen && core.now().getTime() - Date.parse(seen) < SEEN_EVERY_MS) return
    await move(person, 'launchpad.seen', { brand }).catch((err: unknown) =>
      console.error('launchpad calendar: seen not kept', brand, (err as Error).message),
    )
  }

  /** Each route's answer, or its refusal in Launchpad's words. */
  const handled =
    (run: (c: Context) => Promise<Response>) =>
    async (c: Context): Promise<Response> => {
      try {
        return await run(c)
      } catch (err) {
        if (err instanceof Answer) return c.json(err.body, err.status)
        throw err
      }
    }

  /** The JSON body, or a 400. */
  async function bodyOf(c: Context): Promise<Record<string, unknown>> {
    const body = (await c.req.json().catch((err: unknown) => {
      if ((err as Error).name === 'BodyLimitError') throw err
      return null
    })) as unknown
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new Answer(400, { code: 'validation', message: 'send a JSON object' })
    }
    return body as Record<string, unknown>
  }

  const limit = bodyLimit({
    maxSize: 64 * 1024,
    onError: () => {
      throw new Refused(413, 'TOO_LARGE', 'send at most 64 KB')
    },
  })

  return (
    new Hono()
      // The brands the person reaches, which they may link.
      .get(
        '/launchpad/calendars',
        handled(async (c) => {
          const person = await personOf(c)
          const answer = await move(person, 'launchpad.calendars', {}).catch((err: unknown) =>
            asAnswer(err, person, ''),
          )
          return c.json(answer as object)
        }),
      )

      // The window page by page with no cursor, then whether anything changed.
      .get(
        '/launchpad/items',
        handled(async (c) => {
          const person = await personOf(c)
          const brand = brandOf(c)
          const [from, to] = [c.req.query('from') ?? '', c.req.query('to') ?? '']
          if (!isDay(from) || !isDay(to) || to < from) {
            throw new Answer(400, { code: 'validation', message: 'from and to: days in order' })
          }
          const cursor = c.req.query('cursor') ?? ''
          const page = cursor ? WINDOW_CURSOR.exec(cursor) : null
          const since = cursor ? FINGERPRINT_CURSOR.exec(cursor) : null
          if (cursor && !page && !since) {
            throw new Answer(410, { code: 'cursor_expired', message: 'read the calendar again' })
          }
          if (since) {
            const now = (await move(person, 'launchpad.fingerprint', { brand, from, to }).catch(
              (err: unknown) => asAnswer(err, person, brand),
            )) as { fingerprint: string; seen: string | null }
            await stamp(person, brand, now.seen)
            if (now.fingerprint !== since[1]) {
              throw new Answer(410, { code: 'cursor_expired', message: 'the calendar changed' })
            }
            return c.json({ items: [], next_cursor: cursor, has_more: false })
          }
          const read = (await move(person, 'launchpad.window', {
            brand,
            from,
            to,
            after: page ? page[2] : null,
          }).catch((err: unknown) => asAnswer(err, person, brand))) as {
            items: Item[]
            more: boolean
            fingerprint: string | null
            seen: string | null
          }
          const fingerprint = page ? page[1] : read.fingerprint!
          if (!page) await stamp(person, brand, read.seen)
          const last = read.items.at(-1)
          const more = read.more && last !== undefined
          return c.json({
            items: read.items.map(withUrl),
            next_cursor: more ? `w~${fingerprint}~${last.key}` : `f~${fingerprint}`,
            has_more: more,
          })
        }),
      )

      // A team event or a shoot changed in Launchpad, against the version it saw.
      .post(
        '/launchpad/items',
        limit,
        handled(async (c) => {
          const person = await personOf(c)
          const brand = brandOf(c)
          const w = await bodyOf(c)
          const key = typeof w.key === 'string' ? KEY.exec(w.key) : null
          const version = w.version
          if (!key || !Number.isInteger(version) || (version as number) < 1) {
            throw new Answer(400, { code: 'validation', message: 'key and version' })
          }
          const [, type, id] = key
          const shape = () =>
            new Answer(422, { code: 'shape', message: `this ${type} cannot be held as sent` })
          let title = typeof w.title === 'string' ? w.title.trim() : ''
          const day = typeof w.day === 'string' && isDay(w.day) ? w.day : null
          const lastDay = typeof w.last_day === 'string' && isDay(w.last_day) ? w.last_day : null
          const clock = (v: unknown) => (typeof v === 'string' && CLOCK.test(v) ? v : null)
          const allDay = w.all_day === true
          const [start, end] = allDay ? [null, null] : [clock(w.start), clock(w.end)]
          const location = typeof w.location === 'string' ? w.location : null
          if (type === 'post' || !title || !day || !lastDay) throw shape()
          // A title longer than Launchpad holds went there cut: the same cut coming back is no
          // change of title, and the whole one stays.
          const stored = (await move(person, 'launchpad.item', { brand, key: key[0] }).catch(
            (err: unknown) => asAnswer(err, person, brand),
          )) as Item
          if (
            !stored.deleted &&
            stored.title &&
            stored.title !== title &&
            fitted(stored).title === title
          ) {
            title = stored.title
          }
          let op: string
          let input: Record<string, unknown>
          if (type === 'event') {
            if (!allDay && start === null) throw shape()
            op = 'launchpad.event_write'
            input = { brand, id, ifVersion: version, name: title, day, lastDay, start, end }
          } else {
            if (allDay || day !== lastDay || start === null || end === null) throw shape()
            op = 'launchpad.shoot_write'
            input = { brand, id, ifVersion: version, title, day, start, end, place: location }
          }
          await move(person, op, input).catch((err: unknown) =>
            asAnswer(err, person, brand, key[0]),
          )
          const item = (await move(person, 'launchpad.item', { brand, key: key[0] })) as Item
          return c.json({ item: withUrl(item) })
        }),
      )

      // A team event or a shoot deleted in Launchpad, if it is still the version Launchpad saw.
      .post(
        '/launchpad/items/remove',
        limit,
        handled(async (c) => {
          const person = await personOf(c)
          const brand = brandOf(c)
          const w = await bodyOf(c)
          const key = typeof w.key === 'string' ? KEY.exec(w.key) : null
          if (!key || !Number.isInteger(w.version) || (w.version as number) < 1) {
            throw new Answer(400, { code: 'validation', message: 'key and version' })
          }
          const [, type, id] = key
          if (type === 'post')
            throw new Answer(422, { code: 'shape', message: 'a post is deleted in Brand Base' })
          await move(person, type === 'event' ? 'launchpad.event_drop' : 'launchpad.shoot_drop', {
            brand,
            id,
            ifVersion: w.version,
          }).catch((err: unknown) => asAnswer(err, person, brand, key[0]))
          return c.json({ ok: true })
        }),
      )

      // An answer to a shoot's invite, for the person on the shoot with this email.
      .post(
        '/launchpad/replies',
        limit,
        handled(async (c) => {
          const person = await personOf(c)
          const brand = brandOf(c)
          const w = await bodyOf(c)
          const key = typeof w.key === 'string' ? KEY.exec(w.key) : null
          const email = typeof w.email === 'string' ? w.email.trim() : ''
          if (
            !key ||
            key[1] !== 'shoot' ||
            !EMAIL.test(email) ||
            (w.reply !== 'going' && w.reply !== 'cant')
          ) {
            throw new Answer(400, {
              code: 'validation',
              message: 'a shoot key, an email and going or cant',
            })
          }
          await move(person, 'launchpad.reply', { brand, id: key[2], email, reply: w.reply }).catch(
            (err: unknown) => asAnswer(err, person, brand),
          )
          return c.json({ ok: true })
        }),
      )

      // What Launchpad could not do for a shoot, or `problem: null` once it is mended. Kept by the
      // shoot's key, so a shoot deleted here keeps it with the title and day Launchpad sends.
      .post(
        '/launchpad/problems',
        limit,
        handled(async (c) => {
          const person = await personOf(c)
          const brand = brandOf(c)
          const w = await bodyOf(c)
          const key = typeof w.key === 'string' ? KEY.exec(w.key) : null
          const text = (v: unknown, max: number) =>
            typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null
          if (
            !key ||
            key[1] !== 'shoot' ||
            (w.problem !== null && !PROBLEMS.has(w.problem as string))
          ) {
            throw new Answer(400, {
              code: 'validation',
              message: 'a shoot key and a known problem or null',
            })
          }
          await move(person, 'launchpad.problem', {
            brand,
            key: key[0],
            problem: w.problem,
            who: text(w.who, 120),
            title: text(w.title, 300),
            day: typeof w.day === 'string' && isDay(w.day) ? w.day : null,
          }).catch((err: unknown) => asAnswer(err, person, brand))
          return c.json({ ok: true })
        }),
      )
  )
}
