'use client'

import * as React from 'react'

import type { ReplyCase, ReviewGuide } from '@/data/review-guides'

import { EYEBROW, QUIET, Section } from '../kit-parts'
import { BLANK_GUIDE, newCase, SENTIMENTS } from './guide-store'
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
import { type GuideEdit, VersionLine } from './replies-section'

/** What the right column shows: the tone and contact, or one template by id. */
type Pick = 'basics' | string

/**
 * Look C, an index: the templates' names on the left, under their sentiment, as a book's contents;
 * the one picked on the right, in full, with Edit in place. "Tone and contact" leads the list.
 */
export function LookC(edit: GuideEdit) {
  const guide = edit.guide ?? BLANK_GUIDE
  const [pick, setPick] = React.useState<Pick>('basics')
  const [draftCase, setDraftCase] = React.useState<ReplyCase | null>(null)
  // The version the template edit opened on: its save builds on that one.
  const [caseOn, setCaseOn] = React.useState<number | null>(null)
  const editCase = (c: ReplyCase) => {
    setCaseOn(edit.n)
    setDraftCase(c)
  }
  const picked = guide.cases.find((c) => c.id === pick)
  const fresh = draftCase && !guide.cases.some((c) => c.id === draftCase.id)

  // A move in the index keeps an open edit of the tone and contact: it waits under its item.
  function choose(p: Pick) {
    setPick(p)
    setDraftCase(null)
  }

  async function saveCase(c: ReplyCase | null, id: string) {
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

  const item = (on: boolean) =>
    `w-full rounded-[10px] px-3 py-1.5 text-left text-[13.5px] leading-snug transition-colors ${on ? 'bg-surface font-medium text-ink' : 'text-ink-3 hover:bg-surface-2 hover:text-ink'}`

  return (
    <Section label="Review replies">
      <div className="grid grid-cols-[220px_1fr] items-start gap-8 max-md:grid-cols-1">
        <nav
          aria-label="Templates"
          className="flex flex-col gap-4 md:sticky md:top-[calc(var(--header)+24px)]"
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
          <button
            type="button"
            className={`${ADD} ml-0`}
            onClick={() => {
              const c = newCase(guide, 'positive')
              setPick(c.id)
              editCase(c)
            }}
          >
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
          ) : picked ? (
            <div key={picked.id} className="bb-rise flex flex-col gap-4">
              <Head
                title={SENTIMENTS.find((s) => s.value === picked.sentiment)!.label}
                eyebrow
                onEdit={() => editCase(picked)}
              />
              <CaseView c={picked} />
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
