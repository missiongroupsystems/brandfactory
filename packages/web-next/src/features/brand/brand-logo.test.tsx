import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { BrandSwitcher } from '@/components/brand-switcher'
import { BrandProvider } from '@/features/schedule/posts-store'

import { BrandPage } from './brand-page'
import { editKit, resetBrandKit } from './brand-store'

vi.mock('next/navigation', () => ({
  usePathname: () => '/brand',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}))

beforeEach(() => resetBrandKit())

// A brand made on the core starts with no logo: its kit says `src: null`.
const noLogo = () =>
  editKit('casa-vostra', (k) => ({ ...k, logo: { src: null, name: null }, logos: [] }))

describe('a brand with no logo yet', () => {
  it('shows its initials in the switcher instead of a broken image', () => {
    noLogo()
    render(
      <BrandProvider>
        <BrandSwitcher />
      </BrandProvider>,
    )
    const pill = screen.getByRole('button', { name: /Switch brand/ })
    expect(within(pill).queryByRole('img')).toBeNull()
    expect(pill).toHaveTextContent(/^CVCasa Vostra$/)
  })

  it('offers an upload on the Brand page, and nothing to download', () => {
    noLogo()
    render(
      <BrandProvider>
        <BrandPage />
      </BrandProvider>,
    )
    const logo = within(screen.getByRole('region', { name: 'Logos' }))
    expect(logo.getByRole('button', { name: 'Upload' })).toBeInTheDocument()
    expect(logo.queryByRole('button', { name: /^More for/ })).toBeNull()
    expect(logo.getByRole('img', { name: 'Casa Vostra logo' })).toHaveTextContent('CV')
  })
})

describe('the shape of a logo in its coin', () => {
  /** The switcher's coin for Casa Vostra, after its image loads at this natural size. */
  async function coinAfterLoad(w: number, h: number) {
    const { container, unmount } = render(
      <BrandProvider>
        <BrandSwitcher />
      </BrandProvider>,
    )
    const img = container.querySelector('img')!
    Object.defineProperty(img, 'naturalWidth', { value: w, configurable: true })
    Object.defineProperty(img, 'naturalHeight', { value: h, configurable: true })
    fireEvent.load(img)
    // next/image hands the load on after the image decodes: wait for that turn.
    await new Promise((r) => setTimeout(r, 20))
    return { img, unmount }
  }

  it('keeps the caller’s fill for a square logo', async () => {
    const { img, unmount } = await coinAfterLoad(400, 400)
    expect(img).toHaveClass('object-cover')
    expect(img).not.toHaveClass('object-contain')
    unmount()
  })

  it('shows a wide logo whole on white', async () => {
    const { img, unmount } = await coinAfterLoad(1200, 400)
    await waitFor(() => expect(img).toHaveClass('object-contain'))
    expect(img).toHaveClass('bg-white')
    expect(img).not.toHaveClass('object-cover')
    unmount()
  })

  it('reads the viewBox of an SVG that reports the default 300 x 150', async () => {
    const svg = (box: string) =>
      vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(`<svg viewBox="${box}"></svg>`))
    const square = svg('0 0 100 100')
    const a = await coinAfterLoad(300, 150)
    await new Promise((r) => setTimeout(r, 20))
    expect(a.img).toHaveClass('object-cover')
    a.unmount()
    square.mockRestore()

    const wide = svg('0 0 300 100')
    const b = await coinAfterLoad(300, 150)
    await waitFor(() => expect(b.img).toHaveClass('object-contain'))
    b.unmount()
    wide.mockRestore()
  })
})
