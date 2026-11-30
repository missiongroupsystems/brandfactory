import { createHash } from 'node:crypto'
import { Refused } from '@brandfactory/core/src/errors'
import { callGuest } from '@brandfactory/core/src/guest'
import { call, type CoreDeps } from '@brandfactory/core/src/run'
import { Hono } from 'hono'
import { PACK } from './accounts'
import { type FeedItem, icsOf } from './ics'

/**
 * Reads a token opened nothing for, per address and minute, before the address is refused at
 * once with no database work: a guess is never worth trying, and a flood of them costs nothing.
 * Calendar servers reading real feeds miss rarely, so they never reach it.
 */
const MISSES = 60
const MISS_WINDOW_MS = 60_000
/** The addresses held at most; past it the oldest go. */
const MISS_ADDRESSES = 5_000
const misses = new Map<string, number[]>()

function missedTooOften(address: string, now: number): boolean {
  const recent = (misses.get(address) ?? []).filter((t) => now - t < MISS_WINDOW_MS)
  if (recent.length === 0) misses.delete(address)
  else misses.set(address, recent)
  return recent.length >= MISSES
}

function missed(address: string, now: number) {
  misses.set(address, [...(misses.get(address) ?? []), now])
  while (misses.size > MISS_ADDRESSES) misses.delete(misses.keys().next().value!)
}

/** Forgets every miss: tests only. */
export function resetCalendarMisses() {
  misses.clear()
}

/** A feed's address: the token, then `.ics`, which calendar apps look for. */
const FILE = /^([A-Za-z0-9_-]{32,200})\.ics$/

/**
 * A person's calendar feed, `GET /calendar/<token>.ics`, for Google Calendar or Lark to read with
 * no sign-in. Two of the pack's moves, so its rules decide everything: `calendar.feed_owner`, a
 * guest move, checks the token's hash and names whose feed it is; then `calendar.feed` runs as
 * that person, under their own row rules, and checks the token again. A token that opens nothing,
 * or one replaced since, is a plain 404, as is a person who has lost their access.
 */
export function calendarFeedRoutes(core: CoreDeps) {
  return new Hono().get('/calendar/:file', async (c) => {
    const from = c.req.header('fly-client-ip') ?? 'direct'
    const now = Date.now()
    if (missedTooOften(from, now)) return c.text('Too many requests', 429)
    const token = FILE.exec(c.req.param('file'))?.[1]
    if (!token) {
      missed(from, now)
      return c.text('Not found', 404)
    }
    try {
      const owner = (await callGuest(core, {
        // Counted per feed, not per address: Google Calendar and Lark read every feed from a few
        // shared servers, which would spend one address's guest allowance (and share links'
        // with it). A token is 256 random bits, so a count per feed leaves no guess in reach.
        address: `calendar:${createHash('sha256').update(token).digest('hex').slice(0, 32)}`,
        pack: PACK,
        op: 'calendar.feed_owner',
        input: { token },
      })) as { person: string }
      const feed = (await call(core, {
        authorization: undefined,
        // The token checked names the person; the move checks it is still theirs.
        as: owner.person,
        internal: true,
        pack: PACK,
        op: 'calendar.feed',
        input: { token },
      })) as { items: FeedItem[] }
      return c.body(icsOf(feed.items, core.now()), 200, {
        'content-type': 'text/calendar; charset=utf-8',
        'cache-control': 'private, max-age=300',
        // The address is the secret: no page that links here learns it from a referrer.
        'referrer-policy': 'no-referrer',
      })
    } catch (err) {
      if (err instanceof Refused) {
        if (err.status === 429) return c.text('Too many requests', 429)
        // The person behind the token has no access any more, or the token is gone.
        if (err.status === 403 || err.status === 404) {
          missed(from, now)
          return c.text('Not found', 404)
        }
      }
      throw err
    }
  })
}
