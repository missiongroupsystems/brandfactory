import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { BrandSwitcher } from '@/components/brand-switcher'
import { calendarPlace } from '@/features/schedule/calendar-view'
import { BrandProvider, BrandScope, useBrand } from '@/features/schedule/posts-store'
import { ALL_BRANDS_KEY, signOut } from '@/lib/remote'

import { allBrands, restoreAllBrands, setAllBrands } from './all-brands'
import { useAllBrandsRoutes } from './routes'
import { pageKind } from './pages'

const nav = vi.hoisted(() => ({ path: '/', push: vi.fn() }))
vi.mock('next/navigation', () => ({
  usePathname: () => nav.path,
  useRouter: () => ({ push: nav.push, replace: vi.fn() }),
}))

/** The brand on screen and the switcher, as the header holds them. */
function Header() {
  // The app's root follows the route for All brands (`RemoteSync`).
  useAllBrandsRoutes()
  const { brand } = useBrand()
  return (
    <>
      <BrandSwitcher />
      <output aria-label="On screen">{brand.id}</output>
    </>
  )
}

function at(path: string) {
  nav.path = path
  return render(
    <BrandProvider>
      <Header />
    </BrandProvider>,
  )
}

/** A link to another page: the provider stays, as the root layout keeps it. */
function go(app: ReturnType<typeof at>, path: string) {
  nav.path = path
  app.rerender(
    <BrandProvider>
      <Header />
    </BrandProvider>,
  )
}
const close = () =>
  fireEvent.keyDown(screen.getByRole('menu', { name: 'Switch brand' }), { key: 'Escape' })

const pill = () => screen.getByRole('button', { name: /Switch brand/ })
const menu = () => {
  fireEvent.click(pill())
  return screen.getByRole('menu', { name: 'Switch brand' })
}

beforeEach(() => {
  setAllBrands(false)
  sessionStorage.clear()
})
afterEach(() => setAllBrands(false))

describe('All brands, one choice for every page', () => {
  it('stays chosen from page to page until a brand is picked', () => {
    const app = at('/ideate')
    fireEvent.click(within(menu()).getByRole('menuitemradio', { name: 'All brands' }))
    expect(allBrands()).toBe(true)

    // Every page that shows many brands or chooses one says All brands, and offers it checked.
    for (const path of [
      '/',
      '/creators',
      '/bubbles',
      '/reviews',
      '/brand/connections',
      '/feed',
      '/brand',
    ]) {
      go(app, path)
      expect(pill()).toHaveAccessibleName('All brands. Switch brand')
      expect(within(menu()).getByRole('menuitemradio', { name: 'All brands' })).toHaveAttribute(
        'aria-checked',
        'true',
      )
      close()
    }

    // A brand picked anywhere ends it, on every page.
    go(app, '/feed')
    fireEvent.click(within(menu()).getByRole('menuitemradio', { name: 'Temper' }))
    expect(allBrands()).toBe(false)
    expect(pill()).toHaveAccessibleName('Brand: Temper. Switch brand')
    go(app, '/ideate')
    expect(pill()).toHaveAccessibleName('Brand: Temper. Switch brand')
  })

  it("names an item's own brand on its page, and All brands waits underneath", () => {
    setAllBrands(true)
    at('/post/p1')
    expect(pill()).toHaveAccessibleName(/^Brand: /)
    // A post is one brand's: the menu does not offer All brands there.
    expect(within(menu()).queryByRole('menuitemradio', { name: 'All brands' })).toBeNull()
    expect(allBrands()).toBe(true)
  })

  it('opens Connections on the brand of the item page the person came from', () => {
    setAllBrands(true)
    // The Inbox (an item page until the Inbox + Reviews work) links to Connections for its brand.
    const app = at('/inbox')
    go(app, '/brand/connections')
    expect(allBrands()).toBe(false)
    expect(pill()).toHaveAccessibleName(/^Brand: /)
  })

  it('keeps All brands when Back returns from an item page to Connections', () => {
    setAllBrands(true)
    const app = at('/brand/connections')
    go(app, '/inbox')
    // The browser's Back: a history move, not a link to Connections.
    window.dispatchEvent(new PopStateEvent('popstate'))
    go(app, '/brand/connections')
    expect(allBrands()).toBe(true)
  })

  it('keeps All brands on Connections after a Connect on every brand comes back', () => {
    setAllBrands(true)
    const app = at('/connect/pinterest')
    go(app, '/brand/connections')
    expect(allBrands()).toBe(true)
  })

  it('does not bring All brands back on a fresh load of the sign-in page', () => {
    sessionStorage.setItem(ALL_BRANDS_KEY, '1')
    window.history.replaceState(null, '', '/sign-in')
    restoreAllBrands()
    window.history.replaceState(null, '', '/')
    expect(allBrands()).toBe(false)
    expect(sessionStorage.getItem(ALL_BRANDS_KEY)).toBeNull()
  })

  it('keeps All brands on Connections opened from a page of many brands', () => {
    setAllBrands(true)
    const app = at('/ideate')
    go(app, '/brand/connections')
    expect(allBrands()).toBe(true)
  })

  it('is the calendar’s All brands too', () => {
    setAllBrands(true)
    expect(calendarPlace().all).toBe(true)
    setAllBrands(false)
    expect(calendarPlace().all).toBe(false)
  })

  it('is kept per tab across a reload, and forgotten on sign-out', () => {
    setAllBrands(true)
    expect(sessionStorage.getItem(ALL_BRANDS_KEY)).toBe('1')
    // A reload starts with nothing in memory; the tab's storage brings it back.
    act(() => setAllBrands(false))
    sessionStorage.setItem(ALL_BRANDS_KEY, '1')
    restoreAllBrands()
    expect(allBrands()).toBe(true)
    signOut()
    expect(sessionStorage.getItem(ALL_BRANDS_KEY)).toBeNull()
  })

  it('sorts the pages by what they do on All brands', () => {
    expect(
      ['/', '/ideate', '/creators', '/bubbles', '/reviews', '/brand/connections'].map(pageKind),
    ).toEqual(Array(6).fill('many'))
    expect(['/feed', '/brand'].map(pageKind)).toEqual(['one', 'one'])
    expect(['/post/p1', '/ideate/i1', '/shoot/s1', '/profile'].map(pageKind)).toEqual(
      Array(4).fill('item'),
    )
  })
})

describe('a BrandScope', () => {
  function Probe() {
    const { brand, posts } = useBrand()
    return <output aria-label={brand.id}>{posts.length}</output>
  }

  it("answers its own brand's identity and posts, and the brand on screen does not move", () => {
    render(
      <BrandProvider>
        <Header />
        <BrandScope brandId="temper">
          <Probe />
        </BrandScope>
      </BrandProvider>,
    )
    expect(screen.getByRole('status', { name: 'temper' })).toBeInTheDocument()
    expect(screen.getByRole('status', { name: 'On screen' })).toHaveTextContent('casa-vostra')
  })

  it('never answers another brand for a brand the account does not have', () => {
    function Name() {
      return <output aria-label="Name">{useBrand().brand.name}</output>
    }
    render(
      <BrandProvider>
        <BrandScope brandId="temper">
          <BrandScope brandId="no-such-brand">
            <Probe />
            <Name />
          </BrandScope>
        </BrandScope>
      </BrandProvider>,
    )
    // A card that names a brand the list lacks is that brand's, with nothing in it: never the
    // brand around it, never the demo's first brand.
    expect(screen.getByRole('status', { name: 'no-such-brand' })).toHaveTextContent('0')
    const named = screen.getByRole('status', { name: 'Name' }).textContent
    expect(['Casa Vostra', 'Temper', 'Carlitos']).not.toContain(named)
  })
})
