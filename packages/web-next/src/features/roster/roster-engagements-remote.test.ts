import { describe, expect, it, vi } from 'vitest'

import type { RosterPerson } from '@/data/roster'
import type * as Remote from '@/lib/remote'

// On the core: an add the core refuses, an add it keeps, and reads the test answers.
const gate = vi.hoisted(() => ({
  sent: [] as Array<[string, string, unknown]>,
  refuse: true,
}))
vi.mock('@/lib/remote', async (original) => ({
  ...(await original<typeof Remote>()),
  remote: true,
  CORE_URL: 'https://core.test',
  onAccount: () => () => undefined,
  settled: async () => undefined,
  push: (_brand: string, send: () => Promise<unknown>) => void send().catch(() => undefined),
  request: async (method: string, path: string, body?: unknown) => {
    gate.sent.push([method, path, body])
    if (method === 'POST' && path.endsWith('/engagements')) {
      if (gate.refuse) throw new Error('the brand belongs to another company')
      return { id: '00000000-0000-4000-8000-0000000e0001' }
    }
    if (method === 'GET' && path === '/roster') return [person]
    if (method === 'GET') return []
    return {}
  },
}))

const person: RosterPerson = {
  id: '00000000-0000-4000-8000-00000000a001',
  orgId: 'co-a',
  slug: 'ana',
  name: 'Ana',
  category: null,
  status: 'active',
  accounts: [],
  brands: [],
}

const { addEngagement, editEngagement, resetRoster, useEngagements } =
  await import('./roster-store')
const { renderHook, waitFor } = await import('@testing-library/react')

const draft = {
  brand: null,
  name: 'Launch',
  kinds: [],
  date: '2026-11-06',
  rsvp: 'invited' as const,
  fee: null,
  approved: null,
  links: [],
  performance: null,
  notes: '',
}

describe('engagements on the core', () => {
  it('takes a refused add off the screen, and sends no edit for it', async () => {
    resetRoster([person])
    const { result } = renderHook(() => useEngagements(person))
    const id = addEngagement(person.id, draft)
    await waitFor(() => expect(result.current).toEqual([]))
    editEngagement(person.id, id, { rsvp: 'accepted' })
    await new Promise((r) => setTimeout(r, 0))
    expect(gate.sent.filter(([m]) => m === 'PATCH')).toEqual([])
  })

  it("edits an added engagement by the core's own id", async () => {
    gate.refuse = false
    gate.sent = []
    resetRoster([person])
    const id = addEngagement(person.id, draft)
    await waitFor(() => expect(gate.sent.some(([m]) => m === 'POST')).toBe(true))
    await new Promise((r) => setTimeout(r, 0))
    editEngagement(person.id, id, { rsvp: 'accepted' })
    await waitFor(() =>
      expect(gate.sent.filter(([m]) => m === 'PATCH')).toEqual([
        ['PATCH', '/roster/engagements/00000000-0000-4000-8000-0000000e0001', { rsvp: 'accepted' }],
      ]),
    )
  })
})
