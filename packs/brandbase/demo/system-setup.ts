/**
 * "BrandBase system": the principal the server's own work runs as (META_WEBHOOK_AS), in place of
 * an agent of one of our people. For the workflow (.github/workflows/production.yml, task `system`
 * and after each `release`). Safe to run again.
 *
 *   tsx demo/system-setup.ts setup    gives it its moves
 *   tsx demo/system-setup.ts check    setup, then holds it against the person's agent it replaces:
 *                                     every brand, linked account, review location and calendar that
 *                                     agent reaches, it must reach. Changes nothing else
 *   tsx demo/system-setup.ts verify   waits, then reads the call log: the server works as AGENT, and
 *                                     is refused no move
 *   tsx demo/system-setup.ts back     finds the person's agent, to switch back to, and gives that
 *                                     person their place in the company of Meta's reviewers again,
 *                                     and the agent the server's moves it lacks
 *   tsx demo/system-setup.ts finish   takes that person out of that company
 *
 * as DATABASE_URL, MIGRATOR_DATABASE_URL and CORE_ENVIRONMENT. Its account and its reach are the
 * pack's (0048). It belongs to no real person and its id is no sign-in's, so nobody can start a
 * session as it. Prints counts and names of moves only: the person's agent goes to AGENT_FILE.
 */
import { writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { type Db, openPostgres } from '../../../packages/core/src/db'
import { addPrincipal, liveVersion, setLoadout } from '../../../packages/core/src/registry'
import { call, type CoreDeps } from '../../../packages/core/src/run'
import { REVIEW_ORG } from '../../../packages/connect/src/brandbase/review-org'
import { runSafely } from './safe-exit'

export const SYSTEM_PERSON = 'brandbase-system'
export const SYSTEM_AGENT = `${SYSTEM_PERSON}/meta`

/**
 * Every move the server makes as this principal, and no other (`system-setup.test.ts` in
 * packages/connect holds the list to the jobs' code).
 */
export const SYSTEM_OPS = [
  'account.google_list',
  'account.meta_list',
  'account.read',
  'account.retoken',
  'brand.list',
  'capture.accounts',
  'capture.drop',
  'capture.file',
  'capture.forget_people',
  'capture.page_used',
  'capture.save',
  'capture.take',
  'gcal.list',
  'gcal.store',
  'gcal.synced',
  'inbox.meta_receive',
  'influencer.bio_set',
  'influencer.list',
  'influencer.picture_due',
  'influencer.picture_file',
  'influencer.picture_set',
  'influencer.profile_file',
  'influencer.profile_set',
  'influencer.stats_due',
  'influencer.stats_set',
  'influencer.tag_due',
  'influencer.tag_set',
  'insight.cover',
  'insight.read',
  'media.create',
  'review.draft_add',
  'review.draft_due',
  'review.spend_add',
  'review.spend_today',
  'review.synced',
  'review.upsert',
]

/**
 * The people's agents that take Meta's webhooks, each `<person>/meta`: the one the server named
 * before. Others hold the move too (a person's Bubbles copies all of theirs).
 */
export async function peoplesTakers(db: Db) {
  return db.query<{ agent: string; person: string; ops: string[] }>(
    `select p.id as agent, p.agent_of as person, l.ops from packs.loadouts l
     join packs.principals p on p.id = l.principal
     where l.pack = 'brandbase' and p.id = p.agent_of || '/meta' and p.agent_of <> $1
       and 'inbox.meta_receive' = any (l.ops)`,
    [SYSTEM_PERSON],
  )
}

/**
 * The move the server's regular reads of Meta start from, every minute at most (`meta-poll.ts`). It
 * is internal: no person and no agent's session can make it, so in the call log it names the
 * principal the server works as.
 */
const SIGN = 'account.meta_list'

/**
 * The principal the server worked as last, by the call log, however long ago; of `among` only, when
 * given.
 */
export async function lastServed(db: Db, among?: string[]) {
  const [last] = await db.query<{ principal: string }>(
    `select principal from packs.op_calls
     where pack = 'brandbase' and op = $1 and status = 200
       and ($2::text[] is null or principal = any ($2::text[]))
     order by at desc limit 1`,
    [SIGN, among ?? null],
  )
  return last?.principal
}

/**
 * The one of them the server named last, by the call log. Anyone may start an agent called `meta`,
 * so the name alone proves nothing. Where the log knows none, there must be one.
 */
export async function theTaker(db: Db) {
  const takers = await peoplesTakers(db)
  const last = await lastServed(
    db,
    takers.map((t) => t.agent),
  )
  const taker = last ? takers.find((t) => t.agent === last) : takers[0]
  if (!taker || (!last && takers.length > 1))
    throw new Error(`${takers.length} people have an agent that takes Meta's webhooks, not one`)
  return taker
}

/**
 * Whether the server works as `agent` now: in the last three minutes it made the regular read, and no
 * other principal did. `check` makes that read too, but then the person's agent still does.
 */
export async function serves(db: Db, agent: string) {
  const rows = await db.query<{ principal: string }>(
    `select distinct principal from packs.op_calls
     where pack = 'brandbase' and op = $1 and status = 200 and at > now() - interval '3 minutes'`,
    [SIGN],
  )
  return rows.length === 1 && rows[0]!.principal === agent
}

/**
 * Gives the person's agent the server's moves it lacks, of those its person holds: a release widens
 * the system's moves and the people's, never this agent's, so a switch back would refuse the new ones.
 */
export async function catchUp(db: Db) {
  const taker = await theTaker(db)
  const [person] = await db.query<{ ops: string[] }>(
    `select ops from packs.loadouts where pack = 'brandbase' and principal = $1`,
    [taker.person],
  )
  const lacks = SYSTEM_OPS.filter((op) => !taker.ops.includes(op) && person?.ops.includes(op))
  if (lacks.length > 0) await setLoadout(db, taker.agent, 'brandbase', [...taker.ops, ...lacks])
  return lacks
}

/** The moves `agent` was refused since `since` for want of the move or of an account. */
export async function refusedMoves(db: Db, agent: string, since: string) {
  const rows = await db.query<{ op: string }>(
    `select distinct op from packs.op_calls
     where pack = 'brandbase' and principal = $1 and at >= $2::timestamptz
       and code in ('FORBIDDEN', 'NO_ACCOUNT', 'OP_NOT_FOUND') order by op`,
    [agent, since],
  )
  return rows.map((r) => r.op)
}

/** Makes the principal and its agent, and gives both exactly `SYSTEM_OPS`. */
export async function setUpSystem(db: Db, environment: string) {
  const live = await liveVersion(db, environment, 'brandbase')
  if (!live) throw new Error('brandbase has no live version here')
  const unknown = SYSTEM_OPS.filter((op) => !Object.hasOwn(live.content.ops, op))
  if (unknown.length > 0)
    throw new Error(`the live version has no ${unknown.join(', ')}: release the pack first`)
  await db.transaction(async (tx) => {
    await addPrincipal(tx, SYSTEM_PERSON)
    await addPrincipal(tx, SYSTEM_AGENT, SYSTEM_PERSON)
    // An agent may do only what its person may: both hold the same moves.
    await setLoadout(tx, SYSTEM_PERSON, 'brandbase', SYSTEM_OPS)
    await setLoadout(tx, SYSTEM_AGENT, 'brandbase', SYSTEM_OPS)
  })
  return live
}

/** What each list a job starts from answers, as keys that hold no name, token or address. */
const LISTS: [op: string, key: (row: Record<string, unknown>) => string][] = [
  ['brand.list', (r) => String(r.id)],
  ['account.meta_list', (r) => JSON.stringify([r.brand, r.platform, r.accountId])],
  [
    'account.google_list',
    (r) => JSON.stringify([r.brand, (r.location as { id?: unknown } | null)?.id]),
  ],
  ['capture.accounts', (r) => String(r.id)],
  ['gcal.list', (r) => JSON.stringify([r.brand, r.calendar])],
]

/**
 * Sets the system up, then checks it can stand in for the person's agent: it reaches all that agent
 * reaches, and each linked account takes a delivery (an empty one: nothing is written).
 */
export async function checkSystem(core: CoreDeps) {
  const live = await setUpSystem(core.db, core.environment)
  const taker = await theTaker(core.db)
  const ask = (as: string, op: string, input: Record<string, unknown> = {}) =>
    call(core, { authorization: undefined, as, internal: true, pack: 'brandbase', op, input })
  const counts: Record<string, { before: number; system: number }> = {}
  for (const [op, key] of LISTS) {
    const system = (await ask(SYSTEM_AGENT, op)) as Record<string, unknown>[]
    // The person's agent may never have held a move whose job was off: then nothing is compared.
    const before = taker.ops.includes(op)
      ? ((await ask(taker.agent, op)) as Record<string, unknown>[])
      : []
    const reached = new Set(system.map(key))
    const lost = before.filter((r) => !reached.has(key(r))).length
    if (lost > 0) throw new Error(`${op}: the system misses ${lost} of ${before.length}`)
    counts[op] = { before: before.length, system: system.length }
    if (op === 'account.meta_list') {
      for (const r of system) {
        await ask(SYSTEM_AGENT, 'inbox.meta_receive', {
          platform: r.platform,
          account: r.accountId,
          items: [],
          removed: [],
        })
      }
    }
  }
  /** Moves the person's agent made lately that the system may not: the server would be refused. */
  const made = await core.db.query<{ op: string }>(
    `select distinct op from packs.op_calls
     where pack = 'brandbase' and principal = $1 and status < 400
       and at > now() - interval '14 days' order by op`,
    [taker.agent],
  )
  const missing = made
    .map((r) => r.op)
    .filter((op) => Object.hasOwn(live.content.ops, op) && !SYSTEM_OPS.includes(op))
  if (missing.length > 0)
    throw new Error(`the person's agent made moves the system may not: ${missing.join(' ')}`)
  /** Moves the person's agent holds and the system does not: to read, before a switch. */
  const notHeld = taker.ops
    .filter((op) => Object.hasOwn(live.content.ops, op) && !SYSTEM_OPS.includes(op))
    .sort()
  return { counts, notHeld }
}

/**
 * The place in the reviewers' company of the person whose agent took the webhooks, where they stood
 * only for that. `leave` takes it away once the server works as the system, and is refused while the company
 * would keep nobody. `join` gives it back, for a switch back: without it that company's comments
 * and messages are not kept. Answers how many places changed.
 */
export async function reviewPlace(db: Db, migrator: Db, change: 'leave' | 'join') {
  if (change === 'leave' && !(await serves(db, SYSTEM_AGENT)))
    throw new Error('the server does not work as the system')
  const { person } = await theTaker(db)
  // Not `users`: a call holds it while it waits for these two, and the two would deadlock.
  const tables = ['organizations', 'org_members']
  return migrator.transaction(async (tx) => {
    await tx.exec('set local role pack_migrator')
    // Every call reads these tables: give up rather than hold them.
    await tx.exec("set local lock_timeout = '3s'")
    for (const t of tables) await tx.exec(`alter table brandbase.${t} no force row level security`)
    const changed =
      change === 'leave'
        ? await tx.query(
            'delete from brandbase.org_members where org_id = $1 and user_id = $2 returning 1',
            [REVIEW_ORG, person],
          )
        : await tx.query(
            `insert into brandbase.org_members (user_id, org_id, role)
             select $2, o.id, 'owner' from brandbase.organizations o where o.id = $1
             on conflict (user_id, org_id) do nothing returning 1`,
            [REVIEW_ORG, person],
          )
    if (change === 'leave' && changed.length > 0) {
      const left = await tx.query('select 1 from brandbase.org_members where org_id = $1', [
        REVIEW_ORG,
      ])
      if (left.length === 0)
        throw new Error('the review company would have nobody: add the reviewer first')
    }
    for (const t of tables) await tx.exec(`alter table brandbase.${t} force row level security`)
    const [open] = await tx.query<{ n: number }>(
      `select count(*)::int as n from pg_class
       where oid = any($1::regclass[]) and not (relrowsecurity and relforcerowsecurity)`,
      [tables.map((t) => `brandbase.${t}`)],
    )
    if (open?.n !== 0) throw new Error('a table no longer forces its row rules')
    await tx.exec('reset role')
    return changed.length
  })
}

/** How long `verify` waits: past the first run of each job (the creator tags' is the last, at 5 minutes). */
const VERIFY_MS = 5.5 * 60_000

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await runSafely('system-setup', async () => {
    const mode = process.argv[2]
    const url = process.env.DATABASE_URL
    const migratorUrl = process.env.MIGRATOR_DATABASE_URL
    const environment = process.env.CORE_ENVIRONMENT
    if (!url || !environment) throw new Error('DATABASE_URL and CORE_ENVIRONMENT are required')
    const db = openPostgres(url, 1)
    try {
      if (mode === 'setup') {
        await setUpSystem(db, environment)
        console.info(`BrandBase system holds ${SYSTEM_OPS.length} moves`)
      } else if (mode === 'check') {
        const never = { verifyToken: () => Promise.reject(new Error('no sign-in here')) }
        const { counts, notHeld } = await checkSystem({
          db,
          environment,
          auth: never,
          now: () => new Date(),
        })
        console.table(counts)
        console.info(`moves of the person's agent it does not hold: ${notHeld.join(' ') || 'none'}`)
      } else if (mode === 'verify') {
        const agent = process.env.AGENT
        if (!agent) throw new Error('AGENT is required')
        const [now] = await db.query<{ at: string }>('select now()::text as at')
        await new Promise((done) => setTimeout(done, VERIFY_MS))
        if (!(await serves(db, agent))) throw new Error('the server does not work as the one set')
        const refused = await refusedMoves(db, agent, now!.at)
        if (refused.length > 0) throw new Error(`the server was refused ${refused.join(' ')}`)
        console.info('the server works as the one set, and was refused no move')
      } else if (mode === 'back' || mode === 'finish') {
        const file = process.env.AGENT_FILE
        if (!migratorUrl) throw new Error('MIGRATOR_DATABASE_URL is required')
        if (mode === 'back' && !file) throw new Error('AGENT_FILE is required')
        const migrator = openPostgres(migratorUrl, 1)
        try {
          const changed = await reviewPlace(db, migrator, mode === 'back' ? 'join' : 'leave')
          console.info(
            `places in the review company ${mode === 'back' ? 'given back' : 'taken away'}: ${changed}`,
          )
        } finally {
          await migrator.close()
        }
        if (mode === 'back') {
          const given = await catchUp(db)
          console.info(`moves given to the person's agent: ${given.join(' ') || 'none'}`)
          writeFileSync(file!, (await theTaker(db)).agent, { mode: 0o600 })
        }
      } else throw new Error('usage: system-setup.ts setup | check | verify | back | finish')
    } finally {
      await db.close()
    }
  })
}
