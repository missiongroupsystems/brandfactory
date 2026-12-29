import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { BrandProvider } from '@/features/schedule/posts-store'
import type * as Remote from '@/lib/remote'

import type { InsightList } from './model'

// On the core. Production's casa-vostra has the demo brand's id, so a lookup by id alone would
// find the demo's invented numbers.
const request = vi.hoisted(() => vi.fn())
const report = vi.hoisted(() => vi.fn())
vi.mock('@/lib/remote', async (original) => ({
  ...(await original<typeof Remote>()),
  remote: true,
  request,
  report,
  onState: () => () => undefined,
  onAccount: () => () => undefined,
}))
const makeAccount = vi.hoisted(() => vi.fn())
vi.mock('@/features/connections/make', async (original) => ({
  ...(await original<object>()),
  useMakeAccount: makeAccount,
}))
vi.mock('next/navigation', () => ({
  usePathname: () => '/insights',
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(window.location.search),
}))

const LIST: InsightList = {
  posts: [
    {
      channel: 'ig',
      key: 'ABC1',
      at: '2026-10-02T10:00:00Z',
      kind: 'reel',
      day: '2026-10-02',
      time: '18:00',
      caption: 'Crust day\nBook a table for the weekend',
      permalink: 'https://www.instagram.com/reel/ABC1/',
      cover: null,
      metrics: { reach: 1000, likes: 40, comments: 10 },
      measuredAt: null,
      labels: ['l1'],
    },
  ],
  days: [],
  labels: [
    { id: 'l1', group: '', name: 'Food', colour: null },
    { id: 'l2', group: '', name: 'Staff', colour: null },
    { id: 'l3', group: '', name: 'Space', colour: null },
  ],
  since: { posts: { ig: '2026-10-02' }, stories: {} },
}

// The store keeps what it loaded: each case starts with a store of its own.
async function open(more = '') {
  vi.resetModules()
  window.history.replaceState(
    null,
    '',
    `/insights?dates=2026-10-01..2026-10-06&with=2026-09-25..2026-09-30${more}`,
  )
  const { InsightsPage } = await import('./insights-page')
  const { BrandProvider: Provider } = (await import('@/features/schedule/posts-store')) as {
    BrandProvider: typeof BrandProvider
  }
  render(
    <Provider>
      <InsightsPage />
    </Provider>,
  )
  await act(async () => {})
}
const unfold = () => fireEvent.click(screen.getByRole('button', { name: /Crust day/ }))
beforeEach(() => {
  // jsdom has none: a wide screen.
  window.matchMedia = vi.fn().mockReturnValue({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })
  request.mockReset()
  report.mockReset()
})

describe('Insights on the core', () => {
  it('asks for the days the chart and the average need, and shows what came: a dash where there is no count', async () => {
    request.mockResolvedValue(LIST)
    await open()
    expect(request).toHaveBeenCalledWith(
      'GET',
      '/brands/casa-vostra/insights?from=2026-05-01&to=2026-10-06',
    )
    const posts = screen.getByRole('region', { name: 'Posts' })
    expect(posts).toHaveTextContent('5.0%')
    expect(posts).not.toHaveTextContent('Book a table')
    unfold()
    const post = within(screen.getByRole('dialog'))
    expect(post.getByText(/Book a table for the weekend/)).toBeInTheDocument()
    // No count of saves came: it is not on the list at all, and never 0.
    expect(post.queryByRole('row', { name: /^Saves/ })).toBeNull()
    expect(post.getByRole('link', { name: 'Open on Instagram' })).toHaveAttribute(
      'href',
      'https://www.instagram.com/reel/ABC1/',
    )
    // The record starts after the time before: nothing is compared, and nothing is judged.
    expect(screen.getByText('Nothing earlier to compare with yet')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Engagement rate' })).toBeInTheDocument()
  })

  it('says why a brand with nothing is empty, and never shows the demo’s numbers', async () => {
    request.mockResolvedValue({
      ...LIST,
      posts: [],
      labels: [],
      since: { posts: {}, stories: {} },
    })
    await open()
    expect(screen.getByText(/once the brand's accounts are connected/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Connect an account' })).toHaveAttribute(
      'href',
      '/brand/connections',
    )
    expect(screen.queryByRole('region', { name: 'Posts' })).toBeNull()
  })

  it('reads the page by what is known where there is no reach', async () => {
    const one = { ...LIST.posts[0]!, metrics: { likes: 40, comments: 10 } }
    request.mockResolvedValue({ ...LIST, posts: [one] })
    await open()
    expect(screen.getByRole('radio', { name: /^Engagements per post/ })).toHaveTextContent('50')
    expect(screen.queryByRole('radio', { name: /^Reach/ })).toBeNull()
  })

  it('does not say that nothing went out before the numbers start', async () => {
    request.mockResolvedValue({
      ...LIST,
      posts: [],
      since: { posts: { ig: '2026-10-20' }, stories: {} },
    })
    await open()
    expect(screen.getByText('The numbers start on 20 Oct.')).toBeInTheDocument()
  })

  it('names the channel whose numbers start later, with a way back to all of them', async () => {
    request.mockResolvedValue({
      ...LIST,
      since: { posts: { ig: '2025-01-01', fb: '2026-11-03' }, stories: {} },
    })
    await open('&on=fb')
    expect(screen.getByText(/^Facebook’s numbers start on 3 Nov\./)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Show all platforms' }))
    expect(screen.getByRole('region', { name: 'Posts' })).toHaveTextContent('Crust day')
  })

  it('stands grey cards in for the numbers until they come, with nothing to read as one', async () => {
    let come = (_: InsightList) => {}
    request.mockReturnValue(new Promise<InsightList>((r) => (come = r)))
    await open()
    const wait = screen.getByRole('status', { name: 'Loading the numbers' })
    expect(wait).toHaveTextContent(/^$/)
    await act(async () => come(LIST))
    expect(screen.queryByRole('status', { name: 'Loading the numbers' })).toBeNull()
    expect(screen.getByRole('region', { name: 'Posts' })).toHaveTextContent('5.0%')
  })

  it('brings the brands in together, and after a while without the slow one', async () => {
    vi.useFakeTimers()
    try {
      request.mockImplementation((_: string, url: string) =>
        url.includes('/temper/') ? new Promise(() => {}) : Promise.resolve(LIST),
      )
      await open()
      const { setAllBrands } = await import('@/features/all-brands/all-brands')
      await act(async () => setAllBrands(true))
      const brands = within(screen.getByRole('list', { name: 'Brands' }))
      // One brand still out: no number is shown, and no title counts the others.
      expect(brands.queryByText('5.0%')).toBeNull()
      expect(screen.queryByText(/better than average/)).toBeNull()
      await act(async () => vi.advanceTimersByTime(5_000))
      expect(brands.getAllByText('5.0%').length).toBeGreaterThan(1)
      expect(brands.getAllByRole('status')).toHaveLength(1)
    } finally {
      const { setAllBrands } = await import('@/features/all-brands/all-brands')
      act(() => setAllBrands(false))
      vi.useRealTimers()
    }
  })

  it('offers a second try when the numbers did not load', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    request.mockRejectedValueOnce(new Error('down')).mockResolvedValue(LIST)
    await open()
    // Nobody was anywhere yet: the page does not move the keyboard.
    expect(document.body).toHaveFocus()
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    })
    expect(screen.getByRole('region', { name: 'Posts' })).toHaveTextContent('Crust day')
  })

  it('hides a post at once and shows it again, and puts it back when the core refuses', async () => {
    const without = {
      ...LIST,
      posts: [],
      hidden: LIST.posts,
      since: { posts: {}, stories: {} },
    }
    request.mockResolvedValueOnce(LIST)
    await open()
    expect(screen.queryByRole('button', { name: /hidden$/ })).toBeNull()
    request.mockRejectedValueOnce(new Error('no')).mockResolvedValueOnce(LIST)
    const hide = () => {
      unfold()
      fireEvent.click(screen.getByRole('button', { name: 'Hide from Insights' }))
    }
    hide()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('region', { name: 'Posts' })).not.toHaveTextContent('Crust day')
    expect(screen.getByRole('button', { name: '1 post hidden' })).toBeInTheDocument()
    await act(async () => {})
    expect(report).toHaveBeenCalledWith('The post was not hidden. No.')
    expect(screen.getByRole('region', { name: 'Posts' })).toHaveTextContent('Crust day')

    request.mockResolvedValueOnce({}).mockResolvedValue(without)
    hide()
    expect(screen.getByRole('button', { name: '1 post hidden' })).toBeInTheDocument()
    await act(async () => {})
    expect(request).toHaveBeenCalledWith(
      'PUT',
      '/brands/casa-vostra/insights/posts/ig/ABC1/hidden',
      { hidden: true },
    )
    // Nothing else is known of the brand now, and the way back is still there.
    fireEvent.click(screen.getByRole('button', { name: '1 post hidden' }))
    request.mockResolvedValueOnce({}).mockResolvedValue(LIST)
    fireEvent.click(screen.getByRole('button', { name: /^Show Crust day/ }))
    await act(async () => {})
    expect(screen.getByRole('region', { name: 'Posts' })).toHaveTextContent('Crust day')
    expect(screen.queryByRole('button', { name: /hidden$/ })).toBeNull()
  })

  it('keeps the dates of a hidden first post within reach, so that it can be shown again', async () => {
    request.mockResolvedValue({
      ...LIST,
      hidden: [{ ...LIST.posts[0]!, key: 'T1', at: '2026-08-20T02:00:00Z', day: '2026-08-20' }],
    })
    await open()
    fireEvent.click(screen.getByRole('radio', { name: 'Month' }))
    await act(async () => {})
    const earlier = () => screen.getByRole('button', { name: 'Earlier' })
    for (let i = 0; i < 2; i++) {
      expect(earlier()).toBeEnabled()
      fireEvent.click(earlier())
      await act(async () => {})
    }
    expect(screen.getByRole('button', { name: '1 post hidden' })).toBeInTheDocument()
    expect(earlier()).toBeDisabled()
  })

  it('saves a post’s tags at once, and puts them back when the core refuses', async () => {
    request.mockResolvedValueOnce(LIST)
    await open()
    let refuse: (e: Error) => void = () => undefined
    request.mockImplementationOnce(() => new Promise((_, no) => (refuse = no)))
    unfold()
    const posts = within(screen.getByRole('dialog'))
    fireEvent.click(posts.getByRole('button', { name: 'Tags: Food' }))
    fireEvent.click(screen.getByRole('menuitemcheckbox', { name: 'Staff' }))
    await act(async () => {})
    expect(request).toHaveBeenLastCalledWith(
      'PUT',
      '/brands/casa-vostra/insights/posts/ig/ABC1/labels',
      { labels: ['l1', 'l2'] },
    )
    expect(posts.getByRole('button', { name: 'Tags: Food, Staff' })).toBeInTheDocument()
    await act(async () => refuse(new Error('no')))
    expect(posts.getByRole('button', { name: 'Tags: Food' })).toBeInTheDocument()
    expect(report).toHaveBeenCalledWith('The tag was not saved. No.')
  })
  it('goes back to what the core holds when two saves in a row are refused', async () => {
    request.mockResolvedValueOnce(LIST)
    await open()
    request.mockRejectedValue(new Error('no'))
    unfold()
    const posts = within(screen.getByRole('dialog'))
    fireEvent.click(posts.getByRole('button', { name: 'Tags: Food' }))
    fireEvent.click(screen.getByRole('menuitemcheckbox', { name: 'Staff' }))
    fireEvent.click(screen.getByRole('menuitemcheckbox', { name: 'Food' }))
    expect(posts.getByRole('button', { name: 'Tags: Staff' })).toBeInTheDocument()
    await act(async () => {})
    await act(async () => {})
    expect(posts.getByRole('button', { name: 'Tags: Food' })).toBeInTheDocument()
  })

  it('keeps a tag pressed while a new one is on its way', async () => {
    request.mockResolvedValueOnce(LIST)
    await open()
    let made: (l: unknown) => void = () => undefined
    request.mockImplementation((method: string) =>
      method === 'POST' ? new Promise((ok) => (made = ok)) : Promise.resolve({}),
    )
    unfold()
    const posts = within(screen.getByRole('dialog'))
    fireEvent.click(posts.getByRole('button', { name: 'Tags: Food' }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Find or add a tag' }), {
      target: { value: 'New' },
    })
    fireEvent.click(screen.getByRole('menuitem', { name: 'Add “New”' }))
    fireEvent.click(screen.getByRole('menuitemcheckbox', { name: 'Staff' }))
    await act(async () => made({ id: 'l9', group: '', name: 'New', colour: null }))
    await act(async () => {})
    expect(request).toHaveBeenLastCalledWith('PUT', expect.any(String), {
      labels: ['l1', 'l2', 'l9'],
    })
  })

  it('says that another period did not load, and does not leave the old numbers there', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    request.mockResolvedValueOnce(LIST)
    await open()
    request.mockRejectedValue(new Error('down'))
    const arrange = screen.getByRole('button', { name: 'Arrange' })
    arrange.focus()
    fireEvent.click(arrange)
    await act(async () => {
      fireEvent.click(screen.getByRole('radio', { name: 'Month' }))
    })
    expect(screen.getByRole('button', { name: 'Try again' })).toHaveFocus()
    expect(screen.queryByRole('region', { name: 'Posts' })).toBeNull()
    // No card is there to move.
    expect(screen.queryByRole('button', { name: /^(Arrange|Done)$/ })).toBeNull()
  })

  it('names a best topic only when it does better than the others', async () => {
    const of = (key: string, label: string, likes: number) => ({
      ...LIST.posts[0]!,
      key,
      labels: [label],
      metrics: { reach: 1000, likes, comments: 0 },
    })
    const topics = () => within(screen.getByRole('region', { name: 'Topics' })).getByRole('heading')
    const said = async (food: number, ...more: ReturnType<typeof of>[]) => {
      const posts = [of('A', 'l1', food), of('B', 'l1', food), of('C', 'l2', 0), ...more]
      request.mockResolvedValue({ ...LIST, posts })
      await open()
      const text = topics().textContent
      cleanup()
      return text
    }
    expect(await said(0)).toBe('Topics')
    expect(await said(40)).toBe('Best topic: Food')
    // One post that did better: Food is not the best, and one post is no pattern.
    const space = of('D', 'l3', 90)
    expect(await said(40, space)).toBe('Topics')
  })

  it('says a post in words when it has no picture, and leaves out a number no card has', async () => {
    const bare = {
      ...LIST.posts[0]!,
      cover: null,
      caption: 'New on the menu\nToday',
      permalink: '',
    }
    request.mockResolvedValue({ ...LIST, posts: [{ ...bare, metrics: { reach: 100, likes: 9 } }] })
    await open()
    const cards = within(screen.getByRole('region', { name: 'Posts' }))
    expect(cards.getAllByText('New on the menu')).toHaveLength(1)
    expect(cards.getByText('Likes')).toBeInTheDocument()
    expect(cards.queryByText('Comments')).toBeNull()
  })

  it('asks for nothing new when a person steps back', async () => {
    request.mockResolvedValue(LIST)
    await open()
    await act(async () => {
      fireEvent.click(screen.getByRole('radio', { name: 'Month' }))
    })
    const asked = request.mock.calls.length
    for (let i = 0; i < 4; i++)
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Earlier' }))
      })
    expect(request.mock.calls.length).toBe(asked)
  })

  it('saves a tag to the brand of the post, on All brands too', async () => {
    request.mockImplementation((_: string, path: string) =>
      Promise.resolve(
        path.startsWith('/brands/temper/')
          ? { ...LIST, posts: [{ ...LIST.posts[0]!, key: 'T1', caption: 'Steak', labels: [] }] }
          : { ...LIST, posts: [] },
      ),
    )
    await open()
    const { setAllBrands } = await import('@/features/all-brands/all-brands')
    await act(async () => setAllBrands(true))
    fireEvent.click(screen.getByRole('button', { name: /Steak/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Add a tag' }))
    await act(async () => {
      fireEvent.click(screen.getByRole('menuitemcheckbox', { name: 'Food' }))
    })
    expect(request).toHaveBeenLastCalledWith('PUT', '/brands/temper/insights/posts/ig/T1/labels', {
      labels: ['l1'],
    })
    expect(screen.getByRole('button', { name: 'Tags: Food' })).toBeInTheDocument()
    await act(async () => setAllBrands(false))
  })

  it('keeps an open post true when its own tag was the filter', async () => {
    request.mockResolvedValueOnce(LIST).mockResolvedValue({})
    await open()
    fireEvent.click(
      within(screen.getByRole('region', { name: 'Topics' })).getByRole('button', { name: /^Food/ }),
    )
    unfold()
    fireEvent.click(screen.getByRole('button', { name: 'Tags: Food' }))
    await act(async () => {
      fireEvent.click(screen.getByRole('menuitemcheckbox', { name: 'Food' }))
    })
    expect(screen.getByRole('menuitemcheckbox', { name: 'Food' })).toHaveAttribute(
      'aria-checked',
      'false',
    )
    expect(screen.getByRole('button', { name: 'Add a tag' })).toBeInTheDocument()
  })

  it('says when the numbers were read, and how to refresh them where nothing is connected', async () => {
    request.mockResolvedValue({ ...LIST, updatedAt: '2026-10-05T05:51:00.000Z' })
    await open()
    expect(screen.getByText('Updated 5 Oct at 13:51')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Connect Instagram to refresh' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Refresh the numbers' })).toBeNull()
  })

  it('reads the numbers now where Instagram is connected, and shows what came', async () => {
    makeAccount.mockReturnValue({ name: '@casa', accountId: '1', via: 'meta' })
    let at = '2026-10-05T05:51:00.000Z'
    request.mockImplementation(async (method: string) => {
      if (method === 'POST') {
        at = '2026-10-06T04:00:00.000Z'
        return { state: 'later' }
      }
      return { ...LIST, updatedAt: at }
    })
    await open()
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Refresh the numbers' }))
    })
    expect(request).toHaveBeenCalledWith('POST', '/brands/casa-vostra/insights/refresh')
    expect(screen.getByRole('status')).toHaveTextContent(
      /^Updated (today|6 Oct) at 12:00\. Instagram gives no new numbers for now/,
    )
    makeAccount.mockReturnValue(null)
  })
})
