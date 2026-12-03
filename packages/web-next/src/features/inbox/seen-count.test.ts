import { describe, expect, it } from 'vitest'

import { reviewsOf } from '@/features/reviews/reviews-store'

import { unread } from './seen-store'

describe('the red badge', () => {
  it('does not count a posted reply the person opens again to edit', () => {
    const brand = 'casa-vostra'
    // A reply posted in this visit, then opened again with Edit.
    const r = reviewsOf(brand).find((x) => x.status !== 'posted')!
    const before = unread([brand], { [r.id]: { turn: 0, posted: 'Thank you!' } }, {})
    const work = { [r.id]: { turn: 0, posted: 'Thank you!', editing: true } }
    expect(unread([brand], work, {})).toBe(before)
  })
})
