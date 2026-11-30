import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { RemoteError } from '@/lib/remote'

import { CalendarLink } from './calendar-link'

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
})
