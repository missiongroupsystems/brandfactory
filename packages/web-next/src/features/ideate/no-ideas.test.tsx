import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { IDEAS_BY_BRAND, showMoodboard, showPasted } from '@/data/ideas'
import { BrandProvider } from '@/features/schedule/posts-store'

import { IdeatePage } from './ideate-page'
import { connectSource, pasteLink, resetIdeas, showIdeas } from './ideas-store'

vi.mock('next/navigation', () => ({
  usePathname: () => '/ideate',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}))

vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    disconnect() {}
  },
)

const CASA = 'casa-vostra' as const
const demo = IDEAS_BY_BRAND[CASA]

beforeEach(() => resetIdeas())
afterEach(() => {
  showMoodboard(CASA, { references: demo.references, boards: demo.boards })
  showPasted(CASA, [])
})

const open = (view?: 'board' | 'ideas') =>
  render(
    <BrandProvider>
      <IdeatePage view={view} />
    </BrandProvider>,
  )

describe('the empty moodboard', () => {
  it('says "No ideas yet" with no pins and no button without Pinterest, and leaves with a pin', () => {
    // A source is on (here TikTok saves) but the board has nothing: the page was blank. Connecting
    // a source has its own view, so the empty state offers no "Connect" button; "+" stays.
    showMoodboard(CASA, { references: [], boards: [] })
    act(() => connectSource(CASA, 'tt'))
    open()
    const empty = screen.getByRole('region', { name: 'No ideas yet' })
    expect(screen.getByRole('heading', { name: 'No ideas yet' })).toBeInTheDocument()
    expect(empty).toHaveTextContent('Saved posts show here.')
    expect(empty.querySelector('button')).toBeNull()
    expect(screen.getByRole('button', { name: 'Add a source' })).toBeInTheDocument()

    // A pasted link is a pin: the empty state goes.
    act(() => {
      connectSource(CASA, 'dm')
      pasteLink(CASA, { ...demo.references[0]!, id: 'pasted-1', platform: 'ig' })
    })
    expect(screen.queryByRole('heading', { name: 'No ideas yet' })).toBeNull()
  })

  it('shows a quiet "Nothing in" for an empty folder, whose "Show all" goes back to All', () => {
    // The board has Pinterest pins; Shared has nothing.
    showMoodboard(CASA, { references: [], boards: demo.boards })
    act(() => {
      connectSource(CASA, 'pinterest')
      connectSource(CASA, 'dm')
    })
    open()
    expect(screen.queryByText('Nothing in Shared')).toBeNull()
    fireEvent.click(screen.getByRole('tab', { name: /Shared/ }))
    expect(screen.getByText('Nothing in Shared')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'No ideas yet' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Show all' }))
    expect(screen.getByRole('tab', { name: 'All', selected: true })).toBeInTheDocument()
    expect(screen.queryByText('Nothing in Shared')).toBeNull()
  })
})

describe('no current ideas', () => {
  it('says "No ideas yet", and its "New idea" opens the moodboard', () => {
    act(() => showIdeas(CASA, []))
    open('ideas')
    expect(screen.getByRole('heading', { name: 'No ideas yet' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'New idea' }))
    expect(screen.getByText('Bring in your moodboard')).toBeInTheDocument()
  })
})
