'use client'

import * as React from 'react'

import { EYEBROW, QUIET, Section } from '../kit-parts'
import { newCase, SENTIMENTS } from './guide-store'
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
  RemoveButton,
  SaveBar,
  ToneView,
} from './replies-parts'
import { type GuideEdit, VersionLine } from './replies-section'

/**
 * Look A, the page: the guide reads as the rest of the Brand page does, a document. The tone, the
 * ways to adopt and to avoid, the contact emails, then every template under its sentiment. Edit
 * turns the whole section into its fields, in place; Save makes a new version.
 */
export function LookA(edit: GuideEdit) {
  const { guide, draft } = edit
  return (
    <Section
      label="Review replies"
      action={
        !draft && (
          <button
            type="button"
            aria-label="Edit review replies"
            onClick={edit.start}
            className={`${QUIET} -mr-3`}
          >
            Edit
          </button>
        )
      }
    >
      {draft ? (
        <Editing edit={edit} />
      ) : !guide ? (
        <p className="text-[15px] text-ink-4">
          No templates yet. AI drafts of review replies follow the voice.
        </p>
      ) : (
        <div className="bb-rise flex flex-col gap-9">
          {(guide.tone || guide.pairs.length > 0) && (
            <div className="flex flex-col gap-6">
              <ToneView tone={guide.tone} />
              <PairsView pairs={guide.pairs} />
            </div>
          )}
          <div className="flex flex-col gap-3">
            <h3 className={EYEBROW}>Contact</h3>
            <ContactsView guide={guide} />
          </div>
          {guide.cases.length === 0 && (
            <p className="text-[15px] text-ink-4">
              No templates yet. AI drafts of review replies follow the voice.
            </p>
          )}
          {bySentiment(guide.cases).map((g) => (
            <div key={g.value} className="flex flex-col gap-3">
              <h3 className={EYEBROW}>
                {g.label} <span className="text-ink-5">· {g.cases.length}</span>
              </h3>
              <ol className="flex flex-col">
                {g.cases.map((c) => (
                  <li key={c.id} className="border-t border-line py-4">
                    <CaseView c={c} />
                  </li>
                ))}
              </ol>
            </div>
          ))}
          <VersionLine edit={edit} />
        </div>
      )}
    </Section>
  )
}

function Editing({ edit }: { edit: GuideEdit }) {
  const draft = edit.draft!
  const set = edit.setDraft
  return (
    <div className="flex flex-col gap-9">
      <div className="flex flex-col gap-3">
        <h3 className={EYEBROW}>Tone</h3>
        <Area
          label="Tone"
          maxLength={2000}
          value={draft.tone}
          rows={2}
          placeholder="How the replies sound, in a sentence or two"
          onChange={(v) => set((g) => ({ ...g, tone: v }))}
        />
      </div>
      <div className="flex flex-col gap-3">
        <h3 className={EYEBROW}>Adopt and avoid</h3>
        <PairsFields pairs={draft.pairs} onChange={(pairs) => set((g) => ({ ...g, pairs }))} />
      </div>
      <div className="flex flex-col gap-3">
        <h3 className={EYEBROW}>Contact</h3>
        <EmailsFields
          email={draft.email}
          emails={draft.emails}
          onChange={(n) => set((g) => ({ ...g, ...n }))}
        />
      </div>
      {SENTIMENTS.map((s) => {
        const cases = draft.cases.filter((c) => c.sentiment === s.value)
        return (
          <div key={s.value} className="flex flex-col gap-3">
            <h3 className={EYEBROW}>{s.label}</h3>
            {cases.map((c) => (
              <div key={c.id} className="flex items-start gap-2 border-t border-line pt-4">
                <div className="min-w-0 flex-1">
                  <CaseFields
                    c={c}
                    onChange={(next) =>
                      set((g) => ({ ...g, cases: g.cases.map((x) => (x.id === c.id ? next : x)) }))
                    }
                  />
                </div>
                <RemoveButton
                  label={`Remove ${c.label || 'template'}`}
                  onClick={() =>
                    set((g) => ({ ...g, cases: g.cases.filter((x) => x.id !== c.id) }))
                  }
                />
              </div>
            ))}
            <button
              type="button"
              className={`${ADD} -ml-3`}
              onClick={() => set((g) => ({ ...g, cases: [...g.cases, newCase(g, s.value)] }))}
            >
              + Add a {s.label.toLowerCase()} template
            </button>
          </div>
        )
      })}
      <div className="sticky bottom-0 -mx-4 border-t border-line bg-page/95 px-4 py-3 backdrop-blur">
        <SaveBar saving={edit.saving} onSave={() => void edit.save()} onCancel={edit.cancel} />
      </div>
    </div>
  )
}
