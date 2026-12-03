'use client'

import * as React from 'react'

import { CloseIcon } from '@/components/icons'
import type { OutletEmail, ReplyCase, ReviewGuide } from '@/data/review-guides'

import { EYEBROW } from '../kit-parts'
import { emailOk, SENTIMENTS, whenOf } from './guide-store'

/**
 * The pieces of "Review replies": a template's words with its placeholders marked, the fields,
 * and the reading of a guide at rest.
 */

// ── Reading ──────────────────────────────────────────────────────────────────────────────────

const PLACEHOLDER = /(\[[^[\]\n]{1,120}\]|\{[^{}\n]{1,60}\})/g

/** A template's words; each placeholder ("[dish names]", "{Name}") a quiet chip. Paragraphs stay. */
export function TemplateText({ text, className = '' }: { text: string; className?: string }) {
  const parts = text.split(PLACEHOLDER)
  return (
    <p className={`text-[16px] leading-[1.6] whitespace-pre-line text-ink ${className}`}>
      {parts.map((p, i) =>
        i % 2 === 1 ? (
          <span
            key={i}
            className="rounded-[6px] bg-surface px-1 py-px text-[0.9em] text-ink-3 [box-decoration-break:clone]"
          >
            {p}
          </span>
        ) : (
          <React.Fragment key={i}>{p}</React.Fragment>
        ),
      )}
    </p>
  )
}

/** What the insert chips offer when a guide holds no placeholders of its own. */
const USUAL_PLACEHOLDERS = ['[Name]', '[relevant outlet email]', '[specific issue]', '[dish names]']

/**
 * The placeholders a new template can insert with one press: the guide's own, the reviewer's
 * name first, then the most used, at most `max`.
 */
export function knownPlaceholders(cases: ReplyCase[], max = 5): string[] {
  const count = new Map<string, number>()
  for (const c of cases) {
    for (const p of c.text.match(PLACEHOLDER) ?? []) {
      // A placeholder written as a whole instruction is not one to insert.
      if (p.length > 28) continue
      count.set(p, (count.get(p) ?? 0) + 1)
    }
  }
  const named = (p: string) => /^[[{]name[\]}]$/i.test(p)
  const ranked = [...count.entries()]
    .sort((a, b) => Number(named(b[0])) - Number(named(a[0])) || b[1] - a[1])
    .map(([p]) => p)
  return (ranked.length > 0 ? ranked : USUAL_PLACEHOLDERS).slice(0, max)
}

/** True for a template whose name or words hold the search, in any case. */
export function matches(c: ReplyCase, query: string): boolean {
  const q = query.trim().toLowerCase()
  if (!q) return true
  return c.label.toLowerCase().includes(q) || c.text.toLowerCase().includes(q)
}

/** A template's words on one line, for its row in the list. */
export const previewOf = (c: ReplyCase) => c.text.replace(/\s+/g, ' ').trim()

export function ToneView({ tone }: { tone: string }) {
  if (!tone) return null
  return (
    <p className="whitespace-pre-line text-[17px] leading-[1.55] text-ink max-md:text-[16px]">
      {tone}
    </p>
  )
}

export function PairsView({ pairs }: { pairs: ReviewGuide['pairs'] }) {
  if (pairs.length === 0) return null
  return (
    <div className="grid grid-cols-2 gap-x-6">
      <span className={`${EYEBROW} pb-2`}>Adopt</span>
      <span className={`${EYEBROW} pb-2`}>Avoid</span>
      {pairs.map((p, i) => (
        <React.Fragment key={i}>
          <span className="border-t border-line py-2.5 text-[14.5px]">{p.adopt}</span>
          <span className="border-t border-line py-2.5 text-[14.5px] text-ink-4">{p.avoid}</span>
        </React.Fragment>
      ))}
    </div>
  )
}

/** The contact emails: the default, then one per outlet. */
export function ContactsView({ guide }: { guide: ReviewGuide }) {
  const rows = [
    ...(guide.email ? [{ label: 'Default', email: guide.email }] : []),
    ...guide.emails.map((e) => ({ label: e.label || 'Outlet', email: e.email })),
  ]
  if (rows.length === 0) return <p className="text-[14px] text-ink-4">No contact email.</p>
  return (
    <dl className="grid grid-cols-[minmax(120px,auto)_1fr] gap-x-6">
      {rows.map((r, i) => (
        <React.Fragment key={i}>
          <dt className="border-t border-line py-2.5 text-[14px] text-ink-3">{r.label}</dt>
          <dd className="truncate border-t border-line py-2.5 text-[14.5px]">{r.email}</dd>
        </React.Fragment>
      ))}
    </dl>
  )
}

/** The templates of each sentiment, in the guide's order; a sentiment with none is left out. */
export function bySentiment(cases: ReplyCase[]) {
  return SENTIMENTS.map((s) => ({
    ...s,
    cases: cases.filter((c) => c.sentiment === s.value),
  })).filter((g) => g.cases.length > 0)
}

/** One template at rest: its name, when it applies, its words. */
export function CaseView({ c }: { c: ReplyCase }) {
  const when = whenOf(c)
  return (
    <div className="flex flex-col gap-4">
      {when && <p className="-mt-2 text-[13px] text-ink-4">{when}</p>}
      <TemplateText text={c.text} />
    </div>
  )
}

// ── Fields ───────────────────────────────────────────────────────────────────────────────────

const FIELD =
  'rounded-[12px] border border-line bg-page px-3.5 py-2.5 text-[14.5px] text-ink outline-none transition-colors placeholder:text-ink-5 focus:border-line-strong'

export function Field({
  label,
  value,
  onChange,
  placeholder,
  invalid = false,
  maxLength = 200,
  className = '',
}: {
  label: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
  invalid?: boolean
  /** The pack's size for the field. */
  maxLength?: number
  className?: string
}) {
  return (
    <input
      aria-label={label}
      maxLength={maxLength}
      aria-invalid={invalid || undefined}
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      className={`${FIELD} ${invalid ? 'border-fail' : ''} ${className || 'min-w-0 flex-1'}`}
    />
  )
}

export function Area({
  label,
  value,
  onChange,
  placeholder,
  rows = 3,
  maxLength,
  className = '',
}: {
  label: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
  rows?: number
  maxLength?: number
  className?: string
}) {
  return (
    <textarea
      aria-label={label}
      value={value}
      rows={rows}
      maxLength={maxLength}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      className={`${FIELD} field-sizing-content w-full resize-none leading-[1.55] ${className}`}
    />
  )
}

/** A pair is one line: a line break typed or pasted becomes a space. */
const oneLine = (v: string) => v.replace(/\s*\n\s*/g, ' ')

/** A small round × that removes one row. */
function RemoveButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="flex size-8 shrink-0 items-center justify-center rounded-full text-ink-4 transition-colors hover:bg-surface hover:text-ink"
    >
      <CloseIcon size={10} />
    </button>
  )
}

export const ADD =
  'flex h-8 items-center gap-1.5 self-start rounded-full px-3 text-[12.5px] text-ink-3 transition-colors hover:bg-surface hover:text-ink'

/** The adopt and avoid pairs, two fields a row. */
export function PairsFields({
  pairs,
  onChange,
}: {
  pairs: ReviewGuide['pairs']
  onChange: (p: ReviewGuide['pairs']) => void
}) {
  const at = (i: number, next: Partial<ReviewGuide['pairs'][number]>) =>
    onChange(pairs.map((p, j) => (j === i ? { ...p, ...next } : p)))
  return (
    <div className="flex flex-col gap-2">
      {pairs.map((p, i) => (
        <div key={i} className="flex items-center gap-2 max-sm:mb-2 max-sm:flex-wrap">
          {/* Each grows to its words: a pair is often a short phrase, sometimes a sentence. */}
          <Area
            label={`Adopt ${i + 1}`}
            value={p.adopt}
            rows={1}
            maxLength={200}
            placeholder="Adopt"
            onChange={(v) => at(i, { adopt: oneLine(v) })}
            className="min-w-0 flex-1 self-stretch max-sm:flex-none"
          />
          <Area
            label={`Avoid ${i + 1}`}
            value={p.avoid}
            rows={1}
            maxLength={200}
            placeholder="Avoid"
            onChange={(v) => at(i, { avoid: oneLine(v) })}
            className="min-w-0 flex-1 self-stretch"
          />
          <RemoveButton
            label={`Remove pair ${i + 1}`}
            onClick={() => onChange(pairs.filter((_, j) => j !== i))}
          />
        </div>
      ))}
      <button
        type="button"
        className={`${ADD} -ml-3`}
        onClick={() => onChange([...pairs, { adopt: '', avoid: '' }])}
      >
        + Add a pair
      </button>
    </div>
  )
}

/** The default email and one per outlet. */
export function EmailsFields({
  email,
  emails,
  onChange,
}: {
  email: string
  emails: OutletEmail[]
  onChange: (next: { email?: string; emails?: OutletEmail[] }) => void
}) {
  const at = (i: number, next: Partial<OutletEmail>) =>
    onChange({ emails: emails.map((e, j) => (j === i ? { ...e, ...next } : e)) })
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2 max-sm:mb-2 max-sm:flex-wrap">
        <span className="w-[34%] shrink-0 px-3.5 max-sm:w-full max-sm:px-0 text-[14px] text-ink-3">
          Default
        </span>
        <Field
          label="Default email"
          value={email}
          placeholder="hello@brand.sg"
          invalid={!emailOk(email)}
          onChange={(v) => onChange({ email: v })}
        />
        <span className="size-8 shrink-0" />
      </div>
      {emails.map((e, i) => (
        <div key={i} className="flex items-center gap-2 max-sm:mb-2 max-sm:flex-wrap">
          <Field
            label={`Outlet ${i + 1}`}
            value={e.label}
            placeholder="Outlet"
            maxLength={80}
            onChange={(v) => at(i, { label: v })}
            className="w-[34%] shrink-0 max-sm:w-full"
          />
          <Field
            label={`Outlet ${i + 1} email`}
            value={e.email}
            placeholder="outlet@brand.sg"
            invalid={!emailOk(e.email)}
            onChange={(v) => at(i, { email: v })}
          />
          <RemoveButton
            label={`Remove outlet ${i + 1}`}
            onClick={() => onChange({ emails: emails.filter((_, j) => j !== i) })}
          />
        </div>
      ))}
      <button
        type="button"
        className={`${ADD} -ml-3`}
        onClick={() => onChange({ emails: [...emails, { label: '', email: '', location: null }] })}
      >
        + Add an outlet
      </button>
    </div>
  )
}

/** Save and Cancel, at the end of an edit. */
export function SaveBar({
  saving,
  onSave,
  onCancel,
  label = 'Save',
}: {
  saving: boolean
  onSave: () => void
  onCancel: () => void
  label?: string
}) {
  return (
    <div className="flex items-center justify-end gap-1">
      <button
        type="button"
        onClick={onCancel}
        className="h-8 rounded-full px-3 text-[13px] text-ink-3 transition-colors hover:text-ink"
      >
        Cancel
      </button>
      <button
        type="button"
        disabled={saving}
        onClick={onSave}
        className="bb-press h-8 rounded-full bg-ink px-3.5 text-[13px] font-medium text-page disabled:opacity-40"
      >
        {saving ? 'Saving…' : label}
      </button>
    </div>
  )
}
