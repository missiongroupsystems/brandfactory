import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { BrandProvider } from '@/features/schedule/posts-store'

import { FeedPage } from './feed-page'

vi.mock('next/navigation', () => ({
  usePathname: () => '/feed',
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(window.location.search),
}))

beforeEach(() => window.history.replaceState(null, '', '/feed'))

const stack = () => within(screen.getByRole('radiogroup', { name: 'Platform' }))

describe('the feed page', () => {
  it('is the feed alone, on Instagram, with no invented numbers under it', () => {
    render(
      <BrandProvider>
        <FeedPage />
      </BrandProvider>,
    )
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Feed')
    expect(screen.getByRole('region', { name: 'Feed' })).toBeInTheDocument()
    expect(stack().getByRole('radio', { name: 'Instagram' })).toHaveAttribute(
      'aria-checked',
      'true',
    )
    for (const name of [/^Overview/, /^Sentiment/])
      expect(screen.queryByRole('button', { name })).toBeNull()
  })

  it('opens on the platform the address names', () => {
    window.history.replaceState(null, '', '/feed?on=fb')
    render(
      <BrandProvider>
        <FeedPage on="fb" />
      </BrandProvider>,
    )
    expect(stack().getByRole('radio', { name: 'Facebook' })).toHaveAttribute('aria-checked', 'true')
  })

  it('switch the platform from the stack, and keep it in the address', () => {
    render(
      <BrandProvider>
        <FeedPage />
      </BrandProvider>,
    )
    fireEvent.click(stack().getByRole('radio', { name: 'TikTok' }))
    expect(stack().getByRole('radio', { name: 'TikTok' })).toHaveAttribute('aria-checked', 'true')
    expect(window.location.pathname + window.location.search).toBe('/feed?on=tt')
    // The grid is TikTok's: a reel with its views, none of Instagram's stories.
    expect(screen.queryByRole('list', { name: 'Stories' })).toBeNull()
    fireEvent.click(stack().getByRole('radio', { name: 'Facebook' }))
    expect(window.location.search).toBe('?on=fb')
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(/^Casa Vostra$/)
  })
})

describe('the platform stack', () => {
  it('is one Tab stop, and the arrows move the pick and the focus round the ends', () => {
    render(
      <BrandProvider>
        <FeedPage />
      </BrandProvider>,
    )
    const group = screen.getByRole('radiogroup', { name: 'Platform' })
    const radio = (name: string) => within(group).getByRole('radio', { name })
    expect(radio('Instagram')).toHaveAttribute('tabindex', '0')
    expect(radio('Facebook')).toHaveAttribute('tabindex', '-1')
    radio('Instagram').focus()
    fireEvent.keyDown(radio('Instagram'), { key: 'ArrowLeft' })
    expect(radio('TikTok')).toHaveAttribute('aria-checked', 'true')
    expect(radio('TikTok')).toHaveFocus()
    expect(window.location.search).toBe('?on=tt')
    fireEvent.keyDown(radio('TikTok'), { key: 'ArrowRight' })
    expect(radio('Instagram')).toHaveFocus()
  })
})

describe('the feed on a phone', () => {
  // Below 768px a chip with a menu of the platforms stands in for the stack of logos. The split
  // is CSS, so the server's first paint is right on a phone too; jsdom has both in the page.
  it('switch the platform from the menu on the name, by a tap or by the keys, and keep it in the address', () => {
    render(
      <BrandProvider>
        <FeedPage />
      </BrandProvider>,
    )
    expect(screen.getByRole('radiogroup', { name: 'Platform' }).parentElement).toHaveClass(
      'max-md:hidden',
    )
    const opener = screen.getByRole('button', { name: 'Instagram. Switch platform' })
    expect(opener.closest('.md\\:hidden')).not.toBeNull()
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(/^Casa Vostra$/)
    fireEvent.click(opener)
    const menu = within(screen.getByRole('menu', { name: 'Platform' }))
    expect(menu.getAllByRole('menuitemradio').map((r) => r.textContent)).toEqual([
      'Instagram9',
      'Facebook4',
      'TikTok5',
    ])
    expect(menu.getByRole('menuitemradio', { name: /Instagram/ })).toHaveFocus()
    fireEvent.click(menu.getByRole('menuitemradio', { name: /TikTok/ }))
    expect(screen.queryByRole('menu')).toBeNull()
    expect(window.location.search).toBe('?on=tt')
    expect(screen.getByRole('button', { name: 'TikTok. Switch platform' })).toBeInTheDocument()
    // The keys: Down from TikTok wraps to Instagram, Escape shuts it and the focus goes back.
    const again = screen.getByRole('button', { name: /Switch platform$/ })
    fireEvent.click(again)
    expect(screen.getByRole('menuitemradio', { name: /TikTok/ })).toHaveFocus()
    fireEvent.keyDown(window, { key: 'ArrowDown' })
    expect(screen.getByRole('menuitemradio', { name: /Instagram/ })).toHaveFocus()
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('menu')).toBeNull()
    expect(again).toHaveFocus()
  })
})
