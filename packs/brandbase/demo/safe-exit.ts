/**
 * How the staging and export scripts end on an error. Their logs are public, and a database error
 * carries the row it failed on (pg's `detail`: "Failing row contains (…)") and often a value in
 * its message. So an error with a code (a database or system error) prints only its code, table,
 * column and constraint; only a plain `Error` with no code, which these scripts throw themselves
 * with fixed words, prints its message. Anything else prints a fixed line.
 */
const FIELDS = ['code', 'table', 'column', 'constraint'] as const

/** The one line a failed script may print. */
export function safeError(err: unknown): string {
  const e = (err ?? {}) as Partial<Record<(typeof FIELDS)[number], unknown>>
  const fields = FIELDS.filter((k) => typeof e[k] === 'string' && e[k] !== '').map(
    (k) =>
      `${k}=${String(e[k])
        .replace(/[^\w.-]/g, '_')
        .slice(0, 80)}`,
  )
  if (fields.length > 0) return `failed (${fields.join(' ')})`
  if (err instanceof Error && err.constructor === Error) return `failed: ${err.message}`
  return 'failed (no detail is printed)'
}

/** Runs a script's `main`; on an error it prints `safeError` only and exits 1. */
export async function runSafely(label: string, main: () => Promise<void>) {
  try {
    await main()
  } catch (err) {
    console.error(`${label}: ${safeError(err)}`)
    process.exit(1)
  }
}
