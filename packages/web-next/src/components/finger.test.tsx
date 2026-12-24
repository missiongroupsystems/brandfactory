import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { useCount } from './finger'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] })
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('counts to a new value of the same thing, and never from one thing to another', () => {
  const { result, rerender } = renderHook(({ n, of }) => useCount(n, of), {
    initialProps: { n: 6851, of: 'reach' },
  })
  act(() => void vi.advanceTimersByTime(1000))
  expect(result.current).toBe(6851)

  rerender({ n: 9000, of: 'reach' })
  act(() => void vi.advanceTimersByTime(100))
  expect(result.current).toBeGreaterThan(6851)
  expect(result.current).toBeLessThan(9000)

  rerender({ n: 0.053, of: 'rate' })
  expect(result.current).toBe(0.053)
  act(() => void vi.advanceTimersByTime(100))
  expect(result.current).toBeCloseTo(0.053)
})
