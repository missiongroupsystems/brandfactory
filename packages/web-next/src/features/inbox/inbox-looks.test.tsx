import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { setReviewsAll } from '@/features/reviews/reviews-all'
import { resetReviews } from '@/features/reviews/reviews-store'
import { BrandProvider } from '@/features/schedule/posts-store'

import { InboxPage } from './inbox-page'
import { resetInbox } from './inbox-store'
import { resetInboxView, type InboxView, type Look } from './inbox-view'
import { resetSeen } from './seen-store'

vi.mock('next/navigation', () => ({
  usePathname: () => '/inbox',
  useSearchParams: () => new URLSearchParams(window.location.search),
  useRouter: () => ({ push: vi.fn() }),
}))

// A desktop: the list and the open item side by side.
if (!window.matchMedia) {
  window.matchMedia = () =>
    ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
    }) as unknown as MediaQueryList
}

beforeEach(() => {
  resetInbox()
  resetReviews()
  resetSeen()
  resetInboxView()
  setReviewsAll(false)
  window.history.replaceState(null, '', '/inbox')
  vi.useFakeTimers()
})
afterEach(() => vi.useRealTimers())

const page = (look: Look, view: InboxView = 'messages') =>
  render(
    <BrandProvider>
      <InboxPage look={look} view={view} />
    </BrandProvider>,
  )

/** The red badge on the header's Inbox, as a screen reader hears it. */
const nav = () => within(screen.getByRole('navigation', { name: 'Main' }))
const inboxLink = () => nav().getByRole('link', { name: /^Inbox/ })
const list = () => within(screen.getByRole('list', { name: 'Inbox' }))
const rows = () => list().getAllByRole('button')

function allBrands() {
  fireEvent.click(screen.getByRole('button', { name: /Switch brand/ }))
  fireEvent.click(screen.getByRole('menuitemradio', { name: 'All brands' }))
}

describe('the nav', () => {
  it('has one Inbox and no Reviews, with one red badge for messages and reviews', () => {
    page('a')
    expect(nav().queryByRole('link', { name: /Reviews/ })).toBeNull()
    // Casa Vostra: eight messages and five reviews to reply to.
    expect(inboxLink()).toHaveAccessibleName('Inbox, 13 unread')
    expect(within(inboxLink()).getByText('13')).toHaveClass('bg-fail')
  })

  it('tells a screen reader what is left to reply to', () => {
    page('b')
    expect(screen.getByText('13 to reply to')).toHaveAttribute('aria-live', 'polite')
  })

  it('follows the brand switcher: one brand, or the sum on All brands', () => {
    page('a')
    allBrands()
    expect(inboxLink()).toHaveAccessibleName('Inbox, 37 unread')
    fireEvent.click(screen.getByRole('button', { name: /Switch brand/ }))
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Temper' }))
    // Temper: its own seven messages and five reviews.
    expect(inboxLink()).toHaveAccessibleName('Inbox, 12 unread')
  })
})

describe('Mark all as read', () => {
  it('clears the badge for the brand, posts nothing, and keeps every review in To reply', () => {
    page('a', 'reviews')
    fireEvent.click(screen.getByRole('button', { name: 'Mark all as read' }))
    expect(inboxLink()).toHaveAccessibleName('Inbox')
    expect(screen.getByRole('button', { name: 'Mark all as read' })).toBeDisabled()
    // Nothing was answered: the reviews still wait for a reply.
    expect(screen.getByRole('tab', { name: /Reviews/ })).toHaveTextContent('Reviews5')
    expect(screen.getByRole('button', { name: /^To reply/ })).toHaveTextContent('To reply5')
    // Another brand keeps its own badge.
    fireEvent.click(screen.getByRole('button', { name: /Switch brand/ }))
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Temper' }))
    expect(inboxLink()).toHaveAccessibleName('Inbox, 12 unread')
  })

  it('on All brands clears every brand', () => {
    page('b')
    allBrands()
    fireEvent.click(screen.getByRole('button', { name: 'Mark all as read' }))
    expect(inboxLink()).toHaveAccessibleName('Inbox')
    fireEvent.click(screen.getByRole('button', { name: /Switch brand/ }))
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Carlitos' }))
    expect(inboxLink()).toHaveAccessibleName('Inbox')
  })
})

describe('look A', () => {
  it('switches between the messages and the reviews, each with its count, and keeps the address', () => {
    page('a')
    const messages = screen.getByRole('tab', { name: /Messages/ })
    expect(messages).toHaveAttribute('aria-selected', 'true')
    expect(messages).toHaveTextContent('Messages8')
    fireEvent.click(screen.getByRole('tab', { name: /Reviews/ }))
    expect(window.location.search).toBe('?view=reviews')
    expect(screen.getByRole('list', { name: 'Reviews' })).toBeInTheDocument()
    // The rating summary and the star filter come with the reviews.
    expect(screen.getByRole('img', { name: '3.6 out of 5 stars' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '1–3 stars only' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('tab', { name: /Messages/ }))
    expect(window.location.search).toBe('')
  })

  it('shows every brand’s messages on All brands, each marked with its brand', () => {
    page('a')
    allBrands()
    expect(screen.getByRole('tab', { name: /Messages/ })).toHaveTextContent('Messages22')
    // Complaints first, across the brands; each row names its brand.
    expect(rows()[0]).toHaveTextContent(/Rachel Tan/)
    expect(within(rows()[1]!).getByText('Carlitos')).toBeInTheDocument()
    expect(within(rows()[2]!).getByText('Temper')).toBeInTheDocument()
    expect(screen.getByRole('article')).toHaveTextContent('Comment on Instagram · Casa Vostra')
  })
})

describe('look B', () => {
  it('mixes messages and reviews, newest first, each with its source', () => {
    page('b')
    const names = rows().map((r) => r.textContent ?? '')
    // Rachel (25m, Instagram) leads; Wei Ling's two-star Google review sits among the messages.
    expect(names[0]).toMatch(/^RTRachel Tan/)
    const weiLing = names.findIndex((n) => n.includes('Wei Ling Ong'))
    expect(weiLing).toBeGreaterThan(0)
    expect(names.slice(weiLing + 1).some((n) => n.includes('Daryl Chua'))).toBe(true)
    expect(within(rows()[weiLing]!).getByRole('img', { name: '2 out of 5 stars' })).toBeTruthy()
  })

  it('opens a message with its reply box and a review with its AI draft', () => {
    page('b')
    expect(screen.getByRole('group', { name: 'Reply' })).toBeInTheDocument()
    fireEvent.click(list().getByRole('button', { name: /Wei Ling Ong/ }))
    const pane = within(screen.getByRole('article'))
    fireEvent.click(pane.getByRole('button', { name: 'Draft reply' }))
    act(() => {
      vi.advanceTimersByTime(1000)
    })
    expect(
      (pane.getByRole('textbox', { name: 'Reply to Wei Ling Ong' }) as HTMLTextAreaElement).value,
    ).toMatch(/^Wei Ling, we are sorry/)
  })

  it('filters by source; Google brings the rating, the review filters and the posted reviews', () => {
    page('b')
    const show = within(screen.getByRole('group', { name: 'Filter' }))
    fireEvent.click(show.getByRole('button', { name: /TikTok/ }))
    expect(rows().every((r) => within(r).queryByText(/stars/) === null)).toBe(true)
    fireEvent.click(show.getByRole('button', { name: /Google reviews/ }))
    expect(window.location.search).toBe('?view=reviews')
    expect(screen.getByRole('img', { name: '3.6 out of 5 stars' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /^Posted/ }))
    expect(list().getByText('Sarah Lim')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '1–3 stars only' }))
    expect(list().queryByText('Sarah Lim')).toBeNull()
  })

  it('keeps the chip the person picks when they leave the reviews', () => {
    page('b', 'reviews')
    const chips = within(screen.getByRole('group', { name: 'Filter' }))
    fireEvent.click(chips.getByRole('button', { name: /TikTok/ }))
    expect(chips.getByRole('button', { name: /TikTok/ })).toHaveAttribute('aria-pressed', 'true')
    expect(rows()).toHaveLength(2)
    expect(window.location.search).not.toMatch(/view=reviews/)
  })

  it('opens on the reviews from their old address', () => {
    page('b', 'reviews')
    expect(
      within(screen.getByRole('group', { name: 'Filter' })).getByRole('button', {
        name: /Google reviews/,
      }),
    ).toHaveAttribute('aria-pressed', 'true')
    expect(rows()).toHaveLength(5)
  })

  it('sends a reply and moves on; a posted review stays in place, ticked', () => {
    page('b')
    fireEvent.change(screen.getByRole('textbox', { name: /Reply to Rachel Tan/ }), {
      target: { value: 'Sorry, Rachel.' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Send' }))
    act(() => {
      vi.advanceTimersByTime(1000)
    })
    expect(list().queryByText('Rachel Tan')).toBeNull()
    expect(inboxLink()).toHaveAccessibleName('Inbox, 12 unread')
    fireEvent.click(list().getByRole('button', { name: /Daniel Koh/ }))
    fireEvent.click(within(screen.getByRole('article')).getByRole('button', { name: 'Post reply' }))
    expect(list().getByRole('button', { name: /Daniel Koh/ })).toHaveTextContent('Posted')
    expect(inboxLink()).toHaveAccessibleName('Inbox, 11 unread')
  })

  it('on All brands holds every brand’s messages and reviews, each marked with its brand', () => {
    page('b')
    allBrands()
    expect(rows()).toHaveLength(37)
    expect(list().getAllByText('Carlitos').length).toBeGreaterThan(0)
  })
})

describe('the split', () => {
  it('counts the same messages on the picker and on the All chip', () => {
    page('d')
    expect(screen.getByRole('tab', { name: /DMs/ })).toHaveTextContent('DMs8')
    expect(screen.getByRole('button', { name: /^All/ })).toHaveTextContent('All8')
  })
})

describe('look C', () => {
  it('puts the most urgent first: complaints and reviews of two stars or fewer, then the newest', () => {
    page('c')
    const names = rows().map((r) => r.textContent ?? '')
    expect(names[0]).toMatch(/Rachel Tan/)
    expect(names[1]).toMatch(/Aisha Rahman/)
    expect(names[2]).toMatch(/Wei Ling Ong/)
    expect(names[3]).toMatch(/Jonathan Koh/)
  })

  it('filters by kind, the reviews with their own filters', () => {
    page('c')
    const show = within(screen.getByRole('group', { name: 'Filter' }))
    expect(show.getByRole('button', { name: /^DMs/ })).toHaveTextContent('DMs3')
    fireEvent.click(show.getByRole('button', { name: /^Reviews/ }))
    expect(screen.getByRole('button', { name: /^To reply/ })).toHaveTextContent('To reply5')
    expect(rows()[0]).toHaveTextContent(/Wei Ling Ong/)
  })
})
