import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { openPglite } from '../../packages/core/src/db'
import { applyPackMigrations, migrateCore } from '../../packages/core/src/migrate'
import { readPack } from '../../packages/core/src/pack'
import { everyTableHasRowRules } from '../../packages/core/src/platform'
import { REVIEW_GUIDES } from '../../packages/web-next/src/data/review-guides'
import { guidesSql, seedPart } from './demo/review-guides'

/**
 * Migration 0037's seed: the client's review guides, word for word as the demo's data file holds
 * them, loaded into the brands that exist and hold no guide yet.
 */
const dir = path.dirname(fileURLToPath(import.meta.url))
const content = readPack(dir)
const MIGRATION = '0037_review_guides.sql'

describe('migration 0037: the review guides', () => {
  it('holds the seed the data file gives, so the two cannot drift apart', () => {
    const sql = readFileSync(path.join(dir, 'migrations', MIGRATION), 'utf8')
    expect(seedPart(sql)).toBe(guidesSql(REVIEW_GUIDES))
  })

  it('loads each guide into its brand as version 1, and gives the other brands none', async () => {
    const db = openPglite()
    try {
      await migrateCore(db)
      await applyPackMigrations(
        db,
        'brandbase',
        content.migrations.filter((m) => m.name < '0037'),
      )
      await db.exec(`
        insert into brandbase.organizations (id, name) values ('co', 'Co');
        insert into brandbase.brands (id, name, handle, org_id) values
          ('petra', 'Petra', '@petra', 'co'), ('casa-vostra', 'Casa Vostra', '@cv', 'co'),
          ('firebird', 'Firebird', '@fb', 'co'), ('temper', 'Temper', '@temper', 'co');
        insert into brandbase.brand_kits (brand_id, org_id, voice, colours, logo) select id, 'co',
          '{"summary": "", "words": [], "examples": []}', '[]', '{}' from brandbase.brands;
      `)
      await applyPackMigrations(db, 'brandbase', content.migrations)
      const kits = (await db.query(
        'select brand_id, review_guide from brandbase.brand_kits order by brand_id',
      )) as { brand_id: string; review_guide: unknown }[]
      expect(kits).toEqual([
        { brand_id: 'casa-vostra', review_guide: REVIEW_GUIDES['casa-vostra'] },
        { brand_id: 'firebird', review_guide: REVIEW_GUIDES.firebird },
        { brand_id: 'petra', review_guide: REVIEW_GUIDES.petra },
        { brand_id: 'temper', review_guide: REVIEW_GUIDES.temper },
      ])
      expect(
        await db.query(
          'select brand_id, n, by from brandbase.review_guide_versions order by brand_id',
        ),
      ).toEqual([
        { brand_id: 'casa-vostra', n: 1, by: 'Brand Autoreply Templates' },
        { brand_id: 'firebird', n: 1, by: 'Brand Autoreply Templates' },
        { brand_id: 'petra', n: 1, by: 'Brand Autoreply Templates' },
        { brand_id: 'temper', n: 1, by: 'Brand Autoreply Templates' },
      ])
      expect(await everyTableHasRowRules(db)).toEqual([])
    } finally {
      await db.close()
    }
  })

  it('keeps the emoji and the words of each template exactly', () => {
    const carlitos = REVIEW_GUIDES.carlitos!.cases.filter((c) => c.text.includes('😊'))
    expect(carlitos.map((c) => c.id)).toEqual([
      'general-positive',
      'no-text-positive',
      'service',
      'first-time',
    ])
    const sql = readFileSync(path.join(dir, 'migrations', MIGRATION), 'utf8')
    for (const guide of Object.values(REVIEW_GUIDES)) {
      for (const c of guide.cases) expect(sql).toContain(JSON.stringify(c.text))
    }
  })
})
