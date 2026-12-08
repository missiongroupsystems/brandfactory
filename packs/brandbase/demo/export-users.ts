/**
 * Read only: the people of production who may sign in, written to a file for the staging seed
 * (`staging.ts`, `SEED_MEMBERS_FILE`), one `uuid:email:name` line each. The Production workflow's
 * `export-users` task runs it and keeps the file as a workflow artifact for one day. It prints a
 * count only, never an id, an email or a name. How each row is read: `productionPeople` in
 * `staging-seed.ts`.
 *
 *   DATABASE_URL=<core_login> EXPORT_FILE=users.txt \
 *     pnpm -F @brandfactory/pack-brandbase exec tsx demo/export-users.ts
 */
import { writeFileSync } from 'node:fs'
import { openPostgres } from '../../../packages/core/src/db'
import { productionPeople } from './staging-seed'
import { runSafely } from './safe-exit'

async function main() {
  const url = process.env.DATABASE_URL
  const file = process.env.EXPORT_FILE
  if (!url || !file) throw new Error('set DATABASE_URL and EXPORT_FILE')
  const db = openPostgres(url, 1)
  try {
    const { lines, principals } = await productionPeople(db)
    writeFileSync(file, lines.length > 0 ? `${lines.join('\n')}\n` : '', { mode: 0o600 })
    console.info(`export-users: ${lines.length} of ${principals} people written`)
  } finally {
    await db.close()
  }
}

await runSafely('export-users', main)
