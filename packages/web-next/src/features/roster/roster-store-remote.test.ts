import { describe, expect, it, vi } from 'vitest'

import type * as Remote from '@/lib/remote'

// On the core, with a roster read that the test answers by hand.
const gate = vi.hoisted(() => ({
  answers: [] as Array<(value: unknown) => void>,
  sent: [] as Array<[string, string, unknown]>,
}))
vi.mock('@/lib/remote', async (original) => ({
  ...(await original<typeof Remote>()),
  remote: true,
  CORE_URL: 'https://core.test',
  onAccount: () => () => undefined,
  settled: async () => undefined,
  push: (_brand: string, send: () => Promise<unknown>) => void send(),
  request: (method: string, path: string, body?: unknown) => {
    gate.sent.push([method, path, body])
    if (method === 'GET') return new Promise((resolve) => gate.answers.push(resolve))
    return Promise.resolve({})
  },
}))

const { awaitPicture, loadRoster, nameHandle, PICTURE_WAITS_MS, useProfiles } =
  await import('./roster-store')
const { renderHook } = await import('@testing-library/react')

describe('the roster on the core', () => {
  it('keeps a name given while an older read of the roster was on its way, and reads again', async () => {
    const first = loadRoster()
    // The roster, the saved handles' profiles and the accounts that are no creators.
    await vi.waitFor(() => expect(gate.answers).toHaveLength(3))
    // A name is given while the read is out; the read then answers what was stored before.
    nameHandle('co-a', '@CasaNostraSG', 'Casa Nostra')
    gate.answers.shift()!([])
    gate.answers.shift()!([
      { orgId: 'co-a', handle: 'casanostrasg', name: null, picture: null, followers: null },
    ])
    gate.answers.shift()!([])
    // The old answer is not shown: the name stays, and the roster is read again behind it.
    const { result } = renderHook(() => useProfiles())
    await new Promise((r) => setTimeout(r, 0))
    expect(result.current[0]?.name).toBe('Casa Nostra')
    await vi.waitFor(() => expect(gate.answers).toHaveLength(3))
    expect(gate.sent.filter(([m]) => m === 'PUT')).toEqual([
      ['PUT', '/roster/profiles/co-a/casanostrasg', { name: 'Casa Nostra' }],
    ])
    gate.answers.shift()!([])
    gate.answers.shift()!([
      {
        orgId: 'co-a',
        handle: 'casanostrasg',
        name: 'Casa Nostra',
        picture: null,
        followers: null,
      },
    ])
    gate.answers.shift()!([])
    await first
    expect(result.current).toEqual([
      {
        orgId: 'co-a',
        handle: 'casanostrasg',
        name: 'Casa Nostra',
        picture: null,
        followers: null,
      },
    ])
  })
})

describe('a picture on its way', () => {
  it('loads the roster again some times after an account is added, and a failed read empties nothing', async () => {
    const { useFaceOf } = await import('./use-people')
    vi.useFakeTimers()
    try {
      gate.answers.length = 0
      awaitPicture()
      // A second account restarts the wait: the reads do not add up.
      awaitPicture()
      await vi.advanceTimersByTimeAsync(PICTURE_WAITS_MS[0]!)
      expect(gate.answers).toHaveLength(3)
      gate.answers.shift()!([])
      gate.answers.shift()!([
        {
          orgId: 'co-a',
          handle: 'new.one',
          name: 'New One',
          picture: '/files/x.webp',
          followers: 1,
        },
      ])
      gate.answers.shift()!([])
      await vi.advanceTimersByTimeAsync(0)
      const { result } = renderHook(() => useProfiles())
      expect(result.current[0]?.picture).toBe('https://core.test/files/x.webp')
      // A brand whose company is not known yet shows nobody's picture.
      expect(renderHook(() => useFaceOf('casa')).result.current('@new.one').picture).toBeUndefined()
      // The next read fails: what was there stays.
      await vi.advanceTimersByTimeAsync(PICTURE_WAITS_MS[1]! - PICTURE_WAITS_MS[0]!)
      expect(gate.answers).toHaveLength(3)
      gate.answers.splice(0).forEach((answer) => answer(Promise.reject(new Error('down'))))
      await vi.advanceTimersByTimeAsync(0)
      expect(result.current).toHaveLength(1)
      await vi.advanceTimersByTimeAsync(PICTURE_WAITS_MS.at(-1)!)
      gate.answers.length = 0
      await vi.advanceTimersByTimeAsync(PICTURE_WAITS_MS.at(-1)!)
      expect(gate.answers).toEqual([])
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('a person’s notes on the core', () => {
  it('are read on their own, and are unknown (no field) until the read answers', async () => {
    const { useNotes } = await import('./roster-store')
    gate.answers.length = 0
    gate.sent.length = 0
    const person = {
      id: '11111111-1111-1111-1111-111111111111',
      orgId: 'co-a',
      slug: 'aiko-tan',
      name: 'Aiko Tan',
      category: null,
      status: 'active' as const,
      accounts: [],
      brands: [],
    }
    const { result } = renderHook(() => useNotes(person))
    expect(result.current.notes).toBeNull()
    await vi.waitFor(() =>
      expect(gate.sent).toContainEqual(['GET', `/roster/${person.id}`, undefined]),
    )
    gate.answers.shift()!({ ...person, notes: 'Rates sent.' })
    await vi.waitFor(() => expect(result.current.notes).toBe('Rates sent.'))
  })
})

describe('a creator’s tags on the core', () => {
  it('change at once and are sent behind, the tag in the path for a removal', async () => {
    const { addTag, dropTag, resetRoster, useRoster } = await import('./roster-store')
    gate.sent.length = 0
    const person = {
      id: '11111111-1111-1111-1111-111111111111',
      orgId: 'co-a',
      slug: 'aiko-tan',
      name: 'Aiko Tan',
      category: null,
      status: 'active' as const,
      accounts: [],
      brands: [],
      tags: ['wine'],
    }
    resetRoster([person])
    const { result } = renderHook(() => useRoster())
    addTag(person.id, 'fine dining')
    dropTag(person.id, 'wine')
    await vi.waitFor(() => expect(result.current[0]?.tags).toEqual(['fine dining']))
    expect(gate.sent).toEqual([
      ['POST', `/roster/${person.id}/tags`, { tag: 'fine dining' }],
      ['DELETE', `/roster/${person.id}/tags/wine`, undefined],
    ])
  })
})
