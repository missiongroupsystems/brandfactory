import { render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { BrandProvider } from '@/features/schedule/posts-store'

import { keep } from '../chat-store'
import { newTurn } from '../client'
import { TurnCards } from './turn-cards'

vi.mock('next/navigation', () => ({
  usePathname: () => '/bubbles',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}))
vi.mock('../chat-store', () => ({
  keep: vi.fn(),
  ask: vi.fn(async () => {}),
  pick: vi.fn(),
  useChat: () => ({ conversation: 'c', turns: [] }),
}))

vi.stubGlobal(
  'matchMedia',
  vi.fn(() => ({ matches: false, addEventListener() {}, removeEventListener() {} })),
)

describe('what a turn keeps of the things it removes', () => {
  it("keeps another brand's shoot from that brand, not from the brand on screen", () => {
    const turn = {
      ...newTurn('drop the cellar shoot', 0, 't1'),
      tools: [
        {
          id: 'call-1',
          tool: 'shoot.drop',
          input: { brand: 'temper', id: 'tp-shoot-cellar' },
          ok: true,
        },
      ],
    }
    // Casa Vostra is the brand on screen; the shoot is Temper's.
    render(
      <BrandProvider>
        <TurnCards turn={turn} />
      </BrandProvider>,
    )
    expect(vi.mocked(keep)).toHaveBeenCalledWith(
      't1',
      'call-1',
      expect.objectContaining({ id: 'tp-shoot-cellar' }),
    )
  })
})
