/**
 * An SVG logo as a PNG. The core serves a stored SVG as a download, never as an image (an SVG can
 * carry script), so an SVG kept as it is would show as a broken image on every screen. The page
 * draws it once in the browser and keeps the PNG.
 */

/** The longest side of the PNG made from an SVG. */
export const RASTER_SIDE = 1024

/** The width over the height of an SVG from its own `<svg>` tag: its viewBox, else its size. */
export function svgShape(text: string): number | null {
  const tag = /<svg\b[^>]*>/i.exec(text)?.[0] ?? ''
  const box = /\bviewBox\s*=\s*["']\s*[-\d.e]+[\s,]+[-\d.e]+[\s,]+([\d.e]+)[\s,]+([\d.e]+)/i.exec(
    tag,
  )
  const size = (name: string) =>
    Number(new RegExp(`\\b${name}\\s*=\\s*["']\\s*([\\d.]+)`, 'i').exec(tag)?.[1])
  const w = Number(box?.[1]) || size('width')
  const h = Number(box?.[2]) || size('height')
  return w > 0 && h > 0 ? w / h : null
}

/** The file as it should be stored: an SVG becomes a PNG of the same shape; any other is kept. */
export async function storable(file: File): Promise<File> {
  if (file.type !== 'image/svg+xml') return file
  const ratio = svgShape(await file.text()) ?? 1
  const width = Math.round(ratio >= 1 ? RASTER_SIDE : RASTER_SIDE * ratio)
  const height = Math.round(ratio >= 1 ? RASTER_SIDE / ratio : RASTER_SIDE)
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.decoding = 'async'
    img.src = url
    await img.decode()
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
