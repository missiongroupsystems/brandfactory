import * as React from 'react'
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { BrandProvider } from '@/features/schedule/posts-store'
import { onProblem } from '@/lib/remote'
import type * as Remote from '@/lib/remote'

import { setAllBrands } from '@/features/all-brands/all-brands'
import { resetGoogle } from '@/features/connections/google'
import { InboxPage } from '@/features/inbox/inbox-page'
import { openKeys, unread, useOverLimit } from '@/features/inbox/seen-store'
import { OPEN_DELAY_MS } from './list-and-pane'
import {
  allReviews,
  autoDraft,
  editDraft,
  loadReviews,
  resetReviews,
  reviewsOf,
} from './reviews-store'

// On the core, through the real `request()` and the web app's route table: only the network
// (`fetch`) is a stand-in, so a route `core-routes.ts` does not send to the server fails here.
vi.hoisted(() => {
  process.env.NEXT_PUBLIC_CORE_URL = 'https://core.test'
})
const server = vi.hoisted(() => ({ drafts: true }))
// The Google store's way in, so a test can give a brand its Google account.
const googleStates = vi.hoisted(
  () => [] as Array<(brandId: string, state: Remote.BrandState) => void>,
)
vi.mock('@/lib/remote', async (original) => ({
  ...(await original<typeof Remote>()),
  // The server says Google is set up, and its AI drafts when the test says so.
  platformOn: (p: string) => p === 'gbp' || (p === 'reviewDrafts' && server.drafts),
  // The brands' states are in, as `loadBrand` would have kept them.
  loadedBrands: () => ['casa-vostra', 'temper', 'carlitos'],
  onState: (h: (brandId: string, state: Remote.BrandState) => void) => {
    if (new Error().stack?.includes('connections/google.ts')) googleStates.push(h)
    return () => undefined
  },
  onAccount: () => () => undefined,
}))
vi.mock('next/navigation', () => ({
  usePathname: () => '/inbox',
  useSearchParams: () => new URLSearchParams('view=reviews'),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}))
window.matchMedia = ((query: string) =>
  ({
    matches: false,
    media: query,
    addEventListener() {},
    removeEventListener() {},
  }) as unknown as MediaQueryList) as typeof window.matchMedia

type Answer = { status?: number; body: unknown; wait?: Promise<void> }
let answers: Record<string, Answer | Answer[]> = {}
const sent: Array<{ method: string; url: string; body: unknown }> = []

const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
  const method = init?.method ?? 'GET'
  sent.push({ method, url, body: init?.body ? JSON.parse(String(init.body)) : undefined })
  const key = `${method} ${url}`
  const got = answers[key]
  const answer = Array.isArray(got) ? got.shift() : got
  if (!answer) throw new Error(`unexpected request ${key}`)
  if (answer.wait) await answer.wait
  return new Response(JSON.stringify(answer.body), { status: answer.status ?? 200 })
})

const LIST = 'POST https://core.test/ops/brandbase/review.list'
const review = (id: string, extra: object = {}) => ({
  id,
  author: 'Wei Ling Ong',
  anonymous: false,
  stars: 2,
  text: 'Cold pasta on a Friday.',
  createdAt: new Date(Date.now() - 3 * 60 * 60_000).toISOString(),
  updatedAt: new Date().toISOString(),
  reply: null,
  draft: null,
  job: null,
  ...extra,
})
const list = (reviews: unknown[], linked = true, locations = ['Casa Vostra Orchard']) => ({
  body: { linked, locations: linked ? locations : [], sync: null, reviews },
})

beforeEach(() => {
  localStorage.setItem('brandbase.session', JSON.stringify({ access: 'member' }))
  vi.stubGlobal('fetch', fetchMock)
  server.drafts = true
  sent.length = 0
  answers = {}
  resetReviews()
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  act(() => resetGoogle())
})

const page = () =>
  render(
    <BrandProvider>
      <InboxPage view="reviews" />
    </BrandProvider>,
  )

const DRAFT = (id: string) => `POST https://core.test/brands/casa-vostra/reviews/${id}/draft`
/** The draft requests the page sent for one review. */
const drafts = (id: string) => sent.filter((x) => `${x.method} ${x.url}` === DRAFT(id)).length
/** A server answer that waits until the test lets it go. */
function later() {
  let go!: () => void
  const wait = new Promise<void>((resolve) => (go = resolve))
  return { wait, go }
}

describe('Reviews on the core', () => {
  it('reads the brand’s reviews as the core’s move, and leads a brand with no location to Connections', async () => {
    answers[LIST] = list([], false)
    page()
    const link = await screen.findByRole('link', { name: 'Open Connections' })
    expect(
      screen.getByRole('heading', { name: 'Connect Google Business Profile' }),
    ).toBeInTheDocument()
    expect(link).toHaveAttribute('href', '/brand/connections')
    expect(sent[0]).toMatchObject({
      method: 'POST',
      url: 'https://core.test/ops/brandbase/review.list',
      body: { brand: 'casa-vostra' },
    })
    expect(screen.queryByRole('button', { name: 'Post reply' })).not.toBeInTheDocument()
  })

  it('asks a brand connected to Google with no location to pick one, not to connect', async () => {
    answers[LIST] = list([], false)
    act(() =>
      googleStates.forEach((h) =>
        h('casa-vostra', {
          brand: { id: 'casa-vostra' },
          google: { name: 'Tech Mission', locations: [] },
        } as unknown as Remote.BrandState),
      ),
    )
    page()
    const link = await screen.findByRole('link', { name: 'Open Connections' })
    expect(link).toHaveAttribute('href', '/brand/connections')
    expect(screen.getByRole('heading', { name: 'Pick its Google location' })).toBeInTheDocument()
    // It replaces the list and the open review: it stands across the page, centred.
    expect(
      screen.getByRole('heading', { name: 'Pick its Google location' }).closest('[data-alone]'),
    ).toBeTruthy()
    expect(screen.getByText('Its reviews show here once a location is ticked.')).toBeInTheDocument()
    expect(screen.queryByText('Connect Google Business Profile')).not.toBeInTheDocument()
  })

  it('on All brands, asks to connect while any brand has no Google account, and to pick once all have one', async () => {
    answers[LIST] = { status: 200, body: { linked: false, locations: [], sync: null, reviews: [] } }
    const google = (brandId: string) =>
      googleStates.forEach((h) =>
        h(brandId, {
          brand: { id: brandId },
          google: { name: 'Tech Mission', locations: [] },
        } as unknown as Remote.BrandState),
      )
    act(() => google('casa-vostra'))
    act(() => setAllBrands(true))
    try {
      const view = page()
      expect(
        await screen.findByRole('heading', { name: 'Connect Google Business Profile' }),
      ).toBeInTheDocument()
      view.unmount()
      act(() => {
        google('temper')
        google('carlitos')
      })
      page()
      expect(
        await screen.findByRole('heading', { name: 'Pick each brand’s Google location' }),
      ).toBeInTheDocument()
      expect(screen.getByText('Their reviews show here once a location is ticked.')).toBeVisible()
    } finally {
      act(() => setAllBrands(false))
    }
  })

  it('leaves the reviews that came in as read out of the 1,000 that Mark all as read saves', async () => {
    const old = Array.from({ length: 1200 }, (_, i) =>
      review(`old${i}`, { read: true, createdAt: '2021-03-01T10:00:00Z' }),
    )
    answers[LIST] = [
      list([review('new'), ...old]),
      list([review('new'), ...old.map((r) => ({ ...r, read: false }))]),
    ]
    await act(() => loadReviews('casa-vostra'))
    const over = renderHook(() => useOverLimit(['casa-vostra']))
    expect(over.result.current).toBe(false)
    expect(openKeys('casa-vostra', {})).toEqual(['r:new'])
    over.unmount()
    // The same reviews from a core before 1.38.0: no mark, so they pass the limit.
    resetReviews()
    await act(() => loadReviews('casa-vostra'))
    expect(renderHook(() => useOverLimit(['casa-vostra'])).result.current).toBe(true)
  })

  it('counts on the badge only the reviews that came in unread; the old ones stay in To reply', async () => {
    answers[LIST] = list([
      review('new'),
      review('old', { read: true, createdAt: '2021-03-01T10:00:00Z' }),
    ])
    await act(() => loadReviews('casa-vostra'))
    expect(reviewsOf('casa-vostra').map((r) => [r.googleId, r.readOnArrival ?? false])).toEqual([
      ['new', false],
      ['old', true],
    ])
    // Both are open to reply to; only the new one can be unread, so Mark all as read marks it alone.
    expect(openKeys('casa-vostra', {})).toEqual(['r:new'])
    expect(unread(['casa-vostra'], {}, {})).toBe(1)
    expect(unread(['casa-vostra'], {}, { 'casa-vostra': new Set(['r:new']) })).toBe(0)
  })

  it('says the reviews did not load, never that the brand has no location', async () => {
    answers[LIST] = { status: 503, body: { code: 'DOWN', message: 'the core is down' } }
    page()
    expect(
      await screen.findByText('The reviews did not load. Try again in a minute.'),
    ).toBeInTheDocument()
    expect(screen.queryByText('Connect Google Business Profile')).not.toBeInTheDocument()
  })

  it('names each review’s outlet where the brand reads several, and none where it reads one', async () => {
    const outlets = ['Casa Vostra - Jem', 'Casa Vostra - Raffles City']
    answers[LIST] = [
      list(
        [
          review('r1', { location: 'Casa Vostra - Jem' }),
          review('r2', { location: 'Casa Vostra - Raffles City', text: 'Lovely tiramisu.' }),
        ],
        true,
        outlets,
      ),
      list([review('t1', { location: 'Temper Bar' })], true, ['Temper Bar']),
    ]
    await loadReviews('casa-vostra')
    await loadReviews('temper')
    expect(reviewsOf('casa-vostra').map((r) => [r.googleId, r.outlet])).toEqual([
      ['r1', 'Casa Vostra - Jem'],
      ['r2', 'Casa Vostra - Raffles City'],
    ])
    expect(reviewsOf('temper').map((r) => r.outlet)).toEqual([undefined])
    answers[LIST] = list(
      [
        review('r1', { location: 'Casa Vostra - Jem' }),
        review('r2', { location: 'Casa Vostra - Raffles City', text: 'Lovely tiramisu.' }),
      ],
      true,
      outlets,
    )
    page()
    expect(await screen.findAllByText(/Casa Vostra - Raffles City ·/)).not.toHaveLength(0)
    expect(screen.getAllByText(/Casa Vostra - Jem ·/)).not.toHaveLength(0)
  })

  it('keeps apart one Google review that two brands linked to one location both hold', async () => {
    answers[LIST] = [list([review('r1')]), list([review('r1')])]
    await loadReviews('casa-vostra')
    await loadReviews('temper')
    expect(allReviews(['casa-vostra', 'temper']).map((r) => [r.id, r.googleId])).toEqual([
      ['casa-vostra:r1', 'r1'],
      ['temper:r1', 'r1'],
    ])
  })

  it('says a linked brand with no reviews yet is waiting for Google, not broken', async () => {
    answers[LIST] = list([])
    page()
    expect(
      await screen.findByText('New Google reviews show here within 15 minutes.'),
    ).toBeInTheDocument()
    expect(screen.queryByText('Connect Google Business Profile')).not.toBeInTheDocument()
  })

  it('shows no tag in the open review’s head for a template’s draft, nor after Regenerate, with no voice line', async () => {
    answers[LIST] = list([
      review('r1', { draft: { text: 'Thank you, Wei.', n: 1, template: 'Serious complaint' } }),
    ])
    answers['POST https://core.test/brands/casa-vostra/reviews/r1/draft'] = {
      body: { text: 'Grazie, Wei.', n: 2, template: null },
    }
    page()
    const pane = await screen.findByRole('article')
    expect(within(pane).getByRole('textbox')).toHaveValue('Thank you, Wei.')
    expect(within(pane).queryByText(/Serious complaint|Draft ready/)).not.toBeInTheDocument()
    fireEvent.click(within(pane).getByRole('button', { name: /Regenerate/ }))
    await waitFor(() => expect(within(pane).getByRole('textbox')).toHaveValue('Grazie, Wei.'))
    expect(within(pane).queryByText(/Serious complaint|Draft ready/)).not.toBeInTheDocument()
    // No voice line beside Regenerate: the owner took it out.
    expect(within(pane).queryByText(/’s voice$/)).not.toBeInTheDocument()
  })

  it('shows the reviewer’s photo, and their initials when there is none or it does not load', async () => {
    const photo = 'https://lh3.googleusercontent.com/a/wei=s120-c-rp-mo-br100'
    answers[LIST] = list([
      review('r1', { photo }),
      review('r2', { author: 'Daniel Koh', photo: null }),
      review('r3', { author: 'Priya Nair', photo: 'https://evil.example/a.png' }),
      review('r4', { author: 'Hafiz Rahman', photo: 'https://lh3.googleusercontent.com/a/gone' }),
    ])
    const { container } = page()
    const pane = await screen.findByRole('article')
    const imgs = () => [...container.querySelectorAll('img')].map((i) => i.getAttribute('src'))
    // The row and the open review each show Wei Ling's photo, sent no referrer.
    await waitFor(() => expect(imgs().filter((s) => s === photo)).toHaveLength(2))
    expect(pane.querySelector('img')).toHaveAttribute('referrerpolicy', 'no-referrer')
    expect(imgs()).not.toContain('https://evil.example/a.png')
    // No photo, or one not on Google's image host: initials.
    expect(screen.getByText('DK')).toBeInTheDocument()
    expect(screen.getByText('PN')).toBeInTheDocument()
    // A photo that does not load gives way to the initials.
    const gone = container.querySelector('img[src="https://lh3.googleusercontent.com/a/gone"]')!
    expect(screen.queryByText('HR')).not.toBeInTheDocument()
    fireEvent.error(gone)
    expect(screen.getByText('HR')).toBeInTheDocument()
    expect(imgs()).not.toContain('https://lh3.googleusercontent.com/a/gone')
  })

  it('links the open review to Google beside the name, in a new tab, and shows no link when none is known', async () => {
    const href = 'https://search.google.com/local/reviews?placeid=ChIJcasa'
    answers[LIST] = list([
      review('r1', { link: href }),
      review('r2', {
        author: 'Daniel Koh',
        createdAt: new Date(Date.now() - 5 * 60 * 60_000).toISOString(),
        link: null,
      }),
      review('r3', {
        author: 'Priya Nair',
        createdAt: new Date(Date.now() - 6 * 60 * 60_000).toISOString(),
        link: 'https://evil.example/',
      }),
    ])
    page()
    const pane = await screen.findByRole('article')
    const open = within(pane).getByRole('link', { name: 'Open on Google (opens in a new tab)' })
    expect(open).toHaveAttribute('href', href)
    expect(open).toHaveAttribute('target', '_blank')
    expect(open).toHaveAttribute('rel', 'noopener noreferrer')
    // Google's own G, in its four colours.
    const g = open.querySelector('svg[data-logo="google-g"]')!
    expect([...g.querySelectorAll('path')].map((p) => p.getAttribute('fill')).sort()).toEqual([
      '#34A853',
      '#4285F4',
      '#EA4335',
      '#FBBC05',
    ])
    // Beside the reviewer's name, on its line.
    expect(open.parentElement).toHaveTextContent(/^Wei Ling Ong$/)
    // Only the open review links: the list's rows do not.
    expect(
      screen.getAllByRole('link', { name: 'Open on Google (opens in a new tab)' }),
    ).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', { name: /Daniel Koh/ }))
    await waitFor(() => expect(screen.getByRole('article')).toHaveAccessibleName(/^Daniel Koh/))
    expect(
      screen.queryByRole('link', { name: 'Open on Google (opens in a new tab)' }),
    ).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Priya Nair/ }))
    await waitFor(() => expect(screen.getByRole('article')).toHaveAccessibleName(/^Priya Nair/))
    expect(
      screen.queryByRole('link', { name: 'Open on Google (opens in a new tab)' }),
    ).not.toBeInTheDocument()
  })
  describe('a click on the review', () => {
    const href = 'https://search.google.com/local/reviews?placeid=ChIJcasa'
    const spyOpen = () => vi.spyOn(window, 'open').mockImplementation(() => null)
    let opened: ReturnType<typeof spyOpen>
    /** The review open, its words, and fake timers from here on. */
    async function opening() {
      answers[LIST] = list([
        review('r1', { link: href, draft: { text: 'Sorry, Wei.', n: 1 } }),
        review('r2', {
          author: 'Daniel Koh',
          createdAt: new Date(Date.now() - 5 * 60 * 60_000).toISOString(),
          link: null,
        }),
      ])
      window.getSelection()!.removeAllRanges()
      opened = spyOpen()
      page()
      const pane = await screen.findByRole('article')
      vi.useFakeTimers()
      return { pane, words: within(pane).getByText('Cold pasta on a Friday.') }
    }
    const wait = () => act(() => void vi.advanceTimersByTime(OPEN_DELAY_MS))
    afterEach(() => {
      vi.useRealTimers()
      opened.mockRestore()
    })

    it('a single click with a mouse opens Google in a new tab after a short wait', async () => {
      const { pane, words } = await opening()
      fireEvent.pointerDown(words, { pointerType: 'mouse' })
      fireEvent.click(words, { detail: 1 })
      expect(opened).not.toHaveBeenCalled()
      wait()
      expect(opened).toHaveBeenCalledWith(href, '_blank', 'noopener,noreferrer')
      fireEvent.click(within(pane).getByText('Wei Ling Ong'), { detail: 1 })
      wait()
      expect(opened).toHaveBeenCalledTimes(2)
      expect(words.closest('.cursor-pointer')).not.toBe(null)
    })

    it('a double or a triple click, which selects words, opens nothing', async () => {
      const { words } = await opening()
      fireEvent.click(words, { detail: 1 })
      fireEvent.click(words, { detail: 2 })
      wait()
      fireEvent.click(words, { detail: 1 })
      fireEvent.click(words, { detail: 2 })
      fireEvent.click(words, { detail: 3 })
      wait()
      expect(opened).not.toHaveBeenCalled()
    })

    it('a click that ends a selection, or a selection made while it waits, opens nothing', async () => {
      const { words } = await opening()
      const range = document.createRange()
      range.selectNodeContents(words)
      window.getSelection()!.addRange(range)
      fireEvent.click(words, { detail: 1 })
      wait()
      window.getSelection()!.removeAllRanges()
      fireEvent.click(words, { detail: 1 })
      window.getSelection()!.addRange(range)
      wait()
      window.getSelection()!.removeAllRanges()
      expect(opened).not.toHaveBeenCalled()
    })

    it('a tap opens nothing: on touch only Google’s logo is the link', async () => {
      const { words } = await opening()
      fireEvent.pointerDown(words, { pointerType: 'touch' })
      fireEvent.click(words, { detail: 1 })
      wait()
      expect(opened).not.toHaveBeenCalled()
    })

    it('a middle click, or a click with Ctrl, Cmd or Shift, opens it at once, as a link', async () => {
      const { words } = await opening()
      fireEvent.pointerDown(words, { pointerType: 'mouse' })
      fireEvent(words, new MouseEvent('auxclick', { bubbles: true, cancelable: true, button: 1 }))
      expect(opened).toHaveBeenCalledTimes(1)
      fireEvent.click(words, { detail: 1, ctrlKey: true })
      fireEvent.click(words, { detail: 1, metaKey: true })
      fireEvent.click(words, { detail: 1, shiftKey: true })
      expect(opened).toHaveBeenCalledTimes(4)
      wait()
      expect(opened).toHaveBeenCalledTimes(4)
    })

    it('opens nothing from the reply box, a button or the logo, nor for a review with no link', async () => {
      const { pane, words } = await opening()
      fireEvent.click(within(pane).getByRole('textbox'), { detail: 1 })
      fireEvent.click(within(pane).getByRole('button', { name: /Regenerate/ }), { detail: 1 })
      // The logo is a link of its own: its click is the browser's, not a second open.
      const logo = within(pane).getByRole('link', { name: 'Open on Google (opens in a new tab)' })
      logo.addEventListener('click', (e) => e.preventDefault())
      fireEvent.click(logo, { detail: 1 })
      wait()
      expect(opened).not.toHaveBeenCalled()
      // A click waiting when another review opens opens nothing.
      fireEvent.click(words, { detail: 1 })
      fireEvent.click(screen.getByRole('button', { name: /Daniel Koh/ }))
      wait()
      expect(screen.getByRole('article')).toHaveAccessibleName(/^Daniel Koh/)
      expect(opened).not.toHaveBeenCalled()
      const other = within(screen.getByRole('article')).getByText('Cold pasta on a Friday.')
      expect(other.closest('.cursor-pointer')).toBe(null)
      fireEvent.click(other, { detail: 1 })
      fireEvent(other, new MouseEvent('auxclick', { bubbles: true, button: 1 }))
      wait()
      expect(opened).not.toHaveBeenCalled()
    })
  })

  it('on All brands, puts Google’s logo beside the reviewer’s name, not the brand’s', async () => {
    const href = 'https://search.google.com/local/reviews?placeid=ChIJcasa'
    answers[LIST] = [list([review('r1', { link: href })]), list([]), list([])]
    act(() => setAllBrands(true))
    try {
      page()
      const pane = await screen.findByRole('article')
      const logo = await within(pane).findByRole('link', {
        name: 'Open on Google (opens in a new tab)',
      })
      expect(logo.previousElementSibling).toHaveTextContent(/^Wei Ling Ong$/)
    } finally {
      act(() => setAllBrands(false))
    }
  })

  it('posts a reply through the server and shows it as Google has it', async () => {
    answers[LIST] = list([review('r1', { draft: { text: 'Wei Ling, we are sorry.', n: 1 } })])
    answers['POST https://core.test/brands/casa-vostra/reviews/r1/reply'] = {
      body: {
        status: 'sent',
        reply: { text: 'Wei Ling, we are sorry.', at: null, state: 'PENDING' },
      },
    }
    page()
    const pane = await screen.findByRole('article')
    expect(within(pane).getByRole('textbox')).toHaveValue('Wei Ling, we are sorry.')
    fireEvent.click(within(pane).getByRole('button', { name: 'Post reply' }))
    expect(await within(pane).findByText('Posted on Google')).toBeInTheDocument()
    expect(sent.at(-1)).toEqual({
      method: 'POST',
      url: 'https://core.test/brands/casa-vostra/reviews/r1/reply',
      body: { text: 'Wei Ling, we are sorry.' },
    })
  })

  it('a reply Google refuses shows the reason and Retry, and Retry posts it', async () => {
    answers[LIST] = list([review('r1', { draft: { text: 'Sorry.', n: 1 } })])
    answers['POST https://core.test/brands/casa-vostra/reviews/r1/reply'] = [
      {
        status: 502,
        body: { code: 'GOOGLE_REFUSED', message: 'Google refused access to this profile' },
      },
      { body: { status: 'sent', reply: { text: 'Sorry.', at: null, state: 'PENDING' } } },
    ]
    page()
    const pane = await screen.findByRole('article')
    fireEvent.click(within(pane).getByRole('button', { name: 'Post reply' }))
    expect(await within(pane).findByRole('alert')).toHaveTextContent(
      'Google refused access to this profile.',
    )
    fireEvent.click(within(pane).getByRole('button', { name: 'Retry' }))
    expect(await within(pane).findByText('Posted on Google')).toBeInTheDocument()
  })

  it('shows the reason a reply failed before this visit, with its words kept', async () => {
    answers[LIST] = list([
      review('r1', { job: { status: 'failed', reason: 'GOOGLE_LIMITED', text: 'Thanks!' } }),
    ])
    page()
    const pane = await screen.findByRole('article')
    expect(within(pane).getByRole('textbox')).toHaveValue('Thanks!')
    expect(within(pane).getByRole('alert')).toHaveTextContent('Google was busy.')
    expect(within(pane).getByRole('button', { name: 'Retry' })).toBeInTheDocument()
  })

  it('asks the server for a draft by itself when a review with none opens, once, also under StrictMode', async () => {
    answers[LIST] = list([
      review('r1'),
      review('r2', {
        author: 'Daniel Koh',
        createdAt: new Date(Date.now() - 9 * 60 * 60_000).toISOString(),
      }),
    ])
    const slow = later()
    answers[DRAFT('r1')] = { body: { text: 'Wei Ling, grazie.', n: 1 }, wait: slow.wait }
    answers[DRAFT('r2')] = { body: { text: 'Daniel, grazie.', n: 1 } }
    render(
      <React.StrictMode>
        <BrandProvider>
          <InboxPage view="reviews" />
        </BrandProvider>
      </React.StrictMode>,
    )
    const pane = await screen.findByRole('article')
    // No button to press: the status says the draft is on its way.
    expect(within(pane).queryByRole('button', { name: 'Draft reply' })).not.toBeInTheDocument()
    expect(await within(pane).findByText('Writing a draft')).toBeInTheDocument()
    await act(async () => slow.go())
    await waitFor(() => expect(within(pane).getByRole('textbox')).toHaveValue('Wei Ling, grazie.'))
    expect(within(pane).queryByText('Writing a draft')).not.toBeInTheDocument()
    expect(drafts('r1')).toBe(1)
    // Another review, then back: each asked once in this visit.
    fireEvent.click(screen.getByRole('button', { name: /Daniel Koh/ }))
    await waitFor(() =>
      expect(within(screen.getByRole('article')).getByRole('textbox')).toHaveValue(
        'Daniel, grazie.',
      ),
    )
    fireEvent.click(screen.getByRole('button', { name: /Wei Ling Ong/ }))
    expect(within(screen.getByRole('article')).getByRole('textbox')).toHaveValue(
      'Wei Ling, grazie.',
    )
    expect([drafts('r1'), drafts('r2')]).toEqual([1, 1])
  })

  it('never puts a draft that came by itself over what the person started to type', async () => {
    answers[LIST] = list([review('r1')])
    const slow = later()
    answers[DRAFT('r1')] = { body: { text: 'Wei Ling, grazie.', n: 1 }, wait: slow.wait }
    page()
    const pane = await screen.findByRole('article')
    await within(pane).findByText('Writing a draft')
    // The box stays open meanwhile; typing stops the wait.
    fireEvent.change(within(pane).getByRole('textbox'), { target: { value: 'Sorry, Wei.' } })
    expect(within(pane).queryByText('Writing a draft')).not.toBeInTheDocument()
    await act(async () => slow.go())
    await waitFor(() =>
      expect(within(pane).getByRole('button', { name: /Regenerate/ })).toBeEnabled(),
    )
    expect(within(pane).getByRole('textbox')).toHaveValue('Sorry, Wei.')
    expect(drafts('r1')).toBe(1)
  })

  it('asks for no draft when the team typed first, nor for a posted review', async () => {
    editDraft('casa-vostra:r1', 'Our own words.')
    answers[LIST] = list([
      review('r1'),
      review('r2', {
        author: 'Daniel Koh',
        reply: { text: 'Thanks.', at: new Date().toISOString(), state: 'APPROVED' },
      }),
    ])
    page()
    const pane = await screen.findByRole('article')
    expect(within(pane).getByRole('textbox')).toHaveValue('Our own words.')
    fireEvent.click(screen.getByRole('button', { name: /^Posted/ }))
    fireEvent.click(
      await within(screen.getByRole('list', { name: 'Inbox' })).findByRole('button', {
        name: /Daniel Koh/,
      }),
    )
    expect(
      await within(screen.getByRole('article')).findByText('Posted on Google'),
    ).toBeInTheDocument()
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20))
    })
    expect([drafts('r1'), drafts('r2')]).toEqual([0, 0])
  })

  it('asks for no draft for a review whose reply failed, is on its way, or went', async () => {
    const job = (status: string, author: string, hours: number) =>
      review(status, {
        author,
        createdAt: new Date(Date.now() - hours * 60 * 60_000).toISOString(),
        job: { status, reason: status === 'failed' ? 'GOOGLE_LIMITED' : null, text: 'Thanks!' },
      })
    answers[LIST] = list([
      job('failed', 'Wei Ling Ong', 1),
      job('sending', 'Daniel Koh', 2),
      job('sent', 'Priya Nair', 3),
    ])
    page()
    await screen.findByRole('article')
    const rows = within(screen.getByRole('list', { name: 'Inbox' }))
    for (const name of [/Daniel Koh/, /Priya Nair/, /Wei Ling Ong/]) {
      fireEvent.click(rows.getByRole('button', { name }))
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 10))
      })
    }
    expect(sent.filter((x) => x.url.endsWith('/draft'))).toEqual([])
  })

  it('says a refusal for every review once, then asks for no more drafts by itself', async () => {
    const said: string[] = []
    const off = onProblem((m) => said.push(m))
    answers[LIST] = list([
      review('r1'),
      review('r2', {
        author: 'Daniel Koh',
        createdAt: new Date(Date.now() - 9 * 60 * 60_000).toISOString(),
      }),
    ])
    answers[DRAFT('r1')] = {
      status: 503,
      body: {
        code: 'DRAFTS_BUDGET',
        message: 'today’s AI drafts are used up. Write the reply, or try tomorrow',
      },
    }
    page()
    await screen.findByRole('article')
    await waitFor(() => expect(said).toHaveLength(1))
    expect(said[0]).toBe('Today’s AI drafts are used up. Write the reply, or try tomorrow.')
    // The next review asks nothing, and says nothing again.
    fireEvent.click(
      within(screen.getByRole('list', { name: 'Inbox' })).getByRole('button', {
        name: /Daniel Koh/,
      }),
    )
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20))
    })
    expect([drafts('r1'), drafts('r2')]).toEqual([1, 0])
    expect(said).toHaveLength(1)
    off()
  })

  it('says nothing of a refused draft once the team typed, and Regenerate waits for the ask', async () => {
    const said: string[] = []
    const off = onProblem((m) => said.push(m))
    answers[LIST] = list([
      review('r1'),
      review('r2', {
        author: 'Daniel Koh',
        createdAt: new Date(Date.now() - 9 * 60 * 60_000).toISOString(),
        draft: { text: 'Daniel, grazie.', n: 1 },
      }),
    ])
    const refused = { status: 502, body: { code: 'DRAFTS_EMPTY', message: 'the AI gave no reply' } }
    const slow = later()
    answers[DRAFT('r1')] = { ...refused, wait: slow.wait }
    page()
    const pane = await screen.findByRole('article')
    await within(pane).findByText('Writing a draft')
    fireEvent.change(within(pane).getByRole('textbox'), { target: { value: 'Sorry, Wei.' } })
    // Regenerate waits for the ask on its way, also after the team typed.
    expect(within(pane).getByRole('button', { name: /Regenerate/ })).toBeDisabled()
    await act(async () => slow.go())
    await waitFor(() =>
      expect(within(pane).getByRole('button', { name: /Regenerate/ })).toBeEnabled(),
    )
    expect(said).toEqual([])
    off()
  })

  it('says nothing of a refused draft for a review the person left', async () => {
    const said: string[] = []
    const off = onProblem((m) => said.push(m))
    answers[LIST] = list([
      review('r1'),
      review('r2', {
        author: 'Daniel Koh',
        createdAt: new Date(Date.now() - 9 * 60 * 60_000).toISOString(),
        draft: { text: 'Daniel, grazie.', n: 1 },
      }),
    ])
    const slow = later()
    answers[DRAFT('r1')] = {
      status: 502,
      body: { code: 'DRAFTS_EMPTY', message: 'the AI gave no reply' },
      wait: slow.wait,
    }
    page()
    await within(await screen.findByRole('article')).findByText('Writing a draft')
    fireEvent.click(
      within(screen.getByRole('list', { name: 'Inbox' })).getByRole('button', {
        name: /Daniel Koh/,
      }),
    )
    await act(async () => slow.go())
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20))
    })
    expect(said).toEqual([])
    off()
  })

  it('asks for the draft the server has, and keeps it when a list that answers late has none', async () => {
    answers[LIST] = [list([review('r1')]), list([review('r1')])]
    answers[DRAFT('r1')] = { body: { text: 'Wei Ling, grazie.', n: 1 } }
    await loadReviews('casa-vostra')
    await autoDraft(reviewsOf('casa-vostra')[0]!)
    expect(sent.at(-1)).toMatchObject({
      url: 'https://core.test/brands/casa-vostra/reviews/r1/draft',
      body: { first: true },
    })
    await loadReviews('casa-vostra')
    expect(reviewsOf('casa-vostra')[0]!.drafts).toEqual(['Wei Ling, grazie.'])
  })

  it('offers no AI draft when the server has none set up, and the team writes its own', async () => {
    server.drafts = false
    answers[LIST] = list([review('r1')])
    page()
    const pane = await screen.findByRole('article')
    expect(within(pane).queryByRole('button', { name: 'Draft reply' })).not.toBeInTheDocument()
    expect(within(pane).getByRole('textbox')).toHaveAttribute('placeholder', 'Write a reply')
    expect(within(pane).getByRole('button', { name: 'Post reply' })).toBeDisabled()
    expect(drafts('r1')).toBe(0)
    act(() => {
      fireEvent.change(within(pane).getByRole('textbox'), { target: { value: 'Thank you.' } })
    })
    expect(within(pane).getByRole('button', { name: 'Post reply' })).toBeEnabled()
    expect(within(pane).queryByRole('button', { name: 'Regenerate' })).not.toBeInTheDocument()
  })

  it('an edit opens the posted reply in the box, and Post replaces it', async () => {
    answers[LIST] = list([
      review('r1', { reply: { text: 'Thanks.', at: new Date().toISOString(), state: 'APPROVED' } }),
    ])
    answers['POST https://core.test/brands/casa-vostra/reviews/r1/reply'] = {
      body: { status: 'sent', reply: { text: 'Thanks, Wei Ling.', at: null, state: 'PENDING' } },
    }
    page()
    fireEvent.click(await screen.findByRole('button', { name: /Posted/ }))
    const pane = await screen.findByRole('article')
    fireEvent.click(within(pane).getByRole('button', { name: 'Edit the reply to Wei Ling Ong' }))
    const box = within(pane).getByRole('textbox')
    expect(box).toHaveValue('Thanks.')
    fireEvent.change(box, { target: { value: 'Thanks, Wei Ling.' } })
    fireEvent.click(within(pane).getByRole('button', { name: 'Post reply' }))
    await waitFor(() =>
      expect(screen.getByRole('article')).toHaveTextContent('Posted on Google· Just now'),
    )
    expect(screen.getByRole('article')).toHaveTextContent('Thanks, Wei Ling.')
    expect(sent.at(-1)?.body).toEqual({ text: 'Thanks, Wei Ling.' })
  })
})
