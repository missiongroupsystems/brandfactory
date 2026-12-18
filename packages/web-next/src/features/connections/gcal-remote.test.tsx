import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { resetSources, sourcesOf } from '@/features/schedule/calendar-sources'
import { BrandProvider } from '@/features/schedule/posts-store'
import type * as Remote from '@/lib/remote'

import { setAllBrands } from '@/features/all-brands/all-brands'
import { ConnectionsPage } from './connections-page'
import { takeGcalPickerNext } from './gcal'
import { GoogleReturn } from './google-return'

// On the core, through the real `request()` and the web app's route table: only the network is a
// stand-in, so a Google Calendar route `ACCOUNT_ROUTES` does not name fails here.
vi.hoisted(() => {
  process.env.NEXT_PUBLIC_CORE_URL = 'https://core.test'
})
const server = vi.hoisted(() => ({ gcal: true }))
const states = vi.hoisted(() => [] as Array<(brandId: string, state: Remote.BrandState) => void>)
const replace = vi.hoisted(() => vi.fn())
vi.mock('@/lib/remote', async (original) => ({
  ...(await original<typeof Remote>()),
  platformOn: (p: string) => p === 'gcal' && server.gcal,
  onState: (h: (brandId: string, state: Remote.BrandState) => void) => {
    if (new Error().stack?.includes('calendar-sources.ts')) states.push(h)
    return () => undefined
  },
  onAccount: () => () => undefined,
  loadBrand: async () => undefined,
}))
vi.mock('next/navigation', () => ({
  usePathname: () => '/brand/connections',
  useRouter: () => ({ push: vi.fn(), replace }),
}))

type Answer = { status?: number; body: unknown }
let answers: Record<string, Answer> = {}
const sent: Array<{ method: string; url: string; body: unknown }> = []
const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
  const method = init?.method ?? 'GET'
  sent.push({ method, url, body: init?.body ? JSON.parse(String(init.body)) : undefined })
  const answer = answers[`${method} ${url}`]
  if (!answer) throw new Error(`unexpected request ${method} ${url}`)
  return new Response(answer.status === 204 ? null : JSON.stringify(answer.body), {
    status: answer.status ?? 200,
  })
})

const TEAM = {
  id: 'team@missiongroup.com',
  name: 'team@missiongroup.com',
  colour: '#039be5',
  primary: true,
}
const EVENTS = {
  id: 'c_events@group.calendar.google.com',
  name: 'Events',
  colour: '#d50000',
  primary: false,
}

beforeEach(() => {
  // On Connections: the page's own clean-up clears All brands once the person has left it.
  window.history.replaceState(null, '', '/brand/connections')
  localStorage.setItem('brandbase.session', JSON.stringify({ access: 'member' }))
  vi.stubGlobal('fetch', fetchMock)
  server.gcal = true
  sent.length = 0
  answers = {}
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  act(() => resetSources({}))
  takeGcalPickerNext()
  setAllBrands(false)
})

const page = () =>
  render(
    <BrandProvider>
      <ConnectionsPage />
    </BrandProvider>,
  )
const row = () => screen.getByText('Google Calendar', { selector: 'span' }).closest('li')!
const linked = (brandId: string, googleCalendar: unknown) =>
  act(() =>
    states.forEach((h) => h(brandId, { brand: { id: brandId }, googleCalendar, googleEvents: [] })),
  )

describe('Google Calendar on Connections, on the core', () => {
  it('connects through Google’s sign-in, sent to the server', async () => {
    const assign = vi.fn()
    vi.stubGlobal('location', { ...window.location, assign })
    answers['POST https://core.test/brands/casa-vostra/gcal/connect'] = {
      body: { url: 'https://accounts.google.com/o/oauth2/v2/auth?x' },
    }
    page()
    expect(within(row()).getByText('Your Google events, on the calendar')).toBeInTheDocument()
    fireEvent.click(within(row()).getByRole('button', { name: 'Connect Google Calendar' }))
    await waitFor(() =>
      expect(assign).toHaveBeenCalledWith('https://accounts.google.com/o/oauth2/v2/auth?x'),
    )
    expect(sent).toEqual([
      { method: 'POST', url: 'https://core.test/brands/casa-vostra/gcal/connect', body: undefined },
    ])
  })

  it('shows Unavailable while the server has no Google client', () => {
    server.gcal = false
    page()
    expect(within(row()).queryByRole('button', { name: 'Connect Google Calendar' })).toBeNull()
    expect(within(row()).getByText('Unavailable')).toBeInTheDocument()
  })

  it('asks to pick calendars, lists the account’s, and keeps the ticked ones in order', async () => {
    linked('casa-vostra', { name: TEAM.id, calendars: [] })
    answers['GET https://core.test/brands/casa-vostra/gcal'] = {
      body: { account: { name: TEAM.id }, calendars: [TEAM, EVENTS], canPick: true },
    }
    answers['PUT https://core.test/brands/casa-vostra/gcal/calendars'] = {
      body: { calendars: [{ id: EVENTS.id, name: 'Events', colour: '#d50000' }] },
    }
    page()
    fireEvent.click(within(row()).getByRole('button', { name: 'Pick calendars' }))
    const dialog = await screen.findByRole('dialog', { name: 'Pick the calendars' })
    fireEvent.click(await within(dialog).findByRole('checkbox', { name: /Events/ }))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(sent.at(-1)).toEqual({
      method: 'PUT',
      url: 'https://core.test/brands/casa-vostra/gcal/calendars',
      body: { calendars: [EVENTS.id] },
    })
    expect(within(row()).getByText('Events')).toBeInTheDocument()
    expect(sourcesOf('casa-vostra').calendars).toEqual([
      { id: EVENTS.id, name: 'Events', colour: '#d50000' },
    ])
  })

  it('tells a member who did not sign in that only the right people pick', async () => {
    linked('casa-vostra', { name: TEAM.id, calendars: [] })
    answers['GET https://core.test/brands/casa-vostra/gcal'] = {
      body: { account: { name: TEAM.id }, calendars: [], canPick: false },
    }
    page()
    fireEvent.click(within(row()).getByRole('button', { name: 'Pick calendars' }))
    expect(
      await screen.findByText(/Only the person who connected Google Calendar/),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull()
  })

  it('says when Google needs a new sign-in, or did not let a calendar read', () => {
    linked('casa-vostra', {
      name: TEAM.id,
      calendars: [{ id: TEAM.id, name: 'Team', colour: null, error: 'GOOGLE_RECONNECT' }],
    })
    page()
    expect(within(row()).getByText('Connect Google Calendar again')).toBeInTheDocument()
    expect(within(row()).getByRole('button', { name: 'Reconnect Google Calendar' })).toBeTruthy()
    // Disconnect stays in reach without a new sign-in.
    expect(within(row()).getByRole('button', { name: 'More for Google Calendar' })).toBeTruthy()
    cleanup()
    // A limit passes on its own: the row says nothing of it.
    linked('casa-vostra', {
      name: TEAM.id,
      calendars: [{ id: TEAM.id, name: 'Team', colour: null, error: 'GOOGLE_LIMITED' }],
    })
    page()
    expect(within(row()).getByText('Team')).toBeInTheDocument()
    cleanup()
    linked('casa-vostra', {
      name: TEAM.id,
      calendars: [{ id: TEAM.id, name: 'Team', colour: null, error: 'GOOGLE_REFUSED' }],
    })
    page()
    expect(within(row()).getByText('Team · not read: Google refused')).toBeInTheDocument()
  })

  it('disconnects, sent to the server', async () => {
    linked('casa-vostra', {
      name: TEAM.id,
      calendars: [{ id: TEAM.id, name: 'Team', colour: null }],
    })
    answers['DELETE https://core.test/brands/casa-vostra/gcal'] = { status: 204, body: null }
    page()
    expect(within(row()).getByText('Team')).toBeInTheDocument()
    fireEvent.click(within(row()).getByRole('button', { name: 'More for Google Calendar' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Disconnect' }))
    await waitFor(() =>
      expect(sent.at(-1)).toMatchObject({
        method: 'DELETE',
        url: 'https://core.test/brands/casa-vostra/gcal',
      }),
    )
    expect(within(row()).getByText('Your Google events, on the calendar')).toBeInTheDocument()
  })

  it('connects every brand at once from All brands, sent to the server', async () => {
    const assign = vi.fn()
    vi.stubGlobal('location', { ...window.location, assign })
    answers['POST https://core.test/gcal/connect-all'] = {
      body: { url: 'https://accounts.google.com/o/oauth2/v2/auth?all', skipped: [] },
    }
    act(() => setAllBrands(true))
    page()
    const card = screen.getByRole('region', { name: 'Google Calendar' })
    fireEvent.click(
      within(card).getByRole('button', { name: 'Connect Google Calendar on every brand' }),
    )
    await waitFor(() => expect(assign).toHaveBeenCalled())
    expect(sent[0]).toMatchObject({ method: 'POST', url: 'https://core.test/gcal/connect-all' })
    expect((sent[0]!.body as { brands: string[] }).brands.length).toBeGreaterThan(1)
  })
})

describe('the calendar picker on All brands', () => {
  it('lists each brand’s own account’s calendars, saves in the order picked, and says what was not saved', async () => {
    const OTHER = { id: 'other@example.com', name: 'Other', colour: null, primary: true }
    linked('casa-vostra', {
      name: TEAM.id,
      calendars: [{ id: TEAM.id, name: TEAM.name, colour: null }],
    })
    linked('temper', { name: OTHER.id, calendars: [{ id: OTHER.id, name: 'Other', colour: null }] })
    linked('carlitos', { name: TEAM.id, calendars: [] })
    answers['GET https://core.test/brands/casa-vostra/gcal'] = {
      body: { account: { name: TEAM.id }, calendars: [TEAM, EVENTS], canPick: true },
    }
    answers['GET https://core.test/brands/temper/gcal'] = {
      body: { account: { name: OTHER.id }, calendars: [OTHER], canPick: true },
    }
    answers['GET https://core.test/brands/carlitos/gcal'] = {
      body: { account: { name: TEAM.id }, calendars: [], canPick: false },
    }
    answers['PUT https://core.test/brands/casa-vostra/gcal/calendars'] = {
      body: { calendars: [] },
    }
    act(() => setAllBrands(true))
    page()
    const card = screen.getByRole('region', { name: 'Google Calendar' })
    fireEvent.click(within(card).getByRole('button', { name: 'Calendars' }))
    const dialog = await screen.findByRole('dialog', { name: 'Pick each brand’s calendars' })
    // Temper's own account, with its own calendar on.
    await within(dialog).findByRole('group', { name: 'Temper’s calendars' })
    const temper = () => screen.getByRole('group', { name: 'Temper’s calendars' })
    expect(within(temper()).getByRole('button', { name: 'Other', pressed: true })).toBeTruthy()
    expect(within(temper()).queryByRole('button', { name: /Events/ })).toBeNull()
    // Carlitos's account is one this person may not pick for.
    expect(screen.getByText(/Carlitos: only the person who connected/)).toBeTruthy()
    // Casa Vostra: Events, then the team calendar off and on again, so the team comes last.
    const casa = () => screen.getByRole('group', { name: 'Casa Vostra’s calendars' })
    fireEvent.click(within(casa()).getByRole('button', { name: /Events/ }))
    fireEvent.click(within(casa()).getByRole('button', { name: /team@missiongroup.com/ }))
    fireEvent.click(within(casa()).getByRole('button', { name: /team@missiongroup.com/ }))
    answers['PUT https://core.test/brands/temper/gcal/calendars'] = { body: { calendars: [] } }
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    const puts = sent.filter((r) => r.method === 'PUT')
    expect(puts).toEqual([
      {
        method: 'PUT',
        url: 'https://core.test/brands/casa-vostra/gcal/calendars',
        body: { calendars: [EVENTS.id, TEAM.id] },
      },
      {
        method: 'PUT',
        url: 'https://core.test/brands/temper/gcal/calendars',
        body: { calendars: [OTHER.id] },
      },
    ])
  })

  it('a brand’s red “Pick calendars” opens the picker', async () => {
    linked('temper', { name: TEAM.id, calendars: [] })
    answers['GET https://core.test/brands/temper/gcal'] = {
      body: { account: { name: TEAM.id }, calendars: [TEAM], canPick: true },
    }
    act(() => setAllBrands(true))
    page()
    const rows = screen.getByRole('list', { name: 'Each brand’s calendars' })
    fireEvent.click(within(rows).getByRole('button', { name: 'Pick calendars' }))
    expect(await screen.findByRole('dialog')).toBeTruthy()
  })

  it('a brand whose account fails says so, and the other brands still pick and save', async () => {
    linked('casa-vostra', { name: TEAM.id, calendars: [] })
    linked('temper', { name: TEAM.id, calendars: [] })
    answers['GET https://core.test/brands/casa-vostra/gcal'] = {
      body: { account: { name: TEAM.id }, calendars: [TEAM], canPick: true },
    }
    answers['GET https://core.test/brands/temper/gcal'] = {
      status: 409,
      body: {
        code: 'GOOGLE_RECONNECT',
        message: 'Google needs you to connect Google Calendar again',
      },
    }
    answers['PUT https://core.test/brands/casa-vostra/gcal/calendars'] = { body: { calendars: [] } }
    act(() => setAllBrands(true))
    page()
    const card = screen.getByRole('region', { name: 'Google Calendar' })
    fireEvent.click(within(card).getByRole('button', { name: 'Calendars' }))
    await screen.findByRole('group', { name: 'Casa Vostra’s calendars' })
    expect(
      screen.getByText(/Temper: Google needs you to connect Google Calendar again/),
    ).toBeTruthy()
    fireEvent.click(
      within(screen.getByRole('group', { name: 'Casa Vostra’s calendars' })).getByRole('button', {
        name: /team@missiongroup.com/,
      }),
    )
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(sent.filter((r) => r.method === 'PUT').map((r) => r.url)).toEqual([
      'https://core.test/brands/casa-vostra/gcal/calendars',
    ])
  })

  it('a calendar Google no longer lists starts unticked, and no empty list is saved', async () => {
    linked('casa-vostra', {
      name: TEAM.id,
      calendars: [{ id: 'old@group.calendar.google.com', name: 'Old', colour: null }],
    })
    answers['GET https://core.test/brands/casa-vostra/gcal'] = {
      body: { account: { name: TEAM.id }, calendars: [TEAM, EVENTS], canPick: true },
    }
    page()
    fireEvent.click(within(row()).getByRole('button', { name: 'More for Google Calendar' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Change calendars' }))
    const dialog = await screen.findByRole('dialog', { name: 'Pick the calendars' })
    await within(dialog).findByRole('checkbox', { name: /Events/ })
    expect(within(dialog).getByRole('button', { name: 'Save' })).toBeDisabled()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
    expect(sent.filter((r) => r.method === 'PUT')).toEqual([])
  })

  it('says to disconnect when a brand would read no calendar', async () => {
    linked('casa-vostra', {
      name: TEAM.id,
      calendars: [{ id: TEAM.id, name: TEAM.name, colour: null }],
    })
    answers['GET https://core.test/brands/casa-vostra/gcal'] = {
      body: { account: { name: TEAM.id }, calendars: [TEAM], canPick: true },
    }
    page()
    fireEvent.click(within(row()).getByRole('button', { name: 'More for Google Calendar' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Change calendars' }))
    const dialog = await screen.findByRole('dialog', { name: 'Pick the calendars' })
    fireEvent.click(await within(dialog).findByRole('checkbox', { name: /team@missiongroup.com/ }))
    expect(within(dialog).getByText(/Disconnect Google Calendar to read none/)).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Save' })).toBeDisabled()
  })
})

describe('the return from Google', () => {
  it('sends a calendar sign-in to the calendar’s callback, then opens the picker', async () => {
    answers['POST https://core.test/gcal/callback'] = {
      body: { brandId: 'casa-vostra', name: TEAM.id },
    }
    render(
      <BrandProvider>
        <GoogleReturn code="c-1" state="cal.sealed" declined={null} />
      </BrandProvider>,
    )
    expect(screen.getByText('Connecting Google Calendar…')).toBeInTheDocument()
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/brand/connections'))
    expect(sent[0]).toEqual({
      method: 'POST',
      url: 'https://core.test/gcal/callback',
      body: { code: 'c-1', state: 'cal.sealed' },
    })
    expect(takeGcalPickerNext()).toBe('brand')
  })

  it('says a declined calendar sign-in is not connected', () => {
    render(
      <BrandProvider>
        <GoogleReturn code={null} state="cal.sealed" declined="access_denied" />
      </BrandProvider>,
    )
    expect(
      screen.getByText('Google Calendar was not connected. Access was not allowed on Google.'),
    ).toBeInTheDocument()
    expect(sent).toEqual([])
  })
})
