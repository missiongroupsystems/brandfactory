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
  /** Casa Vostra's coin in the switcher, after its image loads at this natural size. */
  async function coinAfterLoad(w: number, h: number, src?: string) {
    if (src) editKit('casa-vostra', (k) => ({ ...k, logo: { id: 'logo', src, name: null } }))
    const { container, unmount } = render(
      <BrandProvider>
        <BrandSwitcher />
      </BrandProvider>,
    )
    const img = container.querySelector('img')!
    Object.defineProperty(img, 'naturalWidth', { value: w, configurable: true })
    Object.defineProperty(img, 'naturalHeight', { value: h, configurable: true })
    fireEvent.load(img)
    return { img, unmount }
  }
  const svg = (box: string) =>
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response(box))

  it('keeps the caller’s fill for a square logo, and contains a wide or a tall one', async () => {
    for (const [w, h, whole] of [
      [400, 400, false],
      [1200, 400, true],
      [400, 1200, true],
    ] as const) {
      const { img, unmount } = await coinAfterLoad(w, h, `/logos/${w}x${h}.png`)
      // The load is handed on after the image decodes; the shape is read then.
      await waitFor(() => expect(img).toHaveAttribute('data-shape', whole ? 'whole' : 'fill'))
      expect(img).toHaveClass(whole ? 'object-contain' : 'object-cover')
      expect(img).not.toHaveClass(whole ? 'object-cover' : 'object-contain')
      unmount()
    }
  })

  it('contains a PNG that is 300 x 150, with no read of the file', async () => {
    const read = svg('')
    const { img, unmount } = await coinAfterLoad(300, 150, '/logos/word.png')
    await waitFor(() => expect(img).toHaveClass('object-contain'))
    expect(read).not.toHaveBeenCalled()
    unmount()
    read.mockRestore()
  })

  it('reads the <svg> viewBox of an SVG at the default 300 x 150, not a symbol inside it', async () => {
    const square = svg('<svg viewBox="0 0 100 100"><symbol viewBox="0 0 300 100"/></svg>')
    const a = await coinAfterLoad(300, 150, '/logos/mark.svg')
    await waitFor(() => expect(a.img).toHaveAttribute('data-shape', 'fill'))
    expect(square).toHaveBeenCalledWith('/logos/mark.svg')
    expect(a.img).toHaveClass('object-cover')
    a.unmount()
    square.mockRestore()

    const wide = svg('<svg viewBox="0 0 300 100"></svg>')
    const b = await coinAfterLoad(300, 150, '/logos/word.svg')
    await waitFor(() => expect(b.img).toHaveClass('object-contain'))
    expect(wide).toHaveBeenCalledWith('/logos/word.svg')
    b.unmount()
    wide.mockRestore()
  })

  it('reads the browser’s copy of an upload by its type, and an SVG that reports no size', async () => {
    const read = vi.spyOn(globalThis, 'fetch').mockImplementation(
      async () =>
        new Response('<svg viewBox="0 0 64 64"></svg>', {
          headers: { 'content-type': 'image/svg+xml' },
        }),
    )
    const a = await coinAfterLoad(300, 150, 'blob:http://localhost/1')
    await waitFor(() => expect(a.img).toHaveAttribute('data-shape', 'fill'))
    a.unmount()
    const b = await coinAfterLoad(0, 0, '/logos/zero.svg')
    await waitFor(() => expect(b.img).toHaveAttribute('data-shape', 'fill'))
    expect(read).toHaveBeenCalledTimes(2)
    b.unmount()
    read.mockRestore()
  })

  it('never fetches an SVG on another host, and shows it whole', async () => {
    const read = svg('<svg viewBox="0 0 100 100"></svg>')
    const { img, unmount } = await coinAfterLoad(300, 150, 'https://cdn.example/mark.svg')
    await waitFor(() => expect(img).toHaveClass('object-contain'))
    expect(read).not.toHaveBeenCalled()
    unmount()
    read.mockRestore()
  })
})
