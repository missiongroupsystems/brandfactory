'use client'

import Image from 'next/image'
import * as React from 'react'

import { AppHeader } from '@/components/app-header'
import type { BrandFile, FileKind } from '@/data/brand-kit'
import { DropZone } from '@/features/publish/drop-zone'
import { lineOf, useBrand } from '@/features/schedule/posts-store'
import { remote, report, upload as uploadFile } from '@/lib/remote'
import { mediaItem } from '@/lib/remote-days'

import { BrandLogo } from './brand-logo'
import { SectionNav } from './brand-nav'
import {
  addLogos,
  attachFile,
  dropLogo,
  editFiles,
  isUploading,
  type KitLogo,
  makeMainLogo,
  MAX_LOGO_BYTES,
  newFileId,
  useBrandFiles,
  useBrandKit,
} from './brand-store'
import { ColoursEditable } from './kit-colours'
import { ACTION, HEADING, Section, SECTION, sectionId } from './kit-parts'
import { removed, renamed, replaced, uploaded } from './model'
import { storable } from './raster'
import { RepliesSection } from './replies/replies-section'
import { VoiceSection } from './voice/voice-section'

const KIND_LABEL: Record<FileKind, string> = {
  pdf: 'PDF',
  deck: 'Deck',
  doc: 'Doc',
  sheet: 'Sheet',
  image: 'Image',
}

const PAGE = 'M7 3.5h6.5L18 8v12.5H7z M13.5 3.5V8H18'

/** One thin glyph per kind, drawn like the rest of the app's icons: no colour, no badge. */
const KIND_PATH: Record<FileKind, string> = {
  pdf: PAGE,
  doc: `${PAGE} M9.5 12h6 M9.5 15h6 M9.5 18h3.5`,
  deck: 'M3.5 5h17v11h-17z M12 16v3.5 M8.5 19.5h7',
  sheet: 'M4.5 5h15v14h-15z M4.5 10h15 M4.5 14.5h15 M10 5v14',
  image: 'M4 5h16v14H4z M4 16l4.5-4.5 4 4 2.5-2.5L20 18 M15.5 9.5h.01',
}

/** The file's kind in a quiet tile, the size of the Connections page's source marks. */
export function FileIcon({ file }: { file: Pick<BrandFile, 'kind'> }) {
  return (
    <span
      role="img"
      aria-label={KIND_LABEL[file.kind]}
      className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-surface text-ink-3"
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d={KIND_PATH[file.kind]}
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  )
}

/**
 * The brand page: the one place for how the current brand looks and sounds. Nobody opens it
 * daily; a new hire reads it once, and AI drafts read it every time. Voice first, since that is
 * what AI uses most, then colours, the logo, and the team's files, each with a plain title.
 *
 * At rest it reads as a page, not a form. Each section has one quiet control at its top right;
 * the voice's Edit opens a flow of its own (`voice/voice-section.tsx`).
 */
export function BrandPage() {
  const { brand } = useBrand()

  return (
    <div className="flex min-h-svh flex-col">
      <AppHeader />
      {/* The content keeps the app's centred column; the nav sits in the left margin beside it. */}
      <div className="grid w-full grid-cols-[minmax(0,1fr)_minmax(0,760px)_minmax(0,1fr)] max-[800px]:grid-cols-1">
        <aside className="hidden justify-end pr-14 xl:flex">
          <div className="sticky top-[calc(var(--header)+40px)] w-[180px] self-start pt-6">
            <SectionNav />
          </div>
        </aside>
        <main
          key={brand.id}
          className="bb-swap col-start-2 flex w-full min-w-0 flex-col px-4 pb-24 max-[800px]:col-start-1"
        >
          <div className="flex flex-col gap-4 pt-6 pb-10 max-md:pt-2 max-md:pb-8">
            <h1 className="font-display text-[56px] leading-none tracking-[-0.035em] max-md:text-[34px]">
              {brand.name}
            </h1>
            <LineField key={brand.id} />
          </div>

          <VoiceSection />
          <RepliesSection />
          <ColoursEditable />
          <LogoSection />
          <Files />
        </main>
      </div>
    </div>
  )
}

/**
 * The line under the brand's name, edited in place as the Creators sidebar edits a name: a press
 * puts the cursor in it, Enter or leaving the field saves a line that changed, Escape puts the
 * saved line back, and the cursor stays where it is. Every member of the brand's company may edit it.
 */
function LineField() {
  const { brand, setLine } = useBrand()
  const [line, setText] = React.useState(brand.line)
  const field = React.useRef<HTMLTextAreaElement>(null)
  // True while the field holds typing not yet saved.
  const [dirty, setDirty] = React.useState(false)
  // The line as stored (after a save, or a reload after a refusal) shows unless the person is
  // typing a new one.
  const [saved, setSaved] = React.useState(brand.line)
  if (saved !== brand.line) {
    setSaved(brand.line)
    if (!dirty) setText(brand.line)
  }
  // The field grows with what it holds, so a long line wraps as the page's text does, and again
  // when the window's width changes.
  React.useLayoutEffect(() => {
    const el = field.current
    if (!el) return
    const fit = () => {
      el.style.height = 'auto'
      el.style.height = `${el.scrollHeight}px`
    }
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [line])
  const save = () => {
    if (!dirty) return
    const next = lineOf(line)
    setText(next)
    if (next !== brand.line) setLine(brand.id, next)
    setDirty(false)
  }
  // Typing not yet saved when the field goes (another brand picked, another page) is saved then:
  // React runs no blur on the way out.
  const unsaved = React.useRef<(() => void) | null>(null)
  React.useEffect(() => {
    unsaved.current =
      dirty && lineOf(line) !== brand.line ? () => setLine(brand.id, lineOf(line)) : null
  }, [dirty, line, brand.id, brand.line, setLine])
  React.useEffect(() => () => unsaved.current?.(), [])
  return (
    <textarea
      ref={field}
      value={line}
      rows={1}
      aria-label="Brand line"
      placeholder="One line about the brand"
      onChange={(e) => {
        // At most 120 characters as the pack counts them: a key past that adds nothing, and a long
        // paste is cut where the field shows it.
        const typed = e.target.value.replace(/[\r\n]+/g, ' ')
        const whole = Array.from(typed.replace(/\s+/g, ' ').trim()).length
        if (whole <= 120 && !(whole === 120 && /\s$/.test(typed))) setText(typed)
        else if (Array.from(typed).length - Array.from(line).length > 1) setText(lineOf(typed))
        else return
        setDirty(true)
      }}
      onBlur={save}
      // Enter saves and Escape puts the saved line back; the cursor stays in the field.
      onKeyDown={(e) => {
        // Enter while an input method composes a word picks the word, not the save.
        if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
          e.preventDefault()
          save()
        } else if (e.key === 'Escape') {
          setText(brand.line)
          setDirty(false)
        }
      }}
      className="-mx-2 max-w-[576px] resize-none overflow-hidden rounded-[10px] bg-transparent px-2 py-1 text-[15px] leading-[1.5] text-ink-3 transition-colors outline-none placeholder:text-ink-5 hover:bg-surface-2 focus:bg-surface-2 focus:text-ink focus-visible:shadow-[0_0_0_2px_var(--line-strong)]"
    />
  )
}

/**
 * An address a tile draws and Download opens: http(s), a path on this host, or the browser's own
 * copy, never a script, and with no control character (a browser drops a tab, so `/<tab>/host`
 * would be another host).
 */
// eslint-disable-next-line no-control-regex
const SAFE_SRC = /^(?![^]*[\u0000-\u001f\u007f])(https?:\/\/|\/(?![/\\])|blob:|data:image\/)/i

/**
 * The brand's logos: several files (a primary, a mono, a wordmark), one of them the main logo
 * that every screen shows. Upload takes several files at once, and so does a drop on the section.
 * Each logo's menu makes it the main logo, downloads it or removes it.
 */
function LogoSection() {
  const { brand } = useBrand()
  const kit = useBrandKit(brand.id)
  const input = React.useRef<HTMLInputElement>(null)
  const uploadButton = React.useRef<HTMLButtonElement>(null)
  const focusUpload = () => uploadButton.current?.focus()

  function add(list: FileList | null) {
    const picked = Array.from(list ?? [])
    if (picked.length === 0) return
    const keep = (files: File[]) => {
      const refusal = addLogos(brand.id, files, (file) => uploadFile(brand.id, file))
      if (refusal) report(refusal)
    }
    // On the core an SVG is stored as a PNG, since the core never serves an SVG as an image. The
    // demo keeps the browser's own copy, which shows as it is.
    if (!remote || !picked.some((f) => f.type === 'image/svg+xml')) return keep(picked)
    void Promise.all(
      picked.map((f) =>
        // A file past the size limit is never drawn: the store refuses it with its own line.
        (f.size > MAX_LOGO_BYTES ? Promise.resolve(f) : storable(f)).catch(() => {
          report(`${f.name} could not be read. Upload it as a PNG.`)
          return null
        }),
      ),
    ).then((files) => keep(files.filter((f): f is File => f !== null)))
  }

  const main = kit.logos.find((l) => l.id === kit.logo.id) ?? null

  return (
    <Section
      label="Logos"
      action={
        <span className="flex items-center">
          <button
            ref={uploadButton}
            type="button"
            onClick={() => input.current?.click()}
            className={ACTION}
          >
            Upload
          </button>
          <input
            ref={input}
            type="file"
            accept="image/*"
            multiple
            hidden
            aria-label="Upload logos"
            onChange={(e) => {
              add(e.target.files)
              e.target.value = ''
            }}
          />
        </span>
      }
    >
      <DropZone onFiles={add} radius={20}>
        <ul className="flex flex-wrap gap-3.5">
          {kit.logos.length === 0 && (
            // No logo yet: the initials on the brand's colour, as every screen shows them.
            <li>
              <span className="flex size-[120px] items-center justify-center rounded-[18px] bg-surface">
                <span
                  className="relative size-[76px] overflow-hidden rounded-full"
                  style={{ background: `var(${brand.colour})` }}
                >
                  <BrandLogo brandId={brand.id} alt={`${brand.name} logo`} sizes="152px" />
                </span>
              </span>
            </li>
          )}
          {kit.logos.map((l) => (
            <li key={l.id}>
              <LogoTile
                logo={l}
                main={l === main}
                ringed={l === main && kit.logos.length > 1}
                onRemoved={focusUpload}
              />
            </li>
          ))}
        </ul>
      </DropZone>
    </Section>
  )
}

/**
 * One logo on its own tile, whole (`contain`), with its menu at the top right on hover or focus.
 * The main logo carries a fine ring, once there are others for it to stand out from.
 */
function LogoTile({
  logo,
  main,
  ringed,
  onRemoved,
}: {
  logo: KitLogo
  main: boolean
  /** The main logo among several: one logo alone is the main one without a mark. */
  ringed: boolean
  /** After Remove or Make main logo: the menu (or the tile) goes, so the focus goes elsewhere. */
  onRemoved: () => void
}) {
  const { brand } = useBrand()
  const rising = isUploading(logo.id)
  const name = logo.name ?? `${brand.name} logo`
  const download: MenuItem = {
    label: 'Download',
    act: () => {
      const a = document.createElement('a')
      a.href = logo.src
      a.download = logo.name ?? `${brand.id}-logo.png`
      // A file on another host cannot be saved by `download`: it opens in a new tab instead.
      a.target = '_blank'
      a.rel = 'noopener'
      a.click()
    },
  }
  const items: MenuItem[] = [
    ...(main
      ? []
      : [
          {
            label: 'Make main logo',
            act: () => {
              makeMainLogo(brand.id, logo.id)
              onRemoved()
            },
          },
        ]),
    ...(SAFE_SRC.test(logo.src) ? [download] : []),
    {
      label: 'Remove',
      act: () => {
        dropLogo(brand.id, logo.id)
        onRemoved()
      },
      danger: true,
    },
  ]
  return (
    <figure
      aria-busy={rising || undefined}
      data-ringed={ringed || undefined}
      title={logo.name ?? undefined}
      className={`group relative size-[120px] shrink-0 rounded-[18px] bg-surface ${ringed ? 'shadow-[0_0_0_2px_var(--page),0_0_0_3.5px_var(--ink)]' : ''}`}
    >
      <span
        className={`absolute inset-[17px] overflow-hidden transition-opacity duration-300 ${rising ? 'opacity-40' : ''}`}
      >
        <span className={`absolute inset-0 ${rising ? 'motion-safe:animate-pulse' : ''}`}>
          {/* An old address that is not one the image can load (pack 1.26.0 kept it) shows nothing. */}
          {SAFE_SRC.test(logo.src) && (
            <Image
              src={logo.src}
              alt={main ? `${name}, main logo` : name}
              fill
              sizes="172px"
              unoptimized={logo.src.startsWith('blob:') || /^https?:/.test(logo.src)}
              className="object-contain"
            />
          )}
        </span>
      </span>
      <span className="absolute top-1.5 right-1.5 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 has-[[aria-expanded=true]]:opacity-100 [@media(hover:none)]:opacity-100">
        {/* A file still uploading can only be removed. */}
        <Menu title={name} items={rising ? items.slice(-1) : items} small />
      </span>
    </figure>
  )
}

/**
 * The team's documents about the brand, each with a plain title AI reads to know what it is. An
 * upload opens its title for editing at once; a new version keeps the title. Client state only.
 */
function Files() {
  const { brand } = useBrand()
  const files = useBrandFiles(brand.id)
  const [editing, setEditing] = React.useState<string | null>(null)
  const upload = React.useRef<HTMLInputElement>(null)
  const replace = React.useRef<HTMLInputElement>(null)
  const replacing = React.useRef<string | null>(null)

  function onUpload(list: FileList | null) {
    const file = list?.[0]
    if (!file) return
    const id = newFileId(brand.id)
    editFiles(brand.id, (f) => uploaded(f, file.name, id))
    setEditing(id)
    if (remote) keepFile(id, file)
  }

  function onReplace(list: FileList | null) {
    const file = list?.[0]
    const id = replacing.current
    if (!file || !id) return
    editFiles(brand.id, (f) => replaced(f, id, file.name))
    if (remote) keepFile(id, file)
  }

  /** The file itself goes to storage, and its row then points at it. */
  function keepFile(id: string, file: File) {
    void uploadFile(brand.id, file).then(
      (src) => {
        const mediaId = mediaItem(src).mediaId
        if (mediaId) attachFile(brand.id, id, file.name, mediaId)
      },
      () => report(`${file.name} did not upload.`),
    )
  }

  return (
    <section id={sectionId('Files')} aria-label="Files" className={SECTION}>
      <div className="flex min-h-8 items-center justify-between gap-4">
        <h2 className={HEADING}>Files</h2>
        <button type="button" onClick={() => upload.current?.click()} className={ACTION}>
          Upload
        </button>
        <input
          ref={upload}
          type="file"
          hidden
          aria-label="Upload a file"
          onChange={(e) => {
            onUpload(e.target.files)
            e.target.value = ''
          }}
        />
        <input
          ref={replace}
          type="file"
          hidden
          aria-label="Upload a new version"
          onChange={(e) => {
            onReplace(e.target.files)
            e.target.value = ''
          }}
        />
      </div>
      {files.length === 0 ? (
        <p className="py-6 text-[13.5px] text-ink-4">No files yet.</p>
      ) : (
        <ul className="flex flex-col">
          {files.map((f) => (
            <FileRow
              key={f.id}
              file={f}
              editing={editing === f.id}
              onEdit={() => setEditing(f.id)}
              onRename={(title) => {
                editFiles(brand.id, (list) => renamed(list, f.id, title))
                setEditing(null)
              }}
              onCancel={() => setEditing(null)}
              onReplace={() => {
                replacing.current = f.id
                replace.current?.click()
              }}
              onDelete={() => editFiles(brand.id, (list) => removed(list, f.id))}
            />
          ))}
        </ul>
      )}
    </section>
  )
}

function FileRow({
  file,
  editing,
  onEdit,
  onRename,
  onCancel,
  onReplace,
  onDelete,
}: {
  file: BrandFile
  editing: boolean
  onEdit: () => void
  onRename: (title: string) => void
  onCancel: () => void
  onReplace: () => void
  onDelete: () => void
}) {
  return (
    <li className="flex items-center gap-3.5 border-t border-line py-3 first:border-t-0">
      <FileIcon file={file} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        {editing ? (
          <TitleInput title={file.title} onDone={onRename} onCancel={onCancel} />
        ) : (
          <span className="truncate text-[14.5px] font-medium">{file.title}</span>
        )}
        <span className="truncate text-[12px] text-ink-4">
          {file.updated === 'Today' ? 'Updated today' : `Updated ${file.updated}`} · {file.name}
        </span>
      </span>
      {!editing && (
        <RowMenu title={file.title} onRename={onEdit} onReplace={onReplace} onDelete={onDelete} />
      )}
    </li>
  )
}

function TitleInput({
  title,
  onDone,
  onCancel,
}: {
  title: string
  onDone: (title: string) => void
  onCancel: () => void
}) {
  const [value, setValue] = React.useState(title)
  const input = React.useRef<HTMLInputElement>(null)
  // The title opens on a tap (Rename, or an upload), so the cursor goes straight into it.
  React.useEffect(() => input.current?.focus(), [])
  return (
    <input
      ref={input}
      value={value}
      aria-label="File title"
      onFocus={(e) => e.target.select()}
      onChange={(e) => setValue(e.target.value)}
      onBlur={() => onDone(value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') onDone(value)
        else if (e.key === 'Escape') onCancel()
      }}
      className="-my-1 -ml-2 rounded-[8px] bg-surface px-2 py-1 text-[14.5px] font-medium outline-none"
    />
  )
}

/** Rename, a new version, or delete: kept behind one button, since nobody does them daily. */
function RowMenu({
  title,
  onRename,
  onReplace,
  onDelete,
}: {
  title: string
  onRename: () => void
  onReplace: () => void
  onDelete: () => void
}) {
  return (
    <Menu
      title={title}
      items={[
        { label: 'Rename', act: onRename },
        { label: 'Upload new version', act: onReplace },
        { label: 'Delete', act: onDelete, danger: true },
      ]}
    />
  )
}

interface MenuItem {
  label: string
  act: () => void
  danger?: boolean
}

/** A "more" button and its menu, shut by a press outside it or by Escape. */
function Menu({
  title,
  items,
  small = false,
}: {
  title: string
  items: MenuItem[]
  small?: boolean
}) {
  const [open, setOpen] = React.useState(false)
  const root = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    if (!open) return
    function onPointer(e: PointerEvent) {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('pointerdown', onPointer)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointerdown', onPointer)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`More for ${title}`}
        onClick={() => setOpen((o) => !o)}
        className={
          small
            ? `flex size-7 items-center justify-center rounded-full bg-page/90 text-ink-3 shadow-soft transition-colors hover:text-ink ${open ? 'text-ink' : ''}`
            : `flex size-9 items-center justify-center rounded-full text-ink-4 transition-colors hover:bg-surface hover:text-ink ${open ? 'bg-surface text-ink' : ''}`
        }
      >
        <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" fill="currentColor">
          <circle cx="2.5" cy="7" r="1.3" />
          <circle cx="7" cy="7" r="1.3" />
          <circle cx="11.5" cy="7" r="1.3" />
        </svg>
      </button>
      {open && (
        <div
          role="menu"
          aria-label={`${title} actions`}
          className={`bb-menu absolute right-0 z-30 flex w-[180px] origin-top-right flex-col rounded-[12px] bg-page p-1.5 shadow-pop ${small ? 'top-8' : 'top-10'}`}
        >
          {items.map((it) => (
            <button
              key={it.label}
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false)
                it.act()
              }}
              className={`rounded-[8px] px-2.5 py-[7px] text-left text-[13.5px] transition-colors hover:bg-surface-2 ${it.danger ? 'text-fail-ink' : 'text-ink'}`}
            >
              {it.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
