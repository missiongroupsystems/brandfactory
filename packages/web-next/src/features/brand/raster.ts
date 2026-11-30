/**
 * An SVG logo as a PNG. The core serves a stored SVG as a download, never as an image (an SVG can
 * carry script), so an SVG kept as it is would show as a broken image on every screen. The page
 * draws it once in the browser and keeps the PNG.
 */

/** The longest side of the PNG made from an SVG. */
export const RASTER_SIDE = 1024

interface Root {
  /** Where the root's start tag begins and ends in the text. */
  at: number
  end: number
  /** Its attributes, name and value, in their order. */
  attrs: Array<[string, string]>
  /** True for `<svg … />`. */
  empty: boolean
}

/**
 * The file's root element, when it is an `<svg>`: the first element after the prolog (an XML
 * declaration, a doctype, comments and space). A file whose root is anything else, a prefixed
 * `<svg:svg>` included, has none, and the browser draws it as it is.
 */
function rootOf(text: string): Root | null {
  const prolog = /^(?:\s+|<\?[\s\S]*?\?>|<!DOCTYPE[^>[]*(?:\[[\s\S]*?\])?\s*>|<!--[\s\S]*?-->)*/i
  const at = prolog.exec(text)?.[0].length ?? 0
  // The tag ends at the first `>` outside a quoted value.
  const tag = /^<svg(?=[\s>/])((?:\s+[^\s=>/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'))?)*)\s*(\/?)>/i.exec(
    text.slice(at),
  )
  if (!tag) return null
  const attrs: Array<[string, string]> = []
  for (const m of tag[1]!.matchAll(/([^\s=>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'))?/g)) {
    attrs.push([m[1]!, m[2] ?? m[3] ?? ''])
  }
  return { at, end: at + tag[0].length, attrs, empty: tag[2] === '/' }
}

/** An attribute's value; SVG names are case-sensitive, so `viewbox` is not `viewBox`. */
const get = (root: Root, name: string) => root.attrs.find(([n]) => n === name)?.[1]

/** CSS px in one of each absolute unit; a size in %, em or ex says nothing on its own. */
const PX: Record<string, number> = {
  '': 1,
  px: 1,
  cm: 96 / 2.54,
  mm: 96 / 25.4,
  in: 96,
  pt: 4 / 3,
  pc: 16,
}

/** A length in px, or null when it has no fixed size. */
function px(value: string | undefined): number | null {
  const m = /^\s*([\d.]+(?:e[-+]?\d+)?)\s*([a-z%]*)\s*$/i.exec(value ?? '')
  const unit = m ? PX[m[2]!.toLowerCase()] : undefined
  const n = Number(m?.[1]) * (unit ?? NaN)
  return n > 0 ? n : null
}

/** The viewBox's width and height, when it has four numbers and a size. */
function boxOf(root: Root): [number, number] | null {
  const box = (get(root, 'viewBox') ?? '')
    .trim()
    .split(/[\s,]+/)
    .map(Number)
  return box.length === 4 && box[2]! > 0 && box[3]! > 0 ? [box[2]!, box[3]!] : null
}

/** The width over the height of an SVG from its root: its viewBox, else its size in px. */
export function svgShape(text: string): number | null {
  const root = rootOf(text)
  if (!root) return null
  const box = boxOf(root)
  if (box) return box[0] / box[1]
  const w = px(get(root, 'width'))
  const h = px(get(root, 'height'))
  return w && h ? w / h : null
}

/** The PNG's size for an SVG of this shape: 1024 on its longest side, never under 1 on the other. */
export function rasterSize(ratio: number): { width: number; height: number } {
  return ratio >= 1
    ? { width: RASTER_SIDE, height: Math.max(1, Math.round(RASTER_SIDE / ratio)) }
    : { width: Math.max(1, Math.round(RASTER_SIDE * ratio)), height: RASTER_SIDE }
}

const quote = (v: string) => `"${v.replace(/&(?![#\w]+;)/g, '&amp;').replace(/"/g, '&quot;')}"`

/**
 * The SVG with its root's width and height set to the canvas's, so every browser draws it at that
 * size, sharp and whole, where its shape is known (a size that differs from its viewBox would be
 * squashed). With no viewBox, its own size in px becomes one, so the drawing scales. A file with
 * no `<svg>` root comes back as it is. `storable` calls it only for an SVG whose shape it reads.
 */
export function sizedSvg(text: string, width: number, height: number): string {
  const root = rootOf(text)
  if (!root) return text
  const ow = px(get(root, 'width'))
  const oh = px(get(root, 'height'))
  // A viewBox made from the size takes the place of one that says nothing.
  const box: Array<[string, string]> =
    !boxOf(root) && ow && oh ? [['viewBox', `0 0 ${ow} ${oh}`]] : []
  const dropped = box.length > 0 ? ['width', 'height', 'viewBox'] : ['width', 'height']
  const rest = root.attrs.filter(([n]) => !dropped.includes(n))
  const attrs: Array<[string, string]> = [
    ['width', String(width)],
    ['height', String(height)],
    ...box,
    ...rest,
  ]
  const tag = attrs.map(([n, v]) => ` ${n}=${quote(v)}`).join('')
  return `${text.slice(0, root.at)}<svg${tag}${root.empty ? '/' : ''}>${text.slice(root.end)}`
}

/** The file as it should be stored: an SVG becomes a PNG of the same shape; any other is kept. */
export async function storable(file: File): Promise<File> {
  if (file.type !== 'image/svg+xml') return file
  const text = await file.text()
  const shape = svgShape(text)
  const size = rasterSize(shape ?? 1)
  // An SVG whose shape the page cannot read (no viewBox, and no size, or one in %) is drawn as
  // the browser sizes it (300 x 150 in Chromium, Firefox and WebKit), its drawing at its own units.
  const url = URL.createObjectURL(
    new Blob([shape === null ? text : sizedSvg(text, size.width, size.height)], {
      type: 'image/svg+xml',
    }),
  )
  try {
    const img = new Image()
    img.decoding = 'async'
    img.src = url
    await img.decode()
    const natural = img.naturalWidth > 0 && img.naturalHeight > 0
    const { width, height } =
      shape === null && natural ? rasterSize(img.naturalWidth / img.naturalHeight) : size
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const g = canvas.getContext('2d')
    if (!g) throw new Error('no canvas')
    g.drawImage(img, 0, 0, width, height)
    const png = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'))
    if (!png) throw new Error('no png')
    return new File([png], file.name.replace(/\.svg$/i, '') + '.png', { type: 'image/png' })
  } finally {
    URL.revokeObjectURL(url)
  }
}
