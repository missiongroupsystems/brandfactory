'use client'

import Image from 'next/image'
import * as React from 'react'

import type { BrandId } from '@/data/brands'
import { useBrand } from '@/features/schedule/posts-store'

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

/** An SVG read once per address: the many coins of one logo ask once. */
const ratios = new Map<string, Promise<number | null>>()

/**
 * The width over the height of an SVG's own viewBox (on its `<svg>` tag, never a symbol's inside
 * it), or null when it cannot be read. Only this app's paths, the browser's own copies and SVG data
 * are read; another host's file is never fetched from the page.
 */
export function svgRatio(src: string): Promise<number | null> {
  const readable = /^(blob:|data:)/i.test(src) || /^\/(?![/\\])/.test(src)
  if (!readable) return Promise.resolve(null)
  let known = ratios.get(src)
  if (!known) {
    known = fetch(src)
      .then((r) => r.text())
      .then((text) => {
        const tag = /<svg\b[^>]*>/i.exec(text)?.[0] ?? ''
        const box =
          /\bviewBox\s*=\s*["']\s*[-\d.e]+[\s,]+[-\d.e]+[\s,]+([\d.e]+)[\s,]+([\d.e]+)/i.exec(tag)
        const w = Number(box?.[1])
        const h = Number(box?.[2])
        return w > 0 && h > 0 ? w / h : null
      })
      .catch(() => null)
    ratios.set(src, known)
  }
  return known
}

/**
 * The logo's image. A square logo (most are) fills the coin as the caller asks. A wide or tall
 * one, such as a wordmark, is shown whole on white with a margin, so the coin never cuts its
 * letters off.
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
  const [oblong, setOblong] = React.useState(false)
  // A shape read after the coin went sets nothing.
  const live = React.useRef(true)
  React.useEffect(() => {
    live.current = true
    return () => {
      live.current = false
    }
  }, [])
  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      unoptimized={src.startsWith('blob:') || /^https?:/.test(src)}
      onLoad={(e) => {
        const { naturalWidth: w, naturalHeight: h } = e.currentTarget
        if (!(w > 0 && h > 0)) return
        // An SVG with only a viewBox reports the browser's default 300 x 150: its viewBox says its
        // shape. One that cannot be read is shown whole, which never cuts it.
        if (w === 300 && h === 150 && isSvg(src)) {
          void svgRatio(src).then((r) => live.current && setOblong(far(r ?? w / h)))
        } else setOblong(far(w / h))
      }}
      className={oblong ? 'bg-white object-contain p-[9%]' : className}
    />
  )
}
