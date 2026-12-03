import { act, render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import {
  BrandProvider,
  BrandScope,
  useBrand,
  type BrandValue,
} from '@/features/schedule/posts-store'

// The core is on with two brands: every write a scope makes is sent, and the test reads where.
const sent = vi.hoisted(() => [] as string[])
vi.mock('@/lib/remote', async (orig) => {
  const real = (await orig()) as Record<string, unknown>
  const brand = (id: string, name: string, position: number) => ({
    id,
    orgId: 'demo',
    name,
    handle: `@${id}`,
    line: '',
    linked: [],
    timezone: 'Asia/Singapore',
    position,
  })
  return {
    ...real,
    remote: true,
    onState: () => () => {},
    request: async (method: string, path: string) => {
      sent.push(`${method} ${path}`)
      return {}
    },
    push: (_brand: string, send: () => Promise<unknown>) => void send(),
    onAccount: (listener: (account: object) => void) => {
      listener({
        brands: [brand('casa-vostra', 'Casa Vostra', 0), brand('temper', 'Temper', 1)],
        companies: [],
      })
      return () => {}
    },
  }
})

describe('a write inside a BrandScope', () => {
  it("goes to the scope's brand, never to the brand on screen", async () => {
    let screenBrand = ''
    let scoped: BrandValue | null = null
    function OnScreen() {
      screenBrand = useBrand().brand.id
      return null
    }
    function Scoped() {
      scoped = useBrand()
      return null
    }
    render(
      <BrandProvider>
        <OnScreen />
        <BrandScope brandId="temper">
          <Scoped />
        </BrandScope>
      </BrandProvider>,
    )
    expect(screenBrand).toBe('casa-vostra')
    await act(async () => {
      scoped!.addIdeaToCalendar({ ideaId: 'i1', format: 'reel', hook: 'Fire', why: 'Team idea' })
      scoped!.placeIdea(
        { ideaId: 'i1', format: 'reel', hook: 'Fire', why: 'Team idea' },
        '2026-12-20',
      )
      scoped!.planPost(
        { ideaId: 'i1', format: 'reel', hook: 'Fire' },
        '2026-12-21',
        '18:00',
        'draft',
      )
    })
    expect(sent.length).toBe(3)
    expect(sent.every((s) => s.includes('/brands/temper/'))).toBe(true)
    expect(sent.some((s) => s.includes('casa-vostra'))).toBe(false)
  })

  it('goes nowhere for a brand the account does not have: never to another brand', async () => {
    sent.length = 0
    let scoped: BrandValue | null = null
    function Scoped() {
      scoped = useBrand()
      return null
    }
    render(
      <BrandProvider>
        <BrandScope brandId="temper">
          <BrandScope brandId="ghost">
            <Scoped />
          </BrandScope>
        </BrandScope>
      </BrandProvider>,
    )
    await act(async () => {
      scoped!.addIdeaToCalendar({ ideaId: 'i2', format: 'reel', hook: 'Ash', why: 'Team idea' })
    })
    expect(sent).toEqual([])
  })
})
