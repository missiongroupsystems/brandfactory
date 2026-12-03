import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { BrandProvider } from '@/features/schedule/posts-store'

import { InboxPage } from './inbox-page'
import { resetInbox } from './inbox-store'
import { CONFIRM_MS, HOLD_MS, OUT_MS } from './motion'

// The brand's Instagram needs a new sign-in, and nothing else is linked.
vi.mock('@/features/connections/connections-store', async (original) => ({
  ...(await original<object>()),
  useConnections: () => ({ ig: 'attention', tt: 'off', fb: 'off' }),
}))
vi.mock('next/navigation', () => ({
  usePathname: () => '/inbox',
  useSearchParams: () => new URLSearchParams(window.location.search),
  useRouter: () => ({ push: vi.fn() }),
}))
if (!window.matchMedia) {
  window.matchMedia = () =>
    ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
    }) as unknown as MediaQueryList
}

beforeEach(() => {
  resetInbox()
  vi.useFakeTimers()
})
afterEach(() => vi.useRealTimers())

describe('a brand whose account needs a new sign-in', () => {
  it('asks to reconnect, not to connect, once the DMs are answered', () => {
    render(
      <BrandProvider>
        <InboxPage view="messages" />
      </BrandProvider>,
    )
    for (let i = 0; i < 8; i++) {
      fireEvent.click(
        within(screen.getByRole('group', { name: 'Reply' })).getAllByRole('button')[0]!,
      )
      act(() => {
        vi.advanceTimersByTime(1000)
      })
      fireEvent.click(screen.getByRole('button', { name: 'Send' }))
      act(() => {
        vi.advanceTimersByTime(CONFIRM_MS + HOLD_MS + OUT_MS + 50)
      })
    }
    expect(screen.getByRole('link', { name: 'Reconnect your accounts' })).toHaveAttribute(
      'href',
      '/brand/connections',
    )
  })
})
