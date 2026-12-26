import * as React from 'react'

/** Whether the person asked their device for less motion. */
export const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * A number that counts to its new value. `of` names what is counted: another thing starts at its own
 * value, as the way there from the old one would be a run of numbers that mean nothing.
 */
export function useCount(value: number | undefined, of = ''): number | undefined {
  const [shown, setShown] = React.useState(() => ({ n: 0, of }))
  const at = React.useRef(shown)
  React.useEffect(() => {
    if (value === undefined || calm()) return
    const from = at.current.of === of ? at.current.n : value
    const start = performance.now()
    let frame = 0
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, now - start) / 800)
      at.current = { n: t < 1 ? from + (value - from) * (1 - (1 - t) ** 4) : value, of }
      setShown(at.current)
      if (t < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [value, of])
  return value === undefined || calm() || shown.of !== of ? value : shown.n
}

const AWAY = 110
/**
 * A sheet that follows the finger down from its grip: past a point, or with a flick, it leaves;
 * short of it, it springs back. The dark behind it, the element before it, goes with it.
 */
export function useDragDown(sheet: () => HTMLElement | null, onAway: () => void) {
  const drag = React.useRef<{ y: number; at: number } | null>(null)
  const wait = React.useRef(0)
  // Closed some other way while it leaves, it must not close what opens next.
  React.useEffect(() => () => window.clearTimeout(wait.current), [])
  const move = (y: number, how: string) => {
    const el = sheet()
    if (!el) return
    // The way in is an animation, which would hold the sheet in place.
    el.style.animation = 'none'
    el.style.transition = how
    el.style.transform = y ? `translateY(${y}px)` : ''
  }
  const end = (e: React.PointerEvent, gone: boolean) => {
    const d = drag.current
    drag.current = null
    if (!d) return
    const by = Math.max(0, e.clientY - d.y)
    const quick = by > 24 && by / Math.max(1, e.timeStamp - d.at) > 0.6
    if (gone && (by > AWAY || quick)) {
      const tall = (sheet()?.offsetHeight ?? 600) + 40
      move(tall, 'transform 240ms cubic-bezier(.4,0,1,1)')
      const dark = sheet()?.previousElementSibling
      if (dark instanceof HTMLElement) {
        dark.style.animation = 'none'
        // Read, so that the browser has a value to fade from.
        void getComputedStyle(dark).opacity
        dark.style.transition = 'opacity 220ms ease'
        dark.style.opacity = '0'
      }
      wait.current = window.setTimeout(onAway, calm() ? 0 : 220)
    } else move(0, 'transform 460ms cubic-bezier(.22,1.3,.36,1)')
  }
  return {
    onPointerDown: (e: React.PointerEvent) => {
      drag.current = { y: e.clientY, at: e.timeStamp }
      e.currentTarget.setPointerCapture?.(e.pointerId)
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (!drag.current) return
      const by = e.clientY - drag.current.y
      move(by > 0 ? by : by / 8, 'none')
    },
    onPointerUp: (e: React.PointerEvent) => end(e, true),
    onPointerCancel: (e: React.PointerEvent) => end(e, false),
  }
}
