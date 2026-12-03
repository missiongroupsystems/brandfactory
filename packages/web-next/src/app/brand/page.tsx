import type { Metadata } from 'next'

import { OneBrand } from '@/features/all-brands/one-brand'
import { BrandPage } from '@/features/brand/brand-page'

export const metadata: Metadata = { title: 'Brand · brand base' }

export default function Page() {
  return (
    <OneBrand page="kit">
      <BrandPage />
    </OneBrand>
  )
}
