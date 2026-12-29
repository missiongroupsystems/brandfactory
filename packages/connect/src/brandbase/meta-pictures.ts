import type { CoreDeps } from '@brandfactory/core/src/run'
import { Refused } from '@brandfactory/core/src/errors'
import { Hono } from 'hono'
import { type Account, bound, readAccount } from './accounts'
import { type MetaApp } from './meta'
import { viaMeta } from './meta-routes'

/** An https address, or null: the page draws it as it is. */
const address = (v: unknown) => (typeof v === 'string' && v.startsWith('https://') ? v : null)

/**
 * The profile pictures of the brand's Instagram account and Facebook Page linked through our own
 * Meta app, for Connections. Read from Meta each time and kept nowhere: Meta's address lasts a few
 * days. An account not linked, linked through Make, or that Meta does not answer for has none, so
 * a picture never stands in the way of the page.
 */
export function metaPictureRoutes(core: CoreDeps, meta: MetaApp | undefined) {
  return new Hono().get('/brands/:brand/meta/pictures', async (c) => {
    if (!meta) throw new Refused(503, 'PLATFORM_OFF', 'Facebook and Instagram are not set up')
    const brand = c.req.param('brand')
    const who = { authorization: c.req.header('authorization') }

    const read = async (
      platform: 'instagram' | 'facebook',
      account: Account | null,
      fields: string,
      pick: (got: Record<string, unknown>) => unknown,
    ) => {
      if (!viaMeta(account)) return null
      try {
        const token = meta.openToken(account.tokens, bound(platform, brand, account.accountId))
        return address(
          pick(await meta.graph(`/${account.accountId}`, { fields, access_token: token })),
        )
      } catch (err) {
        console.error('meta: no picture', platform, brand, (err as Error).message)
        return null
      }
    }

    const ig = await readAccount(core, who, brand, 'instagram')
    const fb = await readAccount(core, who, brand, 'facebook')
    const [instagram, facebook] = await Promise.all([
      read('instagram', ig, 'profile_picture_url', (got) => got.profile_picture_url),
      read('facebook', fb, 'picture{url,is_silhouette}', (got) => {
        const data = (got.picture as { data?: { url?: unknown; is_silhouette?: unknown } })?.data
        // Facebook's grey figure for a Page with no picture is not one.
        return data?.is_silhouette === true ? null : data?.url
      }),
    ])
    c.header('cache-control', 'no-store')
    return c.json({ instagram, facebook })
  })
}
