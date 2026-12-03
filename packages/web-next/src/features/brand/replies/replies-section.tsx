'use client'

import * as React from 'react'

import { Fold } from '@/components/controls'
import { ChevronIcon, CloseIcon, PlusIcon, SearchIcon } from '@/components/icons'
import type { ReplyCase, ReviewGuide, Sentiment } from '@/data/review-guides'
import { useBrand } from '@/features/schedule/posts-store'
import { remote, report } from '@/lib/remote'

import { ACTION, SavedWhisper, Section } from '../kit-parts'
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
  Area,
  CaseView,
  ContactsView,
  EmailsFields,
  knownPlaceholders,
  matches,
  PairsFields,
  PairsView,
  previewOf,
  SaveBar,
  ToneView,
} from './replies-parts'
import { TemplateForm } from './template-form'

/** What the right column shows: 'basics' (the tone and contact), or one template by id. */
type Item = string

const SUBHEAD = 'text-[14px] font-semibold text-ink'

/** True when a search names "Tone and contact": "tone", "cont", or more of its name. */
export function toneMatches(query: string) {
  const q = query.trim().toLowerCase()
  if (!q) return false
  return (
    ['tone', 'contact'].some((w) => w.startsWith(q)) ||
    (q.length > 4 && 'tone and contact'.includes(q))
  )
}

const sentimentLabel = (s: Sentiment) => SENTIMENTS.find((x) => x.value === s)!.label

/**
 * "Review replies": the brand's own guide for its replies to Google reviews (its tone, the ways to
 * adopt and to avoid, the contact emails and one template per kind of review), which the AI drafts
 * on the Reviews page follow. On the left, a search over the templates' names and words, "New",
 * and the list: "Tone and contact" first, then the templates, each a name and a line of its words.
 * Each sentiment's templates are a group that folds, with its count. On the right,
 * the one picked, in full, with Edit; a new template opens its form there.
 */
export function RepliesSection() {
  const { brand } = useBrand()
  const edit = useGuideEdit(brand.id)
  const guide = edit.guide ?? BLANK_GUIDE
  const [picked, setPick] = React.useState<Item>('basics')
  const [draftCase, setDraftCase] = React.useState<ReplyCase | null>(null)
  // The version the template edit opened on: its save builds on that one.
  const [caseOn, setCaseOn] = React.useState<number | null>(null)
  const [query, setQuery] = React.useState('')
  // Whether "Tone and contact" shows during a search: decided as the person types (it is open,
  // or its name matches), never by a press on a result, so no row moves under the pointer.
  const [toneInSearch, setToneInSearch] = React.useState(false)
  // The sentiments folded shut.
  const [shut, setShut] = React.useState<ReadonlySet<Sentiment>>(new Set())
  const list = React.useRef<HTMLDivElement>(null)
  const top = React.useRef<HTMLDivElement>(null)
  const pane = React.useRef<HTMLDivElement>(null)
  // A save after the page moved on: the item it lands on is under the sticky header. Only then
  // the window scrolls, back to the section's top.
  const keepInView = () => {
    const el = top.current?.closest('section')
    if (!el || !pane.current) return
    const header = Number.parseFloat(
      getComputedStyle(document.documentElement).getPropertyValue('--header'),
    )
    if (pane.current.getBoundingClientRect().top >= (header || 0)) return
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    el.scrollIntoView?.({ behavior: calm ? 'auto' : 'smooth', block: 'start' })
  }
  // A count of the forms opened: each opens fresh (no old errors, the focus in its first field).
  const [draftKey, setDraftKey] = React.useState(0)
  // A count of the saves: the list scrolls to the item saved even when the pick stays the same.
  const [landed, setLanded] = React.useState(0)
  const editCase = (c: ReplyCase) => {
    setCaseOn(edit.n)
    setDraftCase(c)
    setDraftKey((k) => k + 1)
  }
  const found = guide.cases.find((c) => c.id === picked)
  // A template that is gone (deleted elsewhere, or by a save) shows the tone and contact again.
  const pick = found || draftCase ? picked : 'basics'
  const fresh = Boolean(draftCase && !guide.cases.some((c) => c.id === draftCase.id))
  const placeholders = React.useMemo(() => knownPlaceholders(guide.cases), [guide.cases])

  // The item picked stays in view in the list, after a save as after a press. Only the list
  // scrolls, never the window; the right pane starts at its top for each item.
  const scrollToPick = React.useCallback(() => {
    const box = list.current
    const row = box?.querySelector<HTMLElement>('[aria-current="true"]')
    if (!box || !row) return
    const top = row.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop
    if (top < box.scrollTop) box.scrollTop = top
    else if (top + row.offsetHeight > box.scrollTop + box.clientHeight)
      box.scrollTop = top + row.offsetHeight - box.clientHeight
  }, [])
  // A save into a shut group opens it, and the group grows for 360 ms: the list scrolls to the
  // row again when the group has opened (its transition's end, or a timer as a fallback).
  const afterFold = React.useRef(false)
  React.useEffect(() => {
    if (pane.current) pane.current.scrollTop = 0
    scrollToPick()
    if (!landed) return
    afterFold.current = true
    const t = window.setTimeout(() => {
      afterFold.current = false
      scrollToPick()
    }, 420)
    return () => window.clearTimeout(t)
  }, [pick, draftCase?.id, landed, scrollToPick])

  // A move in the list keeps an open edit of the tone and contact: it waits under its item.
  function choose(p: Item) {
    setPick(p)
    setDraftCase(null)
  }

  /** Shows a template in the list, whatever the search or the folds hid. */
  function reveal(c: ReplyCase) {
    setShut((s) => {
      const next = new Set(s)
      next.delete(c.sentiment)
      return next
    })
    if (!matches(c, query)) setQuery('')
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
      if (c) reveal(c)
      setLanded((n) => n + 1)
      requestAnimationFrame(keepInView)
    }
  }

  function addNew() {
    const c = newCase(guide, 'positive')
    setPick(c.id)
    editCase(c)
  }

  const shown = guide.cases.filter((c) => matches(c, query))
  const searching = query.trim() !== ''

  return (
    <Section label="Review replies">
      <div
        ref={top}
        data-testid="replies-body"
        // A set height at a desktop: the list and the item scroll inside it, so the section never
        // grows with its templates.
        className="grid scroll-mt-[calc(var(--header)+24px)] grid-cols-[264px_minmax(0,1fr)] gap-10 max-md:grid-cols-1 max-md:gap-6 md:h-[min(560px,70vh)]"
      >
        <div className="flex min-h-0 flex-col gap-3">
          <div className="flex items-center gap-2">
            <SearchField
              value={query}
              onChange={(v) => {
                setQuery(v)
                setToneInSearch(pick === 'basics' || toneMatches(v))
              }}
            />
            <button
              type="button"
              aria-label="New template"
              aria-pressed={fresh || undefined}
              onClick={addNew}
              className="bb-press flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-ink pr-3.5 pl-3 text-[13px] font-medium text-page"
            >
              <PlusIcon size={12} />
              New
            </button>
          </div>
          <ScrollBox
            ref={list}
            role="navigation"
            aria-label="Templates"
            onTransitionEnd={(e) => {
              if (afterFold.current && e.propertyName === 'grid-template-rows') scrollToPick()
            }}
            className="-mx-1 flex flex-col gap-1 px-1 pb-6 max-md:max-h-[380px]"
          >
            {(!searching || toneInSearch) && (
              <Row
                label="Tone and contact"
                line="The tone, the words to use, the emails"
                on={pick === 'basics'}
                onPick={() => choose('basics')}
              />
            )}
            {shown.length === 0 ? (
              searching ? (
                <div className="flex flex-col items-start gap-2 px-3 py-6">
                  <p className="text-[14px] text-ink-2">No template matches “{query.trim()}”.</p>
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    className="-ml-2 h-8 rounded-full px-2 text-[13px] text-ink-3 underline decoration-line-strong underline-offset-4 transition-colors hover:text-ink"
                  >
                    Clear search
                  </button>
                </div>
              ) : null
            ) : (
              <Groups
                cases={shown}
                searching={searching}
                shut={shut}
                onToggle={(s) =>
                  setShut((before) => {
                    const next = new Set(before)
                    if (next.has(s)) next.delete(s)
                    else next.add(s)
                    return next
                  })
                }
                pick={pick}
                onPick={choose}
              />
            )}
          </ScrollBox>
        </div>

        <ScrollBox
          ref={pane}
          data-testid="replies-pane"
          className="-mr-4 flex min-w-0 flex-col gap-6 pr-4 pb-6"
        >
          {pick === 'basics' ? (
            edit.draft ? (
              <div className="flex flex-col gap-6">
                <h3 className="text-[19px] leading-tight font-semibold tracking-[-0.01em]">
                  Tone and contact
                </h3>
                <Area
                  label="Tone"
                  maxLength={2000}
                  value={edit.draft.tone}
                  rows={3}
                  placeholder="How the replies sound"
                  onChange={(v) => edit.setDraft((g) => ({ ...g, tone: v }))}
                />
                <div className="flex flex-col gap-3">
                  <h4 className={SUBHEAD}>Adopt and avoid</h4>
                  <PairsFields
                    pairs={edit.draft.pairs}
                    onChange={(pairs) => edit.setDraft((g) => ({ ...g, pairs }))}
                  />
                </div>
                <div className="flex flex-col gap-3">
                  <h4 className={SUBHEAD}>Contact</h4>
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
                  <h4 className={SUBHEAD}>Contact</h4>
                  <ContactsView guide={guide} />
                </div>
              </div>
            )
          ) : draftCase ? (
            <TemplateForm
              key={draftKey}
              c={draftCase}
              fresh={fresh}
              placeholders={placeholders}
              saving={edit.saving}
              onChange={setDraftCase}
              onSave={() => void saveCase(draftCase, draftCase.id)}
              onCancel={() => {
                setDraftCase(null)
                if (fresh) setPick('basics')
                requestAnimationFrame(keepInView)
              }}
              onDelete={() => void saveCase(null, draftCase.id)}
            />
          ) : found ? (
            <div key={found.id} className="bb-rise flex flex-col gap-5">
              <Head
                kicker={`${sentimentLabel(found.sentiment)} review`}
                title={found.label}
                onEdit={() => editCase(found)}
              />
              <CaseView c={found} />
            </div>
          ) : null}
          <VersionLine edit={edit} />
        </ScrollBox>
      </div>
    </Section>
  )
}

/**
 * A box that scrolls inside the height it is given, with a thin, quiet scrollbar, and a soft fade
 * at its foot while more is below. A scroll that reaches its end stops there, not on the page.
 */
const ScrollBox = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & { 'data-testid'?: string }
>(function ScrollBox({ className = '', children, ...rest }, ref) {
  const box = React.useRef<HTMLDivElement | null>(null)
  const end = React.useRef<HTMLSpanElement | null>(null)
  const [more, setMore] = React.useState(false)
  React.useImperativeHandle(ref, () => box.current!)
  React.useEffect(() => {
    const el = box.current
    const foot = end.current
    if (!el || !foot) return
    // A marker at the foot: more is below while the marker is out of the box's view, whatever
    // changed the content (a fold, a search, "More options", rows that mount later).
    if (typeof IntersectionObserver === 'function') {
      const seen = new IntersectionObserver(
        (entries) => setMore(!entries[entries.length - 1]!.isIntersecting),
        { root: el },
      )
      seen.observe(foot)
      return () => seen.disconnect()
    }
    // No IntersectionObserver: the box is measured on each scroll.
    const measure = () => setMore(el.scrollTop + el.clientHeight < el.scrollHeight - 2)
    measure()
    el.addEventListener('scroll', measure, { passive: true })
    return () => el.removeEventListener('scroll', measure)
  }, [])
  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div
        ref={box}
        data-more={more || undefined}
        {...rest}
        className={`min-h-0 flex-1 overflow-y-auto [scrollbar-color:var(--line-strong)_transparent] [scrollbar-width:thin] ${className}`}
      >
        {children}
        <span ref={end} aria-hidden="true" className="block h-px shrink-0" />
      </div>
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-linear-to-b from-transparent to-page transition-opacity duration-300 ${more ? 'opacity-100' : 'opacity-0'}`}
      />
    </div>
  )
})

/** The search over the templates: it filters as the person types; Escape empties it. */
function SearchField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const input = React.useRef<HTMLInputElement>(null)
  return (
    <label className="relative flex h-9 min-w-0 flex-1 items-center rounded-full bg-surface text-ink-4 transition-shadow focus-within:shadow-[0_0_0_1.5px_var(--line-strong)]">
      <span className="pointer-events-none absolute left-3">
        <SearchIcon size={13} />
      </span>
      <input
        ref={input}
        type="search"
        aria-label="Search templates"
        placeholder="Search templates"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && value) {
            e.preventDefault()
            e.stopPropagation()
            onChange('')
          }
        }}
        className="h-full w-full min-w-0 bg-transparent pr-8 pl-8 text-[13.5px] text-ink outline-none placeholder:text-ink-4 [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => {
            onChange('')
            input.current?.focus()
          }}
          className="absolute right-1.5 flex size-6 items-center justify-center rounded-full text-ink-4 transition-colors hover:bg-surface-2 hover:text-ink"
        >
          <CloseIcon size={9} />
        </button>
      )}
    </label>
  )
}

/** One item of the list: its name in ink, and a line of its words under it. */
function Row({
  label,
  line,
  on,
  onPick,
}: {
  label: string
  line: string
  on: boolean
  onPick: () => void
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-current={on || undefined}
      onClick={onPick}
      className={`flex w-full min-w-0 flex-col gap-0.5 rounded-[10px] px-3 py-2 text-left transition-colors ${on ? 'bg-surface' : 'hover:bg-surface-2'}`}
    >
      <span className={`truncate text-[14px] leading-snug text-ink ${on ? 'font-medium' : ''}`}>
        {label}
      </span>
      <span className="truncate text-[12.5px] leading-snug text-ink-4">{line}</span>
    </button>
  )
}

/** The templates under their sentiment, each sentiment a group that folds. */
function Groups({
  cases,
  searching,
  shut,
  onToggle,
  pick,
  onPick,
}: {
  cases: ReplyCase[]
  searching: boolean
  shut: ReadonlySet<Sentiment>
  onToggle: (s: Sentiment) => void
  pick: Item
  onPick: (p: Item) => void
}) {
  return (
    <>
      {SENTIMENTS.map((s) => {
        const mine = cases.filter((c) => c.sentiment === s.value)
        if (mine.length === 0) return null
        // A search shows every match: no group stays shut on one.
        const open = searching || !shut.has(s.value)
        return (
          <div key={s.value} className="flex flex-col pt-2">
            <button
              type="button"
              aria-expanded={open}
              aria-label={`${s.label}, ${mine.length} ${mine.length === 1 ? 'template' : 'templates'}`}
              disabled={searching}
              onClick={() => onToggle(s.value)}
              className="flex h-8 items-center gap-2 rounded-[8px] px-3 text-left text-[13px] font-semibold text-ink-2 transition-colors hover:bg-surface-2 disabled:hover:bg-transparent"
            >
              <span
                className="flex text-ink-4 transition-transform duration-[260ms]"
                style={{ transform: open ? undefined : 'rotate(-90deg)' }}
              >
                <ChevronIcon size={10} />
              </span>
              <span className="flex-1">{s.label}</span>
              <span className="font-mono text-[11px] font-normal text-ink-4 tabular-nums">
                {mine.length}
              </span>
            </button>
            <Fold open={open}>
              <div className="flex flex-col gap-0.5 pt-0.5">
                {mine.map((c) => (
                  <Row
                    key={c.id}
                    label={c.label}
                    line={previewOf(c)}
                    on={pick === c.id}
                    onPick={() => onPick(c.id)}
                  />
                ))}
              </div>
            </Fold>
          </div>
        )
      })}
    </>
  )
}

function Head({
  title,
  kicker,
  onEdit,
}: {
  title: string
  /** A short line above the title: "Positive review". */
  kicker?: string
  onEdit: () => void
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-1">
        {kicker && <p className="text-[13px] text-ink-4">{kicker}</p>}
        <h3 className="text-[19px] leading-tight font-semibold tracking-[-0.01em] text-ink">
          {title}
        </h3>
      </div>
      <button type="button" onClick={onEdit} className={ACTION}>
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
