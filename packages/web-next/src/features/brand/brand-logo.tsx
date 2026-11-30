'use client'

import Image from 'next/image'
import * as React from 'react'

import type { BrandId } from '@/data/brands'
import { useBrand } from '@/features/schedule/posts-store'
import { CORE_URL } from '@/lib/remote'

import { useBrandKit } from './brand-store'

/** "CV" for Casa Vostra, "T" for Temper: the first letter of up to two words. */
export function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .map((w) => w[0] ?? '')
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

/**
 * The brand's logo as the kit holds it now, filling its positioned parent. A logo the team
 * uploaded is a `blob:` URL already in the browser, so it skips the image optimiser. A brand
 * with no logo yet shows its initials, in white on the parent's brand colour.
 */
export function BrandLogo({
  brandId,
  alt = '',
  sizes,
  className,
}: {
  brandId: BrandId
  alt?: string
  sizes: string
  className?: string
}) {
  const { src } = useBrandKit(brandId).logo
  const name = useBrand().brands.find((b) => b.id === brandId)?.name ?? ''
  if (src === null) {
    return (
      <svg
        viewBox="0 0 24 24"
        role={alt ? 'img' : undefined}
        aria-label={alt || undefined}
        aria-hidden={alt ? undefined : true}
        className="absolute inset-0 size-full font-display font-semibold"
      >
        <text
          x="12"
          y="12.5"
          textAnchor="middle"
          dominantBaseline="central"
          fontSize="9.5"
          fill="white"
          letterSpacing="-0.3"
        >
          {initialsOf(name)}
        </text>
      </svg>
    )
  }
  return <LogoImage key={src} src={src} alt={alt} sizes={sizes} className={className} />
}

/** True for a shape far enough from square that a coin would cut it. */
const far = (ratio: number) => ratio > 1.15 || ratio < 1 / 1.15

/** An address that names an SVG: by its extension, or as SVG data. */
export const isSvg = (src: string) =>
  /^data:image\/svg\+xml/i.test(src) || /\.svg(?:[?#]|$)/i.test(src)

/**
 * An address the page may read to learn an SVG's shape: a path of this app, the browser's own
 * copy, SVG data, or a file the core keeps (its files are served under the core's address, and
 * its CORS list must name this site, or the read fails and the logo shows whole). Another host's
 * file is never fetched from the page.
 */
function readable(src: string): boolean {
  if (/^(blob:|data:)/i.test(src) || /^\/(?![/\\])/.test(src)) return true
  return CORE_URL !== '' && src.startsWith(`${CORE_URL}/files/`)
}

/** An address that names a raster image by its extension: it is never read as an SVG. */
const RASTER = /\.(png|jpe?g|webp|gif|avif)(?:[?#]|$)/i

/** An SVG read once per address: the many coins of one logo ask once. A failed read is not kept. */
const ratios = new Map<string, Promise<number | null>>()

/**
 * The width over the height of an SVG's own viewBox (on its `<svg>` tag, never a symbol's inside
 * it), or null when it cannot be read or the file is not an SVG.
 */
export function svgRatio(src: string): Promise<number | null> {
  if (!readable(src)) return Promise.resolve(null)
  let known = ratios.get(src)
  if (!known) {
    known = fetch(src)
      .then(async (r) => {
        // A failed answer is not kept: the next coin asks again.
        if (!r.ok) throw new Error(`logo ${r.status}`)
        const type = r.headers.get('content-type') ?? ''
        if (!isSvg(src) && !type.includes('svg')) {
          // Not an SVG: the body is never read.
          void r.body?.cancel().catch(() => undefined)
          return null
        }
        const tag = /<svg\b[^>]*>/i.exec(await r.text())?.[0] ?? ''
        const box =
          /\bviewBox\s*=\s*["']\s*[-\d.e]+[\s,]+[-\d.e]+[\s,]+([\d.e]+)[\s,]+([\d.e]+)/i.exec(tag)
        const w = Number(box?.[1])
        const h = Number(box?.[2])
        return w > 0 && h > 0 ? w / h : null
      })
      .catch(() => {
        ratios.delete(src)
        return null
      })
    ratios.set(src, known)
  }
  return known
}

/**
 * The logo's image. A square logo (most are) fills the coin as the caller asks. A wide or tall
 * one, such as a wordmark, is shown whole on white with a margin, so the coin never cuts its
 * letters off. `data-shape` says which, once the image has loaded.
 */
function LogoImage({
  src,
  alt,
  sizes,
  className,
}: {
  src: string
  alt: string
  sizes: string
  className?: string
}) {
  const [shape, setShape] = React.useState<'fill' | 'whole' | null>(null)
  // A shape read after the coin went sets nothing.
  const live = React.useRef(true)
  React.useEffect(() => {
    live.current = true
    return () => {
      live.current = false
    }
  }, [])
  const set = (whole: boolean) => live.current && setShape(whole ? 'whole' : 'fill')
  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      unoptimized={src.startsWith('blob:') || /^https?:/.test(src)}
      data-shape={shape ?? undefined}
      onLoad={(e) => {
        const { naturalWidth: w, naturalHeight: h } = e.currentTarget
        // An SVG with only a viewBox reports the browser's default 300 x 150, or nothing in some
        // browsers: its viewBox says its shape. One whose viewBox cannot be read is shown whole,
        // which never cuts it; a size-less image that is not an SVG keeps the caller's fill.
        const unsized = !(w > 0 && h > 0)
        if (unsized || (w === 300 && h === 150 && !RASTER.test(src))) {
          // Whole while the shape is read, so nothing is cut for a moment.
          if (isSvg(src) || !unsized) set(true)
          void svgRatio(src).then((r) =>
            set(r !== null ? far(r) : unsized ? isSvg(src) : far(w / h)),
          )
        } else set(far(w / h))
      }}
      className={shape === 'whole' ? 'bg-white object-contain p-[9%]' : className}
    />
  )
}
