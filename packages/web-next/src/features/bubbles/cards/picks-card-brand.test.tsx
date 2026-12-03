import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { referencesOf } from '@/data/ideas'
import { BrandProvider } from '@/features/schedule/posts-store'

import { ask } from '../chat-store'
import type { Card as Model } from './model'
import { PicksCard } from './moodboard-card'

vi.mock('next/navigation', () => ({
  usePathname: () => '/bubbles',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}))
vi.mock('../chat-store', () => ({
  ask: vi.fn(async () => {}),
  pick: vi.fn(),
  useChat: () => ({ conversation: 'c', turns: [] }),
}))

describe('the picks card of another brand', () => {
  it('sends its posts with their brand, so Bubbles knows whose moodboard they are', () => {
    const post = referencesOf('temper')[0]!
    const model: Model = {
      key: 'moodboard:m1',
      kind: 'plain',
      id: 'm1',
      brand: 'temper',
      verb: 'Suggested',
      removed: false,
      tool: 'moodboard.suggest',
      input: { picks: [post.id] },
    }
    render(
      <BrandProvider>
        <PicksCard model={model} index={0} />
      </BrandProvider>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Use these' }))
    expect(vi.mocked(ask).mock.calls[0]![1]).toEqual([
      expect.objectContaining({ id: post.id, brand: 'temper' }),
    ])
  })
})
