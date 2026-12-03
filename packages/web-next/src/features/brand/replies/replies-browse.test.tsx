import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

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
afterEach(() => window.history.replaceState(null, '', '/'))

/** The Brand page on Casa Vostra, in look A unless `look` says otherwise. */
function open(look?: 'a' | 'b') {
  window.history.replaceState(null, '', look ? `/brand?look=${look}` : '/brand')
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

describe('look A: sentiment groups', () => {
  it('folds a group shut and open again, with its count', () => {
    const s = open('a')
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

describe('look B: a sentiment filter', () => {
  it('shows one sentiment’s templates from the menu, with a check on the one in use', () => {
    const s = open('b')
    expect(s.queryByRole('button', { name: /templates$/ })).not.toBeInTheDocument()
    fireEvent.click(s.getByRole('button', { name: 'Sentiment: All' }))
    expect(s.getByRole('menuitemradio', { name: /^All/ })).toHaveAttribute('aria-checked', 'true')
    fireEvent.click(s.getByRole('menuitemradio', { name: /^Negative/ }))
    expect(s.getByRole('button', { name: 'Dining limit' })).toBeInTheDocument()
    expect(s.queryByRole('button', { name: 'Service' })).not.toBeInTheDocument()
  })
})

describe('a new template', () => {
  it('takes a name, a sentiment and words with a placeholder, previews them and is picked after save', async () => {
    const s = open()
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
    expect(s.getByText('Negative review')).toBeInTheDocument()
    expect(s.getByRole('heading', { name: 'Late table' })).toBeInTheDocument()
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
