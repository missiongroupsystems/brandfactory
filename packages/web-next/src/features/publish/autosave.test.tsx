import { act, fireEvent, render, screen } from '@testing-library/react'
import * as React from 'react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { resetConnections } from '@/features/connections/connections-store'
import { resetIdeas } from '@/features/ideate/ideas-store'
import { BrandProvider, useBrand } from '@/features/schedule/posts-store'
import type * as Remote from '@/lib/remote'

import { Composer } from './composer'
import type * as Jpeg from './jpeg'
import { AUTO_SAVE_MS, type Work } from './unsaved'

// Auto-save in the static demo: the drafts live in the posts store.
const told = vi.hoisted(() => ({ report: vi.fn(), push: vi.fn() }))
vi.mock('@/lib/remote', async (original) => ({
  ...(await original<typeof Remote>()),
  report: told.report,
}))
// A PNG's conversion never ends here: its pending tile stays while the person leaves.
vi.mock('./jpeg', async (original) => {
  const real = await original<typeof Jpeg>()
  return {
    ...real,
    toJpeg: async (file: File) =>
      file.type === 'image/jpeg' ? file : new Promise<File>(() => undefined),
  }
})
vi.mock('next/navigation', () => ({
  usePathname: () => '/post/new',
  useRouter: () => ({ push: told.push, replace: vi.fn(), back: vi.fn() }),
}))
vi.stubGlobal('matchMedia', () => ({
  matches: false,
  addEventListener() {},
  removeEventListener() {},
}))
beforeAll(() => {
  URL.createObjectURL = () => `blob:${Math.random()}`
  URL.revokeObjectURL = () => undefined
  Element.prototype.scrollIntoView = vi.fn()
  Element.prototype.scrollTo = vi.fn()
  HTMLMediaElement.prototype.play = vi.fn(() => Promise.resolve())
  HTMLMediaElement.prototype.pause = vi.fn()
})
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  resetConnections()
  resetIdeas()
  told.report.mockClear()
  told.push.mockClear()
  window.localStorage.clear()
})
afterEach(() => vi.useRealTimers())

/** The page around the composer: the person leaves it (`leave`) or switches brand. */
const page: { brand: ReturnType<typeof useBrand> | null; leave: () => void } = {
  brand: null,
  leave: () => undefined,
}
function Page({
  postId,
  start,
}: {
  postId?: string
  start?: React.ComponentProps<typeof Composer>['start']
}) {
  const brand = useBrand()
  const [open, setOpen] = React.useState(true)
  React.useEffect(() => {
    page.brand = brand
    page.leave = () => setOpen(false)
  })
  const post = postId ? brand.byId(postId) : undefined
  return open ? (
    <Composer key={`${brand.brand.id}-${postId ?? 'new'}`} post={post} start={start} />
  ) : null
}
const show = (postId?: string, start?: React.ComponentProps<typeof Composer>['start']) =>
  render(
    <BrandProvider>
      <Page postId={postId} start={start} />
    </BrandProvider>,
  )
const KEY = 'brandbase.unsaved.demo.casa-vostra.'
/** A copy of a new post's work, as the composer writes it. */
const workOf = (over: Partial<Work> = {}): Work => ({
  format: 'carousel',
  caption: 'Kept in the browser.',
  selected: ['ig'],
  overrides: {},
  youtubeTitle: null,
  madeForKids: false,
  privacy: null,
  interactions: { comments: true, duet: true, stitch: true },
  promo: { on: false, own: false, paid: false },
  media: [],
  details: { comment: '', location: '', collab: [], aiLabel: false },
  labels: [],
  extra: {
    ytVisibility: 'Public',
    fbAudience: 'Everyone',
    liVisibility: 'Anyone',
    igShareToFeed: true,
    ttSound: 'own',
  },
  date: '2026-10-09',
  time: '18:00',
  ...over,
})
const addPng = async () => {
  fireEvent.change(document.querySelector<HTMLInputElement>('input[type="file"]')!, {
    target: { files: [new File(['x'], 'shot.png', { type: 'image/png' })] },
  })
  await act(async () => undefined)
}
/** The page opens: its own restores settle, and changes count from here. */
const settle = () => act(() => void vi.advanceTimersByTime(1))
const type = (value: string) =>
  fireEvent.change(screen.getAllByRole('textbox', { name: 'Caption' })[0]!, { target: { value } })
const leave = async () => {
  act(() => page.leave())
  await act(async () => undefined)
}
const drafts = (brandId = 'casa-vostra') =>
  page.brand!.postsOf(brandId).filter((p) => p.stage === 'draft')

describe('auto-save in the demo', () => {
  it('makes one draft of a new post with a caption when the person leaves, with one line', async () => {
    show()
    settle()
    const before = drafts().length
    type('Fresh pasta tonight.')
    await leave()
    expect(drafts()).toHaveLength(before + 1)
    const made = drafts().find((p) => p.hook === 'Fresh pasta tonight')!
    expect(page.brand!.saved(made.id)?.caption).toBe('Fresh pasta tonight.')
    expect(told.report).toHaveBeenCalledTimes(1)
    expect(told.report).toHaveBeenCalledWith('Draft saved')
  })

  it('saves 2 s after the last change, with no line, and updates the same draft after an edit', async () => {
    show()
    settle()
    const before = drafts().length
    type('Pasta night.')
    act(() => void vi.advanceTimersByTime(AUTO_SAVE_MS - 1))
    expect(drafts()).toHaveLength(before)
    act(() => void vi.advanceTimersByTime(1))
    await act(async () => undefined)
    expect(drafts()).toHaveLength(before + 1)
    const id = drafts().find((p) => p.hook === 'Pasta night')!.id
    expect(told.report).not.toHaveBeenCalled()
    // An edit, then the person leaves: the same draft takes it, and no second one is made.
    type('Pasta night, with wine.')
    await leave()
    expect(drafts()).toHaveLength(before + 1)
    expect(page.brand!.saved(id)?.caption).toBe('Pasta night, with wine.')
    expect(told.report).toHaveBeenCalledWith('Draft saved')
  })

  it('saves nothing for an empty composer', async () => {
    show()
    settle()
    const before = page.brand!.posts.length
    act(() => void vi.advanceTimersByTime(AUTO_SAVE_MS * 2))
    await leave()
    expect(page.brand!.posts).toHaveLength(before)
    expect(told.report).not.toHaveBeenCalled()
  })

  it('updates an existing draft when the person leaves it changed, and leaves it alone unchanged', async () => {
    const view = show('pasta')
    settle()
    await leave()
    expect(page.brand!.saved('pasta')).toBeUndefined()
    expect(told.report).not.toHaveBeenCalled()
    view.unmount()
    show('pasta')
    settle()
    type('Pasta by hand, in 30 seconds flat.')
    await leave()
    expect(page.brand!.byId('pasta')?.stage).toBe('draft')
    expect(page.brand!.saved('pasta')?.caption).toBe('Pasta by hand, in 30 seconds flat.')
    expect(told.report).toHaveBeenCalledWith('Draft saved')
  })

  it('never changes a scheduled post: its edit stays in this browser only', async () => {
    show('ravioli')
    settle()
    const before = page.brand!.byId('ravioli')!
    type('A new caption for a live post.')
    act(() => void vi.advanceTimersByTime(AUTO_SAVE_MS * 2))
    await leave()
    expect(page.brand!.byId('ravioli')).toEqual(before)
    expect(page.brand!.saved('ravioli')).toBeUndefined()
    expect(told.report).not.toHaveBeenCalled()
    const copy = JSON.parse(localStorage.getItem(`${KEY}ravioli`)!)
    expect(copy.work.caption).toBe('A new caption for a live post.')
  })

  it('saves to the brand the post was written for when the person switches brand', async () => {
    show()
    settle()
    type('Written for Casa Vostra.')
    act(() => page.brand!.setBrandId('temper'))
    await act(async () => undefined)
    expect(drafts('casa-vostra').some((p) => p.hook === 'Written for Casa Vostra')).toBe(true)
    expect(drafts('temper').some((p) => p.hook === 'Written for Casa Vostra')).toBe(false)
    expect(told.report).toHaveBeenCalledWith('Draft saved')
  })

  it('brings back the browser’s copy of unsaved work as a new draft, and claims it', async () => {
    localStorage.setItem(`${KEY}new`, JSON.stringify({ at: Date.now(), work: workOf() }))
    show()
    settle()
    expect(screen.getAllByRole('textbox', { name: 'Caption' })[0]).toHaveValue(
      'Kept in the browser.',
    )
    expect(told.report).toHaveBeenCalledWith('Restored your unsaved changes')
    act(() => void vi.advanceTimersByTime(AUTO_SAVE_MS))
    await act(async () => undefined)
    expect(drafts().some((p) => p.hook === 'Kept in the browser')).toBe(true)
    expect(localStorage.getItem(`${KEY}new`)).toBeNull()
  })

  it('never makes a deleted post again from a copy that named it', async () => {
    localStorage.setItem(
      `${KEY}new`,
      JSON.stringify({ at: Date.now(), made: 'casa-vostra-gone', work: workOf() }),
    )
    show()
    settle()
    act(() => void vi.advanceTimersByTime(AUTO_SAVE_MS))
    await act(async () => undefined)
    expect(page.brand!.byId('casa-vostra-gone')).toBeUndefined()
    // The words come back as a draft of their own.
    expect(drafts().some((p) => p.hook === 'Kept in the browser')).toBe(true)
  })

  it('never turns a scheduled post back into a draft from a copy that named it', async () => {
    localStorage.setItem(
      `${KEY}new`,
      JSON.stringify({ at: Date.now(), made: 'ravioli', work: workOf() }),
    )
    show()
    settle()
    const ravioli = page.brand!.byId('ravioli')!
    act(() => void vi.advanceTimersByTime(AUTO_SAVE_MS))
    await leave()
    expect(page.brand!.byId('ravioli')).toEqual(ravioli)
    expect(page.brand!.saved('ravioli')).toBeUndefined()
  })

  it('keeps a New story a story, and a plain New post’s copy stays out of it', async () => {
    localStorage.setItem(`${KEY}new`, JSON.stringify({ at: Date.now(), work: workOf() }))
    localStorage.setItem(
      `${KEY}new.story`,
      JSON.stringify({ at: Date.now(), work: workOf({ format: 'carousel', caption: 'A story.' }) }),
    )
    show(undefined, { format: 'story' })
    settle()
    expect(screen.getAllByRole('radio', { name: 'Story' })[0]).toBeChecked()
    expect(localStorage.getItem(`${KEY}new`)).not.toBeNull()
  })

  it('says a photo still getting ready was not saved, with the draft or alone', async () => {
    const first = show()
    settle()
    type('Words and a photo on its way.')
    await addPng()
    expect(screen.queryAllByRole('status', { name: 'Getting the photo ready' })).not.toHaveLength(0)
    await leave()
    expect(told.report).toHaveBeenCalledWith(
      'Draft saved. A photo was still getting ready and was not saved.',
    )
    first.unmount()
    told.report.mockClear()
    show()
    settle()
    await addPng()
    await leave()
    expect(told.report).toHaveBeenCalledWith('A photo was still getting ready and was not saved.')
  })

  it('says a photo still getting ready was not saved when nothing else changed', async () => {
    show('pasta')
    settle()
    await addPng()
    await leave()
    expect(told.report).toHaveBeenCalledTimes(1)
    expect(told.report).toHaveBeenCalledWith('A photo was still getting ready and was not saved.')
  })

  it('drops the browser’s copy once the post is saved by hand', async () => {
    show()
    settle()
    type('Saved by hand.')
    expect(localStorage.getItem(`${KEY}new`)).not.toBeNull()
    fireEvent.click(screen.getAllByRole('button', { name: /^Save draft$/ })[0]!)
    expect(localStorage.getItem(`${KEY}new`)).toBeNull()
    const before = drafts().length
    await leave()
    // Saved already: leaving makes no second draft and no second line.
    expect(drafts()).toHaveLength(before)
    expect(told.report).not.toHaveBeenCalledWith('Draft saved')
  })
})
