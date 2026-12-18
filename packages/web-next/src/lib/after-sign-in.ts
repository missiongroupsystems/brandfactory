/**
 * Where a person was going when the app sent them to sign in, so they arrive there after it. A
 * link from Launchpad's calendar opens a post or a shoot, and without this a signed-out person
 * lost it to `/sign-in` and then `/` (phone check, 2026-12-18). Kept for this tab only, and only
 * as a path on this site: anything else answers `/`, so the page cannot be made to leave the site.
 */

const KEY = 'bb-after-sign-in'

/** Keep the path a signed-out person asked for. `/` and `/sign-in` are not worth keeping. */
export function rememberAfterSignIn(path: string): void {
  if (!isOwnPath(path) || path === '/' || path.startsWith('/sign-in')) return
  try {
    sessionStorage.setItem(KEY, path)
  } catch {
    // Storage refused (private mode, a full quota): they land on `/`, as before.
  }
}

/** The kept path, once, or `/`. */
export function takeAfterSignIn(): string {
  let path: string | null = null
  try {
    path = sessionStorage.getItem(KEY)
    sessionStorage.removeItem(KEY)
  } catch {
    return '/'
  }
  return path && isOwnPath(path) ? path : '/'
}

/** A path on this site: one leading slash, never `//host` or `/\host`, which a browser reads as another site. */
export function isOwnPath(path: string): boolean {
  return /^\/(?![/\\])/.test(path) && ![...path].some((c) => c.charCodeAt(0) < 0x20)
}
