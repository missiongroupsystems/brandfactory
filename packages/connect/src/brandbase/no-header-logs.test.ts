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
const sources = roots.flatMap((dir) =>
  readdirSync(dir)
    .filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'))
    .map((f) => ({ file: f, text: readFileSync(path.join(dir, f), 'utf8') })),
)

describe('the server logs no request headers', () => {
  it('reads every source file of the server', () => {
    expect(sources.some((s) => s.file === 'host.ts')).toBe(true)
    expect(sources.some((s) => s.file === 'run.ts')).toBe(true)
  })

  it('has no log line that names a header, and no request logger', () => {
    const found = sources.flatMap(({ file, text }) =>
      text
        .split('\n')
        .filter(
          (line) =>
            /console\.\w+\(.*(authorization|headers|req\.raw|header\()/i.test(line) ||
            /hono\/logger|\blogger\(\)/.test(line),
        )
        .map((line) => `${file}: ${line.trim()}`),
    )
    expect(found).toEqual([])
  })

  it('keeps no header in the call log', () => {
    const run = sources.find((s) => s.file === 'run.ts')!.text
    const entry = run.slice(
      run.indexOf('interface LogEntry'),
      run.indexOf('}', run.indexOf('interface LogEntry')),
    )
    expect(entry).not.toMatch(/authorization|header|token/i)
  })
})
