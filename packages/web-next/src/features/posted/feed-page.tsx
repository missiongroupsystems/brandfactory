'use client'

import { useSearchParams } from 'next/navigation'
import * as React from 'react'

import { AppHeader } from '@/components/app-header'
import { useBrand } from '@/features/schedule/posts-store'

import { feedUrl, platformIn } from './feed-url'
import type { Platform } from './model'
import { Feed } from './posted-page'

/**
 * The Feed page: the brand's posts, one platform at a time, as the platform shows them. The
 * platform is kept in the address, so a reload or a post's way back lands on it. How the posts
 * did has a page of its own, Insights.
 */
export function FeedPage({ on }: { on?: Platform } = {}) {
  const { brand } = useBrand()
  const [platform, setPlatform] = React.useState<Platform | undefined>(on)
  // A link to this page from this page (the nav's Feed) changes only the address: follow it.
  const address = useSearchParams().get('on')
  const [seen, setSeen] = React.useState(address)
  if (address !== seen) {
    setSeen(address)
    setPlatform((p) => platformIn(address) ?? p)
  }
  return (
    <div className="flex min-h-svh flex-col">
      <AppHeader />
      <main
        key={brand.id}
        className="bb-swap mx-auto flex w-full max-w-[760px] flex-col px-4 pb-24"
      >
        <h1 className="pt-6 pb-10 font-display text-[56px] leading-none tracking-[-0.035em] max-md:pt-2 max-md:pb-6 max-md:text-[34px]">
          Feed
        </h1>
        <Feed
          on={platform}
          onPick={(p) => {
            setPlatform(p)
            window.history.replaceState(null, '', feedUrl(p))
          }}
        />
      </main>
    </div>
  )
}
