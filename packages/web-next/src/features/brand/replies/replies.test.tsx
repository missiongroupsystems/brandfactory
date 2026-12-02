import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { REVIEW_GUIDES } from '@/data/review-guides'
import { BrandProvider } from '@/features/schedule/posts-store'

import { BrandPage } from '../brand-page'
import { resetBrandKit } from '../brand-store'
import { resetVoiceVersions } from '../voice/versions'
import { cleaned, newCase, problemOf, resetGuides, whenOf } from './guide-store'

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

/** The Brand page in a look (`?look=`), on Casa Vostra, the demo's first brand. */
function open(look: 'a' | 'b' | 'c') {
  window.history.replaceState(null, '', `/brand?look=${look}`)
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
  it('A: reads as the page, edits in place and saves a new version', async () => {
    const s = open('a')
    expect(s.getByText('Contact')).toBeInTheDocument()
    expect(s.getByText('raffles@casavostra.sg')).toBeInTheDocument()
    expect(s.getByText('Dining limit')).toBeInTheDocument()
    // A placeholder reads in its own quiet tint.
    expect(s.getAllByText('{Name}').length).toBeGreaterThan(0)
    fireEvent.click(s.getByRole('button', { name: 'Edit review replies' }))
    fireEvent.change(s.getByRole('textbox', { name: 'Default email' }), {
      target: { value: 'hello@casavostra.sg' },
    })
    fireEvent.click(s.getByRole('button', { name: 'Save' }))
    await settle()
    expect(s.getByText('hello@casavostra.sg')).toBeInTheDocument()
    expect(s.getByText('v2')).toBeInTheDocument()
  })

  it('A: will not save an email that is not one', async () => {
    const s = open('a')
    fireEvent.click(s.getByRole('button', { name: 'Edit review replies' }))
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

  it('B: a tab per sentiment, a row opens, and an edit of one template saves', async () => {
    const s = open('b')
    fireEvent.click(s.getByRole('tab', { name: /Negative/ }))
    fireEvent.click(s.getByRole('button', { name: /Dining limit/ }))
    fireEvent.click(s.getByRole('button', { name: 'Edit' }))
    fireEvent.change(s.getByRole('textbox', { name: 'Template name' }), {
      target: { value: 'Seating time' },
    })
    fireEvent.click(s.getByRole('button', { name: 'Save' }))
    await settle()
    expect(s.getByText('Seating time')).toBeInTheDocument()
    expect(s.queryByText('Dining limit')).not.toBeInTheDocument()
  })

  it('C: the index picks a template, and a new one joins its sentiment', async () => {
    const s = open('c')
    fireEvent.click(s.getByRole('button', { name: 'Food quality' }))
    expect(s.getByText(/We take great care of the quality of food/)).toBeInTheDocument()
    fireEvent.click(s.getByRole('button', { name: '+ New template' }))
    fireEvent.change(s.getByRole('textbox', { name: 'Template name' }), {
      target: { value: 'Birthday cake' },
    })
    fireEvent.change(s.getByRole('textbox', { name: 'Template' }), {
      target: { value: 'Thank you, {Name}, for celebrating with us.' },
    })
    fireEvent.click(s.getByRole('button', { name: 'Save' }))
    await settle()
    expect(s.getByRole('button', { name: 'Birthday cake' })).toBeInTheDocument()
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
