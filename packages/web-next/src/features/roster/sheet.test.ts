import { deflateRawSync } from 'node:zlib'

import { describe, expect, it } from 'vitest'

import type { RosterPerson } from '@/data/roster'

import {
  brandOf,
  creatorsOfTables,
  dateOf,
  handleOf,
  layoutOf,
  numberOf,
  parseCsv,
  previewOf,
  rateOf,
  uniqueKeys,
  yesOf,
} from './sheet'
import { textOf } from './import-sheet'
import { readXlsx } from './xlsx'

const BRANDS = [
  { id: 'casa-vostra', name: 'Casa Vostra' },
  { id: 'temper', name: 'Temper' },
  { id: 'curlys', name: "Curly's" },
]

const MASTER = [
  'First Name,Last Name,IG handle,IG followers,IG ER (%),TikTok handle,TikTok followers,TikTok ER (%),XHS (Xiaohongshu) handle,XHS followers,XHS ER (%),Stats last updated,Content categories,Brands engaged,Engagement type(s),Paid collab before?,Fee / barter value,Past campaigns / events,Content link(s),Performance,Email,Phone,Address,Dietary Restrictions,Notes,ID',
  'Clara,Goh,@ClaraEats,"41,200",2.4%,clara.tt,12K,5.1,,,,1/10/2026,"Food - Recommendations, DINK, Knitting","CV, TMP",Event invite; Media tasting,Y,$500 E&F voucher,"Launch night, PR kit",https://www.instagram.com/p/abc/ http://x.test/no,Strong,clara@example.com,+65 9000 0000,1 Road,No pork,"Prefers weekends, ""no"" Mondays",KOL-1',
  ',,,,,,,,,,,,,,,,,,,,,,,,,',
  'Ben,,https://www.instagram.com/ben.tan/,900,,,,,ben.xhs,"3,100",4,Oct 2026,Parenting,XX,,N,,,,,,,,,,KOL-2',
].join('\r\n')

const PAID = [
  'Name,Country,IG handle,Followers,Fee/Barter Value,Brand,Visit Date,Approved?,Content link',
  'Clara Goh,Singapore,claraeats,41000,$300,Temper,14 Jun 2025,Yes,https://www.instagram.com/p/t1/',
  'New Person,Malaysia,new.person,5K,Dinner for two,CRL,2026-11-02,No,',
].join('\n')

describe('the KOL sheet', () => {
  it('reads CSV cells with quotes, separators and line breaks', () => {
    expect(parseCsv('﻿a,"b,c","d ""e"""\n"f\ng",h,\n')).toEqual([
      ['a', 'b,c', 'd "e"'],
      ['f\ng', 'h', ''],
    ])
    expect(parseCsv('a;b\n1;2')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ])
  })

  it('reads numbers, rates, dates, yes and no, handles and brand codes as the team writes them', () => {
    expect(['41,200', '12K', '1.2m', '1,5K', '41.000', '1.250.000', 'n/a'].map(numberOf)).toEqual([
      41200,
      12000,
      1_200_000,
      1500,
      41000,
      1_250_000,
      null,
    ])
    // A Windows Excel CSV is not UTF-8.
    expect(textOf(new Uint8Array([0x43, 0x6c, 0x6f, 0xe9]).buffer)).toBe('Cloé')
    expect(textOf(new TextEncoder().encode('Cloé').buffer as ArrayBuffer)).toBe('Cloé')
    // A rate is in percent; an XLSX percent cell comes as "3%" (xlsx.ts).
    expect(['2.4%', '5.1', '0.25', 'x'].map(rateOf)).toEqual([2.4, 5.1, 0.25, null])
    // A list merged before already holds a and a-2: a third a is a-3.
    expect(uniqueKeys(uniqueKeys([{ key: 'a' }, { key: 'a' }]).concat({ key: 'a' }))).toEqual([
      { key: 'a' },
      { key: 'a-2' },
      { key: 'a-3' },
    ])
    expect(uniqueKeys([{ key: 'a' }, { key: 'b' }, { key: 'a' }])).toEqual([
      { key: 'a' },
      { key: 'b' },
      { key: 'a-2' },
    ])
    expect(
      ['2026-10-01', '1/10/2026', '1 Oct 2026', 'Oct 2026', '45931', '31/2/2026', ''].map(dateOf),
    ).toEqual(['2026-10-01', '2026-10-01', '2026-10-01', '2026-10-01', '2025-10-01', null, null])
    expect(['Y', 'no', 'TRUE', 'maybe'].map(yesOf)).toEqual([true, false, true, null])
    expect(
      ['@Clara', 'https://www.instagram.com/ben.tan/?hl=en', 'n/a', 'two words'].map(handleOf),
    ).toEqual(['clara', 'ben.tan', null, null])
    // A post's address names no account.
    expect(handleOf('https://www.instagram.com/p/ABC123/')).toBeNull()
    expect(handleOf('https://www.tiktok.com/@amy/video/1')).toBe('amy')
    expect(['CV', 'casa vostra', 'CRL', 'MTN'].map((b) => brandOf(b, BRANDS))).toEqual([
      'casa-vostra',
      'casa-vostra',
      'curlys',
      null,
    ])
  })

  it('keeps blank lines for the row numbers, and splits links only between links', () => {
    const rows = parseCsv(
      'Name,IG handle,Content link\n\nAnn,ann,"https://a.test/?ids=1,2, https://b.test/x"\n\n',
    )
    expect(rows).toHaveLength(3)
    const [ann] = creatorsOfTables(
      [
        {
          name: 'P',
          rows: [
            ['Name', 'IG handle', 'Visit Date', 'Content link'],
            ...rows.slice(1).map((r) => [r[0] ?? '', r[1] ?? '', '', r[2] ?? '']),
          ],
        },
      ],
      'co',
      BRANDS,
    )
    expect(ann!.where).toBe('P, row 3')
    expect(ann!.row.engagements?.[0]?.links).toEqual([
      'https://a.test/?ids=1,2',
      'https://b.test/x',
    ])
    const long = `https://a.test/${'x'.repeat(600)}`
    const [lee] = creatorsOfTables(
      [
        {
          name: 'P',
          rows: [
            ['Name', 'IG handle', 'Visit Date', 'Content link'],
            ['Lee', 'lee', '', long],
          ],
        },
      ],
      'co',
      BRANDS,
    )
    expect(lee!.row.engagements?.[0]?.links).toEqual([])
  })

  it('knows the two tabs by their headers', () => {
    expect(layoutOf(parseCsv(MASTER)[0]!)).toBe('master')
    expect(layoutOf(parseCsv(PAID)[0]!)).toBe('paid')
    expect(layoutOf(['Handle', 'Followers'])).toBeNull()
  })

  it('turns each row into one creator, and the paid tab’s rows into engagements of the same handle', () => {
    const creators = creatorsOfTables(
      [
        { name: 'Master', rows: parseCsv(MASTER) },
        { name: 'Paid KOL Engagements', rows: parseCsv(PAID) },
      ],
      'co',
      BRANDS,
    )
    expect(creators.map((c) => c.row.name)).toEqual(['Clara Goh', 'Ben', 'New Person'])
    const [clara, ben, fresh] = creators
    expect(clara!.where).toBe('Master, row 2')
    expect(clara!.row).toMatchObject({
      org: 'co',
      sheet_id: 'KOL-1',
      accounts: [
        { platform: 'instagram', handle: 'claraeats', followers: 41200, engagement: 2.4 },
        { platform: 'tiktok', handle: 'clara.tt', followers: 12000, engagement: 5.1 },
      ],
      stats_at: '2026-10-01',
      categories: ['food-recommendations', 'dink'],
      brands: ['casa-vostra', 'temper'],
      paid_before: true,
      rate: '$500 E&F voucher',
      performance: 'strong',
      email: 'clara@example.com',
      dietary: 'No pork',
      notes: 'Prefers weekends, "no" Mondays',
      // The paid tab's country fills what the master lacks.
      country: 'Singapore',
    })
    expect(clara!.row.engagements).toEqual([
      {
        key: 'sheet-summary',
        name: 'Launch night, PR kit',
        kinds: ['event', 'tasting'],
        brand: null,
        links: ['https://www.instagram.com/p/abc/'],
        performance: 'strong',
      },
      expect.objectContaining({
        kinds: ['paid'],
        brand: 'temper',
        date: '2025-06-14',
        fee: '$300',
        approved: true,
        links: ['https://www.instagram.com/p/t1/'],
      }),
    ])
    expect(clara!.problems).toEqual(['no category “Knitting”'])
    expect(ben!.row.accounts).toEqual([
      { platform: 'instagram', handle: 'ben.tan', followers: 900 },
      { platform: 'xiaohongshu', handle: 'ben.xhs', followers: 3100, engagement: 4 },
    ])
    expect(ben!.row).toMatchObject({ paid_before: false, stats_at: '2026-10-01', brands: null })
    expect(ben!.problems).toEqual(['no brand “XX”'])
    expect(fresh!.row).toMatchObject({ country: 'Malaysia' })
    expect(fresh!.row.engagements?.[0]).toMatchObject({ brand: 'curlys', approved: false })
    // The same row gives the same key, so a second import writes over its engagement.
    const again = creatorsOfTables([{ name: 'P', rows: parseCsv(PAID) }], 'co', BRANDS)
    expect(again[1]!.row.engagements![0]!.key).toBe(fresh!.row.engagements![0]!.key)
  })

  it('makes one creator of two rows of one handle in a tab, and takes no stats from the paid tab', () => {
    const rows = parseCsv(
      [
        'First Name,Last Name,IG handle,TikTok handle,Email,ID',
        'Ann,Lee,@ann,,,',
        'Ann,Lee,@ann,ann.tt,ann@example.com,K1',
      ].join('\n'),
    )
    const [ann, ...rest] = creatorsOfTables([{ name: 'Master', rows }], 'co', BRANDS)
    expect(rest).toEqual([])
    expect(ann!.row).toMatchObject({ name: 'Ann Lee', email: 'ann@example.com', sheet_id: 'K1' })
    expect(ann!.row.accounts.map((a) => a.handle)).toEqual(['ann', 'ann.tt'])
    const paid = creatorsOfTables([{ name: 'P', rows: parseCsv(PAID) }], 'co', BRANDS)
    expect(paid.flatMap((c) => c.row.accounts.map((a) => a.followers))).toEqual([
      undefined,
      undefined,
    ])
  })

  it('previews what the core writes: no account another person holds, no stats over newer ones', () => {
    const person = (id: string, handle: string, statsAt: string | null): RosterPerson => ({
      id,
      orgId: 'co',
      slug: id,
      name: id,
      category: null,
      status: 'active',
      accounts: [
        {
          platform: 'instagram',
          handle,
          followers: 100,
          engagement: 1,
          url: null,
          picture: null,
          statsAt,
        },
      ],
      brands: [],
    })
    const roster = [person('A', 'alice', '2026-11-15T00:00:00.000Z'), person('B', 'bob', null)]
    const rows = [
      ['First Name', 'IG handle', 'IG followers', 'TikTok handle', 'Stats last updated'],
      ['A', 'alice', '90', '', '1/11/2026'],
      ['A', 'alice', '', 'bob.tt', ''],
    ]
    const creators = creatorsOfTables([{ name: 'M', rows }], 'co', BRANDS)
    expect(previewOf(creators, roster, new Set())[0]).toMatchObject({
      action: 'update',
      changes: ['+ @bob.tt'],
    })
    const both = creatorsOfTables(
      [
        {
          name: 'M',
          rows: [
            ['First Name', 'IG handle', 'TikTok handle', 'ID'],
            ['A', 'alice', '', 'K'],
          ],
        },
      ],
      'co',
      BRANDS,
    )
    both[0]!.row.accounts.push({ platform: 'instagram', handle: 'bob' })
    const [p] = previewOf(both, roster, new Set())
    expect(p!.changes).not.toContain('+ @bob')
    expect(p!.problems).toContain('@bob is B’s, left out')
  })

  it('keeps the master row’s fields whatever the order of the tabs', () => {
    const [clara] = creatorsOfTables(
      [
        { name: 'Paid KOL Engagements', rows: parseCsv(PAID) },
        { name: 'Master', rows: parseCsv(MASTER) },
      ],
      'co',
      BRANDS,
    )
    expect(clara!.row).toMatchObject({ name: 'Clara Goh', sheet_id: 'KOL-1', country: 'Singapore' })
    expect(clara!.row.accounts.map((a) => [a.handle, a.followers])).toEqual([
      ['claraeats', 41200],
      ['clara.tt', 12000],
    ])
    expect(clara!.where).toBe('Master, row 2')
    expect(clara!.row.engagements).toHaveLength(2)
  })

  it('previews by handle: new, updated with what, unchanged, and not creators left out', () => {
    const roster: RosterPerson[] = [
      {
        id: 'p1',
        orgId: 'co',
        slug: 'clara',
        name: 'Clara',
        category: null,
        status: 'active',
        accounts: [
          {
            platform: 'instagram',
            handle: 'claraeats',
            followers: 40000,
            engagement: 2.4,
            url: null,
            picture: null,
          },
        ],
        brands: ['casa-vostra'],
        categories: [],
      },
      {
        id: 'p2',
        orgId: 'co',
        slug: 'ben',
        name: 'Ben',
        category: null,
        status: 'active',
        accounts: [
          {
            platform: 'instagram',
            handle: 'ben.tan',
            followers: 900,
            engagement: null,
            url: null,
            picture: null,
          },
        ],
        brands: [],
        sheetId: 'KOL-2',
      },
    ]
    const creators = creatorsOfTables([{ name: 'Master', rows: parseCsv(MASTER) }], 'co', BRANDS)
    const plain = creatorsOfTables(
      [
        {
          name: 'P',
          rows: [
            ['Name', 'IG handle', 'Visit Date'],
            ['Group', 'thisismissiongroup', ''],
            ['Ben', 'ben.tan', ''],
          ],
        },
      ],
      'co',
      BRANDS,
    )
    const preview = previewOf(
      [...creators, ...plain],
      roster,
      new Set(['co:instagram:thisismissiongroup']),
    )
    expect(preview.map((p) => [p.row.name, p.action, p.person?.id ?? null])).toEqual([
      ['Clara Goh', 'update', 'p1'],
      ['Ben', 'update', 'p2'],
      ['Group', 'hidden', null],
      ['Ben', 'update', 'p2'],
    ])
    expect(preview[0]!.changes).toEqual([
      '@claraeats stats',
      '+ @clara.tt',
      'categories',
      '+ 1 brand',
      'paid before',
      'fee',
      'performance',
      'notes, if new',
      'contact',
      '1 engagement',
    ])
    expect(previewOf(creators, [], new Set()).map((p) => p.action)).toEqual(['add', 'add'])
  })
})

/** A ZIP of the given files, the first stored and the rest deflated, as Excel writes them. */
function zip(files: Record<string, string>): Uint8Array {
  const enc = new TextEncoder()
  const locals: Uint8Array[] = []
  const centrals: Uint8Array[] = []
  let offset = 0
  Object.entries(files).forEach(([name, text], i) => {
    const raw = enc.encode(text)
    const data = i === 0 ? raw : new Uint8Array(deflateRawSync(raw))
    const method = i === 0 ? 0 : 8
    const n = enc.encode(name)
    const local = new Uint8Array(30 + n.length + data.length)
    const lv = new DataView(local.buffer)
    lv.setUint32(0, 0x04034b50, true)
    lv.setUint16(8, method, true)
    lv.setUint32(18, data.length, true)
    lv.setUint32(22, raw.length, true)
    lv.setUint16(26, n.length, true)
    local.set(n, 30)
    local.set(data, 30 + n.length)
    const central = new Uint8Array(46 + n.length)
    const cv = new DataView(central.buffer)
    cv.setUint32(0, 0x02014b50, true)
    cv.setUint16(10, method, true)
    cv.setUint32(20, data.length, true)
    cv.setUint32(24, raw.length, true)
    cv.setUint16(28, n.length, true)
    cv.setUint32(42, offset, true)
    central.set(n, 46)
    locals.push(local)
    centrals.push(central)
    offset += local.length
  })
  const size = centrals.reduce((s, c) => s + c.length, 0)
  const end = new Uint8Array(22)
  const ev = new DataView(end.buffer)
  ev.setUint32(0, 0x06054b50, true)
  ev.setUint16(8, centrals.length, true)
  ev.setUint16(10, centrals.length, true)
  ev.setUint32(12, size, true)
  ev.setUint32(16, offset, true)
  const out = new Uint8Array(offset + size + 22)
  let at = 0
  for (const part of [...locals, ...centrals, end]) {
    out.set(part, at)
    at += part.length
  }
  return out
}

describe('an XLSX file', () => {
  it('gives each tab as a table of text, shared strings, numbers and skipped cells included', async () => {
    const ns =
      'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"'
    const bytes = zip({
      'xl/workbook.xml': `<workbook ${ns}><sheets><sheet name="KOL Master Database" sheetId="1" r:id="rId1"/><sheet name="Paid" sheetId="2" r:id="rId2"/></sheets></workbook>`,
      'xl/_rels/workbook.xml.rels':
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Target="/xl/worksheets/sheet2.xml"/></Relationships>',
      'xl/styles.xml': `<styleSheet ${ns}><numFmts count="1"><numFmt numFmtId="164" formatCode="0.0&quot;x&quot;"/></numFmts><cellXfs count="3"><xf numFmtId="0"/><xf numFmtId="10"/><xf numFmtId="164"/></cellXfs></styleSheet>`,
      'xl/sharedStrings.xml': `<sst ${ns}><si><t>First Name</t></si><si><r><t>IG </t></r><r><t>handle</t></r></si><si><t>Clara</t></si></sst>`,
      'xl/worksheets/sheet1.xml': `<worksheet ${ns}><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="D1" t="inlineStr"><is><t>Stats last updated</t></is></c></row><row r="3"><c r="A3" t="s"><v>2</v></c><c r="B3" t="str"><v>claraeats</v></c><c r="D3"><v>45931</v></c></row></sheetData></worksheet>`,
      'xl/worksheets/sheet2.xml': `<worksheet ${ns}><sheetData><row r="1"><c r="A1" t="b"><v>1</v></c><c r="B1" s="1"><v>0.024</v></c><c r="C1" s="2"><v>0.5</v></c></row></sheetData></worksheet>`,
    })
    const tables = await readXlsx(bytes)
    expect(tables).toEqual([
      {
        name: 'KOL Master Database',
        rows: [
          ['First Name', 'IG handle', '', 'Stats last updated'],
          [],
          ['Clara', 'claraeats', '', '45931'],
        ],
      },
      // A percent cell is read as Excel shows it; another number stays as it is.
      { name: 'Paid', rows: [['TRUE', '2.4%', '0.5']] },
    ])
    const [clara] = creatorsOfTables(tables, 'co', BRANDS)
    expect(clara!.row).toMatchObject({ name: 'Clara', stats_at: '2025-10-01' })
    expect(clara!.where).toBe('KOL Master Database, row 3')
  })

  it('refuses a file that is no ZIP', async () => {
    await expect(readXlsx(new TextEncoder().encode('First Name,IG handle'))).rejects.toThrow(
      'not an XLSX file',
    )
  })
})
