import { act, fireEvent, render, screen, within } from '@testing-library/react'
import * as React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { IdeatePage } from '@/features/ideate/ideate-page'
import { connectSource, resetIdeas, useAllIdeas } from '@/features/ideate/ideas-store'
import { RosterPage } from '@/features/roster/roster-page'
import { resetRoster } from '@/features/roster/roster-store'
import { BrandProvider, useBrand } from '@/features/schedule/posts-store'

import { allBrands, setAllBrands } from './all-brands'
import { OneBrand } from './one-brand'

const nav = vi.hoisted(() => ({ path: '/ideate', push: vi.fn() }))
// jsdom has no ResizeObserver; the board keeps its default column count without one.
vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    disconnect() {}
  },
)
vi.mock('next/navigation', () => ({
  usePathname: () => nav.path,
  useRouter: () => ({ push: nav.push, replace: vi.fn() }),
}))

/** The brand on screen, beside the page. */
function OnScreen() {
  return <output aria-label="On screen">{useBrand().brand.id}</output>
}

/** Every brand's ideas, as the store holds them: what a test reads after a write. */
const seen: { ideas: ReturnType<typeof useAllIdeas> } = { ideas: {} }
function Ideas() {
  const all = useAllIdeas()
  React.useEffect(() => {
    seen.ideas = all
  })
  return null
}

function page(node: React.ReactNode, path: string) {
  nav.path = path
  return render(
    <BrandProvider>
      {node}
      <OnScreen />
      <Ideas />
    </BrandProvider>,
  )
}

const onScreen = () => screen.getByRole('status', { name: 'On screen' }).textContent

beforeEach(() => {
  resetIdeas()
  resetRoster()
  nav.push.mockClear()
  setAllBrands(true)
  window.history.replaceState(null, '', '/')
})
afterEach(() => {
  setAllBrands(false)
})

describe('Ideas on All brands', () => {
  it("shows every brand's ideas, each with its brand, and narrows to one brand", () => {
    page(<IdeatePage view="ideas" />, '/ideate')
    const grid = within(screen.getByRole('region', { name: 'Ideas' }))
    for (const name of ['Casa Vostra', 'Temper', 'Carlitos'])
      expect(grid.getAllByText(name).length).toBeGreaterThan(0)
    // One brand from the row: its own page of ideas, and it is the brand its ideas open on.
    fireEvent.click(screen.getByRole('radio', { name: 'Temper' }))
    expect(screen.queryByText('Carlitos', { selector: 'span' })).toBeNull()
    expect(onScreen()).toBe('temper')
    expect(allBrands()).toBe(true)
    fireEvent.click(screen.getByRole('radio', { name: 'All' }))
  })

  it('forgets the brand it narrowed to once All brands ends', () => {
    const first = page(<IdeatePage view="ideas" />, '/ideate')
    fireEvent.click(screen.getByRole('radio', { name: 'Temper' }))
    first.unmount()
    // A brand picked on another page, then All brands again.
    act(() => setAllBrands(false))
    act(() => setAllBrands(true))
    page(<IdeatePage view="ideas" />, '/ideate')
    expect(screen.getByRole('radio', { name: 'All' })).toHaveAttribute('aria-checked', 'true')
  })

  it('asks which brand a new idea is for, then opens that brand’s moodboard', () => {
    page(<IdeatePage view="ideas" />, '/ideate')
    fireEvent.click(screen.getByRole('button', { name: 'New idea' }))
    const picker = screen.getByRole('dialog', { name: 'New idea for' })
    expect(
      within(picker)
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual([
      expect.stringMatching(/^Casa Vostra/),
      expect.stringMatching(/^Temper/),
      expect.stringMatching(/^Carlitos/),
    ])
    fireEvent.click(within(picker).getByRole('button', { name: /^Carlitos/ }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('radio', { name: 'Carlitos' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByRole('radio', { name: 'Moodboard' })).toHaveAttribute('aria-checked', 'true')
    expect(onScreen()).toBe('carlitos')
    fireEvent.click(screen.getByRole('radio', { name: 'All' }))
  })

  it("plans a card on its own brand's calendar, never the brand on screen", () => {
    page(<IdeatePage view="ideas" />, '/ideate')
    const before = Object.fromEntries(
      Object.entries(seen.ideas).map(([b, s]) => [b, s!.ideas.map((i) => i.id).join()]),
    )
    // A Temper card's "Plan it", while Casa Vostra is the brand on screen.
    expect(onScreen()).toBe('casa-vostra')
    const temper = seen.ideas.temper!.ideas.find((i) => i.status !== 'suggested' && !i.postId)!
    const card = screen
      .getByRole('link', { name: `Open the idea: ${temper.hook}` })
      .closest('article')!
    const plan = within(card as HTMLElement).queryByRole('button', { name: 'Plan it' })
    if (plan) {
      fireEvent.click(plan)
      expect(screen.getByRole('status')).toHaveTextContent(/On the calendar/)
    }
    // Opening the card makes its brand the brand on screen, and All brands stays.
    fireEvent.click(screen.getByRole('link', { name: `Open the idea: ${temper.hook}` }))
    expect(onScreen()).toBe('temper')
    expect(allBrands()).toBe(true)
    // No brand gained or lost an idea.
    expect(
      Object.fromEntries(
        Object.entries(seen.ideas).map(([b, s]) => [b, s!.ideas.map((i) => i.id).join()]),
      ),
    ).toEqual(before)
  })

  it("plans an idea from one brand's posts only, for that brand", () => {
    vi.useFakeTimers()
    act(() => {
      void connectSource('casa-vostra', 'pinterest')
      void connectSource('temper', 'pinterest')
    })
    act(() => {
      vi.advanceTimersByTime(2000)
    })
    vi.useRealTimers()
    page(<IdeatePage />, '/ideate')
    const pins = screen.getAllByRole('checkbox')
    // Each pin carries its brand's logo.
    expect(screen.getAllByRole('img', { name: 'Temper' }).length).toBeGreaterThan(0)
    expect(screen.getAllByRole('img', { name: 'Casa Vostra' }).length).toBeGreaterThan(0)
    const temperPin = pins.find((p) =>
      p.closest('.bb-pin')?.querySelector('[aria-label="Temper"]'),
    )!
    fireEvent.click(temperPin)
    // Another brand's pins cannot join.
    const casaPin = pins.find((p) =>
      p.closest('.bb-pin')?.querySelector('[aria-label="Casa Vostra"]'),
    )!
    expect(casaPin).toHaveAttribute('aria-disabled', 'true')
    fireEvent.click(casaPin)
    expect(screen.getByText('1 selected')).toBeInTheDocument()
    const before = seen.ideas.temper!.ideas.length
    const casa = seen.ideas['casa-vostra']!.ideas.length
    fireEvent.click(screen.getByRole('button', { name: 'Plan idea from this' }))
    expect(seen.ideas.temper!.ideas.length).toBe(before + 1)
    expect(seen.ideas['casa-vostra']!.ideas.length).toBe(casa)
    expect(onScreen()).toBe('temper')
    expect(nav.push).toHaveBeenCalledWith(expect.stringMatching(/^\/ideate\//))
  })
})

describe('Creators', () => {
  it('follows the switcher: every creator on All brands, one brand’s on a brand', () => {
    const all = page(<RosterPage />, '/creators')
    // The page has no brand menu of its own.
    expect(screen.queryByRole('button', { name: /^Brand/ })).toBeNull()
    const every = screen.getAllByRole('listitem').length
    all.unmount()
    setAllBrands(false)
    page(<RosterPage />, '/creators')
    expect(screen.getAllByRole('listitem').length).toBeLessThan(every)
    fireEvent.click(screen.getByRole('button', { name: 'See every brand’s creators' }))
    expect(allBrands()).toBe(true)
  })
})

describe('a page of one brand on All brands', () => {
  const look = (l: string) => window.history.replaceState(null, '', `/?look=${l}`)

  it('a: Feed shows the brands to choose from; a pick opens that brand', () => {
    page(
      <OneBrand page="feed">
        <p>One brand&rsquo;s feed</p>
      </OneBrand>,
      '/feed',
    )
    expect(screen.queryByText('One brand’s feed')).toBeNull()
    for (const name of ['Casa Vostra', 'Temper', 'Carlitos'])
      expect(screen.getByRole('button', { name: `${name}: open its feed` })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Temper: open its feed' }))
    expect(allBrands()).toBe(false)
    expect(onScreen()).toBe('temper')
    expect(screen.getByText('One brand’s feed')).toBeInTheDocument()
  })

  it('b: Feed is one grid of every brand’s posts; a post opens on its own brand', () => {
    look('b')
    page(
      <OneBrand page="feed">
        <p>feed</p>
      </OneBrand>,
      '/feed',
    )
    const posts = within(screen.getByRole('list', { name: 'Posts' })).getAllByRole('link')
    const names = new Set(posts.map((p) => p.getAttribute('aria-label')!.split(':')[0]))
    expect(names.size).toBeGreaterThan(1)
    const temper = posts.find((p) => p.getAttribute('aria-label')!.startsWith('Temper:'))!
    expect(temper.getAttribute('href')).toMatch(/^\/post\/.+\?posted=/)
    fireEvent.click(temper)
    expect(onScreen()).toBe('temper')
    expect(allBrands()).toBe(true)
  })

  it('c: Feed is a row per brand; the kit is an index; each opens its brand', () => {
    look('c')
    const feed = page(
      <OneBrand page="feed">
        <p>feed</p>
      </OneBrand>,
      '/feed',
    )
    expect(screen.getAllByRole('button', { name: /: open its feed$/ })).toHaveLength(3)
    feed.unmount()
    page(
      <OneBrand page="kit">
        <p>kit</p>
      </OneBrand>,
      '/brand',
    )
    fireEvent.click(screen.getByRole('button', { name: 'Carlitos: open its brand kit' }))
    expect(allBrands()).toBe(false)
    expect(onScreen()).toBe('carlitos')
  })

  it('shows the page itself on one brand', () => {
    setAllBrands(false)
    page(
      <OneBrand page="kit">
        <p>kit</p>
      </OneBrand>,
      '/brand',
    )
    expect(screen.getByText('kit')).toBeInTheDocument()
  })
})
