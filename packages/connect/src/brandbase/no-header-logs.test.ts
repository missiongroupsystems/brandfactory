import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

/**
 * Staging and production accept the same Passport tokens (docs/executing/staging-core-plan.md,
 * risks): a token that one server wrote to its log would open the other. The server's code never
 * logs a request's headers, nor uses a request logger that would. The call log keeps the
 * principal, the move and the input only (`LogEntry`, packages/core/src/run.ts).
 */
const here = path.dirname(fileURLToPath(import.meta.url))
const roots = [here, path.resolve(here, '../../../core/src')]

/** Every non-test .ts file under `dir`, in every folder below it. */
function walk(dir: string): { file: string; text: string }[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : walk(full)
    if (!entry.name.endsWith('.ts') || entry.name.endsWith('.test.ts')) return []
    return [
      {
        file: path.relative(path.resolve(here, '../../..'), full),
        text: readFileSync(full, 'utf8'),
      },
    ]
  })
}
const sources = roots.flatMap(walk)

/** Each `console.x(…)` call whole, to its closing parenthesis, over as many lines as it takes. */
function consoleCalls(text: string): string[] {
  const calls: string[] = []
  for (const m of text.matchAll(/console\.\w+\(/g)) {
    let depth = 0
    let end = m.index
    for (; end < text.length; end++) {
      if (text[end] === '(') depth++
      else if (text[end] === ')' && --depth === 0) break
    }
    calls.push(text.slice(m.index, end + 1))
  }
  return calls
}

const HEADERISH = /authorization|headers|req\.raw|header\(/i

describe('the server logs no request headers', () => {
  it('reads every source file of the server, in every folder', () => {
    const names = sources.map((s) => path.basename(s.file))
    expect(names).toContain('host.ts')
    expect(names).toContain('run.ts')
  })

  it('reads a log call that spans several lines', () => {
    const calls = consoleCalls(
      'console.error(\n  "failed",\n  c.req.header("Authorization"),\n)\nf(x)',
    )
    expect(calls).toHaveLength(1)
    expect(calls[0]).toMatch(HEADERISH)
  })

  it('has no log call that names a header, and no request logger', () => {
    const found = sources.flatMap(({ file, text }) => [
      ...consoleCalls(text)
        .filter((call) => HEADERISH.test(call))
        .map((call) => `${file}: ${call.replace(/\s+/g, ' ')}`),
      ...(/hono\/logger|\blogger\(\)/.test(text) ? [`${file}: a request logger`] : []),
    ])
    expect(found).toEqual([])
  })

  it('keeps no header in the call log', () => {
    const run = sources.find((s) => s.file.endsWith('core/src/run.ts'))!.text
    const entry = run.slice(
      run.indexOf('interface LogEntry'),
      run.indexOf('}', run.indexOf('interface LogEntry')),
    )
    expect(entry).not.toMatch(/authorization|header|token/i)
  })
})
