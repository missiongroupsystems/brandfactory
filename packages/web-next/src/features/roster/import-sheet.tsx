'use client'

import * as React from 'react'
import { createPortal } from 'react-dom'

import { CloseIcon } from '@/components/icons'
import { useBrand } from '@/features/schedule/posts-store'
import { remote } from '@/lib/remote'

import { importRows, useHidden, useOrgOf, useRoster } from './roster-store'
import { creatorsOfTables, parseCsv, previewOf, type PreviewRow, type Table } from './sheet'
import { readXlsx } from './xlsx'

/**
 * The KOL sheet's import: the team picks a CSV or an XLSX in the sheet's layout (sheet.ts), sees
 * by handle who is added, who is updated with what, and who is left out, then applies it. Each
 * creator is one `influencer.sheet_row`, one after the other. Nothing is written before Apply.
 */

const MAX_BYTES = 5 * 1024 * 1024

/** A CSV's text: UTF-8, else Windows-1252, as Excel on Windows saves "CSV (Comma delimited)". */
export function textOf(bytes: ArrayBuffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return new TextDecoder('windows-1252').decode(bytes)
  }
}

type Step =
  | { at: 'pick'; problem?: string }
  | { at: 'preview'; file: string; rows: PreviewRow[] }
  | { at: 'applying'; done: number; total: number }
  | { at: 'done'; written: number; refused: string[] }

const ACTION: Record<PreviewRow['action'], string> = {
  add: 'New',
  update: 'Update',
  same: 'No change',
  hidden: 'Not a creator',
}

export function ImportSheet({ org, onClose }: { org: string; onClose: () => void }) {
  const roster = useRoster()
  const hidden = useHidden()
  const { brands } = useBrand()
  const orgOf = useOrgOf()
  const ours = brands.filter((b) => !remote || orgOf(b.id) === org)
  const [step, setStep] = React.useState<Step>({ at: 'pick' })
  const input = React.useRef<HTMLInputElement>(null)
  const close = React.useEffectEvent(() => step.at !== 'applying' && onClose())
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  async function read(file: File) {
    if (file.size > MAX_BYTES) return setStep({ at: 'pick', problem: 'The file is over 5 MB.' })
    let tables: Table[]
    try {
      if (/\.xlsx$/i.test(file.name)) {
        tables = await readXlsx(new Uint8Array(await file.arrayBuffer()))
      } else {
        tables = [
          {
            name: file.name.replace(/\.[^.]+$/, ''),
            rows: parseCsv(textOf(await file.arrayBuffer())),
          },
        ]
      }
    } catch {
      return setStep({
        at: 'pick',
        problem: 'This file could not be read. Save it as CSV or XLSX.',
      })
    }
    const creators = creatorsOfTables(tables, org, ours)
    if (creators.length === 0) {
      return setStep({
        at: 'pick',
        problem: 'No creators found. The first row must hold the sheet’s headers.',
      })
    }
    setStep({ at: 'preview', file: file.name, rows: previewOf(creators, roster, hidden) })
  }

  async function apply(rows: PreviewRow[]) {
    const todo = rows.filter((r) => r.action === 'add' || r.action === 'update')
    setStep({ at: 'applying', done: 0, total: todo.length })
    const out = await importRows(
      todo.map((r) => r.row),
      (done) => setStep({ at: 'applying', done, total: todo.length }),
    )
    setStep({ at: 'done', ...out })
  }

  return createPortal(
    <div className="fixed inset-0 z-[55] flex items-center justify-center p-6 max-md:p-0">
      <button
        type="button"
        aria-label="Close"
        tabIndex={-1}
        onClick={() => step.at !== 'applying' && onClose()}
        className="bb-fade absolute inset-0 bg-ink/20"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Import sheet"
        className="bb-pop relative flex max-h-[min(760px,100%)] w-[760px] max-w-full flex-col overflow-hidden rounded-[22px] bg-page shadow-sheet max-md:h-full max-md:max-h-none max-md:rounded-none"
      >
        <div className="flex items-center justify-between px-7 pt-6 pb-4">
          <h2 className="font-display text-[26px] leading-none tracking-[-0.03em]">Import sheet</h2>
          {step.at !== 'applying' && (
            <button
              type="button"
              aria-label="Close"
              onClick={onClose}
              className="flex size-8 items-center justify-center rounded-full text-ink-4 transition-colors hover:bg-surface hover:text-ink"
            >
              <CloseIcon size={10} />
            </button>
          )}
        </div>

        {step.at === 'pick' && (
          <div className="flex flex-col gap-3 px-7 pb-7">
            <button
              type="button"
              onClick={() => input.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                const f = e.dataTransfer.files[0]
                if (f) void read(f)
              }}
              className="flex h-[180px] flex-col items-center justify-center gap-2 rounded-[16px] bg-surface-2 text-center transition-colors hover:bg-surface"
            >
              <span className="text-[15px] font-medium text-ink">Choose a CSV or XLSX file</span>
              <span className="text-[13px] text-ink-4">
                The KOL sheet, with its header row. Nothing is saved before you apply it.
              </span>
            </button>
            <input
              ref={input}
              type="file"
              accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              aria-label="Sheet file"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0]
                e.target.value = ''
                if (f) void read(f)
              }}
            />
            {step.problem && (
              <p role="alert" className="text-[13.5px] text-fail-ink">
                {step.problem}
              </p>
            )}
          </div>
        )}

        {step.at === 'preview' && (
          <Preview
            file={step.file}
            rows={step.rows}
            onBack={() => setStep({ at: 'pick' })}
            onApply={() => void apply(step.rows)}
          />
        )}

        {step.at === 'applying' && (
          <div className="flex flex-col gap-3 px-7 pb-8">
            <p className="text-[14px] text-ink-2 tabular-nums">
              Saving {step.done} of {step.total}…
            </p>
            <div className="h-1.5 overflow-hidden rounded-full bg-surface-2">
              <div
                className="h-full rounded-full bg-ink transition-[width] duration-300"
                style={{ width: `${step.total ? (step.done / step.total) * 100 : 100}%` }}
              />
            </div>
          </div>
        )}

        {step.at === 'done' && (
          <div className="flex flex-col gap-4 px-7 pb-7">
            <p className="text-[15px] text-ink">
              {step.written} {step.written === 1 ? 'creator' : 'creators'} saved.
            </p>
            {step.refused.length > 0 && (
              <ul className="flex max-h-[240px] flex-col gap-1 overflow-y-auto rounded-[12px] bg-surface-2 p-3 text-[13px] text-ink-3">
                {step.refused.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            )}
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="h-9 rounded-full bg-ink px-5 text-[13.5px] font-medium text-page"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}

function Preview({
  file,
  rows,
  onBack,
  onApply,
}: {
  file: string
  rows: PreviewRow[]
  onBack: () => void
  onApply: () => void
}) {
  const n = (a: PreviewRow['action']) => rows.filter((r) => r.action === a).length
  const todo = n('add') + n('update')
  const summary = [
    n('add') && `${n('add')} new`,
    n('update') && `${n('update')} to update`,
    n('same') && `${n('same')} with no change`,
    n('hidden') && `${n('hidden')} not creators, left out`,
  ]
    .filter(Boolean)
    .join(' · ')
  return (
    <>
      <div className="flex items-baseline justify-between gap-4 px-7 pb-3">
        <p className="text-[13.5px] text-ink-3 md:truncate">
          <span className="text-ink">{file}</span> · {summary}
        </p>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto border-y border-line px-7">
        <table className="w-full table-fixed text-left text-[13.5px]">
          <thead className="sticky top-0 bg-page text-[12px] text-ink-4">
            <tr>
              <th className="w-[36%] max-md:w-[48%] py-2.5 font-medium">Creator</th>
              <th className="w-[18%] py-2.5 font-medium max-md:hidden">Instagram</th>
              <th className="py-2.5 font-medium">What changes</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const ig = r.row.accounts.find((a) => a.platform === 'instagram') ?? r.row.accounts[0]
              return (
                <tr key={i} className="border-t border-line align-top">
                  <td className="py-2.5 pr-3">
                    <span className="block truncate text-ink">{r.row.name}</span>
                    {ig && (
                      <span className="block truncate text-[12.5px] text-ink-4 md:hidden">
                        @{ig.handle}
                      </span>
                    )}
                    {r.problems.length > 0 && (
                      <span className="block text-[12px] text-fail-ink">
                        {r.problems.join(' · ')}
                      </span>
                    )}
                  </td>
                  <td className="truncate py-2.5 pr-3 text-ink-3 max-md:hidden">
                    {ig ? `@${ig.handle}` : '–'}
                  </td>
                  <td className="py-2.5">
                    <span
                      className={`mr-2 rounded-full px-2 py-0.5 text-[11.5px] font-medium ${r.action === 'add' ? 'bg-ink text-page' : r.action === 'update' ? 'bg-surface-2 text-ink-2' : 'text-ink-4'}`}
                    >
                      {ACTION[r.action]}
                    </span>
                    {r.action === 'update' && (
                      <span className="text-ink-3">{r.changes.join(', ')}</span>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-between px-7 py-4">
        <button
          type="button"
          onClick={onBack}
          className="text-[13.5px] text-ink-3 transition-colors hover:text-ink"
        >
          Another file
        </button>
        <button
          type="button"
          onClick={onApply}
          disabled={todo === 0}
          className="h-9 rounded-full bg-ink px-5 text-[13.5px] font-medium text-page transition-opacity disabled:opacity-30"
        >
          Apply {todo}
        </button>
      </div>
    </>
  )
}
