import { describe, expect, it } from 'vitest'

import {
  endAfter,
  endChoices,
  hourAfter,
  nearest,
  nextHour,
  rangeText,
  timesEvery,
  withStart,
} from './time-model'

/** Every half hour: a short list of steps for the end rules. */
const HALF = timesEvery(30)

describe('the event hours', () => {
  it('offers every quarter hour in a list', () => {
    expect(timesEvery(30).at(-1)).toBe('23:30')
    expect(timesEvery(15)).toHaveLength(96)
    expect(timesEvery(15).slice(0, 3)).toEqual(['00:00', '00:15', '00:30'])
  })

  it('a new start keeps an end after it, moves one before it, and all day clears the end', () => {
    expect(withStart({ start: '12:00', end: '20:00' }, '19:00', false)).toEqual({
      start: '19:00',
      end: '20:00',
    })
    expect(withStart({ start: '12:00', end: '18:00' }, '19:00', false)).toEqual({
      start: '19:00',
      end: '20:00',
    })
    expect(withStart({ start: null, end: null }, '19:00', false)).toEqual({
      start: '19:00',
      end: '20:00',
    })
    expect(withStart({ start: '12:00', end: '02:00' }, '22:00', true)).toEqual({
      start: '22:00',
      end: '02:00',
    })
    expect(withStart({ start: '12:00', end: '20:00' }, null, false)).toEqual({
      start: null,
      end: null,
    })
    // An end the person cleared stays cleared when the start moves.
    expect(withStart({ start: '10:00', end: null }, '11:00', false)).toEqual({
      start: '11:00',
      end: null,
    })
    // Overnight too: a 23:59 start's missing end is one that did not fit, not one cleared.
    expect(withStart({ start: '23:59', end: null }, '20:00', true)).toEqual({
      start: '20:00',
      end: '21:00',
    })
    // No end at 23:59 is no end that fits, not one cleared: a new start takes an end again.
    expect(withStart({ start: '23:59', end: null }, '23:30', false)).toEqual({
      start: '23:30',
      end: '23:59',
    })
    expect(hourAfter('23:30')).toBe('23:59')
  })

  it('a start at 23:59 takes no end, since the server refuses an end at the start', () => {
    expect(endAfter('23:59')).toBeNull()
    expect(endAfter('23:30')).toBe('23:59')
    expect(withStart({ start: null, end: null }, '23:59', false)).toEqual({
      start: '23:59',
      end: null,
    })
    expect(withStart({ start: '12:00', end: '23:00' }, '23:59', false)).toEqual({
      start: '23:59',
      end: null,
    })
  })

  it('offers the ends after the start, the event own end too, and all of them overnight', () => {
    expect(endChoices(HALF, '22:00', null, false)).toEqual(['22:30', '23:00', '23:30'])
    expect(endChoices(HALF, '21:30', null, false)).toEqual(['22:00', '22:30', '23:00', '23:30'])
    expect(endChoices(HALF, '22:00', '22:45', false)).toEqual(['22:30', '22:45', '23:00', '23:30'])
    expect(endChoices(HALF, '22:00', null, true)).toHaveLength(48)
    // A late start that lost its end can take 23:59 again.
    expect(endChoices(HALF, '23:30', null, false)).toEqual(['23:59'])
  })
})

describe('the lists', () => {
  it('opens a list on the next full hour, never on midnight, and on 23:45 late at night', () => {
    expect(nextHour(new Date(2026, 11, 1, 14, 10))).toBe('15:00')
    expect(nextHour(new Date(2026, 11, 1, 0, 5))).toBe('01:00')
    expect(nextHour(new Date(2026, 11, 1, 22, 59))).toBe('23:00')
    expect(nextHour(new Date(2026, 11, 1, 23, 40))).toBe('23:45')
  })

  it('scrolls to the nearest time a list holds', () => {
    expect(nearest(['09:00', '09:15', '09:30'], '09:20')).toBe('09:15')
    expect(nearest(['22:30', '23:00'], '10:00')).toBe('22:30')
    expect(nearest([], '10:00')).toBe('10:00')
  })

  it('shows the hours in the closed field', () => {
    expect(rangeText('09:00', '10:00')).toBe('09:00–10:00')
    expect(rangeText('09:00', null)).toBe('09:00')
    expect(rangeText(null, null)).toBe('All day')
  })
})
