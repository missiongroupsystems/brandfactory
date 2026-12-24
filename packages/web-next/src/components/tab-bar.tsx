'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { BUBBLES_URL } from '@/features/bubbles/client'
import { useInboxScope } from '@/features/inbox/inbox-scope'
import { badge, useUnread } from '@/features/inbox/seen-store'

import { PUBLIC_PATHS } from './legal'

const TABS = [
  { href: '/', label: 'Schedule', icon: <CalendarGlyph /> },
  { href: '/ideate', label: 'Ideas', icon: <IdeaGlyph /> },
  { href: '/creators', label: 'Creators', icon: <PeopleGlyph /> },
  { href: '/feed', label: 'Feed', icon: <GridGlyph /> },
  { href: '/insights', label: 'Insights', icon: <BarsGlyph /> },
  { href: '/inbox', label: 'Inbox', icon: <InboxGlyph /> },
  { href: '/bubbles', label: 'Bubbles', icon: <BubblesGlyph /> },
] as const
// Bubbles has a tab only where it is connected.
const SHOWN = TABS.filter((t) => t.href !== '/bubbles' || BUBBLES_URL)

/**
 * A phone's navigation, at the bottom where a thumb reaches it: the pages. The header keeps
 * the brand; Schedule has its own new-post button. A post's own page is a task, so it hides the bar and
 * keeps its own back link and send buttons.
 */
export function TabBar() {
  const pathname = usePathname()
  // The messages and reviews not read yet, for the brands the Inbox shows.
  const unread = useUnread(useInboxScope())
  // A shared link is for someone outside the team: no app navigation at all.
  if (
    pathname.startsWith('/post/') ||
    pathname.startsWith('/share') ||
    PUBLIC_PATHS.includes(pathname)
  )
    return null
  const current = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href))
  const tab = (t: (typeof TABS)[number]) => (
    <Link
      key={t.href}
      href={t.href}
      aria-current={current(t.href) ? 'page' : undefined}
      className={`flex min-w-0 flex-1 flex-col items-center gap-1 pt-2 text-[10.5px] font-medium tracking-[-0.01em] whitespace-nowrap transition-colors ${current(t.href) ? 'text-ink' : 'text-ink-4'}`}
    >
      <span className="relative">
        {t.icon}
        {t.href === '/inbox' && unread > 0 && (
          <span
            aria-hidden="true"
            className="absolute -top-1 -right-2.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-fail px-1 text-[10px] leading-none font-semibold text-page tabular-nums shadow-[0_0_0_1.5px_var(--page)]"
          >
            {badge(unread)}
          </span>
        )}
      </span>
      {t.label}
      {t.href === '/inbox' && unread > 0 && <span className="sr-only">, {unread} unread</span>}
    </Link>
  )
  return (
    <>
      {/* Room at the end of the page, so the bar never covers its last row. */}
      <div aria-hidden="true" className="h-[calc(64px+env(safe-area-inset-bottom))] md:hidden" />
      <nav
        aria-label="Main"
        data-phone-nav=""
        className="fixed inset-x-0 bottom-0 z-30 flex items-start border-t border-line bg-page pb-[env(safe-area-inset-bottom)] md:hidden print:hidden"
      >
        {/* Up to seven tabs on a narrow phone: a small gutter keeps the outer labels off the edges. */}
        <div className="flex h-[60px] w-full items-start px-1.5">{SHOWN.map(tab)}</div>
      </nav>
    </>
  )
}

function CalendarGlyph() {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden="true">
      <rect
        x="3.5"
        y="4.5"
        width="15"
        height="14"
        rx="3.5"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path
        d="M3.5 9h15M7.5 2.8v3M14.5 2.8v3"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  )
}

function IdeaGlyph() {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden="true">
      <path
        d="M11 3.2l1.9 5 5 1.9-5 1.9-1.9 5-1.9-5-5-1.9 5-1.9z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M17 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z" fill="currentColor" />
    </svg>
  )
}

/** The feed: a grid of posts, as the page shows them. */
function GridGlyph() {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden="true">
      <rect
        x="3.5"
        y="3.5"
        width="6.25"
        height="6.25"
        rx="1.6"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      <rect
        x="12.25"
        y="3.5"
        width="6.25"
        height="6.25"
        rx="1.6"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      <rect
        x="3.5"
        y="12.25"
        width="6.25"
        height="6.25"
        rx="1.6"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      <rect
        x="12.25"
        y="12.25"
        width="6.25"
        height="6.25"
        rx="1.6"
        stroke="currentColor"
        strokeWidth="1.8"
      />
    </svg>
  )
}

/** Insights: three bars. */
function BarsGlyph() {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden="true">
      <path
        d="M5 18v-5.5M11 18V4M17 18V9"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
    </svg>
  )
}

function InboxGlyph() {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden="true">
      <path
        d="M3.5 12.5l2.1-6.4a2 2 0 0 1 1.9-1.4h7a2 2 0 0 1 1.9 1.4l2.1 6.4v3.5a2.5 2.5 0 0 1-2.5 2.5H6a2.5 2.5 0 0 1-2.5-2.5z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M3.5 12.5h4l1.2 2h4.6l1.2-2h4"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function BubblesGlyph() {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden="true">
      <path
        d="M3.5 6.5a3 3 0 0 1 3-3h9a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3H9.6l-4.1 3.2v-3.2H6.5a3 3 0 0 1-3-3z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M7.5 8.5h7M7.5 11.5h4"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  )
}

function PeopleGlyph() {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden="true">
      <circle cx="8.5" cy="7.5" r="3.25" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M2.75 18c.6-3.1 2.9-5 5.75-5s5.15 1.9 5.75 5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M14.25 4.6a3.25 3.25 0 0 1 0 5.8M16.4 13.4c1.5.8 2.5 2.4 2.85 4.6"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  )
}
