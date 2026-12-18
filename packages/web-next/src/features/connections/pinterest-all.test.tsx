import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { PINTEREST_ACCOUNT } from '@/data/brand-kit'
import type { BrandId } from '@/data/brands'
import { resetIdeas } from '@/features/ideate/ideas-store'
import { setCalendarPlace } from '@/features/schedule/calendar-view'
import { BrandProvider, useBrand } from '@/features/schedule/posts-store'

import { CONNECT_DELAY, CONNECTED_HOLD, LEAVE } from './connect-sheet'
import { setAllBrands } from '@/features/all-brands/all-brands'
import { ConnectionsPage } from './connections-page'
import { connect, resetConnections } from './connections-store'
import {
  notChanged,
  replaced,
  replaceLabel,
  sharedAccount,
  summary,
  type BrandAccount,
} from './pinterest-all'

vi.mock('next/navigation', () => ({
  usePathname: () => '/brand/connections',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
}))

const row = (id: string, account: string | null): BrandAccount => ({
  id: id as BrandId,
  name: id,
  account,
})

describe('the rules of Pinterest on All brands', () => {
  it('names only the brands that hold an account, in order', () => {
    const brands = [row('a', '@one'), row('b', null), row('c', '@two')]
    expect(replaced(brands).map((b) => b.id)).toEqual(['a', 'c'])
    expect(replaced([row('a', null)])).toEqual([])
  })

  it('counts the brands on the confirm button', () => {
    expect(replaceLabel(1)).toBe('Replace on 1 brand')
    expect(replaceLabel(3)).toBe('Replace on 3 brands')
  })

  it('says whether every brand holds one account, some do, or none does', () => {
    expect(sharedAccount([row('a', '@one'), row('b', '@one')])).toBe('@one')
    expect(sharedAccount([row('a', '@one'), row('b', null)])).toBeNull()
    expect(sharedAccount([row('a', '@one'), row('b', '@two')])).toBeNull()
    expect(summary([row('a', '@one'), row('b', '@one')])).toBe('@one on every brand')
    expect(summary([row('a', '@one'), row('b', null), row('c', null)])).toBe('On 1 of 3 brands')
    expect(summary([row('a', null), row('b', null)])).toBe('One account for every brand')
  })

  it('names the brands a Connect left as they were, in order', () => {
    const brands = [row('a', '@one'), row('b', '@old'), row('c', null)]
    const skipped = ['c', 'b'].map((id) => id as BrandId)
    expect(notChanged(brands, skipped).map((b) => b.id)).toEqual(['b', 'c'])
    expect(notChanged(brands, [])).toEqual([])
  })
})

/** The page with "All brands" picked in the switcher. */
function Page() {
  const { brands } = useBrand()
  return brands.length > 0 ? <ConnectionsPage /> : null
}

describe('Connections on All brands, in the demo', () => {
  beforeEach(() => {
    resetConnections()
    resetIdeas()
    setAllBrands(true)
    vi.useFakeTimers()
  })
  afterEach(() => {
    // Unmount under fake timers: the page's leave timer must not run in the next test.
    cleanup()
    vi.runOnlyPendingTimers()
    setAllBrands(false)
    vi.useRealTimers()
  })

  const allow = () => {
    fireEvent.click(screen.getByRole('button', { name: 'Allow' }))
    act(() => {
      vi.advanceTimersByTime(CONNECT_DELAY + CONNECTED_HOLD + LEAVE)
    })
  }

  it('connects every brand in one sign-in, with no dialog while no brand has an account', () => {
    render(
      <BrandProvider>
        <Page />
      </BrandProvider>,
    )
    // Only Pinterest: the other accounts stay per brand.
    expect(screen.queryByText('Instagram')).toBeNull()
    expect(screen.getByText('One account for every brand')).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'Connect Pinterest on every brand' }))
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(screen.getByText('For every brand, brand base wants to:')).toBeVisible()
    allow()
    const list = within(screen.getByRole('list', { name: 'Brands' }))
    expect(list.getAllByText(PINTEREST_ACCOUNT)).toHaveLength(list.getAllByRole('listitem').length)
    expect(screen.getByText(`${PINTEREST_ACCOUNT} on every brand`)).toBeVisible()
    expect(screen.getByRole('button', { name: 'Change Pinterest on every brand' })).toBeVisible()
  })

  it('names the brands that lose their account first, and Cancel changes nothing', () => {
    connect('casa-vostra', 'pinterest')
    render(
      <BrandProvider>
        <Page />
      </BrandProvider>,
    )
    expect(screen.getByText(/^On 1 of \d+ brands$/)).toBeVisible()
    // One brand holds an account: the button says Change, as Google's card does.
    expect(screen.queryByRole('button', { name: 'Connect Pinterest on every brand' })).toBeNull()
    const opener = screen.getByRole('button', { name: 'Change Pinterest on every brand' })
    opener.focus()
    fireEvent.click(opener)
    const dialog = screen.getByRole('alertdialog', { name: 'Replace Pinterest?' })
    const rows = within(within(dialog).getByRole('list')).getAllByRole('listitem')
    expect(rows.map((r) => r.textContent)).toEqual([`Casa Vostra${PINTEREST_ACCOUNT}`])
    // Cancel has the focus: the confirm clears accounts.
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveFocus()
    // Tab stays on the dialog's two buttons.
    const confirm = within(dialog).getByRole('button', { name: 'Replace on 1 brand' })
    confirm.focus()
    fireEvent.keyDown(window, { key: 'Tab' })
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveFocus()
    fireEvent.keyDown(window, { key: 'Tab', shiftKey: true })
    expect(confirm).toHaveFocus()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('alertdialog')).toBeNull()
    // The focus goes back to Change.
    expect(opener).toHaveFocus()
    expect(screen.queryByRole('dialog')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Change Pinterest on every brand' }))
    fireEvent.click(screen.getByRole('button', { name: 'Replace on 1 brand' }))
    expect(screen.queryByRole('alertdialog')).toBeNull()
    allow()
    expect(screen.getByText(`${PINTEREST_ACCOUNT} on every brand`)).toBeVisible()
    // After the sign-in, the focus is back on Change.
    act(() => {
      vi.runOnlyPendingTimers()
    })
    expect(screen.getByRole('button', { name: 'Change Pinterest on every brand' })).toHaveFocus()
  })
})

describe('Connections of one brand', () => {
  afterEach(() => {
    setCalendarPlace({ all: false })
  })

  it('shows every account of the brand, though the calendar shows all brands', () => {
    // The calendar's All brands, then a "Connect" link from one brand's post.
    setCalendarPlace({ all: true })
    render(
      <BrandProvider>
        <Page />
      </BrandProvider>,
    )
    expect(screen.getByText('Instagram')).toBeVisible()
    expect(screen.queryByRole('button', { name: /on every brand$/ })).toBeNull()
  })
})
