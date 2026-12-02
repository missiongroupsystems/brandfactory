'use client'

import * as React from 'react'

import type { ReviewGuide } from '@/data/review-guides'
import { useBrand } from '@/features/schedule/posts-store'
import { remote, report } from '@/lib/remote'

import { SavedWhisper } from '../kit-parts'
import {
  BLANK_GUIDE,
  guideState,
  loadGuide,
  saveGuide,
  useGuide,
  type GuideState,
} from './guide-store'
import { LookA } from './look-a'
import { LookB } from './look-b'
import { LookC } from './look-c'
import { useLook } from './replies-parts'

/**
 * "Review replies": the brand's own guide for its replies to Google reviews (its tone, the ways to
 * adopt and to avoid, the contact emails and one template per kind of review), which the AI drafts
 * on the Reviews page follow. Three layouts behind `?look=a|b|c`, for the owner to pick one.
 */
export function RepliesSection() {
  const { brand } = useBrand()
  const look = useLook()
  const edit = useGuideEdit(brand.id)
  if (look === 'b') return <LookB {...edit} />
  if (look === 'c') return <LookC {...edit} />
  return <LookA {...edit} />
}

export interface GuideEdit extends GuideState {
  brandName: string
  /** The guide being edited, or null at rest. */
  draft: ReviewGuide | null
  setDraft: (fn: (g: ReviewGuide) => ReviewGuide) => void
  /** Opens an edit of the guide as it is now (an empty one for a brand with none). */
  start: () => void
  cancel: () => void
  /**
   * Saves the draft (and closes it), or a guide given on top of version `on` (an edit of one
   * template, opened on that version: an open draft stays open), as a new version; true once it
   * is saved.
   */
  save: (guide?: ReviewGuide, on?: number | null) => Promise<boolean>
  /** Saves the draft's tone, pairs and emails onto the guide as it is now, and closes the draft. */
  saveBasics: () => Promise<boolean>
  saving: boolean
  /** When the last save landed, for "Saved". */
  savedAt: number
}

function useGuideEdit(brandId: string): GuideEdit {
  const { brand } = useBrand()
  const state = useGuide(brandId)
  const [draft, setDraftState] = React.useState<ReviewGuide | null>(null)
  // The version the draft opened on: its save builds on that one, never on a newer one.
  const [base, setBase] = React.useState<number | null>(null)
  const [saving, setSaving] = React.useState(false)
  const [savedAt, setSavedAt] = React.useState(0)
  async function send(guide: ReviewGuide, closes: boolean, on: number | null) {
    setSaving(true)
    const ok = await saveGuide(brandId, guide, on)
    setSaving(false)
    if (ok) {
      if (closes) setDraftState(null)
      // An open draft builds on what this editor saved last, not on what it opened.
      else setBase(guideState(brandId).n)
      setSavedAt(Date.now())
    }
    return ok
  }
  React.useEffect(() => {
    if (remote) loadGuide(brandId).catch((err: unknown) => console.error('review guide', err))
  }, [brandId])
  return {
    ...state,
    brandName: brand.name,
    draft,
    setDraft: (fn) => setDraftState((d) => (d ? fn(d) : d)),
    start: () => {
      // On the core the version is read first, so the edit knows what it builds on.
      if (state.n === null) {
        report('The review replies are still loading. Try again in a moment.')
        loadGuide(brandId).catch((err: unknown) => console.error('review guide', err))
        return
      }
      setBase(state.n)
      setDraftState(structuredClone(state.guide ?? BLANK_GUIDE))
    },
    cancel: () => setDraftState(null),
    saving,
    savedAt,
    save: (guide, on) =>
      guide
        ? send(guide, false, on === undefined ? state.n : on)
        : draft
          ? send(draft, true, base)
          : Promise.resolve(false),
    saveBasics: () => {
      if (!draft) return Promise.resolve(false)
      const { tone, pairs, email, emails } = draft
      return send({ ...(state.guide ?? BLANK_GUIDE), tone, pairs, email, emails }, true, base)
    },
  }
}

/** The version line under the section: "v2 · Ana · Saved". */
export function VersionLine({ edit }: { edit: GuideEdit }) {
  if (!edit.n) return <SavedWhisper at={edit.savedAt} />
  return (
    <div className="flex items-center gap-3 text-[12.5px] text-ink-4">
      <span className="font-mono text-[11px] text-ink-3">v{edit.n}</span>
      {edit.by && <span>{edit.by}</span>}
      <SavedWhisper at={edit.savedAt} />
    </div>
  )
}
