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
  })

  it('ticks nothing when no name matches, and never on a short name', () => {
    expect(namedFor('Firebird', boards('carlitos', 'mountain'))).toEqual([])
    expect(namedFor('Willow', boards('W', 'ow'))).toEqual([])
  })
})
