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

const number = (name: string) => screen.getByRole('radio', { name: new RegExp(`^${name}: `) })
const rows = () => within(screen.getByRole('table')).getAllByRole('row').slice(1)

describe('Insights in the demo', () => {
  it('shows the numbers, the tags and every post with its counts', async () => {
    await open()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Insights')
    for (const n of ['Engagement rate', 'Reach', 'Engagements', 'Posts', 'Followers'])
      expect(number(n)).toHaveTextContent(/\d/)
    expect(number('Engagement rate')).toBeChecked()
    expect(screen.getByText(/compared with 1 – 31 Aug/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Food: \d+% of posts/ })).toBeInTheDocument()
    expect(rows()[0]).toHaveTextContent(/\d\.\d%/)
  })

  it('shows one tag everywhere when it is pressed, and all again on a second press', async () => {
    await open()
    const all = number('Posts').textContent
    fireEvent.click(screen.getByRole('button', { name: /^Staff:/ }))
    expect(number('Posts').textContent).not.toBe(all)
    for (const r of rows()) expect(r).toHaveTextContent('Staff')
    fireEvent.click(screen.getByRole('button', { name: /^Staff:/ }))
    expect(number('Posts').textContent).toBe(all)
  })

  it('sorts by a column, the largest first', async () => {
    await open()
    fireEvent.click(within(screen.getByRole('table')).getByRole('button', { name: 'Likes' }))
    expect(screen.getByRole('columnheader', { name: 'Likes' })).toHaveAttribute(
      'aria-sort',
      'descending',
    )
    const likes = rows().map((r) =>
      Number(within(r).getAllByRole('cell')[4]!.textContent!.replace(',', '')),
    )
    expect(likes).toEqual([...likes].sort((a, b) => b - a))
  })

  it('puts a new tag on a post, and it counts at once', async () => {
    await open()
    fireEvent.click(within(rows()[0]!).getByRole('button', { name: /^(Tags:|Add a tag)/ }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Find or add a tag' }), {
      target: { value: 'Heritage' },
    })
    await act(async () => {
      fireEvent.click(screen.getByRole('menuitem', { name: 'Add “Heritage”' }))
    })
    expect(within(rows()[0]!).getByRole('button', { name: /^Tags:.*Heritage/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Heritage: 2%/ })).toBeInTheDocument()
  })

  it('counts stories apart, day by day, and keeps the choice in the address', async () => {
    await open()
    fireEvent.click(screen.getByRole('radio', { name: 'Stories' }))
    expect(window.location.search).toBe('?period=last-month&show=stories')
    expect(number('Watched to the end')).toHaveTextContent(/%/)
    expect(screen.getAllByText('to the end').length).toBeGreaterThan(0)
    expect(
      screen.getAllByRole('button', { name: /^Story at .*reached .*exits/ }).length,
    ).toBeGreaterThan(0)
    expect(screen.queryByRole('table')).toBeNull()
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
    await act(async () => {
      fireEvent.click(list.getByRole('button', { name: /^Temper/ }))
    })
    expect(screen.queryByRole('list', { name: 'Brands' })).toBeNull()
    expect(screen.getByRole('table')).toHaveTextContent('Six pours, all from one hillside.')
  })
})
