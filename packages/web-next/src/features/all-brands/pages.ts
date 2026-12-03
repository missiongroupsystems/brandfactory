/**
 * What each page does on All brands.
 *
 * - `many`: the page shows every brand at once, each item with its brand's logo.
 * - `one`: the page is one brand by nature (its feed, its kit). On All brands it does
 *   not switch to a brand by itself: it shows the brands to choose from (`one-brand.tsx`).
 * - `item`: one post, idea or shoot, which belongs to one brand. The switcher names that brand;
 *   All brands stays chosen underneath, so Back lands on it again.
 */
export type PageKind = 'many' | 'one' | 'item'

const MANY = ['/', '/ideate', '/creators', '/bubbles', '/reviews', '/brand/connections']
// The Inbox is not here: the Inbox + Reviews work gives it its own All brands view. Until then it
// is an `item` page, as before: the switcher names the brand it shows.
const ONE = ['/feed', '/brand']

export function pageKind(pathname: string): PageKind {
  const path = pathname.length > 1 ? pathname.replace(/\/$/, '') : pathname
  if (MANY.includes(path)) return 'many'
  if (ONE.includes(path)) return 'one'
  return 'item'
}
