import { beforeEach, describe, expect, it } from 'vitest'

import { REVIEWS_BY_BRAND } from '@/data/reviews'

import { counts, draftOf, statusOf } from './model'
import {
  allReviews,
  editDraft,
  postReply,
  regenerate,
  resetReviews,
  reviewsOf,
  reviewWork,
} from './reviews-store'

beforeEach(() => resetReviews())

const needs = REVIEWS_BY_BRAND['casa-vostra'].find((r) => r.status === 'needs-reply')!
const drafted = REVIEWS_BY_BRAND['casa-vostra'].find((r) => r.status === 'drafted')!
const w = (id: string) => reviewWork()[id]

describe('the reviews store', () => {
  it('shows the first draft of a review to reply to with no click, then Regenerate gives the next, round again', () => {
    expect(draftOf(needs, w(needs.id))).toBe(needs.drafts[0])
    expect(statusOf(needs, w(needs.id))).toBe('drafted')
    regenerate(needs)
    expect(draftOf(needs, w(needs.id))).toBe(needs.drafts[1])
    regenerate(needs)
    expect(draftOf(needs, w(needs.id))).toBe(needs.drafts[0])
  })

  it('gives the next AI draft on Regenerate after the team typed over the first', () => {
    editDraft(needs.id, 'Sorry, Wei Ling.')
    expect(draftOf(needs, w(needs.id))).toBe('Sorry, Wei Ling.')
    regenerate(needs)
    expect(draftOf(needs, w(needs.id))).toBe(needs.drafts[1])
    regenerate(needs)
    expect(draftOf(needs, w(needs.id))).toBe(needs.drafts[0])
  })

  it('gives a loaded draft’s second draft on its first Regenerate', () => {
    regenerate(drafted)
    expect(draftOf(drafted, w(drafted.id))).toBe(drafted.drafts[1])
  })

  it('keeps an edit, and Post puts the edited words on Google', () => {
    editDraft(drafted.id, 'Thank you, Daniel.')
    expect(draftOf(drafted, w(drafted.id))).toBe('Thank you, Daniel.')
    postReply(drafted.id, ' Thank you, Daniel. ')
    expect(statusOf(drafted, w(drafted.id))).toBe('posted')
    expect(w(drafted.id)!.posted).toBe('Thank you, Daniel.')
  })

  it('posts nothing empty, and an emptied box needs a reply again', () => {
    editDraft(needs.id, '')
    postReply(needs.id, '   ')
    expect(statusOf(needs, w(needs.id))).toBe('needs-reply')
  })

  it('counts one brand, or every brand for All brands', () => {
    expect(counts(reviewsOf('casa-vostra'), reviewWork()).toReply).toBe(5)
    postReply(needs.id, 'Thanks')
    expect(counts(reviewsOf('casa-vostra'), reviewWork()).toReply).toBe(4)
    expect(allReviews(['casa-vostra', 'temper', 'carlitos'])).toHaveLength(
      Object.values(REVIEWS_BY_BRAND).flat().length,
    )
  })
})
