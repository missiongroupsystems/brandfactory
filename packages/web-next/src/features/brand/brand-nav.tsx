'use client'

import * as React from 'react'

import { sectionId } from './kit-parts'

/** The brand page's sections, in the page's order: the nav's items. */
export const BRAND_SECTIONS = ['Voice', 'Review replies', 'Colours', 'Logos', 'Files'] as const

/**
 * The two looks of the review replies on trial (`?look=a`, the default, or `?look=b`), until the
 * owner picks one: A folds each sentiment's templates in a group, B filters one flat list by a
 * sentiment menu.
 */
export type Look = 'a' | 'b'

const lookOf = (): Look =>
  new URLSearchParams(window.location.search).get('look') === 'b' ? 'b' : 'a'

export function useLook(): Look {
  return React.useSyncExternalStore(
    (l) => {
      window.addEventListener('popstate', l)
      return () => window.removeEventListener('popstate', l)
    },
    lookOf,
    () => 'a',
  )
}

const reduced = () =>
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** The header's height where it sticks (0 on a phone), from the page's own `--header`. */
function headerPx() {
  const v = getComputedStyle(document.documentElement).getPropertyValue('--header')
  return Number.parseFloat(v) || 0
}

/**
 * The page's sections down its left side, as a contents list that stays in view. The section in
 * view is marked by an ink bar that slides to it as the page scrolls; a press scrolls to the
 * section, smoothly unless the system asks for less motion.
 */
export function SectionNav() {
  const ids = React.useMemo(() => BRAND_SECTIONS.map(sectionId), [])
  const [active, setActive] = React.useState<string>(ids[0]!)
  // While a press scrolls the page, the spy waits: the bar goes straight to the section pressed.
  const held = React.useRef<string | null>(null)
  const links = React.useRef<Record<string, HTMLAnchorElement | null>>({})
  const [bar, setBar] = React.useState<{ top: number; height: number; moves: boolean } | null>(null)

  React.useEffect(() => {
    let frame = 0
    const spy = () => {
      frame = 0
      if (held.current) return
      // A section is in view once its top passes a third of the way down the window.
      const line = headerPx() + (window.innerHeight - headerPx()) / 3
      const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4
      let on = ids[0]!
      for (const id of ids) {
        const el = document.getElementById(id)
        if (el && el.getBoundingClientRect().top <= line) on = id
      }
      if (atEnd) on = ids[ids.length - 1]!
      setActive(on)
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(spy)
    }
    spy()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      if (frame) cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [ids])

  // The bar takes the active item's place; the first place shows at once, every later one slides.
  React.useLayoutEffect(() => {
    const place = () => {
      const el = links.current[active]
      if (!el) return
      setBar((b) => ({ top: el.offsetTop, height: el.offsetHeight, moves: b !== null }))
    }
    place()
    window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  }, [active])

  function go(e: React.MouseEvent, id: string) {
    const el = document.getElementById(id)
    if (!el) return
    e.preventDefault()
    setActive(id)
    held.current = id
    const release = () => {
      if (held.current !== id) return
      held.current = null
      window.removeEventListener('scrollend', release)
    }
    window.addEventListener('scrollend', release)
    // A browser with no `scrollend` (and a scroll that goes nowhere) lets the spy go in time.
    window.setTimeout(release, 1200)
    el.scrollIntoView?.({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' })
    window.history.replaceState(null, '', `${window.location.search}#${id}`)
  }

  return (
    <nav aria-label="Sections" className="relative">
      {/* The rail, and the ink bar on it at the section in view. */}
      <span aria-hidden="true" className="absolute inset-y-0 left-0 w-px bg-line" />
      {bar && (
        <span
          aria-hidden="true"
          data-testid="section-bar"
          className={`absolute left-0 w-[2px] -translate-x-[0.5px] rounded-full bg-ink ${bar.moves ? 'transition-[transform,height] duration-[420ms] ease-[cubic-bezier(0.2,0.8,0.2,1)]' : ''}`}
          style={{ height: bar.height, transform: `translateY(${bar.top}px)`, top: 0 }}
        />
      )}
      <ul className="flex flex-col">
        {BRAND_SECTIONS.map((label, i) => {
          const id = ids[i]!
          const on = id === active
          return (
            <li key={id}>
              <a
                ref={(el) => {
                  links.current[id] = el
                }}
                href={`#${id}`}
                aria-current={on ? 'location' : undefined}
                onClick={(e) => go(e, id)}
                className={`group flex h-9 items-center pl-4 text-[14px] transition-colors duration-200 ${on ? 'font-medium text-ink' : 'text-ink-4 hover:text-ink-2'}`}
              >
                <span className="transition-transform duration-200 ease-out group-hover:translate-x-0.5">
                  {label}
                </span>
              </a>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
