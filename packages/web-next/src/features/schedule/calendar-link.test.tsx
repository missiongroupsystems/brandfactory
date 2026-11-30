import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { CALENDAR_KEY, RemoteError, signOut } from '@/lib/remote'

import { DEFAULT_LAYERS } from '@/data/demo'

import { ALL_STAGES } from './calendar-items'
import { CalendarLink } from './calendar-link'
import { MoreMenu } from './filter-menu'
import { BrandProvider } from './posts-store'

// The core is on; each case says what the calendar link's two routes answer.
const mocks = vi.hoisted(() => ({ request: vi.fn() }))
vi.mock('@/lib/remote', async (orig) => {
  const real = (await orig()) as Record<string, unknown>
  return {
    ...real,
    remote: true,
    CORE_URL: 'https://core.test',
    sessionEmail: () => 'member@example.com',
    request: mocks.request,
  }
})

beforeEach(() => {
  mocks.request.mockReset()
  localStorage.clear()
})

describe('the calendar link on the core', () => {
  it('makes a link where there is none, shows it, and keeps it for this browser', async () => {
    mocks.request.mockImplementation(async (method: string) => {
      if (method === 'GET') throw new RemoteError(404, 'NOT_FOUND', 'no calendar link yet')
      return { token: 'a'.repeat(43), madeAt: '2026-10-06T04:00:00.000Z' }
    })
    render(<CalendarLink />)
    fireEvent.click(await screen.findByRole('button', { name: 'Make link' }))
    expect(await screen.findByLabelText('Calendar link')).toHaveValue(
      `https://core.test/calendar/${'a'.repeat(43)}.ics`,
    )
    expect(mocks.request).toHaveBeenCalledWith('POST', '/me/calendar')
    // Sign-out takes it out of the browser: the next person here never finds it.
    expect(localStorage.getItem(CALENDAR_KEY)).toContain('a'.repeat(43))
    signOut()
    expect(localStorage.getItem(CALENDAR_KEY)).toBeNull()
  })

  it('says a link made on another device is there, and makes a new one only on a press', async () => {
    mocks.request.mockResolvedValue({ madeAt: '2026-10-06T04:00:00.000Z' })
    render(<CalendarLink />)
    expect(await screen.findByText(/made on another device/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Make new link' })).toBeInTheDocument()
    expect(mocks.request).not.toHaveBeenCalledWith('POST', '/me/calendar')
  })

  it('tries the load again after it fails, and never resets a link in use for it', async () => {
    mocks.request.mockRejectedValueOnce(new RemoteError(503, 'DOWN', 'down'))
    mocks.request.mockResolvedValue({ madeAt: '2026-10-06T04:00:00.000Z' })
    render(<CalendarLink />)
    fireEvent.click(await screen.findByRole('button', { name: 'Try again' }))
    expect(await screen.findByText(/made on another device/)).toBeInTheDocument()
    expect(mocks.request).toHaveBeenCalledTimes(2)
    expect(mocks.request).not.toHaveBeenCalledWith('POST', '/me/calendar')
  })

  it('opens from the calendar\'s "…", takes the focus, and gives it back to "…" on Escape', async () => {
    mocks.request.mockRejectedValue(new RemoteError(404, 'NOT_FOUND', 'no calendar link yet'))
    render(
      <BrandProvider>
        <MoreMenu
          stages={ALL_STAGES}
          layers={DEFAULT_LAYERS}
          onStages={() => {}}
          onLayers={() => {}}
        />
      </BrandProvider>,
    )
    const more = screen.getByRole('button', { name: 'More' })
    fireEvent.click(more)
    fireEvent.click(screen.getByRole('menuitem', { name: 'Calendar link' }))
    const dialog = screen.getByRole('dialog', { name: 'Calendar link' })
    expect(dialog.contains(document.activeElement)).toBe(true)
    // A press inside the dialog keeps it open.
    fireEvent.pointerDown(dialog)
    expect(screen.getByRole('dialog', { name: 'Calendar link' })).toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(more).toHaveFocus()
  })
})
