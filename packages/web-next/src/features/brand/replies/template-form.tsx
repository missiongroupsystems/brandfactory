'use client'

import * as React from 'react'

import { ChevronIcon } from '@/components/icons'
import type { ReplyCase, Sentiment } from '@/data/review-guides'

import { Dropdown } from './dropdown'
import { MAX_TEMPLATE, SENTIMENTS, whenOf } from './guide-store'
import { TemplateText } from './replies-parts'

const STARS = [1, 2, 3, 4, 5].map((n) => ({ value: n, label: `${n} ★` }))

const INPUT =
  'w-full rounded-[12px] border bg-page px-3.5 text-[15px] text-ink outline-none transition-colors placeholder:text-ink-5 focus:border-line-strong'

const LABEL = 'text-[13px] font-medium text-ink-2'

/** Why a template cannot be saved, field by field, in plain words. */
export function templateErrors(c: ReplyCase): { name?: string; text?: string } {
  return {
    ...(c.label.trim() ? {} : { name: 'Give the template a name.' }),
    ...(c.text.trim() ? {} : { text: 'Write the words of the reply.' }),
  }
}

/**
 * One template's form, for a new one and for an edit: its name and sentiment, its words with
 * one-press placeholders and a live preview, and (behind "More options") when it applies and the
 * rule for a rating with no words. Save checks the name and the words first and says what is
 * missing under the field.
 */
export function TemplateForm({
  c,
  fresh,
  placeholders,
  saving,
  onChange,
  onSave,
  onCancel,
  onDelete,
}: {
  c: ReplyCase
  /** A new template, not yet saved: the form says so and has no Delete. */
  fresh: boolean
  /** The placeholders to insert with one press. */
  placeholders: string[]
  saving: boolean
  onChange: (c: ReplyCase) => void
  onSave: () => void
  onCancel: () => void
  onDelete?: () => void
}) {
  const id = React.useId()
  const name = React.useRef<HTMLInputElement>(null)
  const area = React.useRef<HTMLTextAreaElement>(null)
  const [tried, setTried] = React.useState(false)
  const [more, setMore] = React.useState(Boolean(c.when || c.noText))
  // Where the cursor goes once an inserted placeholder is in the words.
  const caret = React.useRef<number | null>(null)
  const errors = tried ? templateErrors(c) : {}

  React.useEffect(() => {
    if (fresh) name.current?.focus()
  }, [fresh])
  React.useLayoutEffect(() => {
    const at = caret.current
    if (at === null || !area.current) return
    caret.current = null
    // The focus goes back to the words without moving the page: the chip pressed is just above.
    area.current.focus({ preventScroll: true })
    area.current.setSelectionRange(at, at)
  })

  const set = (next: Partial<ReplyCase>) => {
    const after = { ...c, ...next }
    const madeHint = whenOf({ ...c, when: '' })
    // The hint the rule wrote for itself follows the rule; the team's own words stay.
    if (('noText' in next || 'minStars' in next || 'maxStars' in next) && c.when === madeHint) {
      after.when = whenOf({ ...after, when: '' })
    }
    onChange(after)
  }

  function insert(p: string) {
    const el = area.current
    const from = el ? el.selectionStart : c.text.length
    const to = el ? el.selectionEnd : c.text.length
    const text = c.text.slice(0, from) + p + c.text.slice(to)
    if (text.length > MAX_TEMPLATE) return
    caret.current = from + p.length
    set({ text })
  }

  function save(e: React.FormEvent) {
    e.preventDefault()
    setTried(true)
    const bad = templateErrors(c)
    if (bad.name) return name.current?.focus()
    if (bad.text) return area.current?.focus()
    onSave()
  }

  return (
    <form
      aria-label={fresh ? 'New template' : 'Edit template'}
      onSubmit={save}
      noValidate
      className="bb-rise flex flex-col gap-6"
    >
      <h3 className="text-[19px] leading-tight font-semibold tracking-[-0.01em] text-ink">
        {fresh ? 'New template' : 'Edit template'}
      </h3>

      <div className="flex gap-3 max-sm:flex-col">
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <label htmlFor={`${id}-name`} className={LABEL}>
            Name
          </label>
          <input
            ref={name}
            id={`${id}-name`}
            value={c.label}
            maxLength={120}
            placeholder="e.g. Birthday celebration"
            aria-invalid={errors.name ? true : undefined}
            aria-describedby={errors.name ? `${id}-name-error` : undefined}
            onChange={(e) => set({ label: e.target.value })}
            className={`${INPUT} h-[42px] ${errors.name ? 'border-fail' : 'border-line'}`}
          />
          {errors.name && (
            <p id={`${id}-name-error`} className="text-[12.5px] text-fail-ink">
              {errors.name}
            </p>
          )}
        </div>
        <div className="flex flex-col gap-1.5">
          <span className={LABEL} aria-hidden="true">
            Sentiment
          </span>
          <Dropdown
            label="Sentiment"
            value={c.sentiment}
            choices={SENTIMENTS}
            onChange={(v: Sentiment) => set({ sentiment: v })}
          />
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <div className="flex items-baseline justify-between gap-3">
          <label htmlFor={`${id}-text`} className={LABEL}>
            Template text
          </label>
          <span className="font-mono text-[11px] text-ink-4 tabular-nums">
            {c.text.length} / {MAX_TEMPLATE}
          </span>
        </div>
        <p id={`${id}-hint`} className="text-[12.5px] leading-[1.5] text-ink-4">
          Write the reply as the brand sends it. Put a placeholder where the AI fills in a detail
          from the review.
        </p>
        <div className="flex flex-wrap items-center gap-1.5 py-1">
          <span className="pr-1 text-[12.5px] text-ink-4">Insert</span>
          {placeholders.map((p) => (
            <button
              key={p}
              type="button"
              aria-label={`Insert ${p}`}
              // The textarea keeps its cursor: a press on the chip does not take the focus first.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => insert(p)}
              className="bb-press flex h-7 items-center rounded-full bg-surface px-2.5 text-[12.5px] text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink"
            >
              {p}
            </button>
          ))}
        </div>
        <textarea
          ref={area}
          id={`${id}-text`}
          value={c.text}
          rows={6}
          maxLength={MAX_TEMPLATE}
          placeholder={`Thank you, ${placeholders[0] ?? '[Name]'}! We’re so glad you enjoyed …`}
          aria-invalid={errors.text ? true : undefined}
          aria-describedby={errors.text ? `${id}-text-error ${id}-hint` : `${id}-hint`}
          onChange={(e) => set({ text: e.target.value })}
          className={`${INPUT} field-sizing-content min-h-[148px] resize-none py-3 leading-[1.6] ${errors.text ? 'border-fail' : 'border-line'}`}
        />
        {errors.text && (
          <p id={`${id}-text-error`} className="text-[12.5px] text-fail-ink">
            {errors.text}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <span className={LABEL}>Preview</span>
        <div
          aria-label="Preview"
          role="group"
          className="rounded-[14px] border border-line px-5 py-4"
        >
          {c.text.trim() ? (
            <TemplateText text={c.text} />
          ) : (
            <p className="text-[14.5px] text-ink-4">The reply shows here as you write it.</p>
          )}
        </div>
      </div>

      <div className="flex flex-col">
        <button
          type="button"
          aria-expanded={more}
          onClick={() => setMore((m) => !m)}
          className="-ml-2 flex h-8 items-center gap-2 self-start rounded-full px-2 text-[13px] text-ink-3 transition-colors hover:bg-surface hover:text-ink"
        >
          More options
          <ChevronIcon open={more} size={9} />
        </button>
        {/* No fold here: a fold clips what it holds, and the stars menus must show whole. */}
        {more && (
          <div className="bb-rise flex flex-col gap-3 pt-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor={`${id}-when`} className={LABEL}>
                Applies when
              </label>
              <input
                id={`${id}-when`}
                value={c.when}
                maxLength={200}
                placeholder="Optional, e.g. The guest mentions a birthday"
                onChange={(e) => set({ when: e.target.value })}
                className={`${INPUT} h-[42px] border-line`}
              />
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[13px] text-ink-3">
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
                  <Dropdown
                    label="From stars"
                    size="sm"
                    value={c.minStars}
                    choices={STARS}
                    onChange={(n) => set({ minStars: n })}
                  />
                  <span>to</span>
                  <Dropdown
                    label="To stars"
                    size="sm"
                    value={c.maxStars}
                    choices={STARS}
                    onChange={(n) => set({ maxStars: n })}
                  />
                </>
              )}
            </div>
            {c.noText && (
              <p className="text-[12.5px] text-ink-4">
                The reply goes out with only the name and the email filled in.
              </p>
            )}
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 border-t border-line pt-4">
        {onDelete && !fresh && (
          <button
            type="button"
            onClick={onDelete}
            className="-ml-2 h-9 rounded-full px-2 text-[13px] text-ink-4 transition-colors hover:text-fail-ink"
          >
            Delete template
          </button>
        )}
        <div className="ml-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={onCancel}
            className="h-9 rounded-full px-3.5 text-[13.5px] text-ink-3 transition-colors hover:bg-surface hover:text-ink"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="bb-press h-9 rounded-full bg-ink px-4 text-[13.5px] font-medium text-page disabled:opacity-40"
          >
            {saving ? 'Saving…' : 'Save template'}
          </button>
        </div>
      </div>
    </form>
  )
}
