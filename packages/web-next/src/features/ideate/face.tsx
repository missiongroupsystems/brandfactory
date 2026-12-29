import { ProfilePicture } from '@/components/profile-picture'

/** An Instagram account's picture, or its first letter while there is none. */
export function Face({ handle, src }: { handle: string; src?: string }) {
  return (
    <ProfilePicture src={src} size={32} placeholder className="rounded-full">
      <span
        aria-hidden="true"
        className="flex size-8 shrink-0 items-center justify-center rounded-full bg-surface-2 text-[12px] font-semibold text-ink-3 uppercase"
      >
        {/[a-z0-9]/i.exec(handle)?.[0]}
      </span>
    </ProfilePicture>
  )
}
