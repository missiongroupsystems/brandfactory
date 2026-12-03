import { describe, expect, it } from 'vitest'

import { namedFor } from './ideate-page'

const boards = (...names: string[]) => names.map((name, i) => ({ id: String(i), name }))

describe('namedFor', () => {
  it('matches a board on the brand name, without case, accents or marks', () => {
    expect(namedFor('temper.', boards('carlitos', 'Temper', 'mountain'))).toEqual(['1'])
    expect(namedFor('Casa Vostra', boards('casa vostra', 'Casa Vostra – Interiors'))).toEqual([
      '0',
      '1',
    ])
    expect(namedFor('Carlitos', boards('Carlitós'))).toEqual(['0'])
    expect(namedFor('Chin Mee Chin', boards('ChinMeeChin'))).toEqual(['0'])
    expect(namedFor('Smørrebrød', boards('smorrebrod'))).toEqual(['0'])
  })

  it('matches a board of the brand name’s first words', () => {
    expect(namedFor('Firebird by Suetomi', boards('mountain', 'firebird'))).toEqual(['1'])
  })

  it('never matches inside a word or on a short part of the name', () => {
    expect(namedFor('Petra', boards('Carpet Rack', 'mountain'))).toEqual([])
    expect(namedFor('Temper', boards('Tempered glass', 'Temperature', 'Temp'))).toEqual([])
    expect(namedFor('Firebird by Suetomi', boards('Fire', 'Bird', 'Sue'))).toEqual([])
    expect(namedFor('Chin Mee Chin', boards('Chin', 'Mee'))).toEqual([])
    expect(namedFor('Casa Vostra', boards('Casa', 'Astra'))).toEqual([])
  })

  it('ticks the only board of an account, and else nothing when no name matches', () => {
    expect(namedFor('Willow', boards('Inspo'))).toEqual(['0'])
    expect(namedFor('Firebird', boards('carlitos', 'mountain'))).toEqual([])
  })
})
