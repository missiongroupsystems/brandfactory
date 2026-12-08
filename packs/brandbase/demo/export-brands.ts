/**
 * Read only: production's brands and their setup, written to a JSON file for the staging seed
 * (`staging.ts`, `SEED_BRANDS_FILE`). The Production workflow's `export-brands` task runs it,
 * seals the file and keeps it as a workflow artifact for one day. It prints counts only, never a
 * name, an email or a review's words. What is read, and how: `productionBrands` in
 * `staging-brands.ts`.
 *
 *   DATABASE_URL=<core_login> EXPORT_FILE=brands.json \
 *     pnpm -F @brandfactory/pack-brandbase exec tsx demo/export-brands.ts
 */
import { writeFileSync } from 'node:fs'
import { openPostgres } from '../../../packages/core/src/db'
import { countsOf, productionBrands } from './staging-brands'
import { runSafely } from './safe-exit'

async function main() {
  const url = process.env.DATABASE_URL
  const file = process.env.EXPORT_FILE
  if (!url || !file) throw new Error('set DATABASE_URL and EXPORT_FILE')
  const db = openPostgres(url, 1)
  try {
    const { data, principals, readers } = await productionBrands(db)
    if (data.tables.brands.length === 0) throw new Error('export-brands: no brand was read')
    writeFileSync(file, JSON.stringify(data), { mode: 0o600 })
    const n = countsOf(data)
    const logos = data.tables.brand_kits.reduce(
      (sum, k) => sum + (Array.isArray(k.logos) ? k.logos.length : 0),
      0,
    )
    const guides = data.tables.brand_kits.filter((k) => k.review_guide).length
    console.info(
      `export-brands: read as ${readers} of ${principals} people; ` +
        Object.entries(n)
          .map(([table, count]) => `${table} ${count}`)
          .join(', ') +
        `; ${guides} kits with a review guide, ${logos} logo addresses`,
    )
  } finally {
    await db.close()
  }
}

await runSafely('export-brands', main)
