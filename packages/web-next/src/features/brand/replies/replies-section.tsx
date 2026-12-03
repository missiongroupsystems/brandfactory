'use client'

import * as React from 'react'

import type { ReplyCase, ReviewGuide } from '@/data/review-guides'
import { useBrand } from '@/features/schedule/posts-store'
import { remote, report } from '@/lib/remote'

import { EYEBROW, QUIET, SavedWhisper, Section } from '../kit-parts'
import {
  BLANK_GUIDE,
  guideState,
  loadGuide,
  newCase,
  saveGuide,
  SENTIMENTS,
  useGuide,
  type GuideState,
} from './guide-store'
import {
  ADD,
  Area,
  bySentiment,
  CaseFields,
  CaseView,
  ContactsView,
  EmailsFields,
  PairsFields,
  PairsView,
  SaveBar,
  ToneView,
} from './replies-parts'

/** What the right column shows: 'basics' (the tone and contact), or one template by id. */
type Item = string

/**
 * "Review replies": the brand's own guide for its replies to Google reviews (its tone, the ways to
 * adopt and to avoid, the contact emails and one template per kind of review), which the AI drafts
 * on the Reviews page follow. An index: the templates' names on the left, under their sentiment,
 * as a book's contents; the one picked on the right, in full, with Edit in place. "Tone and
 * contact" leads the list.
 */
export function RepliesSection() {
  const { brand } = useBrand()
  const edit = useGuideEdit(brand.id)
  const guide = edit.guide ?? BLANK_GUIDE
  const [picked, setPick] = React.useState<Item>('basics')
  const [draftCase, setDraftCase] = React.useState<ReplyCase | null>(null)
  // The version the template edit opened on: its save builds on that one.
  const [caseOn, setCaseOn] = React.useState<number | null>(null)
  const editCase = (c: ReplyCase) => {
    setCaseOn(edit.n)
    setDraftCase(c)
  }
  const found = guide.cases.find((c) => c.id === picked)
  // A template that is gone (deleted elsewhere, or by a save) shows the tone and contact again.
  const pick = found || draftCase ? picked : 'basics'
  const fresh = draftCase && !guide.cases.some((c) => c.id === draftCase.id)

  // A move in the index keeps an open edit of the tone and contact: it waits under its item.
  function choose(p: Item) {
    setPick(p)
    setDraftCase(null)
  }

  async function saveCase(c: ReplyCase | null, id: string) {
    // A template with no name and no words would be dropped by the save: say so, keep it open.
    if (c && !c.label.trim() && !c.text.trim()) {
      report('A template needs a name and its words.')
      return
    }
    const next: ReviewGuide = {
      ...guide,
      cases:
        c === null
          ? guide.cases.filter((x) => x.id !== id)
          : guide.cases.some((x) => x.id === id)
            ? guide.cases.map((x) => (x.id === id ? c : x))
            : [...guide.cases, c],
    }
    if (await edit.save(next, caseOn)) {
      setDraftCase(null)
      setPick(c === null ? 'basics' : id)
    }
  }

  function addNew() {
    const c = newCase(guide, 'positive')
    setPick(c.id)
    editCase(c)
  }

  const item = (on: boolean) =>
    `w-full rounded-[10px] px-3 py-1.5 text-left text-[13.5px] leading-snug transition-colors ${on ? 'bg-surface font-medium text-ink' : 'text-ink-3 hover:bg-surface-2 hover:text-ink'}`

  return (
    <Section label="Review replies">
      <div className="grid grid-cols-[220px_1fr] items-start gap-8 max-md:grid-cols-1 max-md:gap-6">
        {/* A phone has no room for the index beside the item: one picker above it instead. */}
        <div className="flex items-center gap-2 md:hidden">
          <select
            aria-label="Pick a template"
            value={pick}
            onChange={(e) => choose(e.target.value)}
            className="h-[44px] min-w-0 flex-1 rounded-[12px] border border-line bg-page px-3 text-[15px] text-ink outline-none"
          >
            <option value="basics">Tone and contact</option>
            {bySentiment(guide.cases).map((g) => (
              <optgroup key={g.value} label={g.label}>
                {g.cases.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </optgroup>
            ))}
            {draftCase && fresh && <option value={draftCase.id}>New template</option>}
          </select>
          <button
            type="button"
            onClick={addNew}
            className="h-[44px] shrink-0 rounded-full px-3 text-[14px] text-ink-2 transition-colors hover:text-ink"
          >
            + New
          </button>
        </div>
        <nav
          aria-label="Templates"
          className="flex flex-col gap-4 max-md:hidden md:sticky md:top-[calc(var(--header)+24px)]"
        >
          <button
            type="button"
            aria-current={pick === 'basics' || undefined}
            onClick={() => choose('basics')}
            className={item(pick === 'basics')}
          >
            Tone and contact
          </button>
          {bySentiment(guide.cases).map((g) => (
            <div key={g.value} className="flex flex-col gap-0.5">
              <h3 className={`${EYEBROW} px-3 pb-1`}>{g.label}</h3>
              {g.cases.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  title={c.label}
                  aria-current={pick === c.id || undefined}
                  onClick={() => choose(c.id)}
                  className={item(pick === c.id)}
                >
                  {c.label}
                </button>
              ))}
            </div>
          ))}
          <button type="button" className={`${ADD} ml-0`} onClick={addNew}>
            + New template
          </button>
        </nav>

        <div className="flex min-w-0 flex-col gap-6">
          {pick === 'basics' ? (
            edit.draft ? (
              <div className="flex flex-col gap-6">
                <Area
                  label="Tone"
                  maxLength={2000}
                  value={edit.draft.tone}
                  rows={3}
                  placeholder="How the replies sound"
                  onChange={(v) => edit.setDraft((g) => ({ ...g, tone: v }))}
                />
                <div className="flex flex-col gap-3">
                  <h3 className={EYEBROW}>Adopt and avoid</h3>
                  <PairsFields
                    pairs={edit.draft.pairs}
                    onChange={(pairs) => edit.setDraft((g) => ({ ...g, pairs }))}
                  />
                </div>
                <div className="flex flex-col gap-3">
                  <h3 className={EYEBROW}>Contact</h3>
                  <EmailsFields
                    email={edit.draft.email}
                    emails={edit.draft.emails}
                    onChange={(n) => edit.setDraft((g) => ({ ...g, ...n }))}
                  />
                </div>
                <SaveBar
                  saving={edit.saving}
                  onSave={() => void edit.saveBasics()}
                  onCancel={edit.cancel}
                />
              </div>
            ) : (
              <div className="flex flex-col gap-6">
                <Head title="Tone and contact" onEdit={edit.start} />
                {guide.cases.length === 0 && (
                  <p className="text-[15px] text-ink-4">
                    No templates yet. AI drafts of review replies follow the voice.
                  </p>
                )}
                <ToneView tone={guide.tone} />
                <PairsView pairs={guide.pairs} />
                <div className="flex flex-col gap-3">
                  <h3 className={EYEBROW}>Contact</h3>
                  <ContactsView guide={guide} />
                </div>
              </div>
            )
          ) : draftCase ? (
            <div className="flex flex-col gap-4">
              <CaseFields c={draftCase} sentiment onChange={setDraftCase} />
              <div className="flex items-center">
                {!fresh && (
                  <button
                    type="button"
                    onClick={() => void saveCase(null, draftCase.id)}
                    className="h-8 text-[13px] text-ink-4 transition-colors hover:text-fail-ink"
                  >
                    Delete template
                  </button>
                )}
                <div className="ml-auto">
                  <SaveBar
                    saving={edit.saving}
                    onSave={() => void saveCase(draftCase, draftCase.id)}
                    onCancel={() => {
                      setDraftCase(null)
                      if (fresh) setPick('basics')
                    }}
                  />
                </div>
              </div>
            </div>
          ) : found ? (
            <div key={found.id} className="bb-rise flex flex-col gap-4">
              <Head
                title={SENTIMENTS.find((s) => s.value === found.sentiment)!.label}
                eyebrow
                onEdit={() => editCase(found)}
              />
              <CaseView c={found} />
            </div>
          ) : null}
          <VersionLine edit={edit} />
        </div>
      </div>
    </Section>
  )
}

function Head({
  title,
  eyebrow = false,
  onEdit,
}: {
  title: string
  eyebrow?: boolean
  onEdit: () => void
}) {
  return (
    <div className="-my-1.5 flex h-8 items-center justify-between">
      <h3 className={eyebrow ? EYEBROW : 'text-[14.5px] font-medium'}>{title}</h3>
      <button type="button" onClick={onEdit} className={`${QUIET} -mr-3`}>
        Edit
      </button>
    </div>
  )
}

interface GuideEdit extends GuideState {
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
function VersionLine({ edit }: { edit: GuideEdit }) {
  if (!edit.n) return <SavedWhisper at={edit.savedAt} />
  return (
    <div className="flex items-center gap-3 text-[12.5px] text-ink-4">
      <span className="font-mono text-[11px] text-ink-3">v{edit.n}</span>
      {edit.by && <span>{edit.by}</span>}
      <SavedWhisper at={edit.savedAt} />
    </div>
  )
}
