import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { allBrands as allChosen, setAllBrands } from '@/features/all-brands/all-brands'
import { calendarPlace } from '@/features/schedule/calendar-view'
import { BrandProvider } from '@/features/schedule/posts-store'

import { InboxPage } from '@/features/inbox/inbox-page'
import { resetReviews } from './reviews-store'

vi.mock('next/navigation', () => ({
  usePathname: () => '/inbox',
  useSearchParams: () => new URLSearchParams('view=reviews'),
  useRouter: () => ({ push: vi.fn() }),
}))

/** A desktop by default; a phone for the tests that say so. */
let phone = false
window.matchMedia = ((query: string) =>
  ({
    matches: phone && query.includes('max-width'),
    media: query,
    addEventListener() {},
    removeEventListener() {},
  }) as unknown as MediaQueryList) as typeof window.matchMedia

beforeEach(() => {
  phone = false
  resetReviews()
  setAllBrands(false)
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

const page = () =>
  render(
    <BrandProvider>
      <InboxPage view="reviews" />
    </BrandProvider>,
  )

/** The open review, in the pane beside the list (on a phone, full screen). */
const pane = () => screen.getByRole('article')
const list = () => within(screen.getByRole('list', { name: 'Inbox' }))
const open = (author: string) =>
  fireEvent.click(list().getByRole('button', { name: new RegExp(author) }))

function wait(ms = 1000) {
  act(() => {
    vi.advanceTimersByTime(ms)
  })
}

/** Post reply: the store answers on the next tick. */
async function post() {
  fireEvent.click(within(pane()).getByRole('button', { name: 'Post reply' }))
  await act(async () => {
    await vi.advanceTimersByTimeAsync(10)
  })
}

/** The star filter, in the menu behind the filter button. */
function stars(label: 'All stars' | '1–3 stars') {
  fireEvent.click(screen.getByRole('button', { name: /^Filter/ }))
  fireEvent.click(screen.getByRole('menuitemradio', { name: label }))
}

function allBrands() {
  fireEvent.click(screen.getByRole('button', { name: /Switch brand/ }))
  fireEvent.click(screen.getByRole('menuitemradio', { name: 'All brands' }))
}

/** Every brand's messages (22) and reviews (15) to reply to: the badge on All brands. */
const ALL_UNREAD = 37

describe('the Inbox’s reviews', () => {
  it('lists the brand’s reviews that need a reply, worst first, and opens the first beside them', () => {
    page()
    expect(screen.getByRole('heading', { level: 1, name: 'Inbox' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: /Reviews/ })).toHaveTextContent('Reviews5')
    // Worst first: the two-star review that needs a reply, then the newest of the rest.
    const names = list()
      .getAllByText(/^(Wei Ling Ong|Daniel Koh|Hafiz Rahman|Priya Nair|James Whitfield)$/)
      .map((e) => e.textContent)
    expect(names.slice(0, 2)).toEqual(['Wei Ling Ong', 'Daniel Koh'])
    expect(pane()).toHaveAccessibleName('Wei Ling Ong, Casa Vostra')
    // Another brand's review is not on Casa Vostra's page.
    expect(screen.queryByText('Benjamin Ng')).not.toBeInTheDocument()
    // The nav's one badge counts them with the brand's eight messages.
    expect(screen.getByRole('link', { name: 'Inbox, 13 unread' })).toBeInTheDocument()
  })

  it('shows a draft by the brand’s template with no click, names the template, regenerates it, and posts the edit', async () => {
    page()
    open('Wei Ling Ong')
    const r = within(pane())
    // The draft is in the box at once: no Draft reply button, and no wait.
    expect(r.queryByRole('button', { name: 'Draft reply' })).not.toBeInTheDocument()
    expect(r.queryByText('Writing a draft')).not.toBeInTheDocument()
    const box = () =>
      r.getByRole('textbox', { name: 'Reply to Wei Ling Ong' }) as HTMLTextAreaElement
    expect(box().value).toMatch(/^Thank you for taking the time to share your detailed feedback/)
    expect(box().value).toContain('raffles@casavostra.sg')
    expect(r.getByRole('button', { name: 'Post reply' })).toBeEnabled()
    // The template it followed, quietly beside "Draft ready"; no "In … voice" line. The brand's
    // name is only in the tooltip, so the meta line stays short.
    expect(r.getByText('· Exceptionally negative review')).toBeInTheDocument()
    expect(
      r.getByTitle('Draft ready · Exceptionally negative review · Casa Vostra template'),
    ).toBeInTheDocument()
    expect(r.queryByText('In Casa Vostra’s voice')).not.toBeInTheDocument()
    fireEvent.click(r.getByRole('button', { name: /Regenerate/ }))
    wait()
    expect(box().value).toMatch(
      /^Thank you for taking the time to share your feedback with us, Wei/,
    )
    expect(r.getByText('· Poor service')).toBeInTheDocument()
    // The team's own edit follows no template: the name goes.
    fireEvent.change(box(), { target: { value: 'Wei, sorry.' } })
    expect(r.queryByText('· Poor service')).not.toBeInTheDocument()
    expect(r.queryByTitle(/Casa Vostra template/)).not.toBeInTheDocument()
    fireEvent.change(box(), { target: { value: 'Wei Ling, sorry. Come back on us.' } })
    await post()
    expect(r.getByText('Posted on Google')).toBeInTheDocument()
    // The box has become the posted panel; the box itself fades out under it.
    expect(r.getByRole('status')).toHaveTextContent('Wei Ling, sorry. Come back on us.')
    expect(screen.getByRole('tab', { name: /Reviews/ })).toHaveTextContent('Reviews4')
    // The posted reply takes the focus Post reply had.
    expect(document.activeElement).toBe(r.getByText('Posted on Google').closest('[tabindex]'))
  })

  it('writes a rating with no words from its template, and Regenerate fills it again', () => {
    page()
    open('Hafiz Rahman')
    const r = within(pane())
    const box = r.getByRole('textbox', { name: 'Reply to Hafiz Rahman' }) as HTMLTextAreaElement
    expect(box.value).toMatch(/^Thank you for visiting, Hafiz,/)
    expect(r.getByText('· Rating without review')).toBeInTheDocument()
    // The demo fills the same template again: the same words.
    fireEvent.click(r.getByRole('button', { name: /Regenerate/ }))
    wait()
    expect(r.getByRole('textbox', { name: 'Reply to Hafiz Rahman' })).toHaveValue(box.value)
    expect(r.getByRole('button', { name: 'Post reply' })).toBeEnabled()
  })

  it('leaves the focus where the person went while the AI writes', () => {
    page()
    const draft = within(pane()).getByRole('button', { name: /Regenerate/ })
    draft.focus()
    fireEvent.click(draft)
    const toggle = screen.getByRole('button', { name: 'Filter' })
    toggle.focus()
    wait()
    expect(document.activeElement).toBe(toggle)
  })

  it('opens the review the person picks in the list', () => {
    page()
    open('Daniel Koh')
    expect(pane()).toHaveAccessibleName('Daniel Koh, Casa Vostra')
    expect(list().getByRole('button', { name: /Daniel Koh/ })).toHaveAttribute(
      'aria-current',
      'true',
    )
  })

  it('shows every brand on All brands, each review marked with its brand', () => {
    page()
    allBrands()
    expect(screen.getByRole('button', { name: 'All brands. Switch brand' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: /Reviews/ })).toHaveTextContent('Reviews15')
    // No summary of the brands over the list: each row says its brand.
    expect(screen.queryByRole('list', { name: 'Brands' })).not.toBeInTheDocument()
    // The worst of all brands first: Carlitos' one-star review, its brand named on it.
    expect(pane()).toHaveAccessibleName('Benjamin Ng, Carlitos')
    expect(within(pane()).getByText('Carlitos')).toBeInTheDocument()
    expect(within(list().getAllByRole('button')[0]!).getByText('Carlitos')).toBeInTheDocument()
    // The nav says what the page says; All brands is one choice, so the calendar shows it too.
    expect(screen.getByRole('link', { name: /^Inbox, \d+ unread$/ })).toHaveAccessibleName(
      `Inbox, ${ALL_UNREAD} unread`,
    )
    expect(calendarPlace().all).toBe(true)
    expect(allChosen()).toBe(true)
  })

  it('leaves All brands for the brand picked in the switcher', () => {
    page()
    allBrands()
    fireEvent.click(screen.getByRole('button', { name: /Switch brand/ }))
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Temper' }))
    expect(screen.getByRole('button', { name: 'Brand: Temper. Switch brand' })).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Brands' })).not.toBeInTheDocument()
    expect(screen.queryByText('Benjamin Ng')).not.toBeInTheDocument()
  })

  it('keeps All brands when the person leaves the page: one choice for every page', () => {
    const { unmount } = page()
    allBrands()
    unmount()
    act(() => {
      vi.runAllTimers()
    })
    page()
    expect(screen.getByRole('button', { name: 'All brands. Switch brand' })).toBeInTheDocument()
    expect(allChosen()).toBe(true)
  })

  it('shows the critical ratings alone', () => {
    page()
    stars('1–3 stars')
    expect(screen.queryByText('Daniel Koh')).not.toBeInTheDocument()
    expect(list().getByText('Wei Ling Ong')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Filter: 1–3 stars' })).toBeInTheDocument()
  })
})

describe('the status tabs', () => {
  it('count what the rating filter leaves, and say so when nothing critical is there', () => {
    page()
    stars('1–3 stars')
    // Casa Vostra's critical reviews to reply to: Wei Ling (2 stars) and James (3 stars).
    expect(screen.getByRole('button', { name: /^To reply/ })).toHaveTextContent('To reply2')
    expect(screen.getByRole('tab', { name: /Reviews/ })).toHaveTextContent('Reviews5')
    fireEvent.click(screen.getByRole('button', { name: /Switch brand/ }))
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Temper' }))
    stars('1–3 stars')
    fireEvent.click(screen.getByRole('button', { name: /^Posted/ }))
    expect(screen.getByText('No 1–3 star reviews')).toBeInTheDocument()
    expect(screen.getByText('None has a posted reply yet.')).toBeInTheDocument()
    stars('All stars')
    expect(screen.queryByText('No 1–3 star reviews')).not.toBeInTheDocument()
  })

  it('hold a review posted from "To reply" a moment, then show it under Posted', async () => {
    page()
    open('Daniel Koh')
    await post()
    expect(within(pane()).getByText('Posted on Google')).toBeInTheDocument()
    expect(list().getByText('Daniel Koh')).toBeInTheDocument()
    wait(1600)
    expect(list().queryByText('Daniel Koh')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /^Posted/ }))
    expect(list().getByText('Sarah Lim')).toBeInTheDocument()
    expect(list().getByText('Daniel Koh')).toBeInTheDocument()
  })
})

describe('on a phone', () => {
  it('shows the list first, opens a review full screen, and goes back to the list', () => {
    phone = true
    page()
    expect(screen.queryByRole('article')).not.toBeInTheDocument()
    const row = list().getByRole('button', { name: /Daniel Koh/ })
    row.focus()
    fireEvent.click(row)
    expect(pane()).toHaveAccessibleName('Daniel Koh, Casa Vostra')
    // The full screen takes the focus, and the page under it is inert.
    const back = screen.getByRole('button', { name: 'Inbox' })
    expect(document.activeElement).toBe(back)
    expect(row.closest('[inert]')).not.toBeNull()
    fireEvent.click(back)
    expect(screen.queryByRole('article')).not.toBeInTheDocument()
    expect(row.closest('[inert]')).toBeNull()
    expect(document.activeElement).toBe(row)
  })

  it('closes the full screen on Escape', () => {
    phone = true
    page()
    open('Daniel Koh')
    expect(pane()).toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('article')).not.toBeInTheDocument()
  })
})
