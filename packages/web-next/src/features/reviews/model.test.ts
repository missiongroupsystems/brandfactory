import { describe, expect, it } from 'vitest'

import { BRAND_KIT } from '@/data/brand-kit'
import { BRANDS } from '@/data/brands'
import { REVIEWS_BY_BRAND, type Review } from '@/data/reviews'

import {
  average,
  counts,
  draftOf,
  filtered,
  googleAgo,
  ordered,
  replyOf,
  statusOf,
  templateOf,
  type Work,
} from './model'

const review = (over: Partial<Review>): Review => ({
  id: 'x',
  brandId: 'casa-vostra',
  author: 'A B',
  stars: 4,
  text: 'Good.',
  minutes: 60,
  status: 'needs-reply',
  drafts: ['one', 'two'],
  ...over,
})

const ALL = Object.values(REVIEWS_BY_BRAND).flat()

describe('the demo reviews', () => {
  it('give every demo brand reviews in all three states, with unique ids', () => {
    for (const b of BRANDS) {
      const s = new Set(REVIEWS_BY_BRAND[b.id].map((r) => r.status))
      expect(s).toEqual(new Set(['needs-reply', 'drafted', 'posted']))
    }
    expect(new Set(ALL.map((r) => r.id)).size).toBe(ALL.length)
  })

  it('carry two drafts for each open review and a reply for each posted one, for their own brand', () => {
    for (const r of ALL) {
      expect(BRAND_KIT[r.brandId]).toBeDefined()
      if (r.status === 'posted') {
        expect(r.reply?.text).toBeTruthy()
        expect(r.reply!.minutes).toBeLessThanOrEqual(r.minutes)
      } else {
        // A rating with no words by the guide's template has the one reply: the template, filled.
        expect(r.drafts).toHaveLength(!r.text && r.templates ? 1 : 2)
        expect(r.reply).toBeUndefined()
      }
      // Each draft by a template names it.
      if (r.templates) expect(r.templates).toHaveLength(r.drafts.length)
    }
  })

  it('never use a word the brand kit says to avoid', () => {
    for (const r of ALL)
      for (const d of r.drafts)
        for (const w of BRAND_KIT[r.brandId].voice.words)
          expect(d.toLowerCase()).not.toContain(w.avoid.toLowerCase())
  })
})

describe('statusOf, draftOf and replyOf', () => {
  it('read the loaded state when the team has done nothing', () => {
    const r = review({ status: 'drafted' })
    expect(statusOf(r)).toBe('drafted')
    expect(draftOf(r)).toBe('one')
    expect(draftOf(review({ drafts: [] }))).toBe('')
    expect(statusOf(review({ drafts: [] }))).toBe('needs-reply')
  })

  it('show a review to reply to with its first draft already in the box, with no click', () => {
    const r = review({ status: 'needs-reply' })
    expect(draftOf(r)).toBe('one')
    expect(statusOf(r)).toBe('drafted')
    // A posted review gets no draft.
    expect(draftOf(review({ status: 'posted' }))).toBe('')
  })

  it('follow the team: a written draft, an emptied box, a post', () => {
    const r = review({})
    expect(statusOf(r, { turn: 0, draft: 'hi' })).toBe('drafted')
    expect(statusOf(review({ status: 'drafted' }), { turn: 0, draft: '  ' })).toBe('needs-reply')
    expect(statusOf(r, { turn: 0, posted: 'thanks' })).toBe('posted')
    expect(replyOf(r, { turn: 0, posted: 'thanks' })).toBe('thanks')
  })
})

describe('ordered and filtered', () => {
  const rs = [
    review({ id: 'new-5', stars: 5, minutes: 10 }),
    review({ id: 'old-1', stars: 1, minutes: 900 }),
    review({
      id: 'posted',
      status: 'posted',
      minutes: 5,
      drafts: [],
      reply: { text: 'r', minutes: 1 },
    }),
    review({ id: 'mid-3', stars: 3, minutes: 100, status: 'drafted' }),
  ]

  it('puts the worst open ratings first, then the newest, and the posted last', () => {
    expect(ordered(rs, {}).map((r) => r.id)).toEqual(['old-1', 'new-5', 'mid-3', 'posted'])
  })

  it('keeps a review posted in this visit where it was', () => {
    const work: Work = { 'old-1': { turn: 0, posted: 'sorry' } }
    expect(ordered(rs, work).map((r) => r.id)[0]).toBe('new-5')
    expect(ordered(rs, work, new Set(['old-1'])).map((r) => r.id)[0]).toBe('old-1')
  })

  it('shows what is to reply, what is posted, or all; and the critical ratings alone', () => {
    const ids = (show: 'to-reply' | 'posted' | 'all', rating: 'all' | 'critical' = 'all') =>
      filtered(rs, {}, show, rating).map((r) => r.id)
    expect(ids('to-reply')).toEqual(['new-5', 'old-1', 'mid-3'])
    expect(ids('posted')).toEqual(['posted'])
    expect(ids('all')).toHaveLength(4)
    expect(ids('to-reply', 'critical')).toEqual(['old-1', 'mid-3'])
    const work: Work = { 'new-5': { turn: 0, posted: 'ty' } }
    expect(filtered(rs, work, 'to-reply', 'all').map((r) => r.id)).not.toContain('new-5')
    expect(filtered(rs, work, 'to-reply', 'all', new Set(['new-5'])).map((r) => r.id)).toContain(
      'new-5',
    )
  })
})

describe('counts and average', () => {
  it('count each state, the work included', () => {
    const rs = [
      review({ id: 'a', drafts: [] }),
      review({ id: 'b', status: 'drafted' }),
      review({ id: 'c' }),
    ]
    expect(counts(rs, { c: { turn: 0, posted: 'x' } })).toEqual({
      total: 3,
      needs: 1,
      drafted: 1,
      posted: 1,
      toReply: 2,
    })
  })

  it('averages to one decimal, and says nothing for no reviews', () => {
    expect(average([review({ stars: 5 }), review({ stars: 4 }), review({ stars: 4 })])).toBe('4.3')
    expect(average([])).toBeNull()
  })
})

describe('googleAgo', () => {
  it.each([
    [0, 'Just now'],
    [1, 'a minute ago'],
    [45, '45 minutes ago'],
    [60, 'an hour ago'],
    [180, '3 hours ago'],
    [1440, 'a day ago'],
    [4 * 1440, '4 days ago'],
    [8 * 1440, 'a week ago'],
    [19 * 1440, '2 weeks ago'],
    [40 * 1440, 'a month ago'],
    [400 * 1440, 'a year ago'],
  ])('%i minutes is "%s"', (m, said) => expect(googleAgo(m)).toBe(said))
})

describe('what each draft used', () => {
  // One brand, two drafts: the first from a template, the second in the voice.
  const r = review({ status: 'drafted', drafts: ['one', 'two'], templates: ['Food', null] })
  const at = (draft: string, editing = false) => ({ turn: 0, draft, editing, shown: true })

  it('names the template of the draft on screen, and no other', () => {
    expect(templateOf(r)).toBe('Food')
    expect(templateOf(r, at('two'))).toBeNull()
  })

  it('names nothing for the team’s own words or an edit', () => {
    expect(templateOf(r, at('mine'))).toBeNull()
    expect(templateOf(r, at('one', true))).toBeNull()
  })
})
