import { describe, expect, it } from 'vitest'

import {
  endAfter,
  endChoices,
  endInHour,
  hourAfter,
  nearest,
  nextHour,
  parseTime,
  rangeText,
  splitTime,
  joinTime,
  looksWhole,
  mayBeTime,
  stepTime,
  timeLookOf,
  timesEvery,
  TIMES,
  typedEnd,
  typedStart,
  withStart,
} from './time-model'

describe('the event hours, in every look', () => {
  it('reads the look from the address, and no flag is the select', () => {
    expect(timeLookOf('?look=a')).toBe('a')
    expect(timeLookOf('?brand=x&look=c')).toBe('c')
    expect(timeLookOf('?look=d')).toBeNull()
    expect(timeLookOf('')).toBeNull()
  })

  it('offers every half hour in the select, and every quarter hour in a list', () => {
    expect(TIMES).toHaveLength(48)
    expect(TIMES.at(-1)).toBe('23:30')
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
    // Overnight an end can follow 23:59, so no end there is one the person cleared.
    expect(withStart({ start: '23:59', end: null }, '20:00', true)).toEqual({
      start: '20:00',
      end: null,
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
    expect(endChoices(TIMES, '22:00', null, false)).toEqual(['22:30', '23:00', '23:30'])
    expect(endChoices(TIMES, '21:30', null, false)).toEqual(['22:00', '22:30', '23:00', '23:30'])
    expect(endChoices(TIMES, '22:00', '22:45', false)).toEqual(['22:30', '22:45', '23:00', '23:30'])
    expect(endChoices(TIMES, '22:00', null, true)).toHaveLength(48)
    // A late start that lost its end can take 23:59 again.
    expect(endChoices(TIMES, '23:30', null, false)).toEqual(['23:59'])
  })
})

describe('look A: two short lists', () => {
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
})

describe('look B: a typed time', () => {
  it('reads a time as a person types it', () => {
    const cases: Array<[string, string | null]> = [
      ['9', '09:00'],
      ['09', '09:00'],
      ['930', '09:30'],
      ['0930', '09:30'],
      ['1930', '19:30'],
      ['9:30', '09:30'],
      ['9.30', '09:30'],
      ['21:30', '21:30'],
      ['9pm', '21:00'],
      ['9:30pm', '21:30'],
      ['9:30 PM', '21:30'],
      ['930p', '21:30'],
      ['12am', '00:00'],
      ['12pm', '12:00'],
      ['12:15 am', '00:15'],
      [' 7 ', '07:00'],
      ['0', '00:00'],
      ['24', null],
      ['13pm', null],
      ['0am', null],
      ['9:60', null],
      ['960', null],
      ['12345', null],
      ['123:45', null],
      ['nine', null],
      ['', null],
    ]
    for (const [text, time] of cases) expect([text, parseTime(text)]).toEqual([text, time])
  })

  it('knows text that a time may still become', () => {
    for (const t of ['2', '21:', '9:3', '930p', '9 pm', '9.'])
      expect([t, mayBeTime(t)]).toEqual([t, true])
    for (const t of ['soon', ':30', '9:300', '12345', 'p'])
      expect([t, mayBeTime(t)]).toEqual([t, false])
  })

  it('knows a time typed in full from one on the way to more', () => {
    for (const t of ['1930', '9:30', '8am', '9 PM', '9.30'])
      expect([t, looksWhole(t)]).toEqual([t, true])
    for (const t of ['8', '19', '930', '21:', '9:3', '8p'])
      expect([t, looksWhole(t)]).toEqual([t, false])
  })

  it('takes an empty start as all day and refuses what is no time', () => {
    expect(typedStart('')).toEqual({ ok: true, start: null })
    expect(typedStart('7pm')).toEqual({ ok: true, start: '19:00' })
    expect(typedStart('soon')).toEqual({ ok: false, start: null })
  })

  it('takes an end after the start, or any end overnight; empty is no end', () => {
    expect(typedEnd('', '19:00', false)).toEqual({ ok: true, end: null })
    expect(typedEnd('10pm', '19:00', false)).toEqual({ ok: true, end: '22:00' })
    expect(typedEnd('18', '19:00', false)).toEqual({ ok: false, end: null })
    expect(typedEnd('19', '19:00', false)).toEqual({ ok: false, end: null })
    expect(typedEnd('2am', '22:00', true)).toEqual({ ok: true, end: '02:00' })
  })

  it('moves a time by a quarter hour onto the quarter hours, inside the day', () => {
    expect(stepTime('09:00', 1)).toBe('09:15')
    expect(stepTime('09:10', 1)).toBe('09:15')
    expect(stepTime('09:10', -1)).toBe('09:00')
    expect(stepTime('09:00', -1)).toBe('08:45')
    expect(stepTime('00:00', -1)).toBe('00:00')
    expect(stepTime('23:45', 1)).toBe('23:45')
    // Up never moves a time earlier.
    expect(stepTime('23:50', 1)).toBe('23:50')
  })
})

describe('look C: hours and minutes', () => {
  it('splits a time into its hour and minute and joins them back', () => {
    expect(splitTime('09:45')).toEqual({ hour: 9, minute: 45 })
    expect(joinTime(9, 45)).toBe('09:45')
    expect(rangeText('09:00', '10:00')).toBe('09:00–10:00')
    expect(rangeText('09:00', null)).toBe('09:00')
    expect(rangeText(null, null)).toBe('All day')
  })

  it('an end hour keeps its minute after the start, else takes the first quarter that fits', () => {
    expect(endInHour(20, 30, '19:00', false)).toBe('20:30')
    expect(endInHour(19, 0, '19:00', false)).toBe('19:15')
    expect(endInHour(19, 30, '19:20', false)).toBe('19:30')
    expect(endInHour(19, 0, '19:50', false)).toBeNull()
    expect(endInHour(18, 0, '19:00', false)).toBeNull()
    expect(endInHour(2, 0, '22:00', true)).toBe('02:00')
  })
})
