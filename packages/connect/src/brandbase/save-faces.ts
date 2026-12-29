import { type Discovery, discovery } from './discovery'
import { type MetaApp, MetaError } from './meta'
import { type CaptureAccount, handleOf } from './meta-capture'

/**
 * Profile pictures for the Save by DM page (`save-routes.ts`): its accounts, the people who may
 * save, and the people to pick from, who are those who messaged one of the accounts. Each is an
 * address on Meta's media hosts, read when the page opens and kept in memory for some hours (Meta's
 * address lasts a few days); nothing is stored here. Instagram gives one for the account itself, for
 * anyone who messaged it (in its latest conversations, or by the id a share of theirs came with),
 * and for a creator or business account (Business Discovery). Where the company already keeps a
 * copy, as a creator or a collaborator, that one shows. For a personal account that never wrote,
 * Meta gives none, and the page shows an initial.
 */

const KEEP_MS = 6 * 60 * 60 * 1000
/** Who messaged an account lately: read again after this long. */
const RECENT_MS = 5 * 60 * 1000
/** One read may take this long; a slow one shows an initial and is read again next time. */
const WAIT_MS = 5_000
/** The people offered: the latest conversations of each account. */
const RECENT = 25
/** Business Discovery's calls for this page, per account and hour (`discovery.ts`). */
const HOURLY = 40
/** Meta's rate limits (`roster-pictures.ts`). */
const RATE_LIMITED = new Set([4, 17, 32, 613, 80002])

export interface FacePerson {
  handle: string
  name: string
  picture: string | null
}

export interface Faces {
  /** By account id. */
  accounts: Record<string, string>
  /** By username. */
  people: Record<string, string>
  /** Who messaged one of the accounts, the latest first. */
  recent: FacePerson[]
}

/** What the company knows of the page's people (`capture.faces`). */
export interface Known {
  /** Our own copies, whole addresses, by username. */
  pictures: Record<string, string>
  /** Instagram's id for a person at the account they last shared to. */
  senders: { handle: string; account: string; id: string }[]
}

const str = (v: unknown) => (typeof v === 'string' ? v : '')
/** An https address, or null: it goes into the page's image as it is. */
const address = (v: unknown) => (/^https:\/\//.test(str(v)) ? str(v) : null)

/** At most `n` of the jobs at once. */
async function some<T, R>(items: T[], n: number, run: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = []
  let next = 0
  await Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async () => {
      while (next < items.length) {
        const i = next++
        out[i] = await run(items[i]!)
      }
    }),
  )
  return out
}

export function saveFaces(meta: MetaApp, now: () => number, calls: Discovery = discovery) {
  const kept = new Map<string, { at: number; value: unknown }>()

  /** A read, kept for a while; a failed or slow one answers `none` and is not kept. */
  async function once<T>(key: string, ttl: number, none: T, read: () => Promise<T>): Promise<T> {
    const had = kept.get(key)
    if (had && now() - had.at < ttl) return had.value as T
    let timer: NodeJS.Timeout | undefined
    try {
      const late = new Promise<never>((_, no) => {
        timer = setTimeout(() => no(new Error('slow')), WAIT_MS)
      })
      const value = await Promise.race([read(), late])
      if (kept.size >= 2000) kept.delete(kept.keys().next().value!)
      kept.set(key, { at: now(), value })
      return value
    } catch {
      return none
    } finally {
      clearTimeout(timer)
    }
  }

  const own = (a: CaptureAccount) =>
    once(`own:${a.id}`, KEEP_MS, null, async () =>
      address(
        (
          await meta.graph<{ profile_picture_url?: unknown }>(`/${a.id}`, {
            fields: 'profile_picture_url',
            access_token: a.token,
          })
        ).profile_picture_url,
      ),
    )

  /** The people in an account's latest conversations, by Instagram's id for them there. */
  const talked = (a: CaptureAccount) =>
    once(`talked:${a.id}`, RECENT_MS, [] as { id: string; handle: string }[], async () => {
      const got = await meta.graph<{
        data?: { participants?: { data?: { id?: unknown; username?: unknown }[] } }[]
      }>(`/${a.pageId}/conversations`, {
        platform: 'instagram',
        fields: 'participants',
        limit: String(RECENT),
        access_token: a.token,
      })
      return (got.data ?? [])
        .flatMap((c) => c.participants?.data ?? [])
        .flatMap((p) => {
          const handle = handleOf(str(p.username))
          const id = str(p.id)
          return handle && /^[0-9]{1,30}$/.test(id) && id !== a.id && handle !== handleOf(a.handle)
            ? [{ id, handle }]
            : []
        })
    })

  const writer = (a: CaptureAccount, p: { id: string; handle: string }) =>
    once(
      `writer:${a.id}:${p.id}`,
      KEEP_MS,
      { name: '', picture: null as string | null },
      async () => {
        const got = await meta.graph<{ name?: unknown; profile_pic?: unknown }>(`/${p.id}`, {
          fields: 'name,profile_pic',
          access_token: a.token,
        })
        return {
          name: str(got.name).slice(0, 200),
          picture: address(got.profile_pic),
        }
      },
    )

  /** A creator or business account that never wrote; anyone else has no picture to give. */
  const found = (a: CaptureAccount, handle: string) =>
    once(`found:${handle}`, KEEP_MS, null, async () => {
      if (!calls.take(a.id, HOURLY, 'saving')) throw new Error('rate limit')
      try {
        const got = await meta.graph<{ business_discovery?: { profile_picture_url?: unknown } }>(
          `/${a.id}`,
          {
            fields: `business_discovery.username(${handle}){profile_picture_url}`,
            access_token: a.token,
          },
        )
        return address(got.business_discovery?.profile_picture_url)
      } catch (err) {
        if (!(err instanceof MetaError) || err.code === null) throw err
        if (RATE_LIMITED.has(err.code)) {
          calls.pause(a.id, err.code)
          throw err
        }
        // Not a creator or business account, or no such user.
        return null
      }
    })

  return {
    /** `accounts`: those that work first, as creators are read through one of them. */
    async read(accounts: CaptureAccount[], people: string[], known: Known): Promise<Faces> {
      const [pictures, lists] = await Promise.all([
        some(accounts, 4, own),
        some(accounts, 4, async (a) => (await talked(a)).map((p) => ({ a, p }))),
      ])
      // One line a person, though they wrote to several accounts.
      const once = new Map(
        lists
          .flat()
          .reverse()
          .map((w) => [w.p.handle, w]),
      )
      const recent = await some([...once.values()].reverse(), 6, async ({ a, p }) => ({
        // The username as the conversation has it now: people change theirs.
        handle: p.handle,
        ...(await writer(a, p)),
      }))
      const faces = new Map(recent.map((r) => [r.handle, r.picture]))
      // Those who shared before, further back than the latest conversations.
      const byId = new Map(accounts.map((a) => [a.id, a]))
      const wrote = new Map(known.senders.map((s) => [s.handle, s]))
      await some(
        people.filter((h) => !faces.get(h) && wrote.has(h)),
        6,
        async (h) => {
          const s = wrote.get(h)!
          const a = byId.get(s.account)
          if (a) faces.set(h, (await writer(a, { id: s.id, handle: h })).picture)
        },
      )
      for (const h of people) if (!faces.get(h)) faces.set(h, known.pictures[h] ?? null)
      const reader = accounts.find((a) => !calls.paused(a.id))
      if (reader) {
        await some(
          people.filter((h) => !faces.get(h)),
          4,
          async (h) => faces.set(h, await found(reader, h)),
        )
      }
      const listed = <K extends string>(all: [K, string | null | undefined][]) =>
        Object.fromEntries(all.filter((e): e is [K, string] => Boolean(e[1])))
      return {
        accounts: listed(
          accounts.map((a, i) => [
            a.id,
            pictures[i] ?? known.pictures[handleOf(a.handle) ?? ''] ?? null,
          ]),
        ),
        people: listed(people.map((h) => [h, faces.get(h)])),
        recent,
      }
    },
  }
}
