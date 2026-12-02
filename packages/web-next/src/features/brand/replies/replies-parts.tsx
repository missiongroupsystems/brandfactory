'use client'

import * as React from 'react'

import { CloseIcon } from '@/components/icons'
import type { OutletEmail, ReplyCase, ReviewGuide, Sentiment } from '@/data/review-guides'

import { EYEBROW } from '../kit-parts'
import { emailOk, MAX_TEMPLATE, SENTIMENTS, whenOf } from './guide-store'

/**
 * The pieces the three looks of "Review replies" share: a template's words with its placeholders
 * marked, the fields, and the reading of a guide at rest.
 */

// ── The look ─────────────────────────────────────────────────────────────────────────────────

export type Look = 'a' | 'b' | 'c'
export const DEFAULT_LOOK: Look = 'a'

function lookOf(search: string): Look {
  const v = new URLSearchParams(search).get('look')
  return v === 'a' || v === 'b' || v === 'c' ? v : DEFAULT_LOOK
}

/** The look the address asks for (`?look=a|b|c`). Read in the browser: the page needs no Suspense. */
export function useLook(): Look {
  return React.useSyncExternalStore(
    (l) => {
      window.addEventListener('popstate', l)
      return () => window.removeEventListener('popstate', l)
    },
    () => lookOf(window.location.search),
    () => DEFAULT_LOOK,
  )
}

// ── Reading ──────────────────────────────────────────────────────────────────────────────────

const PLACEHOLDER = /(\[[^[\]\n]{1,120}\]|\{[^{}\n]{1,60}\})/g

/** A template's words; each placeholder ("[dish names]", "{Name}") in a quiet tint. */
export function TemplateText({ text, className = '' }: { text: string; className?: string }) {
  const parts = text.split(PLACEHOLDER)
  return (
    <p className={`whitespace-pre-line text-[15px] leading-[1.6] text-ink-2 ${className}`}>
      {parts.map((p, i) =>
        i % 2 === 1 ? (
          <span key={i} className="rounded-[4px] bg-surface px-[3px] text-ink-3">
            {p}
          </span>
        ) : (
          <React.Fragment key={i}>{p}</React.Fragment>
        ),
      )}
    </p>
  )
}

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

export const sentimentLabel = (s: Sentiment) => SENTIMENTS.find((x) => x.value === s)!.label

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
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <h4 className="text-[14.5px] font-medium text-ink">{c.label}</h4>
        {when && <span className="text-[12.5px] text-ink-4">{when}</span>}
      </div>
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

/** A small round × that removes one row. */
export function RemoveButton({ label, onClick }: { label: string; onClick: () => void }) {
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
        <div key={i} className="flex items-center gap-2">
          <Field
            label={`Adopt ${i + 1}`}
            value={p.adopt}
            placeholder="Adopt"
            onChange={(v) => at(i, { adopt: v })}
          />
          <Field
            label={`Avoid ${i + 1}`}
            value={p.avoid}
            placeholder="Avoid"
            onChange={(v) => at(i, { avoid: v })}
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
      <div className="flex items-center gap-2">
        <span className="w-[34%] shrink-0 px-3.5 text-[14px] text-ink-3">Default</span>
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
        <div key={i} className="flex items-center gap-2">
          <Field
            label={`Outlet ${i + 1}`}
            value={e.label}
            placeholder="Outlet"
            maxLength={80}
            onChange={(v) => at(i, { label: v })}
            className="w-[34%] shrink-0"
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

/** Stars as a short list, for a template a rating with no words takes. */
function StarsSelect({
  label,
  value,
  onChange,
}: {
  label: string
  value: number
  onChange: (n: number) => void
}) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="h-8 rounded-full bg-surface px-2.5 text-[12.5px] text-ink-2 outline-none"
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <option key={n} value={n}>
          {n}★
        </option>
      ))}
    </select>
  )
}

/** One template's fields: its name, when it applies, its words, and the no-words rule. */
export function CaseFields({
  c,
  onChange,
  sentiment = false,
}: {
  c: ReplyCase
  onChange: (c: ReplyCase) => void
  /** Offer the sentiment too (a look that does not group by it). */
  sentiment?: boolean
}) {
  const set = (next: Partial<ReplyCase>) => {
    const after = { ...c, ...next }
    const madeHint = whenOf({ ...c, when: '' })
    // The hint the rule wrote for itself follows the rule; the team's own words stay.
    if (('noText' in next || 'minStars' in next || 'maxStars' in next) && c.when === madeHint) {
      after.when = whenOf({ ...after, when: '' })
    }
    onChange(after)
  }
  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        <Field
          label="Template name"
          maxLength={120}
          value={c.label}
          placeholder="Name, e.g. Compliments on food"
          onChange={(v) => set({ label: v })}
        />
        {sentiment && (
          <select
            aria-label="Sentiment"
            value={c.sentiment}
            onChange={(e) => set({ sentiment: e.target.value as Sentiment })}
            className="h-[42px] shrink-0 rounded-[12px] border border-line bg-page px-3 text-[14px] text-ink-2 outline-none"
          >
            {SENTIMENTS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        )}
      </div>
      <Area
        label="Template"
        maxLength={MAX_TEMPLATE}
        value={c.text}
        rows={3}
        placeholder="Thank you, [Name]! …"
        onChange={(v) => set({ text: v })}
      />
      <Field
        label="Applies when"
        value={c.when}
        placeholder="Applies when (optional)"
        onChange={(v) => set({ when: v })}
      />
      <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-ink-3">
        <label className="flex h-8 items-center gap-2 pr-1">
          <input
            type="checkbox"
            checked={c.noText}
            onChange={(e) => set({ noText: e.target.checked })}
            className="size-3.5 accent-[var(--ink)]"
          />
          For a rating with no words
        </label>
        {c.noText && (
          <>
            <StarsSelect
              label="From stars"
              value={c.minStars}
              onChange={(n) => set({ minStars: n })}
            />
            <span>to</span>
            <StarsSelect
              label="To stars"
              value={c.maxStars}
              onChange={(n) => set({ maxStars: n })}
            />
            <span className="text-ink-4">· the name and the email filled in</span>
          </>
        )}
      </div>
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
