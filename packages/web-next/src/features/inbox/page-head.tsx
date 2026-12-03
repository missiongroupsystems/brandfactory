import * as React from 'react'

/** The Inbox's head: the title alone, with one thing at its right (Mark all as read). */
export function PageHead({ aside }: { aside?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-6 pt-8 pb-8 max-md:gap-4 max-md:pt-3 max-md:pb-5">
      <div className="flex items-end justify-between gap-6">
        <h1 className="font-display text-[56px] leading-none tracking-[-0.035em] max-md:text-[34px]">
          Inbox
        </h1>
        {aside}
      </div>
    </div>
  )
}
