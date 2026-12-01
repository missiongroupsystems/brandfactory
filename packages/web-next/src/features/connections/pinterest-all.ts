/**
 * Pinterest on All brands: one account for every brand, in one sign-in. The rules the
 * Connections page shows it by; the page itself is `connections-page.tsx` (`AllConnections`).
 */

import type { BrandId } from '@/data/brands'
import { request } from '@/lib/remote'

import { keepPinterestFlow } from './connections-all'

export interface BrandAccount {
  id: BrandId
  name: string
  /** The brand's Pinterest account now, or null when it has none. */
  account: string | null
}

/** The brands whose account Connect replaces: each brand that holds one now, in order. */
export const replaced = (brands: BrandAccount[]) => brands.filter((b) => b.account !== null)

/** The confirm button of the replace dialog. */
export const replaceLabel = (n: number) => `Replace on ${n} ${n === 1 ? 'brand' : 'brands'}`

/** The one account every brand holds, or null when the brands differ or one has none. */
export function sharedAccount(brands: BrandAccount[]): string | null {
  const first = brands[0]?.account ?? null
  return first !== null && brands.every((b) => b.account === first) ? first : null
}

/** The line under Pinterest on All brands. */
export function summary(brands: BrandAccount[]): string {
  const shared = sharedAccount(brands)
  if (shared) return `${shared} on every brand`
  const linked = replaced(brands).length
  return linked === 0 ? 'One account for every brand' : `On ${linked} of ${brands.length} brands`
}

/**
 * The brands the last Connect on All brands skipped, as the server named them, for the page it
 * comes back to. The page clears it once it has shown it.
 */
let skippedLast: BrandId[] = []
export const keepSkipped = (skipped: BrandId[]) => {
  skippedLast = skipped
}
export const skippedLastTime = () => skippedLast

/** The brands a Connect on All brands left as they were, in the switcher's order. */
export const notChanged = (brands: BrandAccount[], skipped: BrandId[]) =>
  brands.filter((b) => skipped.includes(b.id))

/**
 * Sends the browser to Pinterest for every brand named; it comes back to `/connect/pinterest`.
 * The server skips a brand the person cannot change.
 */
export async function startPinterestAll(brandIds: BrandId[]) {
  const { url } = await request<{ url: string; skipped: BrandId[] }>(
    'POST',
    '/pinterest/connect-all',
    { brands: brandIds },
  )
  keepPinterestFlow('all')
  window.location.assign(url)
}
