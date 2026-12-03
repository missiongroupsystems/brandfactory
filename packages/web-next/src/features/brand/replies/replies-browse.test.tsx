import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { BrandProvider } from '@/features/schedule/posts-store'

import { BrandPage } from '../brand-page'
import { resetBrandKit } from '../brand-store'
import { resetVoiceVersions } from '../voice/versions'
import { resetGuides } from './guide-store'

vi.mock('next/navigation', () => ({
  usePathname: () => '/brand',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}))

beforeEach(() => {
  resetBrandKit()
  resetVoiceVersions()
  resetGuides()
})

/** The Brand page on Casa Vostra. */
function open() {
  render(
    <BrandProvider>
      <BrandPage />
    </BrandProvider>,
  )
  return within(screen.getByRole('region', { name: 'Review replies' }))
}

const settle = () => act(async () => undefined)

describe('the brand page’s section nav', () => {
  it('lists every section and marks the one pressed', () => {
    open()
    const nav = within(screen.getByRole('navigation', { name: 'Sections' }))
    const links = nav.getAllByRole('link')
    expect(links.map((l) => l.textContent)).toEqual([
      'Voice',
      'Review replies',
      'Colours',
      'Logos',
      'Files',
    ])
    fireEvent.click(nav.getByRole('link', { name: 'Logos' }))
    expect(nav.getByRole('link', { name: 'Logos' })).toHaveAttribute('aria-current', 'location')
    expect(nav.getAllByRole('link').filter((l) => l.hasAttribute('aria-current'))).toHaveLength(1)
    // Each item points at its section.
    expect(document.getElementById('review-replies')).toHaveAccessibleName('Review replies')
  })

  it('heads each section with its name in sentence case', () => {
    open()
    expect(screen.getByRole('heading', { level: 2, name: 'Review replies' })).toBeInTheDocument()
  })
})

describe('searching the templates', () => {
  it('filters by name and by words as the person types, and Escape clears it', () => {
    const s = open()
    const search = s.getByRole('searchbox', { name: 'Search templates' })
    fireEvent.change(search, { target: { value: 'dining' } })
    expect(s.getByRole('button', { name: 'Dining limit' })).toBeInTheDocument()
    expect(s.queryByRole('button', { name: 'Food quality' })).not.toBeInTheDocument()
    // The words count too: "kitchen team" is only in the template's text.
    fireEvent.change(search, { target: { value: 'kitchen team' } })
    expect(s.getByRole('button', { name: 'Food' })).toBeInTheDocument()
    expect(s.queryByRole('button', { name: 'Dining limit' })).not.toBeInTheDocument()
    fireEvent.keyDown(search, { key: 'Escape' })
    expect(search).toHaveValue('')
    expect(s.getByRole('button', { name: 'Dining limit' })).toBeInTheDocument()
  })

  it('says so when nothing matches, with a way back', () => {
    const s = open()
    fireEvent.change(s.getByRole('searchbox', { name: 'Search templates' }), {
      target: { value: 'zzzz' },
    })
    expect(s.getByText('No template matches “zzzz”.')).toBeInTheDocument()
    // The words under the empty state, not the × in the field.
    fireEvent.click(s.getByText('Clear search'))
    expect(s.getByRole('button', { name: 'Dining limit' })).toBeInTheDocument()
  })
})

describe('the set height', () => {
  it('scrolls the list inside the section and fades its foot while more is below', () => {
    const s = open()
    const list = s.getByRole('navigation', { name: 'Templates' })
    expect(list).toHaveClass('overflow-y-auto')
    // The page scrolls on past the section: no scroll is trapped in it.
    expect(list).not.toHaveClass('overscroll-contain')
    expect(screen.getByTestId('replies-body')).toHaveClass('md:h-[min(560px,70vh)]')
    expect(screen.getByTestId('replies-pane')).toHaveClass('overflow-y-auto')
    expect(list).not.toHaveAttribute('data-more')
    // jsdom lays nothing out: the list is given more rows than it shows.
    Object.defineProperty(list, 'scrollHeight', { value: 1200, configurable: true })
    Object.defineProperty(list, 'clientHeight', { value: 500, configurable: true })
    fireEvent.scroll(list)
    expect(list).toHaveAttribute('data-more', 'true')
    list.scrollTop = 700
    fireEvent.scroll(list)
    expect(list).not.toHaveAttribute('data-more')
  })

  it('fades the foot while the end marker is out of view, whatever changed the content', () => {
    const seen: Array<(e: Array<{ isIntersecting: boolean }>) => void> = []
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(cb: (e: Array<{ isIntersecting: boolean }>) => void) {
          seen.push(cb)
        }
        observe() {}
        disconnect() {}
      },
    )
    try {
      const s = open()
      const list = s.getByRole('navigation', { name: 'Templates' })
      // The list's observer is the first: its end marker leaves the view, then comes back.
      act(() => seen[0]!([{ isIntersecting: false }]))
      expect(list).toHaveAttribute('data-more', 'true')
      act(() => seen[0]!([{ isIntersecting: true }]))
      expect(list).not.toHaveAttribute('data-more')
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('shows "Tone and contact" in a search only when it is open or named, and keeps it on a press', () => {
    const s = open()
    fireEvent.click(s.getByRole('button', { name: 'Food' }))
    const search = s.getByRole('searchbox', { name: 'Search templates' })
    fireEvent.change(search, { target: { value: 'dining' } })
    expect(s.queryByRole('button', { name: 'Tone and contact' })).not.toBeInTheDocument()
    fireEvent.change(search, { target: { value: 'cont' } })
    expect(s.getByRole('button', { name: 'Tone and contact' })).toBeInTheDocument()
    // Open, then a search that does not name it: it stays, and a press on a result keeps it.
    fireEvent.click(s.getByRole('button', { name: 'Tone and contact' }))
    fireEvent.change(search, { target: { value: 'dining' } })
    expect(s.getByRole('button', { name: 'Tone and contact' })).toBeInTheDocument()
    fireEvent.click(s.getByRole('button', { name: 'Dining limit' }))
    expect(s.getByRole('button', { name: 'Tone and contact' })).toBeInTheDocument()
  })

  it('opens a menu upward when the pane has no room below it', () => {
    const s = open()
    fireEvent.click(s.getByRole('button', { name: 'New template' }))
    const button = s.getByRole('button', { name: 'Sentiment: Positive' })
    const at = (top: number) =>
      ({ top, bottom: top + 42, left: 0, right: 0, width: 0, height: 42, x: 0, y: top }) as DOMRect
    button.getBoundingClientRect = () => at(720)
    screen.getByTestId('replies-pane').getBoundingClientRect = () => ({ ...at(100), bottom: 760 })
    fireEvent.click(button)
    expect(s.getByRole('menu', { name: 'Sentiment' })).toHaveAttribute('data-side', 'top')
    fireEvent.click(button)
    button.getBoundingClientRect = () => at(200)
    fireEvent.click(button)
    expect(s.getByRole('menu', { name: 'Sentiment' })).toHaveAttribute('data-side', 'bottom')
  })

  it('keeps "Tone and contact" in the list while it is open and a search runs', () => {
    const s = open()
    fireEvent.change(s.getByRole('searchbox', { name: 'Search templates' }), {
      target: { value: 'dining' },
    })
    expect(s.getByRole('button', { name: 'Tone and contact' })).toHaveAttribute(
      'aria-current',
      'true',
    )
  })
})

describe('the sentiment groups', () => {
  it('folds a group shut and open again, with its count', () => {
    const s = open()
    const positive = s.getByRole('button', { name: 'Positive, 5 templates' })
    expect(positive).toHaveAttribute('aria-expanded', 'true')
    expect(s.getByRole('button', { name: 'Service' })).toBeInTheDocument()
    fireEvent.click(positive)
    expect(positive).toHaveAttribute('aria-expanded', 'false')
    expect(s.queryByRole('button', { name: 'Service' })).not.toBeInTheDocument()
    // The other group stays open.
    expect(s.getByRole('button', { name: 'Dining limit' })).toBeInTheDocument()
    fireEvent.click(positive)
    expect(s.getByRole('button', { name: 'Service' })).toBeInTheDocument()
  })
})

describe('a new template', () => {
  it('takes a name, a sentiment and words with a placeholder, previews them and is picked after save', async () => {
    const s = open()
    // The group it joins is shut and a search hides it: the save shows it all the same.
    fireEvent.click(s.getByRole('button', { name: 'Negative, 7 templates' }))
    fireEvent.change(s.getByRole('searchbox', { name: 'Search templates' }), {
      target: { value: 'dining' },
    })
    fireEvent.click(s.getByRole('button', { name: 'New template' }))
    const form = within(s.getByRole('form', { name: 'New template' }))
    fireEvent.change(form.getByRole('textbox', { name: 'Name' }), {
      target: { value: 'Late table' },
    })
    fireEvent.click(form.getByRole('button', { name: 'Sentiment: Positive' }))
    fireEvent.click(form.getByRole('menuitemradio', { name: 'Negative' }))
    expect(form.getByRole('button', { name: 'Sentiment: Negative' })).toBeInTheDocument()
    const text = form.getByRole('textbox', { name: 'Template text' })
    fireEvent.change(text, { target: { value: 'Sorry, ' } })
    ;(text as HTMLTextAreaElement).setSelectionRange(7, 7)
    // The brand writes the name as {Name}: the first chip inserts it where the cursor is.
    fireEvent.click(form.getByRole('button', { name: 'Insert {Name}' }))
    expect(text).toHaveValue('Sorry, {Name}')
    const preview = within(form.getByRole('group', { name: 'Preview' }))
    expect(preview.getByText('{Name}')).toBeInTheDocument()
    fireEvent.click(form.getByRole('button', { name: 'Save template' }))
    await settle()
    const row = s.getByRole('button', { name: 'Late table' })
    expect(row).toHaveAttribute('aria-current', 'true')
    expect(s.getByRole('button', { name: 'Negative, 8 templates' })).toHaveAttribute(
      'aria-expanded',
      'true',
    )
    expect(s.getByRole('searchbox', { name: 'Search templates' })).toHaveValue('')
    expect(s.getByText('Negative review')).toBeInTheDocument()
    expect(s.getByRole('heading', { name: 'Late table' })).toBeInTheDocument()
  })

  it('a second New opens a fresh form, with no errors from the first', () => {
    const s = open()
    fireEvent.click(s.getByRole('button', { name: 'New template' }))
    fireEvent.click(s.getByRole('button', { name: 'Save template' }))
    expect(s.getByText('Give the template a name.')).toBeInTheDocument()
    fireEvent.click(s.getByRole('button', { name: 'New template' }))
    expect(s.queryByText('Give the template a name.')).not.toBeInTheDocument()
    expect(s.getByRole('textbox', { name: 'Name' })).toHaveFocus()
  })

  it('opens the sentiment menu from the keyboard and closes it with Escape', () => {
    const s = open()
    fireEvent.click(s.getByRole('button', { name: 'New template' }))
    const button = s.getByRole('button', { name: 'Sentiment: Positive' })
    fireEvent.keyDown(button, { key: 'ArrowDown' })
    expect(s.getByRole('menu', { name: 'Sentiment' })).toBeInTheDocument()
    fireEvent.keyDown(s.getByRole('menuitemradio', { name: 'Positive' }), { key: 'Escape' })
    expect(s.queryByRole('menu', { name: 'Sentiment' })).not.toBeInTheDocument()
    // The form stays open: the Escape was the menu's.
    expect(s.getByRole('form', { name: 'New template' })).toBeInTheDocument()
  })

  it('Cancel leaves nothing behind', () => {
    const s = open()
    fireEvent.click(s.getByRole('button', { name: 'New template' }))
    fireEvent.click(s.getByRole('button', { name: 'Cancel' }))
    expect(s.queryByRole('form', { name: 'New template' })).not.toBeInTheDocument()
    expect(s.getByRole('button', { name: 'Tone and contact' })).toHaveAttribute(
      'aria-current',
      'true',
    )
  })
})
