'use client'

import * as React from 'react'

import { Fold } from '@/components/controls'
import { ChevronIcon, CloseIcon, PlusIcon, SearchIcon } from '@/components/icons'
import type { ReplyCase, ReviewGuide, Sentiment } from '@/data/review-guides'
import { useBrand } from '@/features/schedule/posts-store'
import { remote, report } from '@/lib/remote'

import { useLook } from '../brand-nav'
import { ACTION, SavedWhisper, Section } from '../kit-parts'
import { Dropdown } from './dropdown'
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

type Filter = 'all' | Sentiment

const SUBHEAD = 'text-[14px] font-semibold text-ink'

const sentimentLabel = (s: Sentiment) => SENTIMENTS.find((x) => x.value === s)!.label

/**
 * "Review replies": the brand's own guide for its replies to Google reviews (its tone, the ways to
 * adopt and to avoid, the contact emails and one template per kind of review), which the AI drafts
 * on the Reviews page follow. On the left, a search over the templates' names and words, "New",
 * and the list: "Tone and contact" first, then the templates, each a name and a line of its words.
 * Look A folds them by sentiment; look B filters one flat list by a sentiment menu. On the right,
 * the one picked, in full, with Edit; a new template opens its form there.
 */
export function RepliesSection() {
  const { brand } = useBrand()
  const look = useLook()
  const edit = useGuideEdit(brand.id)
  const guide = edit.guide ?? BLANK_GUIDE
  const [picked, setPick] = React.useState<Item>('basics')
  const [draftCase, setDraftCase] = React.useState<ReplyCase | null>(null)
  // The version the template edit opened on: its save builds on that one.
  const [caseOn, setCaseOn] = React.useState<number | null>(null)
  const [query, setQuery] = React.useState('')
  // Look A: the sentiments folded shut. Look B: the sentiment the list shows.
  const [shut, setShut] = React.useState<ReadonlySet<Sentiment>>(new Set())
  const [filter, setFilter] = React.useState<Filter>('all')
  const list = React.useRef<HTMLDivElement>(null)
  const top = React.useRef<HTMLDivElement>(null)
  // After a long form closes, the page may sit below the section: it comes back to its top.
  const keepInView = () => {
    const el = top.current?.closest('section')
    if (!el) return
    const header = Number.parseFloat(
      getComputedStyle(document.documentElement).getPropertyValue('--header'),
    )
    if (el.getBoundingClientRect().top >= (header || 0)) return
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    el.scrollIntoView?.({ behavior: calm ? 'auto' : 'smooth', block: 'start' })
  }
  const editCase = (c: ReplyCase) => {
    setCaseOn(edit.n)
    setDraftCase(c)
  }
  const found = guide.cases.find((c) => c.id === picked)
  // A template that is gone (deleted elsewhere, or by a save) shows the tone and contact again.
  const pick = found || draftCase ? picked : 'basics'
  const fresh = Boolean(draftCase && !guide.cases.some((c) => c.id === draftCase.id))
  const placeholders = React.useMemo(() => knownPlaceholders(guide.cases), [guide.cases])

  // The item picked stays in view in the list, after a save as after a press. Only the list
  // scrolls: the page stays where the person is.
  React.useEffect(() => {
    const box = list.current
    const row = box?.querySelector<HTMLElement>('[aria-current="true"]')
    if (!box || !row) return
    const top = row.offsetTop - box.offsetTop
    if (top < box.scrollTop) box.scrollTop = top
    else if (top + row.offsetHeight > box.scrollTop + box.clientHeight)
      box.scrollTop = top + row.offsetHeight - box.clientHeight
  }, [pick])

  // A move in the list keeps an open edit of the tone and contact: it waits under its item.
  function choose(p: Item) {
    setPick(p)
    setDraftCase(null)
  }

  /** Shows a template in the list, whatever the search, the folds or the filter hid. */
  function reveal(c: ReplyCase) {
    setShut((s) => {
      const next = new Set(s)
      next.delete(c.sentiment)
      return next
    })
    setFilter((f) => (f === 'all' || f === c.sentiment ? f : 'all'))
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
      requestAnimationFrame(keepInView)
    }
  }

  function addNew() {
    const c = newCase(guide, look === 'b' && filter !== 'all' ? filter : 'positive')
    setPick(c.id)
    editCase(c)
  }

  const shown = guide.cases.filter((c) => matches(c, query))
  const searching = query.trim() !== ''

  return (
    <Section label="Review replies">
      <div
        ref={top}
        className="grid scroll-mt-[calc(var(--header)+24px)] grid-cols-[264px_minmax(0,1fr)] items-start gap-10 max-md:grid-cols-1 max-md:gap-6"
      >
        <div className="flex flex-col gap-3 md:sticky md:top-[calc(var(--header)+24px)] md:max-h-[calc(100svh-var(--header)-48px)]">
          <div className="flex items-center gap-2">
            <SearchField value={query} onChange={setQuery} />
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
          {look === 'b' && (
            <Dropdown
              label="Sentiment"
              prefix="Sentiment"
              size="sm"
              value={filter}
              choices={[
                { value: 'all', label: 'All', note: shown.length },
                // A sentiment with no template is left out, unless it is the one in use.
                ...SENTIMENTS.map((s) => ({
                  value: s.value,
                  label: s.label,
                  note: shown.filter((c) => c.sentiment === s.value).length,
                })).filter((s) => s.note > 0 || s.value === filter),
              ]}
              onChange={setFilter}
            />
          )}
          <div
            ref={list}
            role="navigation"
            aria-label="Templates"
            className="-mx-1 flex min-h-0 flex-col gap-1 overflow-y-auto px-1 pb-2 max-md:max-h-[380px]"
          >
            {!searching && (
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
            ) : look === 'a' ? (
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
            ) : (
              <Flat
                cases={shown.filter((c) => filter === 'all' || c.sentiment === filter)}
                filter={filter}
                pick={pick}
                onPick={choose}
              />
            )}
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-6">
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
              key={draftCase.id}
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
        </div>
      </div>
    </Section>
  )
}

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

/** Look A: the templates under their sentiment, each sentiment a group that folds. */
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

/** Look B: one flat list, already filtered by the sentiment menu. */
function Flat({
  cases,
  filter,
  pick,
  onPick,
}: {
  cases: ReplyCase[]
  filter: Filter
  pick: Item
  onPick: (p: Item) => void
}) {
  if (cases.length === 0) {
    return <p className="px-3 py-6 text-[14px] text-ink-3">No templates for this sentiment.</p>
  }
  return (
    <div className="flex flex-col gap-0.5 pt-1">
      {cases.map((c) => (
        <Row
          key={c.id}
          label={c.label}
          // Under "All", each line says the sentiment first.
          line={
            filter === 'all' ? `${sentimentLabel(c.sentiment)} · ${previewOf(c)}` : previewOf(c)
          }
          on={pick === c.id}
          onPick={() => onPick(c.id)}
        />
      ))}
    </div>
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
