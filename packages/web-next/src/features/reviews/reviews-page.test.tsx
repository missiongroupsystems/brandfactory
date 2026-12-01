import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { connectionsAll } from '@/features/connections/connections-all'
import { calendarPlace } from '@/features/schedule/calendar-view'
import { BrandProvider } from '@/features/schedule/posts-store'

import { setReviewsAll } from './reviews-all'
import { ReviewsPage, type Look } from './reviews-page'
import { resetReviews } from './reviews-store'

vi.mock('next/navigation', () => ({
  usePathname: () => '/reviews',
  useRouter: () => ({ push: vi.fn() }),
}))

// A desktop.
if (!window.matchMedia) {
  window.matchMedia = () =>
    ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
    }) as unknown as MediaQueryList
}

beforeEach(() => {
  resetReviews()
  setReviewsAll(false)
  vi.useFakeTimers()
})
afterEach(() => vi.useRealTimers())

const page = (look: Look) =>
  render(
    <BrandProvider>
      <ReviewsPage look={look} />
    </BrandProvider>,
  )

/** The review named by its author, in the list (A, C) or the open pane (B). */
const reviewOf = (author: string) => {
  const el = document.querySelector<HTMLElement>(
    `li[aria-label^="${author},"], article[aria-label^="${author},"]`,
  )
  if (!el) throw new Error(`No review by ${author}`)
  return el
}

function wait() {
  act(() => {
    vi.advanceTimersByTime(1000)
  })
}

function allBrands() {
  fireEvent.click(screen.getByRole('button', { name: /Switch brand/ }))
  fireEvent.click(screen.getByRole('menuitemradio', { name: 'All brands' }))
}

describe.each(['a', 'b', 'c'] as const)('look %s', (look) => {
  it('lists the brand’s reviews that need a reply, worst first, with the count', () => {
    page(look)
    expect(screen.getByRole('heading', { level: 1, name: 'Reviews' })).toBeInTheDocument()
    expect(screen.getByText('5 to reply to')).toBeInTheDocument()
    // Worst first: the two-star review that needs a reply, then the newest of the rest.
    const names = screen
      .getAllByText(/^(Wei Ling Ong|Daniel Koh|Hafiz Rahman|Priya Nair|James Whitfield)$/)
      .map((e) => e.textContent)
    // Look C puts what needs a reply above the drafted.
    expect(names.slice(0, 2)).toEqual([
      'Wei Ling Ong',
      look === 'c' ? 'Hafiz Rahman' : 'Daniel Koh',
    ])
    // Another brand's review is not on Casa Vostra's page.
    expect(screen.queryByText('Benjamin Ng')).not.toBeInTheDocument()
    // The nav counts the same.
    expect(screen.getByRole('link', { name: /Reviews/ })).toHaveTextContent('Reviews5')
  })

  it('drafts a reply in the brand’s voice, regenerates it, and posts the edit', () => {
    page(look)
    if (look === 'b') fireEvent.click(screen.getAllByRole('button', { name: /Wei Ling Ong/ })[0]!)
    const r = within(reviewOf('Wei Ling Ong'))
    fireEvent.click(r.getByRole('button', { name: 'Draft reply' }))
    wait()
    const box = () =>
      r.getByRole('textbox', { name: 'Reply to Wei Ling Ong' }) as HTMLTextAreaElement
    expect(box().value).toMatch(/^Wei Ling, we are sorry/)
    // The keyboard goes on from the new draft.
    expect(document.activeElement).toBe(box())
    expect(r.getByText('In Casa Vostra’s voice')).toBeInTheDocument()
    fireEvent.click(r.getByRole('button', { name: /Regenerate/ }))
    wait()
    expect(box().value).toMatch(/^Wei Ling, thank you for telling us straight/)
    fireEvent.change(box(), { target: { value: 'Wei Ling, sorry. Come back on us.' } })
    fireEvent.click(r.getByRole('button', { name: 'Post reply' }))
    expect(r.getByText('Posted on Google')).toBeInTheDocument()
    expect(r.getByText('Wei Ling, sorry. Come back on us.')).toBeInTheDocument()
    expect(screen.getByText('4 to reply to')).toBeInTheDocument()
  })

  it('shows every brand on All brands, each review marked with its brand', () => {
    page(look)
    allBrands()
    expect(screen.getByRole('button', { name: 'All brands. Switch brand' })).toBeInTheDocument()
    expect(screen.getByText('15 to reply to')).toBeInTheDocument()
    const strip = within(screen.getByRole('list', { name: 'Brands' }))
    for (const name of ['Casa Vostra', 'Temper', 'Carlitos'])
      expect(strip.getByText(name)).toBeInTheDocument()
    // The worst of all brands first: Carlitos' one-star review, its brand named on it.
    const first = look === 'b' ? screen.getAllByRole('article')[0]! : reviewOf('Benjamin Ng')
    expect(first).toHaveAccessibleName('Benjamin Ng, Carlitos')
    expect(within(first).getByText('Carlitos')).toBeInTheDocument()
    // The nav says what the page says; the calendar's and Connections' All brands stay off.
    expect(screen.getByRole('link', { name: /Reviews/ })).toHaveTextContent('Reviews15')
    expect(calendarPlace().all).toBe(false)
    expect(connectionsAll()).toBe(false)
  })

  it('leaves All brands for the brand picked in the switcher', () => {
    page(look)
    allBrands()
    fireEvent.click(screen.getByRole('button', { name: /Switch brand/ }))
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Temper' }))
    expect(screen.getByRole('button', { name: 'Brand: Temper. Switch brand' })).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Brands' })).not.toBeInTheDocument()
    expect(screen.queryByText('Benjamin Ng')).not.toBeInTheDocument()
  })

  it('clears All brands when the person leaves the page', () => {
    const { unmount } = page(look)
    allBrands()
    unmount()
    // jsdom's address is not /reviews: the person has gone elsewhere.
    act(() => {
      vi.runAllTimers()
    })
    page(look)
    expect(
      screen.getByRole('button', { name: 'Brand: Casa Vostra. Switch brand' }),
    ).toBeInTheDocument()
  })

  it('shows the critical ratings alone', () => {
    page(look)
    fireEvent.click(screen.getByRole('button', { name: /1–3/ }))
    expect(screen.queryByText('Daniel Koh')).not.toBeInTheDocument()
    expect(screen.getAllByText('Wei Ling Ong')[0]).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '1–3 stars only' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })
})

describe('the status tabs: order and counts', () => {
  it.each(['a', 'b'] as const)('look %s: put the posted last on All', (look) => {
    page(look)
    fireEvent.click(screen.getByRole('button', { name: /^All/ }))
    const names = within(screen.getByRole('list', { name: 'Reviews' }))
      .getAllByText(/^(Wei Ling Ong|Michelle Goh)$/)
      .map((e) => e.textContent)
    expect(names[0]).toBe('Wei Ling Ong')
    expect(names.at(-1)).toBe('Michelle Goh')
  })

  it('count what the rating filter leaves, and say so when nothing critical is there', () => {
    page('a')
    fireEvent.click(screen.getByRole('button', { name: /1–3/ }))
    // Casa Vostra's critical reviews to reply to: Wei Ling (2 stars) and James (3 stars).
    expect(screen.getByRole('button', { name: /^To reply/ })).toHaveTextContent('To reply2')
    expect(screen.getByText('5 to reply to')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Switch brand/ }))
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Temper' }))
    fireEvent.click(screen.getByRole('button', { name: /1–3/ }))
    fireEvent.click(screen.getByRole('button', { name: /^Posted/ }))
    expect(screen.getByText('No 1–3 star reviews')).toBeInTheDocument()
  })
})

describe('the status tabs (looks A and B)', () => {
  it('show the posted replies, and a review posted here leaves "To reply" once the view changes', () => {
    page('a')
    const r = within(reviewOf('Daniel Koh'))
    fireEvent.click(r.getByRole('button', { name: 'Post reply' }))
    expect(within(reviewOf('Daniel Koh')).getByText('Posted on Google')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /^Posted/ }))
    expect(screen.getByText('Sarah Lim')).toBeInTheDocument()
    expect(screen.getByText('Daniel Koh')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /^To reply/ }))
    expect(screen.queryByText('Daniel Koh')).not.toBeInTheDocument()
  })
})

describe('look C', () => {
  it('groups by status and keeps a drafted card in its group', () => {
    page('c')
    const needs = within(screen.getByRole('region', { name: 'Needs reply' }))
    expect(needs.getByText('Wei Ling Ong')).toBeInTheDocument()
    fireEvent.click(within(reviewOf('Wei Ling Ong')).getByRole('button', { name: 'Draft reply' }))
    wait()
    expect(
      within(screen.getByRole('region', { name: 'Needs reply' })).getByText('Wei Ling Ong'),
    ).toBeInTheDocument()
    // Posted is folded shut until opened.
    expect(screen.getByRole('button', { name: /^Posted/ })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
  })
})
