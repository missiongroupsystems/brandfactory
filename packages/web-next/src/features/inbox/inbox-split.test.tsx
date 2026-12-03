import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { setReviewsAll } from '@/features/reviews/reviews-all'
import { resetReviews } from '@/features/reviews/reviews-store'
import { BrandProvider } from '@/features/schedule/posts-store'

import { InboxPage } from './inbox-page'
import { resetInbox } from './inbox-store'
import type { InboxView } from './inbox-view'
import { CONFIRM_MS, HOLD_MS, OUT_MS } from './motion'
import { resetSeen } from './seen-store'

vi.mock('next/navigation', () => ({
  usePathname: () => '/inbox',
  useSearchParams: () => new URLSearchParams(window.location.search),
  useRouter: () => ({ push: vi.fn() }),
}))

// A desktop: the list and the open item side by side. `calm` is the person's reduced motion.
let calm = false
window.matchMedia = ((query: string) =>
  ({
    matches: calm && query.includes('prefers-reduced-motion'),
    addEventListener() {},
    removeEventListener() {},
  }) as unknown as MediaQueryList) as typeof window.matchMedia

beforeEach(() => {
  calm = false
  resetInbox()
  resetReviews()
  resetSeen()
  setReviewsAll(false)
  window.history.replaceState(null, '', '/inbox')
  vi.useFakeTimers()
})
afterEach(() => vi.useRealTimers())

const page = (view?: InboxView) =>
  render(
    <BrandProvider>
      <InboxPage view={view} />
    </BrandProvider>,
  )

/** The red badge on the header's Inbox, as a screen reader hears it. */
const nav = () => within(screen.getByRole('navigation', { name: 'Main' }))
const inboxLink = () => nav().getByRole('link', { name: /^Inbox/ })
const list = () => within(screen.getByRole('list', { name: 'Inbox' }))
const rows = () => list().getAllByRole('button')
const tab = (name: RegExp) => screen.getByRole('tab', { name })
const wait = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms)
  })
/** The whole reply flow: the check, its hold, and the row's leave. */
const FLOW = CONFIRM_MS + HOLD_MS + OUT_MS + 50

function allBrands() {
  fireEvent.click(screen.getByRole('button', { name: /Switch brand/ }))
  fireEvent.click(screen.getByRole('menuitemradio', { name: 'All brands' }))
}

describe('the nav', () => {
  it('has one Inbox and no Reviews, with one red badge for messages and reviews', () => {
    page()
    expect(nav().queryByRole('link', { name: /Reviews/ })).toBeNull()
    // Casa Vostra: eight messages and five reviews to reply to.
    expect(inboxLink()).toHaveAccessibleName('Inbox, 13 unread')
    expect(within(inboxLink()).getByText('13')).toHaveClass('bg-fail')
  })

  it('tells a screen reader what is left to reply to', () => {
    page()
    expect(screen.getByText('13 to reply to')).toHaveAttribute('aria-live', 'polite')
  })

  it('follows the brand switcher: one brand, or the sum on All brands', () => {
    page()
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
    page()
    fireEvent.click(screen.getByRole('button', { name: 'Mark all as read' }))
    expect(inboxLink()).toHaveAccessibleName('Inbox')
    expect(screen.getByRole('button', { name: 'Mark all as read' })).toBeDisabled()
    // Nothing was answered: the reviews still wait for a reply.
    expect(tab(/Reviews/)).toHaveTextContent('Reviews5')
    expect(screen.getByRole('button', { name: /^To reply/ })).toHaveTextContent('To reply5')
    // Another brand keeps its own badge.
    fireEvent.click(screen.getByRole('button', { name: /Switch brand/ }))
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Temper' }))
    expect(inboxLink()).toHaveAccessibleName('Inbox, 12 unread')
  })

  it('on All brands clears every brand', () => {
    page()
    allBrands()
    fireEvent.click(screen.getByRole('button', { name: 'Mark all as read' }))
    expect(inboxLink()).toHaveAccessibleName('Inbox')
    fireEvent.click(screen.getByRole('button', { name: /Switch brand/ }))
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Carlitos' }))
    expect(inboxLink()).toHaveAccessibleName('Inbox')
  })
})

describe('the picker', () => {
  it('opens on Reviews, the first, and keeps the address of each side', () => {
    page()
    const tabs = screen.getAllByRole('tab')
    expect(tabs.map((t) => t.textContent)).toEqual(['Reviews5', 'DMs8'])
    expect(tab(/Reviews/)).toHaveAttribute('aria-selected', 'true')
    expect(rows()[0]).toHaveTextContent(/Wei Ling Ong/)
    fireEvent.click(tab(/DMs/))
    expect(window.location.search).toBe('?view=dms')
    expect(tab(/DMs/)).toHaveAttribute('aria-selected', 'true')
    fireEvent.click(tab(/Reviews/))
    expect(window.location.pathname + window.location.search).toBe('/inbox')
  })

  it('counts the same messages on the picker and on the All chip', () => {
    page('messages')
    expect(tab(/DMs/)).toHaveTextContent('DMs8')
    expect(screen.getByRole('button', { name: /^All/ })).toHaveTextContent('All8')
  })

  it('filters the DMs by source, and the chip stays picked', () => {
    page('messages')
    const chips = within(screen.getByRole('group', { name: 'Filter' }))
    fireEvent.click(chips.getByRole('button', { name: /TikTok/ }))
    expect(chips.getByRole('button', { name: /TikTok/ })).toHaveAttribute('aria-pressed', 'true')
    expect(rows().length).toBeGreaterThan(0)
    expect(rows().every((r) => within(r).queryByRole('img', { name: /stars/ }) === null)).toBe(true)
  })
})

describe('the reviews', () => {
  it('has one filter row: To reply, Posted and a star menu, with no rating line', () => {
    page()
    expect(screen.queryByRole('img', { name: '3.6 out of 5 stars' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /^Posted/ }))
    expect(list().getByText('Sarah Lim')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Filter' }))
    fireEvent.click(screen.getByRole('menuitemradio', { name: '1–3 stars' }))
    expect(screen.getByRole('button', { name: 'Filter: 1–3 stars' })).toBeInTheDocument()
    expect(list().queryByText('Sarah Lim')).toBeNull()
  })

  it('shows no draft mark and no source mark on a review row', () => {
    page()
    for (const r of rows()) {
      expect(r.textContent).not.toMatch(/✦/)
      expect(within(r).queryByText('G')).toBeNull()
    }
  })

  it('posts a reply: the green check, a hold, then the next review opens', async () => {
    page()
    const pane = () => within(screen.getByRole('article'))
    fireEvent.click(pane().getByRole('button', { name: 'Draft reply' }))
    wait(1000)
    fireEvent.click(pane().getByRole('button', { name: 'Post reply' }))
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10)
    })
    // The box has become the posted panel, headed by the check; the review is still here.
    expect(pane().getByRole('status')).toHaveTextContent(/Posted on Google/)
    expect(list().getByText('Wei Ling Ong')).toBeInTheDocument()
    wait(FLOW)
    expect(list().queryByText('Wei Ling Ong')).toBeNull()
    expect(screen.getByRole('article')).toHaveAccessibleName(/^Daniel Koh/)
    expect(inboxLink()).toHaveAccessibleName('Inbox, 12 unread')
  })

  it('drops a posted review from To reply when the person moved on before Google answered', async () => {
    page()
    const pane = () => within(screen.getByRole('article'))
    fireEvent.click(pane().getByRole('button', { name: 'Draft reply' }))
    wait(1000)
    fireEvent.click(pane().getByRole('button', { name: 'Post reply' }))
    // Another review, while the post is still on its way.
    fireEvent.click(list().getByRole('button', { name: /Daniel Koh/ }))
    await act(async () => {
      await vi.advanceTimersByTimeAsync(FLOW)
    })
    expect(list().queryByText('Wei Ling Ong')).toBeNull()
  })
})

describe('a DM', () => {
  it('sends a reply: "Sent", a hold, then the row leaves and the next message opens', () => {
    page('messages')
    fireEvent.change(screen.getByRole('textbox', { name: /Reply to Rachel Tan/ }), {
      target: { value: 'Sorry, Rachel.' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Send' }))
    expect(screen.getByRole('status')).toHaveTextContent(/Sent on Instagram\s*· Just now/)
    expect(screen.getByRole('status')).toHaveTextContent('Sorry, Rachel.')
    wait(CONFIRM_MS + HOLD_MS - 100)
    // Still held: the person sees it went.
    expect(list().getByText('Rachel Tan')).toBeInTheDocument()
    wait(OUT_MS + 150)
    expect(list().queryByText('Rachel Tan')).toBeNull()
    expect(inboxLink()).toHaveAccessibleName('Inbox, 12 unread')
  })

  it('puts the complaints first, each marked as one', () => {
    page('messages')
    const names = rows().map((r) => r.textContent ?? '')
    // Rachel (25 minutes) and Aisha (2 hours) complained: both lead, then the newest.
    expect(names[0]).toMatch(/Rachel Tan/)
    expect(names[1]).toMatch(/Aisha Rahman/)
    expect(names[2]).toMatch(/Jonathan Koh/)
    expect(within(rows()[1]!).getByLabelText('Complaint')).toBeInTheDocument()
    expect(within(rows()[2]!).queryByLabelText(/Complaint/)).toBeNull()
  })

  it('lands at once when the person opens another message mid-flow', () => {
    page('messages')
    fireEvent.change(screen.getByRole('textbox', { name: /Reply to Rachel Tan/ }), {
      target: { value: 'Sorry, Rachel.' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Send' }))
    fireEvent.click(list().getByRole('button', { name: /Jonathan Koh/ }))
    // The reply went: the row is gone, with no timer left to fire.
    expect(list().queryByText('Rachel Tan')).toBeNull()
    expect(inboxLink()).toHaveAccessibleName('Inbox, 12 unread')
    // No step of the old sequence fires later and moves the person away.
    wait(FLOW)
    expect(screen.getByRole('article')).toHaveTextContent(/Jonathan Koh/)
  })

  it('locks the reply directions while the sent reply shows', () => {
    page('messages')
    fireEvent.change(screen.getByRole('textbox', { name: /Reply to Rachel Tan/ }), {
      target: { value: 'Sorry, Rachel.' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Send' }))
    for (const b of within(screen.getByRole('group', { name: 'Reply' })).getAllByRole('button')) {
      expect(b).toBeDisabled()
    }
  })

  it('sends the reply at once when the tab is closed mid-flow', () => {
    page('messages')
    fireEvent.change(screen.getByRole('textbox', { name: /Reply to Rachel Tan/ }), {
      target: { value: 'Sorry, Rachel.' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Send' }))
    act(() => {
      window.dispatchEvent(new Event('pagehide'))
    })
    expect(list().queryByText('Rachel Tan')).toBeNull()
    expect(inboxLink()).toHaveAccessibleName('Inbox, 12 unread')
  })

  it('with reduced motion, shows the check, then changes at once', () => {
    calm = true
    page('messages')
    fireEvent.change(screen.getByRole('textbox', { name: /Reply to Rachel Tan/ }), {
      target: { value: 'Sorry, Rachel.' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Send' }))
    expect(screen.getByRole('status')).toHaveTextContent(/Sent on Instagram/)
    wait(CONFIRM_MS + HOLD_MS + 10)
    expect(list().queryByText('Rachel Tan')).toBeNull()
  })
})

describe('All brands', () => {
  it('holds every brand’s reviews, each with its brand, and no brand summary', () => {
    page()
    allBrands()
    expect(tab(/Reviews/)).toHaveTextContent('Reviews15')
    expect(list().getAllByText('Carlitos').length).toBeGreaterThan(0)
    expect(screen.queryByText(/^\d+ to reply$/)).toBeNull()
  })
})
