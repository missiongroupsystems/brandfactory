'use client'

import { usePathname, useRouter } from 'next/navigation'
import * as React from 'react'

import { allBrands } from '@/features/all-brands/all-brands'
import { useAllBrandsRoutes } from '@/features/all-brands/routes'
import { pageKind } from '@/features/all-brands/pages'
import { loadSeen } from '@/features/inbox/seen-store'
import { rememberAfterSignIn } from '@/lib/after-sign-in'
import { watchChanges } from '@/lib/live'
import {
  accountEmpty,
  CORE_URL,
  currentBrand,
  leave,
  loadAll,
  loadBrand,
  loadedBrands,
  needsPassword,
  noAccess,
  onProblem,
  remote,
  settled,
  signedIn,
  token,
} from '@/lib/remote'

import { PUBLIC_PATHS } from './legal'
import { LoadingDots } from './loading-dots'
import { NoCompany } from './no-company'
import { SetPassword } from './set-password'
import { Welcome } from './welcome'

type State = 'loading' | 'password' | 'ready' | 'waiting'

/**
 * With the server on: the team's pages wait for the brands to load, a visit without a session
 * goes to sign-in, a first sign-in sets a password before anything else, a signed-in person the
 * core knows in no company sees that one page, and the data reloads when the tab comes back into
 * view. A visit to the app's address with no session sees the public home page (`Welcome`). A
 * refused change shows a short line at the bottom. The static demo, the guest share page and the
 * sign-in page pass straight through.
 */
export function RemoteSync({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  useAllBrandsRoutes()
  // The sign-in page, the terms and the privacy policy open with no sign-in, as do share links.
  const open = !remote || pathname.startsWith('/share') || PUBLIC_PATHS.includes(pathname)
  const [state, setState] = React.useState<State>('loading')
  // The session lives in the browser. At the app's address the server sends the public home
  // page, so a visitor and a checker that runs no script read it; the browser then keeps it only
  // with no session. The layout's head script hides it before paint for one with a session.
  const inBrowser = React.useSyncExternalStore(
    noChange,
    () => true,
    () => false,
  )
  const home = !open && pathname === '/' && (!inBrowser || !signedIn())
  const [problem, setProblem] = React.useState<string | null>(null)

  // Back on sign-in (a link, the address bar), whoever signs in next loads afresh: nothing of the
  // last account's state, screen or password step carries over.
  const [wasOpen, setWasOpen] = React.useState(open)
  if (wasOpen !== open) {
    setWasOpen(open)
    if (open) setState('loading')
  }

  React.useEffect(() => onProblem(setProblem), [])
  React.useEffect(() => {
    if (!problem) return
    const t = setTimeout(() => setProblem(null), 5000)
    return () => clearTimeout(t)
  }, [problem])

  React.useEffect(() => {
    if (open || state !== 'loading') return
    if (!signedIn()) {
      // The app's address shows the public home page instead (`home`).
      if (pathname !== '/') {
        rememberAfterSignIn(`${pathname}${window.location.search}`)
        router.replace('/sign-in')
      }
      return
    }
    // A first sign-in sets a password first. Loaded: the app, or the waiting page for an
    // account with no brand and no company yet.
    const next: Promise<State> = needsPassword()
      ? Promise.resolve('password')
      : loadAll().then(() => (accountEmpty() ? 'waiting' : 'ready'))
    next.then(setState, (err: unknown) => {
      if (noAccess(err)) setState('waiting')
      else router.replace('/sign-in')
    })
  }, [open, state, router, pathname])

  // Back to the tab: what others changed meanwhile comes in, after this tab's own changes land.
  // A person who was waiting and has been added since comes through to the app.
  React.useEffect(() => {
    if (open || state === 'loading' || state === 'password') return
    const back = () => {
      if (document.visibilityState === 'visible')
        void settled()
          .then(loadAll)
          .then(() => setState(accountEmpty() ? 'waiting' : 'ready'))
          // Taken out of the company meanwhile: the waiting page, not a stale app.
          .catch((err: unknown) => noAccess(err) && setState('waiting'))
    }
    document.addEventListener('visibilitychange', back)
    return () => document.removeEventListener('visibilitychange', back)
  }, [open, state])

  // What others changed comes in while the page is open: the core's change signal reloads the
  // brand on screen, a second after the first signal of a burst. A new comment or DM shows in the
  // Inbox without a reload. A hidden tab waits: it reloads when it comes back into view.
  const [live, setLive] = React.useState(true)
  const path = React.useRef(pathname)
  React.useEffect(() => {
    path.current = pathname
  }, [pathname])
  React.useEffect(() => {
    if (open || state !== 'ready') return
    let timer: ReturnType<typeof setTimeout> | null = null
    const later = () => {
      timer = setTimeout(() => {
        timer = null
        // Someone typing outside the Inbox keeps their words: the reload waits until they stop.
        if (!path.current.startsWith('/inbox') && editing()) later()
        else reloadBrand(path.current)
      }, CHANGE_WAIT_MS)
    }
    const stop = watchChanges({
      url: CORE_URL,
      token,
      onLive: setLive,
      onChanged: () => {
        if (!timer && document.visibilityState === 'visible') later()
      },
    })
    return () => {
      stop()
      if (timer) clearTimeout(timer)
    }
  }, [open, state])

  // Without the signal (a proxy that cuts streams, the server restarting), the Inbox asks again
  // every five seconds while it is in view; on All brands, a load of every brand, every 30.
  const onInbox = pathname.startsWith('/inbox')
  React.useEffect(() => {
    if (open || state !== 'ready' || live || !onInbox) return
    let ticks = 0
    const t = setInterval(() => {
      ticks++
      if (everyBrand(path.current) && ticks % (POLL_ALL_MS / POLL_MS) !== 0) return
      if (document.visibilityState === 'visible') reloadBrand(path.current)
    }, POLL_MS)
    return () => clearInterval(t)
  }, [open, state, live, onInbox])

  // The password is set: now the account loads.
  const load = React.useCallback(() => setState('loading'), [])

  return (
    <>
      {home ? (
        <Welcome />
      ) : open || state === 'ready' ? (
        children
      ) : state === 'password' ? (
        <SetPassword onDone={load} onSignOut={leave} />
      ) : state === 'waiting' ? (
        <NoCompany onSignOut={leave} />
      ) : (
        // The account is loading: dots that rise in turn, not a blank page.
        <LoadingDots label="Loading" className="min-h-dvh bg-page" />
      )}
      {problem && (
        <div
          role="status"
          // On a phone the post page's send bar is two rows tall: the line sits above it.
          className={`fixed inset-x-0 z-50 ${pathname.startsWith('/post/') ? 'bottom-24 max-md:bottom-[calc(136px+env(safe-area-inset-bottom))]' : 'bottom-24'} mx-auto w-fit max-w-[90vw] rounded-full bg-ink px-4 py-2 text-[13px] text-page`}
        >
          {problem}
        </div>
      )}
    </>
  )
}

const noChange = () => () => {}

/** How long a burst of change signals waits before one reload. */
const CHANGE_WAIT_MS = 1000
/** The Inbox's own check while the change signal is down. */
const POLL_MS = 5000
/** The same check on the Inbox of all brands, which loads every brand. */
const POLL_ALL_MS = 30_000

/** True while the focus is in a field a person types in. */
function editing() {
  const el = document.activeElement as HTMLElement | null
  return Boolean(el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)))
}

/**
 * Loads the brand on screen again; on All brands, every brand, on any page that shows them (a
 * post's or an idea's own page shows its own brand). A failure leaves the screen as it is until
 * the next try.
 */
function reloadBrand(pathname?: string) {
  const brands = everyBrand(pathname) ? loadedBrands() : [currentBrand()].filter(Boolean)
  for (const brand of brands) void loadBrand(brand).catch(() => undefined)
  // The person's read marks, as another device of theirs may have changed them.
  void loadSeen().catch(() => undefined)
}

/** True on All brands, on a page that shows every brand at once. */
const everyBrand = (pathname?: string) =>
  allBrands() && pathname !== undefined && pageKind(pathname) !== 'item'
