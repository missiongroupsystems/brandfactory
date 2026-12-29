import { Refused } from '@brandfactory/core/src/errors'
import { call, type CoreDeps } from '@brandfactory/core/src/run'
import { type Context, Hono } from 'hono'
import { PACK } from './accounts'
import { type MetaApp } from './meta'
import { handleOf, type MetaCapture, saveBound } from './meta-capture'
import { appOf, startSignIn } from './meta-routes'
import { type MetaHooks } from './meta-webhooks'

/** What `capture.settings` answers. */
interface Settings {
  manage: boolean
  accounts: { id: string; username: string; brand: string | null }[]
  people: { handle: string; name: string }[]
  asking: { handle: string; name: string }[]
}

/** A Page that a choice offers, with its Instagram account. */
interface SavePage {
  id: string
  token: string
  igUserId: string
  igUsername: string | null
  name: string
}

/** Whether a Page's webhooks are still needed here, by a brand or by a save account. */
export async function pageUsed(core: CoreDeps, hooks: MetaHooks | undefined, page: string) {
  // With no principal nothing a Page sends is kept, so none is needed.
  if (!hooks?.as) return false
  try {
    const { used } = (await call(core, {
      authorization: undefined,
      as: hooks.as,
      internal: true,
      pack: PACK,
      op: 'capture.page_used',
      input: { page },
    })) as { used: boolean }
    return used
  } catch (err) {
    // Not known: they stay on. What comes for an account nobody holds is not kept.
    console.error('meta: could not check whether a Page is used', page, (err as Error).message)
    return true
  }
}

/**
 * Adds a Page's Instagram account to the brand's company as a save account, as the person who
 * signed in, and turns the Page's webhooks on. Answers its username, and whether they are on.
 */
export async function addSaveAccount(
  core: CoreDeps,
  meta: MetaApp,
  capture: MetaCapture,
  authorization: string | undefined,
  brand: string,
  page: SavePage,
) {
  const move = (op: string, input: Record<string, unknown>) =>
    call(core, { authorization, pack: PACK, op, input, internal: true })
  // The company, for the row the token is sealed to; and whether they may still add one.
  const { org } = (await move('capture.manage_check', { brand })) as { org: string }
  const username = page.igUsername ?? page.name
  await move('capture.account_add', {
    brand,
    accountId: page.igUserId,
    username,
    pageId: page.id,
    tokens: meta.sealToken(page.token, saveBound(org, page.igUserId)),
  })
  capture.revived(page.igUserId)
  capture.refresh()
  let webhooks = false
  try {
    // Only when what is shared can be kept: the webhook's principal must reach the company.
    webhooks = (await capture.accounts()).has(page.igUserId)
    if (webhooks) await meta.subscribe(page.id, page.token)
    else console.error('meta: the webhook’s principal does not reach a save account', page.igUserId)
  } catch (err) {
    webhooks = false
    console.error('meta: a save account’s webhooks did not turn on', (err as Error).message)
  }
  return { username, webhooks }
}

/** What Facebook must give for shared posts to come and be answered. */
export const SAVE_PERMISSIONS = new Set([
  'pages_show_list',
  'pages_manage_metadata',
  'pages_messaging',
  'instagram_basic',
  'instagram_manage_messages',
])

/**
 * A brand's sign-in renews the token of its company's save account on the same Instagram account.
 * Never a reason the link fails: a refusal (another company's account, no right to it) changes
 * nothing.
 */
export async function renewSaveAccount(
  core: CoreDeps,
  meta: MetaApp,
  capture: MetaCapture,
  who: { authorization: string | undefined },
  brand: string,
  page: { id: string; token: string; name: string } & {
    igUserId: string | null
    igUsername: string | null
  },
) {
  const { igUserId } = page
  try {
    if (!igUserId) return
    const move = (op: string, input: Record<string, unknown>) =>
      call(core, { authorization: who.authorization, pack: PACK, op, input, internal: true })
    // Only one the company has: this never adds one.
    const { accounts } = (await move('capture.settings', { brand })) as Settings
    if (!accounts.some((a) => a.id === igUserId)) return
    const { org } = (await move('capture.manage_check', { brand })) as { org: string }
    await move('capture.account_add', {
      brand,
      accountId: igUserId,
      username: page.igUsername ?? page.name,
      pageId: page.id,
      tokens: meta.sealToken(page.token, saveBound(org, igUserId)),
    })
    capture.revived(igUserId)
    capture.refresh()
  } catch (err) {
    console.warn('meta: a save account was not renewed', brand, (err as Error).message)
  }
}

/**
 * Saving by DM, for the Ideas page: the company's save accounts, who may save, and who asked.
 * Every read and write is one of the pack's internal moves run as the person: any member of the
 * company says who may save; only its owners and admins add, change or remove an account. The
 * sign-in that adds one is Facebook's own (`meta-routes.ts`), started here.
 */
export function saveRoutes(
  core: CoreDeps,
  meta: MetaApp | undefined,
  capture: MetaCapture,
  hooks?: MetaHooks,
) {
  const move = (c: Context, op: string, input: Record<string, unknown> = {}) =>
    call(core, {
      authorization: c.req.header('authorization'),
      pack: PACK,
      op,
      input: { brand: c.req.param('brand')!, ...input },
      internal: true,
    })
  const handle = (c: Context) => {
    const h = handleOf(c.req.param('handle')!)
    if (!h) throw new Refused(400, 'VALIDATION', 'that is not an Instagram username')
    return h
  }

  return (
    new Hono()
      .get('/brands/:brand/saving', async (c) => {
        const s = (await move(c, 'capture.settings')) as Settings
        // Without our own Meta app and the webhook's principal, nothing could be saved.
        const on = Boolean(meta && hooks?.as && hooks.appSecret)
        return c.json({
          ...s,
          manage: s.manage && on,
          accounts: on ? s.accounts.map((a) => ({ ...a, dead: capture.isDead(a.id) })) : [],
        })
      })

      .post('/brands/:brand/saving/connect', async (c) => {
        const app = appOf(meta)
        await move(c, 'capture.manage_check')
        return c.json({ url: await startSignIn(core, app, c, 'save') })
      })

      // The one brand an account saves to, or null: it asks.
      .put('/brands/:brand/saving/accounts/:id', async (c) => {
        const body = (await c.req.json().catch(() => null)) as { brand?: unknown } | null
        const to = body?.brand
        if (to !== null && typeof to !== 'string') {
          throw new Refused(400, 'VALIDATION', 'send brand, or null to ask')
        }
        return c.json(
          (await move(c, 'capture.account_brand', { accountId: c.req.param('id'), to })) as object,
        )
      })

      // Forgets the account and its token, then turns its Page's webhooks off when no brand and no
      // other save account needs them.
      .delete('/brands/:brand/saving/accounts/:id', async (c) => {
        const gone = (await move(c, 'capture.account_drop', { accountId: c.req.param('id') })) as {
          org: string
          accountId: string
          pageId: string
          tokens: string
        }
        capture.revived(gone.accountId)
        capture.refresh()
        try {
          if (meta && !(await pageUsed(core, hooks, gone.pageId))) {
            const token = meta.openToken(gone.tokens, saveBound(gone.org, gone.accountId))
            await meta.unsubscribe(gone.pageId, token)
          }
        } catch (err) {
          console.error('meta: a save account’s webhooks did not turn off', (err as Error).message)
        }
        return c.json({ id: gone.accountId })
      })

      .put('/brands/:brand/saving/people/:handle', async (c) =>
        c.json((await move(c, 'capture.person_add', { handle: handle(c) })) as object),
      )
      .delete('/brands/:brand/saving/people/:handle', async (c) =>
        c.json((await move(c, 'capture.person_drop', { handle: handle(c) })) as object),
      )
  )
}
