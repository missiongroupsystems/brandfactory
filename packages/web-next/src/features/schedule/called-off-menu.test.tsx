import { act, fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'

import { resetShoots, setProblems } from '@/features/shoot/shoots-store'

import { CalledOffPill } from './called-off-menu'

beforeEach(() => resetShoots())

describe('deleted shoots not called off, beside the calendar title', () => {
  it('shows nothing while every deleted shoot was called off, or a problem is a live shoot’s', () => {
    act(() =>
      setProblems('casa-vostra', [
        { shootId: 's1', problem: 'no_google', who: 'Pranav', title: null, day: null },
      ]),
    )
    const { container } = render(<CalledOffPill brandId="casa-vostra" />)
    expect(container).toBeEmptyDOMElement()
  })

  it('leaves out a shoot still here: its own page says it', () => {
    act(() =>
      setProblems('casa-vostra', [
        {
          shootId: 'cv-shoot-raffles',
          problem: 'cancel_stuck',
          who: null,
          title: 'Raffles',
          day: null,
        },
      ]),
    )
    const { container } = render(<CalledOffPill brandId="casa-vostra" />)
    expect(container).toBeEmptyDOMElement()
  })

  it('counts them, lists each by the title and day it had, and puts one away', () => {
    act(() =>
      setProblems('casa-vostra', [
        {
          shootId: 'g1',
          problem: 'cancel_stuck',
          who: null,
          title: 'Truffle shoot',
          day: '2026-10-22',
        },
        { shootId: 'g2', problem: 'cancel_stuck', who: null, title: null, day: null },
      ]),
    )
    render(<CalledOffPill brandId="casa-vostra" />)
    fireEvent.click(screen.getByRole('button', { name: /2 shoots not called off/ }))
    expect(screen.getByText(/Let them know yourself/)).toBeInTheDocument()
    expect(screen.getByText('Truffle shoot')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Put away Truffle shoot' }))
    expect(screen.queryByText('Truffle shoot')).toBeNull()
    expect(screen.getByRole('button', { name: /1 shoot not called off/ })).toBeInTheDocument()
  })
  it('lists the soonest first, and closes when the page scrolls but not when its list does', () => {
    act(() =>
      setProblems('casa-vostra', [
        { shootId: 'g1', problem: 'cancel_stuck', who: null, title: 'Later', day: '2027-01-14' },
        { shootId: 'g2', problem: 'cancel_stuck', who: null, title: 'Sooner', day: '2027-01-09' },
      ]),
    )
    render(<CalledOffPill brandId="casa-vostra" compact />)
    fireEvent.click(screen.getByRole('button', { name: '2 shoots not called off' }))
    const items = screen.getAllByRole('listitem').map((li) => li.textContent)
    expect(items[0]).toMatch(/Sooner/)
    expect(items[1]).toMatch(/Later/)
    fireEvent.scroll(screen.getByRole('list'))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    fireEvent.scroll(document)
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
