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
  within(screen.getByRole('region', { name: of })).getAllByRole('listitem')
/** Opens a post, for what is known of it beside its main number. */
const unfold = (card: HTMLElement) =>
  fireEvent.click(within(card).getAllByRole('button', { expanded: false })[0]!)
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
/** A count on an open post, as printed. */
const count = (card: HTMLElement, name: string) =>
  within(card).getByText(name).nextElementSibling!.textContent!

describe('Insights in the demo', () => {
  it('shows the main numbers, the tags and the posts, and keeps the rest until it is asked for', async () => {
    await open()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Insights')
    for (const n of ['Engagement rate', 'Reach', 'Posts']) expect(number(n)).toHaveTextContent(/\d/)
    expect(screen.queryByText('Followers')).toBeNull()
    expect(screen.queryByRole('table')).toBeNull()
    press('More numbers')
    for (const n of ['Engagements', 'Followers']) expect(number(n)).toHaveTextContent(/\d/)
    press('Period: Last month')
    expect(screen.getByText('Compared with 1 – 31 Aug')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Food: \d+% of posts/ })).toBeInTheDocument()
    expect(within(screen.getByRole('table')).getByRole('button', { name: /^Food/ })).toBeVisible()
    expect(cards()).toHaveLength(10)
    expect(cards()[0]!).toHaveTextContent(/\d%engagement rate$/)
    expect(within(cards()[0]!).queryByText('Likes')).toBeNull()
    unfold(cards()[0]!)
    for (const n of ['Reach', 'Likes', 'Comments', 'Shares', 'Saves'])
      expect(count(cards()[0]!, n)).toMatch(/\d|–/)
  })

  it('shows one tag everywhere when it is pressed, and all again on a second press', async () => {
    await open()
    const all = number('Posts').textContent
    fireEvent.click(screen.getByRole('button', { name: /^Staff:/ }))
    expect(number('Posts').textContent).not.toBe(all)
    unfold(cards()[0]!)
    expect(cards()[0]!).toHaveTextContent('Staff')
    fireEvent.click(screen.getByRole('button', { name: /^Staff:/ }))
    expect(number('Posts').textContent).toBe(all)
  })

  it('puts the most liked first when asked', async () => {
    await open()
    fireEvent.click(screen.getByRole('button', { name: /^Order/ }))
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Likes' }))
    const likes = cards().map((c) =>
      Number(within(c).getByText('likes').previousElementSibling!.textContent!.replace(',', '')),
    )
    expect(likes).toEqual([...likes].sort((a, b) => b - a))
  })

  it('puts a new tag on a post, and it counts at once', async () => {
    await open()
    unfold(cards()[0]!)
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
    press('More numbers')
    expect(within(screen.getByRole('table')).getByText('Heritage')).toBeInTheDocument()
  })

  it('counts stories apart, and keeps the choice in the address', async () => {
    await open()
    fireEvent.click(screen.getByRole('radio', { name: 'Stories' }))
    expect(window.location.search).toBe('?period=last-month&show=stories')
    expect(number('Exit rate')).toHaveTextContent(/%/)
    expect(screen.queryByRole('region', { name: 'Posts' })).toBeNull()
    expect(within(cards('Stories')[0]!).getByText('reach')).toBeInTheDocument()
    unfold(cards('Stories')[0]!)
    for (const n of ['Views', 'Replies', 'Taps forward', 'Exit rate'])
      expect(count(cards('Stories')[0]!, n)).toMatch(/\d/)
  })

  it('says which channel has nothing, and shows every channel on a press', async () => {
    await open('/insights?period=last-month&on=fb&show=stories')
    expect(screen.getByText(/No story went out on Facebook/)).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Period: Last month, Facebook only' }),
    ).toBeInTheDocument()
    press('Show all channels')
    expect(cards('Stories').length).toBeGreaterThan(0)
  })

  it('puts a chosen tag from the table first among the chips', async () => {
    await open()
    press('More numbers')
    fireEvent.click(within(screen.getByRole('table')).getByRole('button', { name: 'No tag' }))
    const chips = within(screen.getByRole('group', { name: 'Tags' })).getAllByRole('button')
    expect(chips[0]).toHaveAttribute('aria-pressed', 'true')
    expect(chips[0]).toHaveTextContent('No tag')
  })

  it('changes the period from its menu', async () => {
    await open('/insights')
    fireEvent.click(screen.getByRole('button', { name: 'Period: This month' }))
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Last week' }))
    await act(async () => {})
    expect(window.location.search).toBe('?period=last-week')
    press('Period: Last week')
    expect(screen.getByText(/^Compared with 21 – 27 Sep/)).toBeInTheDocument()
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
