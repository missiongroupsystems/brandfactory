import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { setAllBrands } from '@/features/all-brands/all-brands'
import { BrandProvider } from '@/features/schedule/posts-store'

import { InsightsPage } from './insights-page'

vi.mock('next/navigation', () => ({
  usePathname: () => '/insights',
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(window.location.search),
}))

async function open(address = '/insights?period=last-month') {
  window.history.replaceState(null, '', address)
  render(
    <BrandProvider>
      <InsightsPage />
    </BrandProvider>,
  )
  await act(async () => {})
}
beforeEach(() => setAllBrands(false))

const number = (name: string) =>
  within(screen.getByRole('region', { name: 'Key numbers' })).getByText(name).parentElement!
const cards = (of = 'Posts') =>
  within(screen.getByRole('region', { name: of }))
    .getAllByRole('listitem')
    .filter((li) => li.querySelector('dl'))
/** A count on a card, as printed. */
const count = (card: HTMLElement, name: string) =>
  within(card).getByText(name).nextElementSibling!.textContent!

describe('Insights in the demo', () => {
  it('shows the numbers, the tags and every post with its counts', async () => {
    await open()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Insights')
    for (const n of ['Engagement rate', 'Reach', 'Engagements', 'Posts', 'Followers'])
      expect(number(n)).toHaveTextContent(/\d/)
    expect(screen.getByText(/compared with 1 – 31 Aug/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Food: \d+% of posts/ })).toBeInTheDocument()
    expect(count(cards()[0]!, 'Engagement rate')).toMatch(/^\d+(\.\d)?%$/)
    for (const n of ['Reach', 'Likes', 'Comments', 'Shares', 'Saves'])
      expect(count(cards()[0]!, n)).toMatch(/\d|–/)
  })

  it('shows one tag everywhere when it is pressed, and all again on a second press', async () => {
    await open()
    const all = number('Posts').textContent
    fireEvent.click(screen.getByRole('button', { name: /^Staff:/ }))
    expect(number('Posts').textContent).not.toBe(all)
    for (const r of cards()) expect(r).toHaveTextContent('Staff')
    fireEvent.click(screen.getByRole('button', { name: /^Staff:/ }))
    expect(number('Posts').textContent).toBe(all)
  })

  it('puts the most liked first when asked', async () => {
    await open()
    fireEvent.click(screen.getByRole('button', { name: /^Order/ }))
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Likes' }))
    const likes = cards().map((c) => Number(count(c, 'Likes').replace(',', '')))
    expect(likes).toEqual([...likes].sort((a, b) => b - a))
  })

  it('puts a new tag on a post, and it counts at once', async () => {
    await open()
    fireEvent.click(within(cards()[0]!).getByRole('button', { name: /^(Tags:|Add a tag)/ }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Find or add a tag' }), {
      target: { value: 'Heritage' },
    })
    await act(async () => {
      fireEvent.click(screen.getByRole('menuitem', { name: 'Add “Heritage”' }))
    })
    expect(
      within(cards()[0]!).getByRole('button', { name: /^Tags:.*Heritage/ }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Heritage: 2%/ })).toBeInTheDocument()
  })

  it('counts stories apart, and keeps the choice in the address', async () => {
    await open()
    fireEvent.click(screen.getByRole('radio', { name: 'Stories' }))
    expect(window.location.search).toBe('?period=last-month&show=stories')
    expect(number('Exit rate')).toHaveTextContent(/%/)
    expect(screen.queryByRole('region', { name: 'Posts' })).toBeNull()
    for (const n of ['Reach', 'Views', 'Replies', 'Taps forward', 'Exit rate'])
      expect(count(cards('Stories')[0]!, n)).toMatch(/\d/)
  })

  it('changes the period from its menu', async () => {
    await open('/insights')
    fireEvent.click(screen.getByRole('button', { name: 'Period: This month' }))
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Last week' }))
    await act(async () => {})
    expect(window.location.search).toBe('?period=last-week')
    expect(screen.getByText(/28 Sep – 4 Oct/)).toBeInTheDocument()
  })

  it('shows a row per brand on All brands, and a pick opens that brand', async () => {
    await open()
    await act(async () => setAllBrands(true))
    const list = within(screen.getByRole('list', { name: 'Brands' }))
    expect(list.getAllByRole('button')).toHaveLength(3)
    expect(screen.getByRole('group', { name: 'All brands' })).toHaveTextContent('100')
    await act(async () => {
      fireEvent.click(list.getByRole('button', { name: /^Temper/ }))
    })
    expect(screen.queryByRole('list', { name: 'Brands' })).toBeNull()
    expect(screen.getByRole('region', { name: 'Posts' })).toHaveTextContent(
      'Six pours, all from one hillside.',
    )
  })
})
