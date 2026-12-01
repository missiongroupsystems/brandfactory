/**
 * Pinterest on All brands: one account for every brand, in one sign-in. The rules the
 * Connections page shows it by; the page itself is `connections-page.tsx` (`AllConnections`).
 */

import type { BrandId } from '@/data/brands'
import { request } from '@/lib/remote'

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

/** What the last Connect on All brands did, for the page it comes back to. */
let last: { brandIds: BrandId[]; username: string } | null = null
export const lastAll = () => last
export const keepLastAll = (result: typeof last) => {
  last = result
}

/** The brands a Connect on All brands left as they were: each one asked for that did not change. */
export const notChanged = (brands: BrandAccount[], changed: BrandId[]) =>
  brands.filter((b) => !changed.includes(b.id))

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
  window.location.assign(url)
}
