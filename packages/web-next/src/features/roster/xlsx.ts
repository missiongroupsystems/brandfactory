import type { Table } from './sheet'

/**
 * Reads the tables of an XLSX file in the browser, with no library: an XLSX is a ZIP of XML
 * files. The ZIP's directory gives each file; a deflated one is inflated by the browser's own
 * `DecompressionStream`. Each worksheet becomes a table of text cells, in the workbook's order and
 * by its tab's name; a number stays as Excel wrote it (a date is its serial day: `dateOf` reads
 * it). Formulas give their last value. At most `MAX_ROWS` rows a sheet.
 */

export const MAX_ROWS = 5000
const MAX_CELLS = 200

/** The files of a ZIP, by path, inflated on demand. */
async function unzip(bytes: Uint8Array): Promise<Map<string, () => Promise<Uint8Array>>> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  // The end of the central directory: its signature, within the last 64 KB.
  let end = -1
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65_557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      end = i
      break
    }
  }
  if (end === -1) throw new Error('not an XLSX file')
  const entries = view.getUint16(end + 10, true)
  let at = view.getUint32(end + 16, true)
  const out = new Map<string, () => Promise<Uint8Array>>()
  const decoder = new TextDecoder()
  for (let n = 0; n < entries; n++) {
    if (view.getUint32(at, true) !== 0x02014b50) throw new Error('a broken XLSX file')
    const method = view.getUint16(at + 10, true)
    const size = view.getUint32(at + 20, true)
    const nameLength = view.getUint16(at + 28, true)
    const extra = view.getUint16(at + 30, true)
    const comment = view.getUint16(at + 32, true)
    const local = view.getUint32(at + 42, true)
    const name = decoder.decode(bytes.subarray(at + 46, at + 46 + nameLength))
    at += 46 + nameLength + extra + comment
    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true)
    const data = bytes.subarray(start, start + size)
    out.set(name, async () => {
      if (method === 0) return data
      if (method !== 8) throw new Error('an XLSX file packed in a way this page cannot read')
      const stream = new Response(data as BodyInit).body!.pipeThrough(
        new DecompressionStream('deflate-raw'),
      )
      return new Uint8Array(await new Response(stream).arrayBuffer())
    })
  }
  return out
}

const xml = (text: string) => new DOMParser().parseFromString(text, 'application/xml')
/** Elements by local name, whatever the namespace prefix. */
const all = (node: Document | Element, name: string) =>
  [...node.getElementsByTagName('*')].filter((e) => e.localName === name)

/** "C12" → 2 (the column, from 0). */
function columnOf(ref: string): number {
  let n = 0
  for (const ch of ref.replace(/\d+$/, '')) n = n * 26 + (ch.charCodeAt(0) - 64)
  return n - 1
}

export async function readXlsx(bytes: Uint8Array): Promise<Table[]> {
  const files = await unzip(bytes)
  const text = async (path: string) => {
    const read = files.get(path)
    return read ? new TextDecoder().decode(await read()) : null
  }
  const workbook = await text('xl/workbook.xml')
  if (!workbook) throw new Error('not an XLSX file')
  const rels = xml((await text('xl/_rels/workbook.xml.rels')) ?? '<Relationships/>')
  const target = new Map(
    all(rels, 'Relationship').map((r) => [r.getAttribute('Id'), r.getAttribute('Target') ?? '']),
  )
  const shared = all(xml((await text('xl/sharedStrings.xml')) ?? '<sst/>'), 'si').map((si) =>
    all(si, 't')
      // A phonetic reading is no part of the text.
      .filter((t) => t.parentElement?.localName !== 'rPh')
      .map((t) => t.textContent ?? '')
      .join(''),
  )
  // The cell styles that show a number as a percent: Excel's own 9 and 10, or a format of the
  // file's own with a "%" outside quotes.
  const styles = xml((await text('xl/styles.xml')) ?? '<styleSheet/>')
  const percentFormats = new Set([9, 10])
  for (const f of all(styles, 'numFmt')) {
    const code = (f.getAttribute('formatCode') ?? '').replace(/"[^"]*"/g, '')
    if (code.includes('%')) percentFormats.add(Number(f.getAttribute('numFmtId')))
  }
  const xfs = all(styles, 'cellXfs')[0]
  const percent = new Set(
    (xfs ? [...xfs.children].filter((x) => x.localName === 'xf') : []).flatMap((x, i) =>
      percentFormats.has(Number(x.getAttribute('numFmtId') ?? 0)) ? [i] : [],
    ),
  )
  const tables: Table[] = []
  for (const sheet of all(xml(workbook), 'sheet')) {
    const id =
      sheet.getAttribute('r:id') ??
      [...sheet.attributes].find((a) => a.localName === 'id')?.value ??
      ''
    const to = target.get(id) ?? ''
    const path = to.startsWith('/') ? to.slice(1) : `xl/${to.replace(/^\.\//, '')}`
    const body = await text(path)
    if (!body) continue
    const rows: string[][] = []
    for (const row of all(xml(body), 'row')) {
      if (rows.length >= MAX_ROWS) break
      const at = Number(row.getAttribute('r') ?? rows.length + 1) - 1
      const cells: string[] = []
      for (const c of all(row, 'c')) {
        const col = c.getAttribute('r') ? columnOf(c.getAttribute('r')!) : cells.length
        if (col < 0 || col >= MAX_CELLS) continue
        const type = c.getAttribute('t')
        const v = all(c, 'v')[0]?.textContent ?? ''
        cells[col] =
          type === 's'
            ? (shared[Number(v)] ?? '')
            : type === 'inlineStr'
              ? all(c, 't')
                  .map((t) => t.textContent ?? '')
                  .join('')
              : type === 'b'
                ? v === '1'
                  ? 'TRUE'
                  : 'FALSE'
                : // A number shown as a percent is kept as Excel shows it: 0.024 is "2.4%".
                  percent.has(Number(c.getAttribute('s') ?? -1)) &&
                    v !== '' &&
                    Number.isFinite(Number(v))
                  ? `${Math.round(Number(v) * 1e6) / 1e4}%`
                  : v
      }
      if (at >= MAX_ROWS) break
      // Rows Excel skipped stay empty, so a row's number in the file is kept.
      while (rows.length < at) rows.push([])
      rows.push(Array.from(cells, (c) => c ?? ''))
    }
    tables.push({ name: sheet.getAttribute('name') ?? `Sheet ${tables.length + 1}`, rows })
  }
  return tables
}
