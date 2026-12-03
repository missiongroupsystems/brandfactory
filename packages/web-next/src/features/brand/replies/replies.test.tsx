import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { REVIEW_GUIDES } from '@/data/review-guides'
import { BrandProvider } from '@/features/schedule/posts-store'

import { BrandPage } from '../brand-page'
import { resetBrandKit } from '../brand-store'
import { resetVoiceVersions } from '../voice/versions'
import { cleaned, newCase, problemOf, resetGuides, saveGuide, whenOf } from './guide-store'

vi.mock('next/navigation', () => ({
  usePathname: () => '/brand',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}))

beforeEach(() => {
  resetBrandKit()
  resetVoiceVersions()
  resetGuides()
})
/** The Brand page, on Casa Vostra, the demo's first brand. */
function open() {
  render(
    <BrandProvider>
      <BrandPage />
    </BrandProvider>,
  )
  return within(screen.getByRole('region', { name: 'Review replies' }))
}

/** Lets the demo's save land. */
const settle = () => act(async () => undefined)

describe('Review replies on the Brand page', () => {
  it('opens on the tone and contact, edits in place and saves a new version', async () => {
    const s = open()
    expect(s.getByText('Contact')).toBeInTheDocument()
    expect(s.getByText('raffles@casavostra.sg')).toBeInTheDocument()
    expect(s.getByRole('button', { name: 'Dining limit' })).toBeInTheDocument()
    fireEvent.click(s.getByRole('button', { name: 'Edit' }))
    fireEvent.change(s.getByRole('textbox', { name: 'Default email' }), {
      target: { value: 'hello@casavostra.sg' },
    })
    fireEvent.click(s.getByRole('button', { name: 'Save' }))
    await settle()
    expect(s.getByText('hello@casavostra.sg')).toBeInTheDocument()
    expect(s.getByText('v2')).toBeInTheDocument()
  })

  it('an edit opened before someone else saved is refused, and keeps its words', async () => {
    const s = open()
    fireEvent.click(s.getByRole('button', { name: 'Edit' }))
    // Someone saves v2 meanwhile.
    await act(() => saveGuide('casa-vostra', REVIEW_GUIDES['casa-vostra']!, 1))
    fireEvent.change(s.getByRole('textbox', { name: 'Default email' }), {
      target: { value: 'hello@casavostra.sg' },
    })
    fireEvent.click(s.getByRole('button', { name: 'Save' }))
    await settle()
    // Still open, with the words typed: the person decides what to keep.
    expect(s.getByRole('textbox', { name: 'Default email' })).toHaveValue('hello@casavostra.sg')
    expect(await saveGuide('casa-vostra', REVIEW_GUIDES['casa-vostra']!, 1)).toBe(false)
  })

  it('will not save an email that is not one', async () => {
    const s = open()
    fireEvent.click(s.getByRole('button', { name: 'Edit' }))
    fireEvent.change(s.getByRole('textbox', { name: 'Default email' }), {
      target: { value: 'not an email' },
    })
    fireEvent.click(s.getByRole('button', { name: 'Save' }))
    await settle()
    expect(s.getByRole('textbox', { name: 'Default email' })).toHaveAttribute(
      'aria-invalid',
      'true',
    )
    expect(s.getByRole('button', { name: 'Save' })).toBeInTheDocument()
  })

  it('the index picks a template, its placeholders marked, and an edit of it saves', async () => {
    const s = open()
    fireEvent.click(s.getByRole('button', { name: 'Dining limit' }))
    // A placeholder reads in its own quiet tint.
    expect(s.getAllByText('{Name}').length).toBeGreaterThan(0)
    fireEvent.click(s.getByRole('button', { name: 'Edit' }))
    fireEvent.change(s.getByRole('textbox', { name: 'Name' }), {
      target: { value: 'Seating time' },
    })
    fireEvent.click(s.getByRole('button', { name: 'Save template' }))
    await settle()
    expect(s.getByRole('button', { name: 'Seating time' })).toBeInTheDocument()
    expect(s.queryByRole('button', { name: 'Dining limit' })).not.toBeInTheDocument()
  })

  it('a template saved while the tone is open, then the tone saves too', async () => {
    const s = open()
    fireEvent.click(s.getByRole('button', { name: 'Edit' }))
    fireEvent.change(s.getByRole('textbox', { name: 'Tone' }), { target: { value: 'Warm.' } })
    fireEvent.click(s.getByRole('button', { name: 'Food quality' }))
    fireEvent.click(s.getByRole('button', { name: 'Edit' }))
    fireEvent.change(s.getByRole('textbox', { name: 'Name' }), {
      target: { value: 'The food' },
    })
    fireEvent.click(s.getByRole('button', { name: 'Save template' }))
    await settle()
    expect(s.getByRole('button', { name: 'The food' })).toBeInTheDocument()
    // The tone waits under its item, with its words, and saves on top of the template.
    fireEvent.click(s.getByRole('button', { name: 'Tone and contact' }))
    expect(s.getByRole('textbox', { name: 'Tone' })).toHaveValue('Warm.')
    fireEvent.click(s.getByRole('button', { name: 'Save' }))
    await settle()
    expect(s.getByText('Warm.')).toBeInTheDocument()
    expect(s.getByRole('button', { name: 'The food' })).toBeInTheDocument()
    expect(s.getByText('v3')).toBeInTheDocument()
  })

  it('a new template joins its sentiment in the index', async () => {
    const s = open()
    fireEvent.click(s.getByRole('button', { name: 'Food quality' }))
    expect(s.getByRole('heading', { name: 'Food quality' })).toBeInTheDocument()
    fireEvent.click(s.getByRole('button', { name: 'New template' }))
    fireEvent.change(s.getByRole('textbox', { name: 'Name' }), {
      target: { value: 'Birthday cake' },
    })
    fireEvent.change(s.getByRole('textbox', { name: 'Template text' }), {
      target: { value: 'Thank you, {Name}, for celebrating with us.' },
    })
    fireEvent.click(s.getByRole('button', { name: 'Save template' }))
    await settle()
    expect(s.getByRole('button', { name: 'Birthday cake' })).toBeInTheDocument()
  })
})

describe('Review replies when the guide changes under it', () => {
  it('will not save a new template with no name and no words', async () => {
    const s = open()
    fireEvent.click(s.getByRole('button', { name: 'New template' }))
    fireEvent.click(s.getByRole('button', { name: 'Save template' }))
    await settle()
    // Still open, and each missing part says so under its field.
    expect(s.getByRole('textbox', { name: 'Name' })).toHaveAttribute('aria-invalid', 'true')
    expect(s.getByText('Give the template a name.')).toBeInTheDocument()
    expect(s.getByText('Write the words of the reply.')).toBeInTheDocument()
    expect(s.queryByText('v2')).not.toBeInTheDocument()
  })

  it('shows the tone and contact once the template on screen is gone', async () => {
    const s = open()
    fireEvent.click(s.getByRole('button', { name: 'Dining limit' }))
    const g = REVIEW_GUIDES['casa-vostra']!
    // Someone else deletes it.
    await act(() =>
      saveGuide(
        'casa-vostra',
        { ...g, cases: g.cases.filter((c) => c.label !== 'Dining limit') },
        1,
      ),
    )
    expect(s.getByText('raffles@casavostra.sg')).toBeInTheDocument()
  })

  it('says a brand with no templates drafts in its voice', async () => {
    const g = REVIEW_GUIDES['casa-vostra']!
    await saveGuide('casa-vostra', { ...g, cases: [] }, 1)
    const s = open()
    expect(s.getByText(/No templates yet/)).toBeInTheDocument()
  })
})

describe('the guide’s rules on the page', () => {
  const guide = REVIEW_GUIDES['casa-vostra']!

  it('trims a guide and leaves out its blank parts before a save', () => {
    const next = cleaned({
      ...guide,
      tone: '  Warm. ',
      pairs: [{ adopt: ' ', avoid: '' }],
      emails: [...guide.emails, { label: 'Empty', email: ' ', location: null }],
      cases: [...guide.cases, newCase(guide, 'mixed')],
    })
    expect(next.tone).toBe('Warm.')
    expect(next.pairs).toEqual([])
    expect(next.emails).toHaveLength(4)
    expect(next.cases).toHaveLength(guide.cases.length)
  })

  it('a no-words rule takes its own hint along, and leaves the team’s own words', () => {
    const s = open()
    // The first "Rating without review" is the positive one, for 4–5 stars.
    fireEvent.click(s.getAllByRole('button', { name: 'Rating without review' })[0]!)
    fireEvent.click(s.getByRole('button', { name: 'Edit' }))
    const hints = () =>
      (s.getAllByRole('textbox', { name: 'Applies when' }) as HTMLInputElement[]).map(
        (f) => f.value,
      )
    expect(hints()).toContain('No written review; 4–5 stars')
    fireEvent.click(s.getByRole('button', { name: /^From stars/ }))
    fireEvent.click(s.getByRole('menuitemradio', { name: '5 ★' }))
    expect(hints()).toContain('No written review; 5 stars')
    expect(hints()).not.toContain('No written review; 4–5 stars')
  })

  it('says why a guide cannot be saved', () => {
    expect(problemOf(guide)).toBe(null)
    expect(problemOf({ ...guide, email: 'x' })).toMatch(/default email/)
    const unnamed = { ...newCase(guide, 'positive'), text: 'Thanks.' }
    expect(problemOf({ ...guide, cases: [unnamed] })).toMatch(/needs a name/)
    // A row the person named is never dropped without a word.
    const wordless = { ...newCase(guide, 'positive'), label: 'Birthdays' }
    expect(problemOf({ ...guide, cases: [wordless] })).toBe('Birthdays needs its words.')
    expect(
      problemOf({ ...guide, emails: [{ label: 'Orchard', email: ' ', location: null }] }),
    ).toBe('Orchard needs its email.')
  })

  it('gives each new template an id the guide does not hold, and reads its stars', () => {
    const c = newCase(guide, 'positive')
    expect(guide.cases.some((x) => x.id === c.id)).toBe(false)
    expect(whenOf({ ...c, noText: true, minStars: 1, maxStars: 2 })).toBe(
      'No written review; 1–2 stars',
    )
  })
})
