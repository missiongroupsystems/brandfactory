import * as React from 'react'

const EYEBROW = 'font-mono text-[10.5px] tracking-[0.08em] text-ink-4 uppercase'

/**
 * The Inbox's head, the same on its messages and its reviews: whose inbox it is (the brand, or
 * All brands), the title, something at the right (the rating, on the reviews), and the row under
 * the title (the switch between messages and reviews, or the filters).
 */
export function PageHead({
  eyebrow,
  aside,
  below,
  action,
}: {
  eyebrow?: string
  aside?: React.ReactNode
  below?: React.ReactNode
  /** A phone's one quiet action, at the end of the line above the title, where it has room. */
  action?: React.ReactNode
}) {
  if (!eyebrow)
    return (
      <div className="flex flex-col gap-6 pt-8 pb-8 max-md:gap-4 max-md:pt-3 max-md:pb-5">
        <div className="flex items-end justify-between gap-6">
          <h1 className="font-display text-[56px] leading-none tracking-[-0.035em] max-md:text-[34px]">
            Inbox
          </h1>
          {aside}
        </div>
        {below}
      </div>
    )
  return (
    <div className="flex flex-col gap-6 pt-6 pb-7 max-md:gap-4 max-md:pt-2 max-md:pb-5">
      <div className="flex items-end justify-between gap-6 max-md:flex-col max-md:items-start max-md:gap-4">
        <div className="flex flex-col gap-3 max-md:self-stretch">
          <span className="flex items-center justify-between gap-3">
            <span className={EYEBROW}>{eyebrow}</span>
            {action && <span className="-my-2 md:hidden">{action}</span>}
          </span>
          <h1 className="font-display text-[56px] leading-none tracking-[-0.035em] max-md:text-[34px]">
            Inbox
          </h1>
        </div>
        {aside}
      </div>
      {below}
    </div>
  )
}
