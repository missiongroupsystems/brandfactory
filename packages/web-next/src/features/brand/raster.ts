/**
 * An SVG logo as a PNG. The core serves a stored SVG as a download, never as an image (an SVG can
 * carry script), so an SVG kept as it is would show as a broken image on every screen. The page
 * draws it once in the browser and keeps the PNG.
 */

/** The longest side of the PNG made from an SVG. */
export const RASTER_SIDE = 1024

/** The SVG's own `<svg>` start tag, after any comment (a comment may hold an `<svg` of its own). */
function rootTag(text: string): { tag: string; at: number; plain: string } | null {
  const plain = text.replace(/<!--[\s\S]*?-->/g, (c) => ' '.repeat(c.length))
  // The tag ends at the first `>` outside a quoted value; `<svg:svg` is another element's name.
  const m = /<svg(?=[\s>/])(?:\s+[^\s=>/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'))?)*\s*\/?>/i.exec(plain)
  return m ? { tag: m[0], at: m.index, plain } : null
}

/** An attribute of a tag, matched whole: `width` never matches `stroke-width` or `data-width`. */
const attr = (name: string) => new RegExp(`(?<![\\w-])${name}\\s*=\\s*(["'])([^"']*)\\1`, 'i')

/** The width over the height of an SVG from its own `<svg>` tag: its viewBox, else its size. */
export function svgShape(text: string): number | null {
  const tag = rootTag(text)?.tag ?? ''
  const box =
    attr('viewBox')
      .exec(tag)?.[2]
      .trim()
      .split(/[\s,]+/)
      .map(Number) ?? []
  const size = (name: string) => parseFloat(attr(name).exec(tag)?.[2] ?? '')
  const w = box.length === 4 && box[2]! > 0 ? box[2]! : size('width')
  const h = box.length === 4 && box[3]! > 0 ? box[3]! : size('height')
  return w > 0 && h > 0 ? w / h : null
}

/** The PNG's size for an SVG of this shape: 1024 on its longest side, never under 1 on the other. */
export function rasterSize(ratio: number): { width: number; height: number } {
  return ratio >= 1
    ? { width: RASTER_SIDE, height: Math.max(1, Math.round(RASTER_SIDE / ratio)) }
    : { width: Math.max(1, Math.round(RASTER_SIDE * ratio)), height: RASTER_SIDE }
}

/**
 * The SVG with its own width and height set to the canvas's, so every browser draws it at that
 * size, sharp and with its viewBox kept whole (an SVG with no size may draw as nothing in Firefox,
 * and one whose size differs from its viewBox would be squashed).
 */
export function sizedSvg(text: string, width: number, height: number): string {
  const root = rootTag(text)
  if (!root) return text
  // With no viewBox, its size in px is its viewBox, so the drawing scales to the canvas.
  const own = (name: string) =>
    /^\s*([\d.]+)\s*(px)?\s*$/i.exec(attr(name).exec(root.tag)?.[2] ?? '')
  const ow = Number(own('width')?.[1])
  const oh = Number(own('height')?.[1])
  const box =
    attr('viewBox').test(root.tag) || !(ow > 0 && oh > 0) ? '' : ` viewBox="0 0 ${ow} ${oh}"`
  const sized = root.tag
    .replace(new RegExp(`\\s*${attr('width').source}`, 'gi'), '')
    .replace(new RegExp(`\\s*${attr('height').source}`, 'gi'), '')
    .replace(/^<svg/i, `<svg width="${width}" height="${height}"${box}`)
  return text.slice(0, root.at) + sized + text.slice(root.at + root.tag.length)
}

/** The file as it should be stored: an SVG becomes a PNG of the same shape; any other is kept. */
export async function storable(file: File): Promise<File> {
  if (file.type !== 'image/svg+xml') return file
  const text = await file.text()
  const shape = svgShape(text)
  const size = rasterSize(shape ?? 1)
  // A root the page cannot read is drawn as the browser sizes it, in that shape.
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
