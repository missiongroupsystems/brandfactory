import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { AppHeader } from '@/components/app-header'
import { BrandProvider } from '@/features/schedule/posts-store'

vi.mock('next/navigation', () => ({
  usePathname: () => '/feed',
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn() }),
}))

describe('the red badge in the server render', () => {
  // The marks live in the browser: a count before they are read would flash, then drop.
  it('shows no count until the marks are read', () => {
    const html = renderToString(
      <BrandProvider>
        <AppHeader />
      </BrandProvider>,
    )
    expect(html).not.toMatch(/unread/)
  })
})
