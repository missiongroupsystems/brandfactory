'use client'

import * as React from 'react'

import { ChevronIcon } from '@/components/icons'
import type { ReplyCase, ReviewGuide, Sentiment } from '@/data/review-guides'

import { EYEBROW, QUIET, Section } from '../kit-parts'
import { BLANK_GUIDE, newCase, SENTIMENTS, whenOf } from './guide-store'
import {
  ADD,
  Area,
  CaseFields,
  ContactsView,
  EmailsFields,
  PairsFields,
  PairsView,
  SaveBar,
  TemplateText,
  ToneView,
} from './replies-parts'
import { type GuideEdit, VersionLine } from './replies-section'

/**
 * Look B, the list: the tone and the contacts in one short block with its own Edit, then the
 * templates under three tabs (Positive, Mixed, Negative), one row each: its name, when it applies
 * and its first words. A row opens in place to read in full or edit; each edit saves on its own.
 */
export function LookB(edit: GuideEdit) {
  const guide = edit.guide ?? BLANK_GUIDE
  const [tab, setTab] = React.useState<Sentiment>('positive')
  const [open, setOpen] = React.useState<string | null>(null)
  const [editing, setEditing] = React.useState<{
    id: string
    c: ReplyCase
    on: number | null
  } | null>(null)
  const [basics, setBasics] = React.useState(false)
  const cases = guide.cases.filter((c) => c.sentiment === tab)

  /** Saves the guide with one template changed (or added, or removed with `null`). */
  async function saveCase(id: string, c: ReplyCase | null) {
    const known = guide.cases.some((x) => x.id === id)
    const next: ReviewGuide = {
      ...guide,
      cases:
        c === null
          ? guide.cases.filter((x) => x.id !== id)
          : known
            ? guide.cases.map((x) => (x.id === id ? c : x))
            : [...guide.cases, c],
    }
    if (await edit.save(next, editing?.on ?? null)) setEditing(null)
  }

  return (
    <Section label="Review replies">
      {basics && edit.draft ? (
        <div className="flex flex-col gap-6 rounded-[18px] border border-line p-5">
          <Area
            label="Tone"
            maxLength={2000}
            value={edit.draft.tone}
            rows={2}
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
            onCancel={() => {
              edit.cancel()
              setBasics(false)
            }}
            onSave={async () => {
              if (await edit.saveBasics()) setBasics(false)
            }}
          />
        </div>
      ) : (
        <div className="grid grid-cols-[1fr_auto] items-start gap-x-6 gap-y-5 rounded-[18px] bg-surface-2 p-5">
          <div className="flex min-w-0 flex-col gap-5">
            <ToneView tone={guide.tone} />
            <PairsView pairs={guide.pairs} />
            <ContactsView guide={guide} />
          </div>
          <button
            type="button"
            aria-label="Edit tone and contact"
            onClick={() => {
              edit.start()
              setBasics(true)
            }}
            className={`${QUIET} -mt-1 -mr-2`}
          >
            Edit
          </button>
        </div>
      )}

      <div className="flex flex-col gap-2">
        <div
          role="tablist"
          aria-label="Templates"
          className="flex items-center gap-5 border-b border-line"
        >
          {SENTIMENTS.map((s) => {
            const n = guide.cases.filter((c) => c.sentiment === s.value).length
            const on = tab === s.value
            return (
              <button
                key={s.value}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => {
                  setTab(s.value)
                  setOpen(null)
                  setEditing(null)
                }}
                className={`-mb-px flex h-10 items-center gap-1.5 border-b text-[13.5px] transition-colors ${on ? 'border-ink font-medium text-ink' : 'border-transparent text-ink-4 hover:text-ink'}`}
              >
                {s.label}
                <span className="text-[11.5px] font-normal text-ink-4 tabular-nums">{n}</span>
              </button>
            )
          })}
        </div>

        <ul role="tabpanel" className="flex flex-col">
          {cases.length === 0 && !editing && (
            <li className="py-6 text-[14px] text-ink-4">No {tab} template yet.</li>
          )}
          {cases.map((c) =>
            editing?.id === c.id ? (
              <li key={c.id} className="border-b border-line py-4">
                <CaseEditor
                  c={editing.c}
                  saving={edit.saving}
                  onChange={(next) => setEditing({ ...editing, c: next })}
                  onCancel={() => setEditing(null)}
                  onSave={() => void saveCase(c.id, editing.c)}
                  onRemove={() => void saveCase(c.id, null)}
                />
              </li>
            ) : (
              <li key={c.id} className="border-b border-line">
                <button
                  type="button"
                  aria-expanded={open === c.id}
                  onClick={() => setOpen(open === c.id ? null : c.id)}
                  className="group flex w-full items-center gap-4 py-3.5 text-left"
                >
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="flex items-baseline gap-2">
                      <span className="truncate text-[14.5px] font-medium text-ink">{c.label}</span>
                      {whenOf(c) && (
                        <span className="shrink-0 text-[12.5px] text-ink-4">{whenOf(c)}</span>
                      )}
                    </span>
                    {open !== c.id && (
                      <span className="truncate text-[13.5px] text-ink-4">{c.text}</span>
                    )}
                  </span>
                  <ChevronIcon open={open === c.id} size={9} />
                </button>
                {open === c.id && (
                  <div className="flex flex-col gap-3 pb-4">
                    <TemplateText text={c.text} />
                    <button
                      type="button"
                      onClick={() => setEditing({ id: c.id, c, on: edit.n })}
                      className={`${QUIET} -ml-3 self-start`}
                    >
                      Edit
                    </button>
                  </div>
                )}
              </li>
            ),
          )}
          {editing && !guide.cases.some((c) => c.id === editing.id) && (
            <li className="border-b border-line py-4">
              <CaseEditor
                c={editing.c}
                saving={edit.saving}
                onChange={(next) => setEditing({ ...editing, c: next })}
                onCancel={() => setEditing(null)}
                onSave={() => void saveCase(editing.id, editing.c)}
              />
            </li>
          )}
        </ul>
        {!editing && (
          <button
            type="button"
            className={`${ADD} -ml-3`}
            onClick={() => {
              const c = newCase(guide, tab)
              setEditing({ id: c.id, c, on: edit.n })
            }}
          >
            + Add a {tab} template
          </button>
        )}
      </div>
      <VersionLine edit={edit} />
    </Section>
  )
}

function CaseEditor({
  c,
  saving,
  onChange,
  onSave,
  onCancel,
  onRemove,
}: {
  c: ReplyCase
  saving: boolean
  onChange: (c: ReplyCase) => void
  onSave: () => void
  onCancel: () => void
  onRemove?: () => void
}) {
  return (
    <div className="flex flex-col gap-3">
      <CaseFields c={c} onChange={onChange} />
      <div className="flex items-center">
        {onRemove && (
          <button
            type="button"
            onClick={onRemove}
            className="h-8 rounded-full px-0 text-[13px] text-ink-4 transition-colors hover:text-fail-ink"
          >
            Delete template
          </button>
        )}
        <div className="ml-auto">
          <SaveBar saving={saving} onSave={onSave} onCancel={onCancel} />
        </div>
      </div>
    </div>
  )
}
