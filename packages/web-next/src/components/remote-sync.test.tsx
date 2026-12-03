import { act, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const remote = vi.hoisted(() => ({
  remote: true,
  signedIn: vi.fn(() => true),
  needsPassword: vi.fn(() => false),
  loadAll: vi.fn(async () => ['casa']),
  accountEmpty: vi.fn(() => false),
  noAccess: vi.fn(() => false),
  onProblem: vi.fn(() => () => {}),
  settled: vi.fn(async () => {}),
  leave: vi.fn(),
  setPassword: vi.fn(async () => {}),
  sessionEmail: vi.fn(() => 'nat@missiongroup.com'),
  CORE_URL: 'https://core.test',
  currentBrand: vi.fn(() => 'casa'),
  loadBrand: vi.fn(async () => ({})),
  loadedBrands: vi.fn(() => ['casa', 'temper']),
  token: vi.fn(async () => 'tok'),
}))
vi.mock('@/lib/remote', () => remote)
// The change signal, as the page hands it its callbacks.
const live = vi.hoisted(() => ({
  opts: null as null | { onChanged: () => void; onLive?: (on: boolean) => void },
  stop: vi.fn(),
}))
vi.mock('@/lib/live', () => ({
  watchChanges: (opts: typeof live.opts) => {
    live.opts = opts
    return live.stop
  },
}))
const nav = vi.hoisted(() => ({ path: '/', replace: vi.fn() }))
// The Inbox's read marks: read again with the brand, so another device's marks show.
const seen = vi.hoisted(() => ({ loadSeen: vi.fn(async () => {}) }))
vi.mock('@/features/inbox/seen-store', () => seen)
vi.mock('next/navigation', () => ({
  usePathname: () => nav.path,
  useRouter: () => ({ replace: nav.replace }),
}))

import { setReviewsAll } from '@/features/reviews/reviews-all'
import { setCalendarPlace } from '@/features/schedule/calendar-view'

import { RemoteSync } from './remote-sync'

beforeEach(() => {
  nav.path = '/'
  remote.signedIn.mockReturnValue(true)
  remote.needsPassword.mockReturnValue(false)
  remote.accountEmpty.mockReturnValue(false)
})
afterEach(() => {
  vi.clearAllMocks()
  vi.useRealTimers()
  live.opts = null
})

// A fresh element each time: React skips a rerender of the very same element.
const tree = () => (
  <RemoteSync>
    <p>the app</p>
  </RemoteSync>
)
const passwordScreen = () => screen.queryByRole('heading', { name: 'Set your password' })

describe('RemoteSync', () => {
  it('opens the terms and the privacy policy with no sign-in, for TikTok and anyone else', () => {
    remote.signedIn.mockReturnValue(false)
    for (const path of ['/terms', '/privacy']) {
      nav.path = path
      const { unmount } = render(tree())
      expect(screen.getByText('the app')).toBeInTheDocument()
      unmount()
    }
    expect(remote.loadAll).not.toHaveBeenCalled()
  })

  it("shows a visitor with no sign-in a public home page at the app's address, for TikTok", () => {
    remote.signedIn.mockReturnValue(false)
    render(tree())
    expect(
      screen.getByRole('heading', { name: 'Plan, make and post for every brand' }),
    ).toBeInTheDocument()
    // The reviewers reach the terms, the privacy policy and sign-in from it, with no account.
    expect(screen.getByRole('link', { name: 'Terms' })).toHaveAttribute('href', '/terms')
    expect(screen.getByRole('link', { name: 'Privacy' })).toHaveAttribute('href', '/privacy')
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/sign-in')
    expect(screen.queryByText('the app')).not.toBeInTheDocument()
    expect(nav.replace).not.toHaveBeenCalled()
    expect(remote.loadAll).not.toHaveBeenCalled()
  })

  it('sends a visitor with no sign-in on any other page to sign-in', () => {
    remote.signedIn.mockReturnValue(false)
    nav.path = '/ideate'
    render(tree())
    expect(nav.replace).toHaveBeenCalledWith('/sign-in')
    expect(
      screen.queryByRole('heading', { name: 'Plan, make and post for every brand' }),
    ).toBeNull()
  })

  it('asks a first sign-in for a password before anything loads', async () => {
    remote.needsPassword.mockReturnValue(true)
    render(tree())
    expect(await screen.findByRole('heading', { name: 'Set your password' })).toBeInTheDocument()
    expect(screen.queryByText('the app')).not.toBeInTheDocument()
    expect(remote.loadAll).not.toHaveBeenCalled()
  })

  it("goes straight to the app when the password is already the person's own", async () => {
    render(tree())
    // Three dots while the account loads, not a blank page.
    expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument()
    expect(await screen.findByText('the app')).toBeInTheDocument()
    expect(screen.queryByRole('status', { name: 'Loading' })).not.toBeInTheDocument()
    expect(passwordScreen()).not.toBeInTheDocument()
    // A person signed in never sees the public home page at the app's address.
    expect(
      screen.queryByRole('heading', { name: 'Plan, make and post for every brand' }),
    ).toBeNull()
  })

  it('shows the waiting page for an account in no company', async () => {
    remote.accountEmpty.mockReturnValue(true)
    render(tree())
    expect(await screen.findByRole('heading', { name: 'Not in a company yet' })).toBeInTheDocument()
    expect(screen.getByText('nat@missiongroup.com')).toBeInTheDocument()
  })

  it('does not reload the account behind the password screen when the tab comes back', async () => {
    remote.needsPassword.mockReturnValue(true)
    render(tree())
    await screen.findByRole('heading', { name: 'Set your password' })
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'))
    })
    expect(remote.loadAll).not.toHaveBeenCalled()
  })

  it('starts afresh for whoever signs in next after a visit to sign-in', async () => {
    // One person is on the password step; another signs in from the address bar.
    remote.needsPassword.mockReturnValue(true)
    const { rerender } = render(tree())
    await screen.findByRole('heading', { name: 'Set your password' })
    nav.path = '/sign-in'
    rerender(tree())
    expect(passwordScreen()).not.toBeInTheDocument()
    remote.needsPassword.mockReturnValue(false)
    nav.path = '/'
    rerender(tree())
    expect(await screen.findByText('the app')).toBeInTheDocument()
    expect(passwordScreen()).not.toBeInTheDocument()
  })

  it('reloads the brand on screen once, a second after a burst of change signals', async () => {
    nav.path = '/inbox'
    render(tree())
    await screen.findByText('the app')
    // The change signal starts in an effect after the app shows: wait for it before the clock
    // stops, or a slow machine never runs that effect.
    await waitFor(() => expect(live.opts).not.toBeNull())
    vi.useFakeTimers()
    expect(live.opts).not.toBeNull()
    act(() => {
      live.opts!.onChanged()
      live.opts!.onChanged()
      live.opts!.onChanged()
    })
    expect(remote.loadBrand).not.toHaveBeenCalled()
    act(() => {
      vi.advanceTimersByTime(1000)
    })
    expect(remote.loadBrand).toHaveBeenCalledTimes(1)
    expect(remote.loadBrand).toHaveBeenCalledWith('casa')
    // A later signal reloads again.
    act(() => {
      live.opts!.onChanged()
    })
    act(() => {
      vi.advanceTimersByTime(1000)
    })
    expect(remote.loadBrand).toHaveBeenCalledTimes(2)
  })

  it('reloads every brand on the calendar of all brands, and only the one on screen elsewhere', async () => {
    setCalendarPlace({ all: true })
    render(tree())
    await screen.findByText('the app')
    // The change signal starts in an effect after the app shows: wait for it before the clock
    // stops, or a slow machine never runs that effect.
    await waitFor(() => expect(live.opts).not.toBeNull())
    vi.useFakeTimers()
    act(() => live.opts!.onChanged())
    act(() => {
      vi.advanceTimersByTime(1000)
    })
    expect(remote.loadBrand.mock.calls.map((c) => (c as unknown[])[0])).toEqual(['casa', 'temper'])
    setCalendarPlace({ all: false })
  })

  it('reloads every brand on the Inbox of all brands, on a signal and on the poll', async () => {
    nav.path = '/inbox'
    setReviewsAll(true)
    render(tree())
    await screen.findByText('the app')
    await waitFor(() => expect(live.opts).not.toBeNull())
    vi.useFakeTimers()
    act(() => live.opts!.onChanged())
    act(() => {
      vi.advanceTimersByTime(1000)
    })
    expect(remote.loadBrand.mock.calls.map((c) => (c as unknown[])[0])).toEqual(['casa', 'temper'])
    remote.loadBrand.mockClear()
    act(() => {
      live.opts!.onLive!(false)
    })
    // Every brand is a heavy load: the poll asks every 30 seconds, not every five.
    act(() => {
      vi.advanceTimersByTime(25_000)
    })
    expect(remote.loadBrand).not.toHaveBeenCalled()
    act(() => {
      vi.advanceTimersByTime(5000)
    })
    expect(remote.loadBrand.mock.calls.map((c) => (c as unknown[])[0])).toEqual(['casa', 'temper'])
    setReviewsAll(false)
  })

  it('reads the Inbox marks again on a signal and on the poll', async () => {
    nav.path = '/inbox'
    render(tree())
    await screen.findByText('the app')
    await waitFor(() => expect(live.opts).not.toBeNull())
    vi.useFakeTimers()
    seen.loadSeen.mockClear()
    act(() => live.opts!.onChanged())
    act(() => {
      vi.advanceTimersByTime(1000)
    })
    expect(seen.loadSeen).toHaveBeenCalledTimes(1)
    act(() => {
      live.opts!.onLive!(false)
    })
    act(() => {
      vi.advanceTimersByTime(5000)
    })
    expect(seen.loadSeen).toHaveBeenCalledTimes(2)
  })

  it('asks every five seconds on the Inbox while the signal is down, and stops when it is back', async () => {
    nav.path = '/inbox'
    render(tree())
    await screen.findByText('the app')
    // The change signal starts in an effect after the app shows: wait for it before the clock
    // stops, or a slow machine never runs that effect.
    await waitFor(() => expect(live.opts).not.toBeNull())
    vi.useFakeTimers()
    act(() => {
      vi.advanceTimersByTime(10_000)
    })
    expect(remote.loadBrand).not.toHaveBeenCalled()
    act(() => {
      live.opts!.onLive!(false)
    })
    act(() => {
      vi.advanceTimersByTime(10_000)
    })
    expect(remote.loadBrand).toHaveBeenCalledTimes(2)
    act(() => {
      live.opts!.onLive!(true)
    })
    act(() => {
      vi.advanceTimersByTime(10_000)
    })
    expect(remote.loadBrand).toHaveBeenCalledTimes(2)
  })

  it('does not ask on other pages while the signal is down, and stops the signal on sign-out', async () => {
    nav.path = '/ideate'
    const { unmount } = render(tree())
    await screen.findByText('the app')
    // The change signal starts in an effect after the app shows: wait for it before the clock
    // stops, or a slow machine never runs that effect.
    await waitFor(() => expect(live.opts).not.toBeNull())
    vi.useFakeTimers()
    act(() => {
      live.opts!.onLive!(false)
    })
    act(() => {
      vi.advanceTimersByTime(10_000)
    })
    expect(remote.loadBrand).not.toHaveBeenCalled()
    unmount()
    expect(live.stop).toHaveBeenCalled()
  })

  it('waits to reload while someone types outside the Inbox, then reloads', async () => {
    nav.path = '/ideate'
    render(
      <RemoteSync>
        <input aria-label="Idea" />
      </RemoteSync>,
    )
    const field = await screen.findByLabelText('Idea')
    await waitFor(() => expect(live.opts).not.toBeNull())
    vi.useFakeTimers()
    act(() => {
      field.focus()
      live.opts!.onChanged()
    })
    act(() => {
      vi.advanceTimersByTime(5000)
    })
    expect(remote.loadBrand).not.toHaveBeenCalled()
    act(() => {
      field.blur()
    })
    act(() => {
      vi.advanceTimersByTime(1000)
    })
    expect(remote.loadBrand).toHaveBeenCalledTimes(1)
  })
})
