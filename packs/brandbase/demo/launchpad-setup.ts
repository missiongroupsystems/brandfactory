/**
 * Sets up the one principal Launchpad's calls find people as, for the workflows
 * (.github/workflows/production.yml and staging.yml, task `launchpad`). Safe to run again.
 *
 *   tsx demo/launchpad-setup.ts            as DATABASE_URL and MIGRATOR_DATABASE_URL
 *
 * It makes a service person who has no account to sign in with, an agent of theirs that may call
 * `launchpad.person` and nothing else, and lists that agent in `brandbase.launchpad_readers`,
 * which opens the people's addresses to it (0042). The agent belongs to no real person, so nobody
 * can start a session as it. Prints the agent's id for LAUNCHPAD_AS: an id, not a secret.
 */
import { pathToFileURL } from 'node:url'
import { type Db, openPostgres } from '../../../packages/core/src/db'
import { addPrincipal, liveVersion, setLoadout } from '../../../packages/core/src/registry'
import { runSafely } from './safe-exit'

export const LAUNCHPAD_PERSON = 'launchpad-service'
export const LAUNCHPAD_AGENT = `${LAUNCHPAD_PERSON}/calendar`
const OPS = ['launchpad.person']

/** `db` owns the core's registry; `migrator` may become `pack_migrator`, which owns the table. */
export async function setUpLaunchpad(db: Db, migrator: Db, environment: string) {
  const live = await liveVersion(db, environment, 'brandbase')
  if (!live) throw new Error('brandbase has no live version here')
  if (OPS.some((op) => !Object.hasOwn(live.content.ops, op)))
    throw new Error('the live version has no launchpad.person: release 1.40.0 or later first')
  const [real] = await migrator.transaction(async (tx) => {
    await tx.exec('set local role pack_migrator')
    // Every read of the brand's people waits behind this table's lock: give up rather than hold them.
    await tx.exec("set local lock_timeout = '3s'")
    // The table forces its row rules on its owner too, and has none for a write: lifted for this
    // one row, inside the transaction, and put back before it ends.
    await tx.exec('alter table brandbase.launchpad_readers no force row level security')
    await tx.query(
      'insert into brandbase.launchpad_readers (agent) values ($1) on conflict do nothing',
      [LAUNCHPAD_AGENT],
    )
    // Read back: with no row the route refuses everybody, in the words the workflow's check wants.
    const listed = await tx.query('select 1 from brandbase.launchpad_readers where agent = $1', [
      LAUNCHPAD_AGENT,
    ])
    if (listed.length !== 1) throw new Error('launchpad_readers does not hold the agent')
    await tx.exec('alter table brandbase.launchpad_readers force row level security')
    const forced = await tx.query<{ forced: boolean }>(
      `select relforcerowsecurity as forced from pg_class
       where oid = 'brandbase.launchpad_readers'::regclass`,
    )
    await tx.exec('reset role')
    return forced
  })
  if (!real?.forced) throw new Error('launchpad_readers no longer forces its row rules')
  await db.transaction(async (tx) => {
    await addPrincipal(tx, LAUNCHPAD_PERSON)
    await addPrincipal(tx, LAUNCHPAD_AGENT, LAUNCHPAD_PERSON)
    // An agent may do only what its person may: both hold the one move.
    await setLoadout(tx, LAUNCHPAD_PERSON, 'brandbase', OPS)
    await setLoadout(tx, LAUNCHPAD_AGENT, 'brandbase', OPS)
  })
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await runSafely('launchpad-setup', async () => {
    const url = process.env.DATABASE_URL
    const migratorUrl = process.env.MIGRATOR_DATABASE_URL
    const environment = process.env.CORE_ENVIRONMENT
    if (!url || !migratorUrl || !environment)
      throw new Error('DATABASE_URL, MIGRATOR_DATABASE_URL and CORE_ENVIRONMENT are required')
    const db = openPostgres(url, 1)
    const migrator = openPostgres(migratorUrl, 1)
    try {
      await setUpLaunchpad(db, migrator, environment)
      console.info(LAUNCHPAD_AGENT)
    } finally {
      await migrator.close()
      await db.close()
    }
  })
}
