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

async function open(address = '/insights?at=2026-09-01') {
  window.history.replaceState(null, '', address)
  render(
    <BrandProvider>
      <InsightsPage />
    </BrandProvider>,
  )
  await act(async () => {})
}
beforeEach(() => {
  // jsdom has none: a wide screen.
  window.matchMedia = vi.fn().mockReturnValue({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })
  setAllBrands(false)
  window.localStorage.clear()
})

const card = (name: string) => within(screen.getByRole('region', { name }))
const gauge = (name: RegExp) => screen.getByRole('radio', { name })
const posts = (of = 'Posts') => card(of).getAllByRole('listitem')
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))
const settle = () => act(async () => {})

describe('Insights in the demo', () => {
  it('answers whether the brand does better than average, and shows the four best posts', async () => {
    await open()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Insights')
    expect(
      card('Overview').getByRole('heading', {
        name: /^Engagement is (above|below|about) average$/,
      }),
    ).toBeInTheDocument()
    for (const g of [/^Engagement rate/, /^Reach per post/, /^Posts per week/])
      expect(gauge(g)).toHaveTextContent(/\d/)
    expect(
      screen.getByText(/^Average [\d.]+%, of \d+ posts, 1 Sep 2025 – 31 Aug 2026$/),
    ).toBeVisible()
    expect(posts()).toHaveLength(4)
    for (const n of ['Engagement rate', 'Reach', 'Views', 'Engagements', 'Likes', 'Comments'])
      expect(within(posts()[0]!).getByText(n).nextElementSibling).toHaveTextContent(/\d/)
    expect(card('Topics').getByRole('heading')).toHaveTextContent(/^Best topic: /)
    expect(card('Accounts').getAllByRole('listitem')).toHaveLength(2)
  })

  it('reads the whole page by the number that is pressed', async () => {
    await open()
    fireEvent.click(gauge(/^Reach per post/))
    expect(card('Overview').getByRole('heading')).toHaveTextContent(/^Reach is /)
    const reach = posts().map((p) =>
      Number(
        within(p)
          .getByText('Reach')
          .nextElementSibling!.textContent!.replace(/[,k]/g, (c) => (c === 'k' ? 'e3' : '')),
      ),
    )
    expect(reach).toEqual([...reach].sort((a, b) => b - a))
    expect(card('Topics').getByText(/^Reach per post/)).toBeInTheDocument()
  })

  it('shows every post on a press, in the order asked for', async () => {
    await open()
    press(/^See all \d+ posts/)
    expect(posts().length).toBeGreaterThan(20)
    fireEvent.click(screen.getByRole('button', { name: /^Order/ }))
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Newest first' }))
    expect(posts()[0]!).toHaveTextContent(/(30|29|28|27) Sep/)
    press('Show the best 4')
    expect(posts()).toHaveLength(4)
  })

  it('compares with nothing once that is turned off, and says no more of it', async () => {
    await open()
    press('Stop comparing')
    await settle()
    expect(window.location.search).toBe('?at=2026-09-01&with=none')
    expect(card('Overview').getByRole('heading')).toHaveTextContent(/^Engagement rate$/)
    for (const name of ['Overview', 'Posts', 'Topics', 'Accounts'])
      expect(screen.getByRole('region', { name })).not.toHaveTextContent(/average|compare|earlier/i)
    fireEvent.click(within(posts()[0]!).getByRole('button'))
    expect(screen.getByRole('dialog')).not.toHaveTextContent(/average/i)
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
    press('Compare with an average')
    expect(window.location.search).toBe('?at=2026-09-01')
  })

  it('sorts by any number of a post, and adds the posts up', async () => {
    await open()
    press('Sort by: Engagement rate')
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Likes' }))
    const likes = posts().map((p) =>
      Number(within(p).getByText('Likes').nextElementSibling!.textContent!.replace(/,/g, '')),
    )
    expect(likes).toEqual([...likes].sort((a, b) => b - a))
    expect(gauge(/^Likes per post/)).toHaveAttribute('aria-checked', 'true')
    expect(card('Posts').getByLabelText('In total')).toHaveTextContent(
      /^\d+ posts[\d.,km]+ views[\d.,km]+ engagements/,
    )
  })

  it('shows reels alone, posts alone, or stories with them', async () => {
    await open()
    const count = () =>
      Number(card('Posts').getByLabelText('In total').textContent!.match(/^\d+/)![0])
    const feed = count()
    const show = async (name: string) => {
      fireEvent.click(screen.getByRole('radio', { name }))
      await settle()
    }
    await show('Posts')
    const still = count()
    await show('Reels')
    expect(window.location.search).toBe('?at=2026-09-01&show=reels')
    expect(card('Reels').getByRole('heading')).toHaveTextContent('Best reels')
    const reels = Number(card('Reels').getByLabelText('In total').textContent!.match(/^\d+/)![0])
    expect(still + reels).toBe(feed)
    await show('All')
    expect(count()).toBeGreaterThan(feed)
  })

  it('exports the numbers a person picks as a spreadsheet, and the parts as a report', async () => {
    const made: Blob[] = []
    URL.createObjectURL = vi.fn((b: Blob) => (made.push(b), 'blob:x')) as never
    URL.revokeObjectURL = vi.fn()
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    window.print = vi.fn()
    HTMLImageElement.prototype.decode = vi.fn().mockResolvedValue(undefined)
    const go = () =>
      fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Export' }))
    await open()
    press('Export')
    fireEvent.click(screen.getByRole('radio', { name: 'Spreadsheet' }))
    fireEvent.click(screen.getByRole('button', { name: 'Shares' }))
    go()
    const text = await new Promise<string>((r) => {
      const f = new FileReader()
      f.onload = () => r(f.result as string)
      f.readAsText(made[0]!)
    })
    expect(text.replace('\ufeff', '').split('\r\n')[0]).toBe(
      'Date,Time,Platform,Type,Caption,Tags,Engagement rate,Reach,Views,Engagements,Likes,Comments,Saves,Link',
    )
    expect(click).toHaveBeenCalled()
    // The next time starts from what was picked.
    press('Export')
    expect(screen.getByRole('radio', { name: 'Spreadsheet' })).toBeChecked()
    fireEvent.click(screen.getByRole('radio', { name: 'PDF report' }))
    fireEvent.click(screen.getByRole('button', { name: /^All \d+ posts$/ }))
    await act(async () => go())
    const paper = document.querySelector('.bb-report')!
    expect(paper).toHaveTextContent(/Casa Vostra.*Summary.*Best posts by engagement rate.*Topics/)
    expect(paper).not.toHaveTextContent(/Every post|Shares/)
    await vi.waitFor(() => expect(window.print).toHaveBeenCalled())
    act(() => void window.dispatchEvent(new Event('afterprint')))
    expect(document.querySelector('.bb-report')).toBeNull()
    click.mockRestore()
  })

  it('exports the topic the page shows, and lets the report go where no end of the print comes', async () => {
    window.print = vi.fn()
    HTMLImageElement.prototype.decode = vi.fn().mockResolvedValue(undefined)
    await open()
    const title = document.title
    fireEvent.click(card('Topics').getByRole('button', { name: /^Food/ }))
    press('Export')
    const dialog = within(screen.getByRole('dialog'))
    expect(dialog.getByText(/^Casa Vostra “Food” posts and reels, /)).toBeInTheDocument()
    await act(async () => fireEvent.click(dialog.getByRole('button', { name: 'Export' })))
    const paper = document.querySelector('.bb-report')!
    expect(paper).toHaveTextContent(/\d+ “Food” posts and reels/)
    expect(paper).not.toHaveTextContent('Topics')
    await vi.waitFor(() => expect(window.print).toHaveBeenCalled())
    expect(document.title).not.toBe(title)
    act(() => void fireEvent.pointerDown(document.body))
    expect(document.querySelector('.bb-report')).toBeNull()
    expect(document.title).toBe(title)
  })

  it('goes to another period by an arrow, by a bar, and by day, week or month', async () => {
    await open()
    press('Earlier')
    await settle()
    expect(window.location.search).toBe('?at=2026-08-01')
    press(/^May 2026: /)
    await settle()
    expect(screen.getByRole('button', { name: 'Period: May 2026' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('radio', { name: 'Week' }))
    await settle()
    // The last week in what was on screen.
    expect(window.location.search).toBe('?by=week&at=2026-05-25')
  })

  it('compares with any days: the first on the left, then the last on the right', async () => {
    await open()
    press(/^Compared with the average of: 12 months before/)
    const calendar = within(screen.getByRole('dialog', { name: 'Compared with the average of' }))
    const side = (name: string) => within(calendar.getByRole('group', { name }))
    const button = (name: RegExp) => calendar.getByRole('button', { name })
    // The usual dates are marked: 1 Sep 2025 to 31 Aug 2026. Far months are two presses away.
    fireEvent.click(side('First day').getByRole('button', { name: 'September 2025' }))
    fireEvent.click(side('First day').getByRole('button', { name: 'January 2025' }))
    fireEvent.click(side('First day').getByRole('button', { name: '14 Jan 2025' }))
    expect(button(/^To: /)).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(side('Last day').getByRole('button', { name: 'August 2026' }))
    fireEvent.click(side('Last day').getByRole('button', { name: 'Year before' }))
    fireEvent.click(side('Last day').getByRole('button', { name: 'December 2025' }))
    fireEvent.click(side('Last day').getByRole('button', { name: '9 Dec 2025' }))
    expect(button(/^To: 9 Dec 2025/)).toBeInTheDocument()
    fireEvent.click(button(/^Apply$/))
    await settle()
    expect(window.location.search).toBe('?at=2026-09-01&with=2025-01-14..2025-12-09')
    expect(
      screen.getByText(/^Average [\d.]+%, of \d+ posts, 14 Jan – 9 Dec 2025$/),
    ).toBeInTheDocument()
    press(/^Compared with the average of: 14 Jan – 9 Dec 2025/)
    press('Reset')
    expect(window.location.search).toBe('?at=2026-09-01')
  })

  it('takes no last day before the first, and applies nothing half chosen', async () => {
    await open('/insights?at=2026-09-01&with=2026-03-01..2026-03-10')
    press(/^Compared with the average of/)
    const calendar = within(screen.getByRole('dialog'))
    fireEvent.click(
      within(calendar.getByRole('group', { name: 'First day' })).getByRole('button', {
        name: '20 Mar 2026',
      }),
    )
    const last = within(calendar.getByRole('group', { name: 'Last day' }))
    expect(last.getByRole('button', { name: '19 Mar 2026' })).toBeDisabled()
    expect(calendar.getByRole('button', { name: 'Apply' })).toBeDisabled()
    fireEvent.click(last.getByRole('button', { name: '20 Mar 2026' }))
    expect(calendar.getByRole('button', { name: 'Apply' })).toBeEnabled()
  })

  it('shows a whole month chosen on the calendar as that month', async () => {
    await open()
    press(/^Period: September 2026/)
    const calendar = within(screen.getByRole('dialog'))
    const day = (side: string, name: string) =>
      fireEvent.click(
        within(calendar.getByRole('group', { name: side })).getByRole('button', { name }),
      )
    day('First day', 'Month before')
    day('First day', '1 Aug 2026')
    day('Last day', 'Month before')
    day('Last day', '31 Aug 2026')
    fireEvent.click(calendar.getByRole('button', { name: 'Apply' }))
    await settle()
    expect(window.location.search).toBe('?at=2026-08-01')
  })

  it('says why dates out of reach show nothing, with a way back', async () => {
    await open('/insights?dates=2023-01-01..2023-12-31')
    expect(screen.getByText(/^Insights go back to 29 Jul 2024\./)).toBeInTheDocument()
    press('Show this month')
    await settle()
    expect(window.location.search).toBe('')
    expect(card('Overview').getByRole('heading')).toBeInTheDocument()
  })

  it('shows one topic all over the page, and all again on a second press', async () => {
    await open()
    fireEvent.click(card('Topics').getByRole('button', { name: /^Food/ }))
    const all = () => card('Overview').queryByRole('button', { name: /^Only Food/ })
    const some = Number(screen.getByRole('button', { name: /^See all/ }).textContent!.match(/\d+/))
    fireEvent.click(all()!)
    expect(all()).toBeNull()
    expect(
      Number(screen.getByRole('button', { name: /^See all/ }).textContent!.match(/\d+/)),
    ).toBeGreaterThan(some)
  })

  it('opens a post beside the average, and puts a new tag on it', async () => {
    await open()
    fireEvent.click(within(posts()[0]!).getByRole('button'))
    const post = within(screen.getByRole('dialog'))
    for (const n of ['Engagement rate', 'Reach', 'Likes', 'Comments', 'Shares'])
      expect(
        post.getByRole('row', { name: new RegExp(`^${n} [\\d.,k%]+ [\\d.,k%]+$`) }),
      ).toBeVisible()
    fireEvent.click(post.getByRole('button', { name: /^(Tags:|Add a tag)/ }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Find or add a tag' }), {
      target: { value: 'Heritage' },
    })
    await act(async () => {
      fireEvent.click(screen.getByRole('menuitem', { name: 'Add “Heritage”' }))
    })
    expect(post.getByRole('button', { name: /^Tags:.*Heritage/ })).toBeInTheDocument()
    // Escape closes the menu of tags, and only then the post.
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(card('Topics').getByRole('button', { name: /^Heritage/ })).toBeInTheDocument()
  })

  it('counts stories apart, and keeps the choice in the address', async () => {
    await open()
    fireEvent.click(screen.getByRole('radio', { name: 'Stories' }))
    expect(window.location.search).toBe('?at=2026-09-01&show=stories')
    expect(gauge(/^Exit rate/)).toHaveTextContent(/%/)
    expect(screen.queryByRole('region', { name: 'Posts' })).toBeNull()
    for (const n of ['Reach', 'Exit rate', 'Replies', 'Views'])
      expect(within(posts('Stories')[0]!).getByText(n).nextElementSibling).toHaveTextContent(/\d/)
  })

  it('says which channel has no stories, and shows every channel on a press', async () => {
    await open('/insights?on=fb&show=stories')
    expect(screen.getByText(/There are no story numbers from Facebook yet/)).toBeInTheDocument()
    press('Show all platforms')
    expect(posts('Stories').length).toBeGreaterThan(0)
  })

  it('hides a card and brings it back, and keeps that for the next visit', async () => {
    await open()
    press('Arrange')
    expect(screen.getByRole('button', { name: 'Move Best posts' })).toBeInTheDocument()
    press('Hide Topics')
    press('Done')
    expect(screen.queryByRole('region', { name: 'Topics' })).toBeNull()
    expect(window.localStorage.getItem('bb-insights-cards')).toContain('"hidden":["topics"]')
    press('Arrange')
    press('Show Topics')
    press('Done')
    expect(screen.getByRole('region', { name: 'Topics' })).toBeInTheDocument()
    press('Arrange')
    for (const c of ['Overview', 'Best posts', 'Topics', 'Accounts']) press(`Hide ${c}`)
    press('Done')
    expect(screen.getByText(/^Every card is hidden/)).toBeInTheDocument()
    press('Arrange')
    for (const c of ['Overview', 'Best posts', 'Topics', 'Accounts']) press(`Show ${c}`)
  })

  it('puts each brand against its own average on All brands, and a pick opens that brand', async () => {
    await open()
    await act(async () => setAllBrands(true))
    expect(
      screen.getByRole('heading', { name: /^\d of 3 brands (is|are) doing better/ }),
    ).toBeVisible()
    const list = within(screen.getByRole('list', { name: 'Brands' }))
    expect(list.getAllByRole('button')).toHaveLength(3)
    expect(posts()).toHaveLength(4)
    await act(async () => {
      fireEvent.click(list.getByRole('button', { name: /^Temper/ }))
    })
    expect(screen.queryByRole('list', { name: 'Brands' })).toBeNull()
    expect(screen.getByRole('region', { name: 'Overview' })).toBeInTheDocument()
  })
})

describe('the platforms', () => {
  it('are all shown first, and one alone on a press', async () => {
    await open()
    const all = screen.getByRole('radio', { name: 'All platforms' })
    expect(all).toHaveAttribute('aria-checked', 'true')
    fireEvent.click(screen.getByRole('radio', { name: 'Facebook' }))
    expect(all).toHaveAttribute('aria-checked', 'false')
    expect(window.location.search).toContain('on=fb')
    expect(screen.queryByRole('region', { name: 'Accounts' })).toBeNull()
  })
  it('stay in their order whichever is chosen', async () => {
    await open()
    const names = () =>
      within(screen.getByRole('radiogroup', { name: 'Platform' }))
        .getAllByRole('radio')
        .map((r) => r.getAttribute('aria-label') ?? r.textContent)
    const order = names()
    expect(order).toEqual(['All platforms', 'Instagram', 'Facebook'])
    for (const name of ['Facebook', 'Instagram']) {
      fireEvent.click(screen.getByRole('radio', { name }))
      expect(names()).toEqual(order)
    }
  })
})

describe('the calendar', () => {
  it('keeps the chosen last day dark while the pointer passes over others', async () => {
    await open()
    press(/^Compared with/)
    const last = () => within(screen.getByRole('group', { name: 'Last day' }))
    press('14 Sep 2025')
    fireEvent.click(last().getByRole('button', { name: '10 Aug 2026' }))
    fireEvent.pointerEnter(last().getByRole('button', { name: '20 Aug 2026' }), {
      pointerType: 'mouse',
    })
    expect(last().getByRole('button', { name: '10 Aug 2026' })).toHaveClass('bg-ink')
    expect(last().getByRole('button', { name: '20 Aug 2026' })).not.toHaveClass('bg-ink')
  })
  it('shows days on the right as soon as a first day is chosen', async () => {
    await open()
    press(/^Compared with/)
    const last = () => within(screen.getByRole('group', { name: 'Last day' }))
    fireEvent.click(last().getByRole('button', { name: /^August 2026/ }))
    expect(last().queryByRole('button', { name: '10 Aug 2026' })).toBeNull()
    press('14 Sep 2025')
    expect(last().getByRole('button', { name: '10 Aug 2026' })).toBeInTheDocument()
  })
})

describe('Insights on a phone', () => {
  beforeEach(() => {
    window.matchMedia = vi.fn().mockReturnValue({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })
  })
  const item = (name: string) => fireEvent.click(screen.getByRole('menuitemradio', { name }))

  it('shows one answer and one number to a post, the rest closed', async () => {
    await open()
    expect(card('Overview').getByRole('heading')).toHaveTextContent(/^Engagement is /)
    expect(posts()).toHaveLength(4)
    expect(within(posts()[0]!).queryByText('Likes')).toBeNull()
    const topics = screen.getByRole('button', { name: /^(Best topic: .*|Topics)$/ })
    expect(topics).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('region', { name: 'Topics' })).toBeNull()
    fireEvent.click(topics)
    fireEvent.click(card('Topics').getByRole('button', { name: /^Food/ }))
    expect(screen.getByRole('button', { name: 'Only Food: show all tags' })).toBeInTheDocument()
  })

  it('shows all platforms until one is chosen', async () => {
    await open()
    press('Platform: All platforms')
    item('Facebook')
    press('Platform: Facebook')
    expect(screen.getAllByRole('menuitemradio').map((i) => i.textContent)).toEqual([
      'All platforms',
      'Instagram',
      'Facebook',
    ])
  })

  it('opens each choice from the words it changes', async () => {
    await open()
    fireEvent.click(screen.getByRole('radio', { name: 'Stories' }))
    expect(card('Overview').getByRole('heading')).toHaveTextContent(/^Reach is /)
    // The number and the dates of the average are with the chart, which opens from the answer.
    expect(screen.queryByRole('button', { name: /^Read the page by/ })).toBeNull()
    press(/the periods around it$/)
    press('Read the page by: Reach per story')
    item('Exit rate')
    expect(card('Overview').getByRole('heading')).toHaveTextContent(/people leave/)
    press('Average of 12 months before: change')
    expect(screen.getByRole('dialog', { name: /^Compared with/ })).toBeInTheDocument()
    press('14 Sep 2025')
    press('20 Aug 2026')
    press('Apply')
    await settle()
    expect(window.location.search).toBe('?at=2026-09-01&with=2025-09-14..2026-08-20&show=stories')
  })

  it('has the dates alone behind the title', async () => {
    await open()
    press('September 2026: change the dates')
    const sheet = within(screen.getByRole('dialog', { name: 'Dates' }))
    fireEvent.click(sheet.getByRole('radio', { name: 'Week' }))
    await settle()
    expect(window.location.search).toMatch(/by=week/)
    expect(sheet.queryByRole('radio', { name: 'Stories' })).toBeNull()
  })

  it('moves and hides its parts from the foot of the page', async () => {
    await open()
    press('Arrange')
    press('Hide Topics')
    // The number and the dates of the average are chosen there, so it stays.
    expect(screen.queryByRole('button', { name: 'Hide Overview' })).toBeNull()
    press('Done')
    expect(screen.queryByRole('button', { name: /^(Best topic|Topics)/ })).toBeNull()
    press('Arrange')
    press('Show Topics')
  })
})
