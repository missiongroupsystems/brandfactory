'use client'

import * as React from 'react'

import { demoInsights } from '@/data/insights-demo'
import { newId, orgOf, remote, report, request, sentence } from '@/lib/remote'

import { within, type InsightLabel, type InsightList, type InsightPost } from './model'
import type { Span } from './periods'

/**
 * Each brand's insights as last loaded, by the days asked for. On the core `insight.list` answers
 * them; in the demo they are made up (`data/insights-demo.ts`), and a brand of the core never
 * falls back to those.
 */
type Entry = { list?: InsightList; failed?: boolean; at: number }

let entries: Record<string, Entry> = {}
const listeners = new Set<() => void>()
const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}
function put(next: typeof entries) {
  entries = next
  for (const fn of listeners) fn()
}

const EMPTY: InsightList = {
  posts: [],
  days: [],
  labels: [],
  since: { posts: {}, stories: {} },
}
const idOf = (brandId: string, s: Span) => `${brandId} ${s.from} ${s.to}`
const base = (brandId: string) => `/brands/${encodeURIComponent(brandId)}/insights`
/** How long a loaded list stands before a visit asks again: the job reads at most each 20 minutes. */
const FRESH_MS = 60_000

const loading = new Set<string>()

async function load(brandId: string, span: Span) {
  const id = idOf(brandId, span)
  if (loading.has(id)) return
  loading.add(id)
  try {
    let list: InsightList
    let seen: number
    do {
      // A tag set while the list was on its way is newer than the list: it is asked for again.
      while (saving.size > 0) await Promise.allSettled([...saving.values()])
      seen = edits
      list = remote
        ? await request<InsightList>('GET', `${base(brandId)}?from=${span.from}&to=${span.to}`)
        : demoList(brandId, span)
    } while (seen !== edits)
    put({ ...entries, [id]: { list, at: Date.now() } })
  } catch (err) {
    console.error('insights', err)
    // What was on screen stays; only a first load that failed says so.
    put({ ...entries, [id]: { list: entries[id]?.list, failed: true, at: Date.now() } })
  } finally {
    loading.delete(id)
  }
}

function demoList(brandId: string, span: Span): InsightList {
  const all = demoInsights(brandId) ?? EMPTY
  const posts = within(all.posts, span).map((p) => ({
    ...p,
    labels: demoTags.get(tagKey(p)) ?? p.labels,
  }))
  return {
    ...all,
    posts: posts.filter((p) => !demoHidden.has(tagKey(p))),
    hidden: posts.filter((p) => demoHidden.has(tagKey(p))),
    days: within(all.days, span),
    labels: demoLabels ?? all.labels,
  }
}
/** What a visitor of the demo changed, for this visit. */
const demoTags = new Map<string, string[]>()
const demoHidden = new Set<string>()
let demoLabels: InsightLabel[] | undefined
const tagKey = (p: Pick<InsightPost, 'channel' | 'key'>) => `${p.channel} ${p.key}`

export interface Loaded {
  list?: InsightList
  failed: boolean
  retry: () => void
}

/** Several brands' insights over the same days: one brand's page asks for one. */
export function useInsights(brandIds: string[], span: Span): Record<string, Loaded> {
  const all = React.useSyncExternalStore(
    subscribe,
    () => entries,
    () => entries,
  )
  const { from, to } = span
  const ids = brandIds.join(' ')
  React.useEffect(() => {
    for (const b of ids.split(' ').filter(Boolean)) {
      const had = entries[idOf(b, { from, to })]
      if (!had?.list || Date.now() - had.at > FRESH_MS) void load(b, { from, to })
    }
  }, [ids, from, to])
  return Object.fromEntries(
    brandIds.map((b) => {
      const e = all[idOf(b, span)]
      return [
        b,
        {
          list: e?.list,
          failed: !e?.list && e?.failed === true,
          retry: () => {
            // Back to loading at once, so the press is seen to do something.
            const { [idOf(b, span)]: _gone, ...rest } = entries
            put(rest)
            void load(b, span)
          },
        },
      ]
    }),
  )
}

// ── Refresh ──────────────────────────────────────────────────────────────────────────────────

/** What became of a refresh: `later` is the platform's own limit, or no answer. */
export type Refreshed = 'read' | 'busy' | 'later' | 'sign-in' | 'failed'

const SOON_MS = 45_000

/** Has the server read the brand's Instagram now, then brings in what it found. */
export async function refresh(brandId: string): Promise<Refreshed> {
  let state: Refreshed = 'read'
  if (remote) {
    try {
      const path = `${base(brandId)}/refresh`
      state = (await request<{ state: Refreshed }>('POST', path)).state
    } catch (err) {
      console.error('insights refresh', err)
      state = 'failed'
    }
  }
  // Whatever came of it, some of the numbers may be newer than the ones on screen.
  await reload(brandId)
  // A run that was on its way already brings its numbers in a little later.
  if (state === 'busy') {
    await new Promise((r) => window.setTimeout(r, SOON_MS))
    await reload(brandId)
    return 'read'
  }
  return state
}

/** Asks again for every list held of a brand. */
const reload = (brandId: string) =>
  Promise.all(
    Object.keys(entries).map((key) => {
      const [b, from, to] = key.split(' ') as [string, string, string]
      return b === brandId ? load(b, { from, to }) : undefined
    }),
  )

// ── Hidden posts ─────────────────────────────────────────────────────────────────────────────

/** Whether the server is known to hide each post with such a save on its way. */
const heldHidden = new Map<string, boolean>()

/** Leaves a post out of the insights, or puts it back: shown at once, undone if it is refused. */
export async function setHidden(brandId: string, post: InsightPost, hidden: boolean) {
  const move = (to: boolean) =>
    edit((list, b) => {
      if (b !== brandId) return list
      const other = (p: InsightPost) => tagKey(p) !== tagKey(post)
      const now = [...list.posts, ...(list.hidden ?? [])].find((p) => !other(p))
      // A list of other days does not have it.
      if (!now) return list
      const posts = list.posts.filter(other)
      const out = (list.hidden ?? []).filter(other)
      return to
        ? { ...list, posts, hidden: [...out, now] }
        : { ...list, posts: [...posts, now], hidden: out }
    })
  const was = !hidden
  move(hidden)
  if (!remote) {
    if (hidden) demoHidden.add(tagKey(post))
    else demoHidden.delete(tagKey(post))
    return
  }
  const id = `${brandId} ${tagKey(post)} hidden`
  if (!heldHidden.has(id)) heldHidden.set(id, was)
  // A list asked for meanwhile waits for this, as it does for a tag.
  const send = (saving.get(id) ?? Promise.resolve()).then(async () => {
    await request(
      'PUT',
      `${base(brandId)}/posts/${post.channel}/${encodeURIComponent(post.key)}/hidden`,
      { hidden },
    )
    heldHidden.set(id, hidden)
  })
  const quiet = send.catch(() => undefined)
  saving.set(id, quiet)
  try {
    await send
  } catch (err) {
    if (saving.get(id) === quiet) move(heldHidden.get(id) ?? was)
    report(`The post was not ${hidden ? 'hidden' : 'put back'}. ${sentence(err)}`)
  } finally {
    if (saving.get(id) === quiet) {
      saving.delete(id)
      heldHidden.delete(id)
    }
  }
  // The first day each channel is known for may be another one now.
  void reload(brandId)
}

// ── Tags ─────────────────────────────────────────────────────────────────────────────────────

/** Counts each change of a tag, so a list asked for before one knows it is older. */
let edits = 0

/** Changes every list held: a tag is the company's, and a post may be in several spans. */
function edit(fn: (list: InsightList, brandId: string) => InsightList) {
  edits++
  put(
    Object.fromEntries(
      Object.entries(entries).map(([id, e]) => [
        id,
        e.list ? { ...e, list: fn(e.list, id.slice(0, id.indexOf(' '))) } : e,
      ]),
    ),
  )
}

const setOn = (brandId: string, post: InsightPost, labels: string[]) =>
  edit((list, b) =>
    b !== brandId
      ? list
      : {
          ...list,
          posts: list.posts.map((p) => (tagKey(p) === tagKey(post) ? { ...p, labels } : p)),
        },
  )

/** A post's tags as they stand now, whatever the caller drew. */
function tagsOf(brandId: string, post: InsightPost): string[] {
  for (const [id, e] of Object.entries(entries)) {
    if (!id.startsWith(`${brandId} `)) continue
    const now = e.list?.posts.find((p) => tagKey(p) === tagKey(post))
    if (now) return now.labels
  }
  return post.labels
}

/** Each post's tag saves run one after the other, so the last press is the one that stays. */
const saving = new Map<string, Promise<unknown>>()
/** The tags the server is known to hold, for each post with a save on its way. */
const held = new Map<string, string[]>()

/** Changes a post's tags: shown at once, put back to what the server holds if it refuses. */
export async function setTags(
  brandId: string,
  post: InsightPost,
  change: (labels: string[]) => string[],
) {
  const was = tagsOf(brandId, post)
  const labels = change(was)
  setOn(brandId, post, labels)
  if (!remote) {
    demoTags.set(tagKey(post), labels)
    return
  }
  const id = `${brandId} ${tagKey(post)}`
  if (!held.has(id)) held.set(id, was)
  const send = (saving.get(id) ?? Promise.resolve()).then(async () => {
    await request(
      'PUT',
      `${base(brandId)}/posts/${post.channel}/${encodeURIComponent(post.key)}/labels`,
      { labels },
    )
    held.set(id, labels)
  })
  const quiet = send.catch(() => undefined)
  saving.set(id, quiet)
  try {
    await send
  } catch (err) {
    // A later press is on its way with the tags it wants: only after the last one is it put back.
    if (saving.get(id) === quiet) setOn(brandId, post, held.get(id) ?? was)
    report(`The tag was not saved. ${sentence(err)}`)
  } finally {
    if (saving.get(id) === quiet) {
      saving.delete(id)
      held.delete(id)
    }
  }
}

/** Makes a tag for the company, or answers with the one that has that name already. */
export async function makeTag(brandId: string, name: string): Promise<InsightLabel | undefined> {
  try {
    const label = remote
      ? await request<InsightLabel>('POST', `${base(brandId)}/labels`, { name })
      : { id: newId(), group: '', name, colour: null }
    const add = (labels: InsightLabel[]) =>
      labels.some((l) => l.id === label.id)
        ? labels
        : [...labels, label].sort((a, b) => a.name.localeCompare(b.name))
    if (!remote) demoLabels = add(demoLabels ?? demoInsights(brandId)?.labels ?? [])
    // Only the brands of the same company have the tag.
    const company = orgOf(brandId)
    edit((list, b) => (orgOf(b) === company ? { ...list, labels: add(list.labels) } : list))
    return label
  } catch (err) {
    report(`The tag was not made. ${sentence(err)}`)
    return undefined
  }
}
