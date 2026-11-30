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

describe('a wide logo', () => {
  it('shows whole in the coin, where a square one fills it', async () => {
    const { container } = render(
      <BrandProvider>
        <BrandSwitcher />
      </BrandProvider>,
    )
    const img = container.querySelector('img')!
    const load = (w: number, h: number) => {
      Object.defineProperty(img, 'naturalWidth', { value: w, configurable: true })
      Object.defineProperty(img, 'naturalHeight', { value: h, configurable: true })
      fireEvent.load(img)
    }
    load(400, 400)
    expect(img).toHaveClass('object-cover')
    load(1200, 400)
    // next/image hands the load on after the image decodes.
    await waitFor(() => expect(img).toHaveClass('object-contain'))
    expect(img).not.toHaveClass('object-cover')
  })
})
