import { describe, expect, it } from 'vitest'
import { type Call, listLocations } from './demo/google-locations-plan'

const loc = (id: string, title: string) => ({ account: '111', id, title, address: '1 Secret Rd' })
const OUTLETS = [
  loc('1', 'Carlitos Casa de Comidas'),
  loc('2', 'Casa Vostra - Jem'),
  loc('3', 'Casa Vostra - Raffles City'),
  loc('6', 'Chin Mee Chin - NEX'),
]

/** The server as the release person reaches it: three brands, two with Google connected. */
function server(opts: { canPick?: boolean } = {}) {
  const setups: Record<string, unknown> = {
    cv: {
      account: { name: 'tech@example.com' },
      location: loc('2', 'Casa Vostra - Jem'),
      picked: [loc('2', 'Casa Vostra - Jem')],
      locations: opts.canPick === false ? [] : OUTLETS,
      canPick: opts.canPick !== false,
    },
    carlitos: {
      account: { name: 'tech@example.com' },
      location: null,
      picked: [],
      locations: OUTLETS,
      canPick: true,
    },
    temper: { account: null, location: null, picked: [], locations: [], canPick: false },
  }
  const call: Call = async (method, path) => {
    if (path === '/ops/brandbase/brand.list')
      return {
        status: 200,
        body: [
          { id: 'cv', name: 'Casa Vostra' },
          { id: 'carlitos', name: 'Carlitos' },
          { id: 'temper', name: 'Temper' },
        ],
      }
    const get = /^\/brands\/(\w+)\/google$/.exec(path)
    if (method === 'GET' && get) return { status: 200, body: setups[get[1]!] }
    throw new Error(`unexpected ${method} ${path}`)
  }
  return { call }
}

describe('google-locations list', () => {
  it('prints each connected brand and its locations by name, the picked ones marked, and nothing else', async () => {
    const lines = await listLocations(server().call)
    expect(lines).toEqual([
      'Casa Vostra',
      '    Carlitos Casa de Comidas (locations/1)',
      '  * Casa Vostra - Jem (locations/2)',
      '    Casa Vostra - Raffles City (locations/3)',
      '    Chin Mee Chin - NEX (locations/6)',
      'Carlitos',
      '    Carlitos Casa de Comidas (locations/1)',
      '    Casa Vostra - Jem (locations/2)',
      '    Casa Vostra - Raffles City (locations/3)',
      '    Chin Mee Chin - NEX (locations/6)',
    ])
    const text = lines.join('\n')
    for (const secret of ['tech@example.com', 'Secret Rd', '111', 'Temper']) {
      expect(text).not.toContain(secret)
    }
  })

  it('names a brand that fails with its status and code only, and lists the others', async () => {
    const { call } = server()
    const failing: Call = async (method, path, body) => {
      if (path === '/brands/cv/google')
        return { status: 502, body: { code: 'GOOGLE_5XX', message: 'tech@example.com Secret Rd' } }
      if (path === '/brands/carlitos/google') throw new Error('connect ECONNREFUSED 10.0.0.1')
      return call(method, path, body)
    }
    const lines = await listLocations(failing)
    expect(lines).toEqual([
      'Casa Vostra',
      '  (not read: the server answered 502 GOOGLE_5XX)',
      'Carlitos',
      '  (not read: no answer from the server)',
    ])
    expect(lines.join('\n')).not.toMatch(/tech@|Secret|10\.0/)
  })

  it('says when the release person may not list a brand’s locations', async () => {
    const lines = await listLocations(server({ canPick: false }).call)
    expect(lines.slice(0, 3)).toEqual([
      'Casa Vostra',
      '  (the release person may not list this brand’s locations)',
      '  * Casa Vostra - Jem',
    ])
  })
})
