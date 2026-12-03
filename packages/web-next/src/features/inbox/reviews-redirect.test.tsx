import { describe, expect, it, vi } from 'vitest'

import Page from '@/app/reviews/page'

import { badge } from './seen-store'

// Reviews was a page of its own until it joined the Inbox: an old link lands on its reviews.
const redirect = vi.fn()
vi.mock('next/navigation', () => ({ redirect: (url: string) => redirect(url) }))

describe('/reviews', () => {
  it('redirects to the Inbox’s reviews, with the look it named', async () => {
    await Page({ searchParams: Promise.resolve({}) })
    expect(redirect).toHaveBeenLastCalledWith('/inbox?view=reviews')
    await Page({ searchParams: Promise.resolve({ look: 'b' }) })
    expect(redirect).toHaveBeenLastCalledWith('/inbox?view=reviews&look=b')
    // A look it does not know is dropped.
    await Page({ searchParams: Promise.resolve({ look: 'z' }) })
    expect(redirect).toHaveBeenLastCalledWith('/inbox?view=reviews')
  })
})

describe('the badge', () => {
  it('says the number up to 99, then 99+', () => {
    expect(badge(1)).toBe('1')
    expect(badge(99)).toBe('99')
    expect(badge(100)).toBe('99+')
    expect(badge(1234)).toBe('99+')
  })
})
