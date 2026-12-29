'use client'

import { BrandLogo } from '@/features/brand/brand-logo'
import { useBrand } from '@/features/schedule/posts-store'

/**
 * A brand's logo as a coin: the same size in every row, cropped a touch inside its edge (a
 * profile picture often carries its own white rim), with one fine ring over it so a light logo
 * still has an edge on the white menu. With `label`, it names the brand to a screen reader.
 */
export function BrandMark({
  brandId,
  size = 28,
  label,
}: {
  brandId: string
  size?: number
  label?: string
}) {
  const brand = useBrand().brands.find((b) => b.id === brandId)
  if (!brand) return null
  return (
    <span
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      title={label}
      className="relative block shrink-0 overflow-hidden rounded-full"
      style={{ background: `var(${brand.colour})`, width: size, height: size }}
    >
      <BrandLogo brandId={brand.id} sizes={`${size * 2}px`} className="scale-[1.08] object-cover" />
      <span className="pointer-events-none absolute inset-0 rounded-full shadow-[inset_0_0_0_1px_rgba(18,18,18,0.1)]" />
    </span>
  )
}

/** Up to three brands' logos, overlapping, for "All brands": the same size as one brand's. */
export function BrandStack({ brandIds }: { brandIds: string[] }) {
  const shown = brandIds.slice(0, 3)
  return (
    <span aria-hidden="true" className="relative flex h-7 w-7 shrink-0 items-center">
      {shown.map((id, i) => (
        <span
          key={id}
          className="absolute rounded-full shadow-[0_0_0_1.5px_var(--page)]"
          // Centred in the 28px box, as one brand's logo is: 18px logos 6px apart.
          style={{ left: 5 + i * 6 - (shown.length - 1) * 3, zIndex: shown.length - i }}
        >
          <BrandMark brandId={id} size={18} />
        </span>
      ))}
    </span>
  )
}
