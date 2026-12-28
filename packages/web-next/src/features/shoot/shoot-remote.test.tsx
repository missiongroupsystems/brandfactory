import { act, fireEvent, render, renderHook, screen, within } from '@testing-library/react'
import * as React from 'react'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import type { BrandId } from '@/data/brands'
import { WEEKS } from '@/data/demo'
import { PAST_PLACES } from '@/data/suggestions'
import { BrandProvider, useBrand } from '@/features/schedule/posts-store'
import type * as Remote from '@/lib/remote'
import { RemoteError } from '@/lib/remote'

import { demoAsCore } from '@/test-core-state'

import { NewShootForm } from './new-shoot'
import { Details, ShootPage } from './shoot-page'
import { dropShoot, planShoot, useShoots } from './shoots-store'

// On the core, as production runs: four brands the demo's tables do not hold, and casa-vostra
// and temper, which share ids with demo brands whose outlets and crew are invented.
const answer = vi.hoisted(() => vi.fn<(...args: unknown[]) => Promise<unknown>>(async () => ({})))
// Each store's reader of the core's state, to hand it one as a load does.
const states = vi.hoisted(() => [] as Array<(brandId: string, state: unknown) => void>)
vi.mock('@/lib/remote', async (original) => ({
  ...(await original<typeof Remote>()),
  remote: true,
  // The original reads the original flag: on the core it answers nothing.
  demoOf: () => undefined,
  request: (...args: unknown[]) => answer(...args),
  push: (_brand: string, send: () => Promise<unknown>) => void send().catch(() => undefined),
  sent: (_brand: string, send: () => Promise<unknown>) =>
    send().then(
      () => null,
      (err: Error) => err.message,
    ),
  onState: (listener: (brandId: string, state: unknown) => void) => {
    states.push(listener)
    return () => undefined
  },
  onAccount: (listener: (account: unknown) => void) => {
    listener({
      // casa-vostra too: the provider opens only a brand the account reaches.
      brands: [
        {
          id: 'casa-vostra',
          orgId: 'mission-group',
          name: 'Casa Vostra',
          handle: '@casavostrasg',
          line: '',
          linked: ['ig'],
          timezone: 'Asia/Singapore',
          position: 0,
        },
        {
          id: 'chin-mee-chin',
          orgId: 'mission-group',
          name: 'Chin Mee Chin',
          handle: '@chinmeechin.sg',
          line: '',
          linked: ['ig'],
          timezone: 'Asia/Singapore',
          position: 1,
        },
      ],
      companies: [],
    })
    return () => undefined
  },
}))
const push = vi.fn()
vi.mock('next/navigation', () => ({
  usePathname: () => '/',
  useRouter: () => ({ push, replace: vi.fn() }),
}))
vi.stubGlobal('matchMedia', () => ({
  matches: false,
  addEventListener() {},
  removeEventListener() {},
}))
beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn()
})
// A brand picked in one case is kept in the browser; each case starts with none kept.
beforeEach(() => {
  localStorage.clear()
  answer.mockReset().mockResolvedValue({})
})

/** Switches the provider to a brand the core listed. */
function On({ id, children }: { id: string; children: React.ReactNode }) {
  const { brand, setBrandId } = useBrand()
  React.useEffect(() => setBrandId(id as BrandId), [setBrandId, id])
  return (brand.id as string) === id ? <>{children}</> : null
}

describe('a shoot on the core', () => {
  it('opens New shoot for a brand the demo does not hold, with no place filled in', () => {
    render(
      <BrandProvider>
        <On id="chin-mee-chin">
          <NewShootForm />
        </On>
      </BrandProvider>,
    )
    expect(screen.getByLabelText('Address')).toHaveValue('')
  })

  it("plans a shoot from ideas with none of the demo's crew or outlets", () => {
    const id = 'casa-vostra' as BrandId
    const shootId = planShoot(id, WEEKS, [])
    const shoot = renderHook(() => useShoots(id)).result.current.find((s) => s.id === shootId)!
    expect(shoot.crew).toEqual([])
    expect(shoot.place).toBe('')
  })

  it("offers none of the demo's past places on the call sheet", () => {
    const id = planShoot('casa-vostra' as BrandId, WEEKS, [])
    render(
      <BrandProvider>
        <Sheet id={id} />
      </BrandProvider>,
    )
    fireEvent.focus(screen.getByLabelText('Address'))
    // The demo's outlets are offered as "Outlet"; its earlier places as "Past shoot".
    expect(screen.queryByText('Outlet')).toBeNull()
    for (const place of PAST_PLACES['casa-vostra']) expect(screen.queryByText(place)).toBeNull()
  })
})

describe('a call sheet on the core with no place and nobody yet', () => {
  it('says only its hours, and claims no invites sent', () => {
    const id = planShoot('casa-vostra' as BrandId, WEEKS, [])
    render(
      <BrandProvider>
        <ShootPage id={id} />
      </BrandProvider>,
    )
    expect(screen.getByText('12:00–17:00').parentElement!.textContent).toBe('12:00–17:00')
    expect(screen.queryByText('Invites sent')).toBeNull()
  })
})

function Sheet({ id }: { id: string }) {
  const shoot = useShoots('casa-vostra' as BrandId).find((s) => s.id === id)!
  return <Details shoot={shoot} edit={() => undefined} />
}

describe('deleting a shoot on the core', () => {
  const id = 'casa-vostra' as BrandId
  const has = (shoot: string) =>
    renderHook(() => useShoots(id)).result.current.some((s) => s.id === shoot)

  it('keeps the shoot until the core has deleted it, and after a refusal', async () => {
    const shoot = planShoot(id, WEEKS, ['cv-blindfold'])
    const gone = vi.fn()
    answer.mockRejectedValue(new RemoteError(403, 'FORBIDDEN', 'No'))
    expect(await dropShoot(id, shoot, gone)).not.toBeNull()
    expect(gone).not.toHaveBeenCalled()
    expect(has(shoot)).toBe(true)
    answer.mockResolvedValue({ deleted: shoot })
    expect(await dropShoot(id, shoot, gone)).toBeNull()
    expect(answer).toHaveBeenLastCalledWith('DELETE', `/brands/${id}/shoots/${shoot}`)
    expect(gone).toHaveBeenCalledOnce()
    expect(has(shoot)).toBe(false)
  })

  it('is not sure a shoot is gone on a 404: the brand itself may be out of reach', async () => {
    const shoot = planShoot(id, WEEKS, ['cv-blindfold'])
    answer.mockRejectedValue(new RemoteError(404, 'NOT_FOUND', 'brand not found'))
    expect(await dropShoot(id, shoot)).not.toBeNull()
    expect(has(shoot)).toBe(true)
  })
})

describe('the last person invited, on the core', () => {
  const id = 'casa-vostra' as BrandId
  const person = (cid: string, name: string, email: string | null, invited: boolean) => ({
    id: cid,
    name,
    role: 'Chef',
    email,
    invitedAt: invited ? '2026-12-01T00:00:00Z' : null,
    reply: null,
  })
  type Person = ReturnType<typeof person>
  const load = (crew: Person[], seen: string | null = '2026-12-01T00:00:00Z') => {
    const shoot = {
      id: 's1',
      title: 'Bar',
      day: '2030-01-10',
      start: '09:00',
      end: '10:00',
      place: '',
      origin: 'manual',
      ideaIds: [],
      crew,
    }
    act(() =>
      states.forEach((read) =>
        read(id, { ...demoAsCore(id), brand: { id, launchpadSeenAt: seen }, shoots: [shoot] }),
      ),
    )
  }
  const open = (crew: Person[]) => {
    load(crew)
    return render(
      <BrandProvider>
        <ShootPage id="s1" />
      </BrandProvider>,
    )
  }
  const remove = (name: string, at = 0) =>
    fireEvent.click(screen.getAllByRole('button', { name: `Remove ${name}` })[at]!)
  it('is the last with an invite, whether or not Launchpad has their email', () => {
    open([person('a', 'Ann', 'ann@example.com', true), person('b', 'Bob', null, true)])
    // Bob keeps the meeting: Ann goes without a question.
    remove('Ann')
    expect(screen.queryByRole('dialog')).toBeNull()
    remove('Bob')
    const question = screen.getByRole('dialog', { name: 'Remove Bob?' })
    expect(question).toHaveTextContent('Launchpad calls off the meeting. The shoot stays here.')
  })

  it('names no meeting for a brand Launchpad never read, whose invites are older than that', () => {
    open([person('a', 'Ann', 'ann@example.com', true)])
    load([person('a', 'Ann', 'ann@example.com', true)], null)
    fireEvent.click(screen.getByRole('button', { name: 'Shoot actions' }))
    fireEvent.click(screen.getByRole('menuitem'))
    expect(screen.getByRole('dialog')).not.toHaveTextContent('Launchpad')
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    remove('Ann')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('tells two people with one name apart', () => {
    open([person('a', 'Sam', 'sam@example.com', true), person('b', 'Sam', null, false)])
    fireEvent.click(screen.getByRole('button', { name: 'Shoot actions' }))
    fireEvent.click(screen.getByRole('menuitem'))
    expect(screen.getByRole('dialog')).toHaveTextContent('tells the person invited')
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    remove('Sam', 0)
    expect(screen.getByRole('dialog', { name: 'Remove Sam?' })).toBeInTheDocument()
  })

  it('stays the person asked about when a reload moves the crew, and closes once they are gone', () => {
    const fay = person('f', 'Fay', 'fay@example.com', true)
    const eve = person('e', 'Eve', null, false)
    const gus = person('g', 'Gus', null, false)
    open([eve, fay, gus])
    remove('Fay')
    load([fay, gus])
    fireEvent.click(
      within(screen.getByRole('dialog', { name: 'Remove Fay?' })).getByRole('button', {
        name: 'Remove',
      }),
    )
    const removed = answer.mock.calls.filter(([method]) => method === 'DELETE')
    expect(removed.map(([, path]) => path)).toEqual([`/brands/${id}/shoots/s1/crew/f`])
    load([eve, fay, gus])
    remove('Fay')
    load([eve, gus])
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('leaves the person on the page they went to while the server was deleting', async () => {
    const { unmount } = open([person('a', 'Ann', 'ann@example.com', true)])
    fireEvent.click(screen.getByRole('button', { name: 'Shoot actions' }))
    fireEvent.click(screen.getByRole('menuitem'))
    let answered = (_: unknown) => {}
    answer.mockImplementation(() => new Promise((resolve) => (answered = resolve)))
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled()
    unmount()
    await act(async () => answered({}))
    expect(push).not.toHaveBeenCalled()
  })
})
