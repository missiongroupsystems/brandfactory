'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { BUBBLES_URL } from '@/features/bubbles/client'
import { useInboxScope } from '@/features/inbox/inbox-scope'
import { badge, useUnread } from '@/features/inbox/seen-store'

import { AccountMenu } from './account-menu'
import { BrandSwitcher } from './brand-switcher'
import { LogoMark } from './icons'

const NAV = [
  { href: '/', label: 'Schedule' },
  { href: '/ideate', label: 'Ideas' },
  { href: '/creators', label: 'Creators' },
  { href: '/feed', label: 'Feed' },
  { href: '/insights', label: 'Insights' },
  { href: '/inbox', label: 'Inbox' },
  { href: '/bubbles', label: 'Bubbles' },
] as const
// Bubbles has a link only where it is connected.
const SHOWN = NAV.filter((n) => n.href !== '/bubbles' || BUBBLES_URL)

/**
 * `section` names the page's section where its address alone does not: a post opened from the
 * feed belongs to Feed.
 */
export function AppHeader({ section }: { section?: (typeof NAV)[number]['href'] } = {}) {
  const pathname = usePathname()
  // The messages and reviews the person has not read yet: the brand's, or every brand's on the
  // Inbox's All brands.
  const unread = useUnread(useInboxScope())
  return (
    <header
      className={`grid grid-cols-[1fr_auto_1fr] items-center gap-4 px-10 py-[22px] max-md:px-4 max-md:py-3 md:sticky md:top-0 md:z-40 md:bg-page`}
    >
      <Link
        href="/"
        aria-label="brand base"
        className="flex items-center gap-2 justify-self-start text-ink"
      >
        <LogoMark />
        <span className="text-[17px] font-semibold tracking-[-0.03em] whitespace-nowrap max-[400px]:hidden">
          brand base
        </span>
      </Link>
      {/* A phone has the tab bar at the bottom instead. */}
      <nav aria-label="Main" className="flex gap-7 max-lg:gap-5 max-md:hidden">
        {SHOWN.map((n) => {
          // A post's own page belongs to Schedule, unless its page names another section.
          const current = section
            ? n.href === section
            : n.href === '/'
              ? pathname === '/' || pathname.startsWith('/post/')
              : pathname.startsWith(n.href)
          return (
            <Link
              key={n.href}
              href={n.href}
              aria-current={current ? 'page' : undefined}
              className={`text-sm transition-colors ${current ? 'font-medium text-ink' : 'text-ink-4 hover:text-ink'}`}
            >
              {n.label}
              {n.href === '/inbox' && unread > 0 && <UnreadBadge n={unread} />}
            </Link>
          )
        })}
      </nav>
      <div className="col-start-3 flex items-center gap-2.5 justify-self-end">
        <BrandSwitcher />
        <AccountMenu />
      </div>
    </header>
  )
}

/** A small red badge: how many messages and reviews the person has not read. */
function UnreadBadge({ n }: { n: number }) {
  return (
    <>
      <span
        aria-hidden="true"
        className="relative -top-px ml-1.5 inline-flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-fail px-[5px] align-middle text-[10.5px] leading-none font-semibold text-page tabular-nums"
      >
        {badge(n)}
      </span>
      <span className="sr-only">, {n} unread</span>
    </>
  )
}
