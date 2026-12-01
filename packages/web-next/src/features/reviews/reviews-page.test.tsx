import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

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
    expect(screen.getAllByText('Wei Ling Ong')[0]).toBeInTheDocument()
    // Another brand's review is not on Casa Vostra's page.
    expect(screen.queryByText('Benjamin Ng')).not.toBeInTheDocument()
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
  })

  it('shows the critical ratings alone', () => {
    page(look)
    fireEvent.click(screen.getByRole('button', { name: /1–3/ }))
    expect(screen.queryByText('Daniel Koh')).not.toBeInTheDocument()
    expect(screen.getAllByText('Wei Ling Ong')[0]).toBeInTheDocument()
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
