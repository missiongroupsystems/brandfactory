import { Refused } from '@brandfactory/core/src/errors'
import { call, type CoreDeps } from '@brandfactory/core/src/run'
import { type Context, Hono } from 'hono'
import { PACK } from './accounts'
import { type MetaApp } from './meta'
import { handleOf, type MetaCapture, saveBound } from './meta-capture'
import { appOf, startSignIn } from './meta-routes'
import { type MetaHooks } from './meta-webhooks'
import { type Known, saveFaces } from './save-faces'

/** What `capture.settings` answers. */
interface Settings {
  manage: boolean
  accounts: { id: string; username: string; brand: string | null }[]
  /** brands: the only ones they may save to; null for every one. */
  people: { handle: string; name: string; brands: string[] | null }[]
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

/**
 * Whether a Page's webhooks are still needed here, by a brand or by a save account. `untold` stands
 * for the answer when the server may not ask.
 */
export async function pageUsed(
  core: CoreDeps,
  hooks: MetaHooks | undefined,
  page: string,
  untold: boolean,
) {
  // With no principal nothing a Page sends is kept, so none is needed.
  if (!hooks?.as) return false
  for (let left = 2; ; left--) {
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
      console.error('meta: could not check whether a Page is used', page, (err as Error).message)
      if (err instanceof Refused && err.status < 500) return untold
      // A failure that passes: once more, then they stay on for whoever may need them.
      if (left === 0) return true
      await new Promise((done) => setTimeout(done, 300))
    }
  }
}

/** What `capture.account_add` answers: the Page the account came through before, if another. */
interface Added {
  was: { pageId: string; tokens: string } | null
}

/** Turns off the webhooks of a Page a save account no longer uses, unless something here does. */
async function letGo(
  core: CoreDeps,
  meta: MetaApp,
  hooks: MetaHooks | undefined,
  sealedTo: string,
  page: { pageId: string; tokens: string },
) {
  try {
    // Not told: a brand's Inbox may still need them.
    if (await pageUsed(core, hooks, page.pageId, true)) return
    await meta.unsubscribe(page.pageId, meta.openToken(page.tokens, sealedTo))
  } catch (err) {
    console.error('meta: a save account’s webhooks did not turn off', (err as Error).message)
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
  hooks: MetaHooks | undefined,
  authorization: string | undefined,
  brand: string,
  page: SavePage,
) {
  const move = (op: string, input: Record<string, unknown>) =>
    call(core, { authorization, pack: PACK, op, input, internal: true })
  // The company, for the row the token is sealed to; and whether they may still add one.
  const { org } = (await move('capture.manage_check', { brand })) as { org: string }
  const username = page.igUsername ?? page.name
  const added = (await move('capture.account_add', {
    brand,
    accountId: page.igUserId,
    username,
    pageId: page.id,
    tokens: meta.sealToken(page.token, saveBound(org, page.igUserId)),
  })) as Added
  capture.revived(page.igUserId)
  capture.refresh()
  if (added.was) await letGo(core, meta, hooks, saveBound(org, page.igUserId), added.was)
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
  hooks: MetaHooks | undefined,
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
    const added = (await move('capture.account_add', {
      brand,
      accountId: igUserId,
      username: page.igUsername ?? page.name,
      pageId: page.id,
      tokens: meta.sealToken(page.token, saveBound(org, igUserId)),
    })) as Added
    capture.revived(igUserId)
    capture.refresh()
    if (added.was) await letGo(core, meta, hooks, saveBound(org, igUserId), added.was)
  } catch (err) {
    console.warn('meta: a save account was not renewed', brand, (err as Error).message)
  }
}

/**
 * Saving by DM, for its page under the profile picture: the company's save accounts, who may save, and who asked.
 * Every read and write is one of the pack's internal moves run as the person: only the company's
 * owners and admins see or change any of it, except the accounts' names, which Ideas shows. The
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
  const faces = meta && saveFaces(meta, () => core.now().getTime())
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
        // One the webhook's principal does not reach saves nothing either.
        const served = on ? await capture.accounts().catch(() => null) : null
        const dead = (id: string) => capture.isDead(id) || (served !== null && !served.has(id))
        return c.json({
          ...s,
          manage: s.manage && on,
          accounts: on ? s.accounts.map((a) => ({ ...a, dead: dead(a.id) })) : [],
        })
      })

      // Their profile pictures, and who to pick from. Apart from the settings: Meta may be slow.
      .get('/brands/:brand/saving/faces', async (c) => {
        const s = (await move(c, 'capture.settings')) as Settings
        if (!faces || !s.manage) return c.json({ accounts: {}, people: {}, recent: [] })
        const [all, known] = await Promise.all([
          capture.accounts(),
          // A pack before 1.49.0 has no such move: the page shows what Meta gives.
          (move(c, 'capture.faces') as Promise<Known>).catch(
            (): Known => ({ pictures: {}, senders: [] }),
          ),
        ])
        const ours = Object.entries(known.pictures).map(([handle, path]) => [
          handle,
          path.startsWith('/files/') ? `${core.files?.publicUrl ?? ''}${path}` : path,
        ])
        return c.json(
          await faces.read(
            s.accounts
              .flatMap((a) => all.get(a.id) ?? [])
              .sort((a, b) => Number(capture.isDead(a.id)) - Number(capture.isDead(b.id))),
            [...s.asking, ...s.people].map((p) => p.handle),
            { pictures: Object.fromEntries(ours), senders: known.senders },
          ),
        )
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
        if (meta) await letGo(core, meta, hooks, saveBound(gone.org, gone.accountId), gone)
        return c.json({ id: gone.accountId })
      })

      // Adds someone; with `brands`, says which brands someone on the list may save to.
      .put('/brands/:brand/saving/people/:handle', async (c) => {
        const body = (await c.req.json().catch(() => null)) as { brands?: unknown } | null
        if (body?.brands === undefined) {
          return c.json((await move(c, 'capture.person_add', { handle: handle(c) })) as object)
        }
        return c.json(
          (await move(c, 'capture.person_brands', {
            handle: handle(c),
            brands: body.brands,
          })) as object,
        )
      })
      .delete('/brands/:brand/saving/people/:handle', async (c) =>
        c.json((await move(c, 'capture.person_drop', { handle: handle(c) })) as object),
      )
  )
}
