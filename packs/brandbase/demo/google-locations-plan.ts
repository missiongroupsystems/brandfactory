/**
 * The Production task `google-locations` (google-locations.ts): each brand's Google Business
 * Profile locations, read through the server's own route as the release person, as the dialog on
 * Connections reads them. Read only: the outlets are picked in that dialog, in a browser.
 *
 * The logs are public: `list` prints brand names and location names only (with Google's resource
 * name, `locations/<id>`), never a token, an email, an address or an account id. A brand that
 * fails is named with the HTTP status and the server's code, never the server's message, and the
 * other brands are still listed.
 */

/** One call to the server, as the release person: its status and its JSON body. */
export type Call = (
  method: 'GET' | 'POST',
  path: string,
  body?: unknown,
) => Promise<{ status: number; body: unknown }>

interface Brand {
  id: string
  name: string
}
interface Location {
  account: string
  id: string
  title: string
}
interface Setup {
  account: { name: string } | null
  location?: Location | null
  picked?: Location[]
  locations: Location[]
  canPick: boolean
}

/** A refusal in fixed words, the status and the server's code only. */
function refused(what: string, status: number, body: unknown) {
  return new Error(`${what} answered ${statusOf(status, body)}`)
}
function statusOf(status: number, body: unknown) {
  const code = (body as { code?: unknown } | null)?.code
  const safe = typeof code === 'string' && /^[A-Z0-9_]{1,40}$/.test(code) ? ` ${code}` : ''
  return `${status}${safe}`
}

async function brandsOf(call: Call): Promise<Brand[]> {
  const res = await call('POST', '/ops/brandbase/brand.list', {})
  if (res.status !== 200 || !Array.isArray(res.body))
    throw refused('brand.list', res.status, res.body)
  return (res.body as Brand[]).map((b) => ({ id: String(b.id), name: String(b.name) }))
}

/** The brand's setup, or a line that says, in fixed words, why it was not read. */
async function setupOf(call: Call, brand: Brand): Promise<Setup | string> {
  try {
    const res = await call('GET', `/brands/${encodeURIComponent(brand.id)}/google`)
    if (res.status !== 200)
      return `  (not read: the server answered ${statusOf(res.status, res.body)})`
    return res.body as Setup
  } catch {
    // A network error's message may hold an address: it is not printed.
    return '  (not read: no answer from the server)'
  }
}

const pickedOf = (s: Setup) => s.picked ?? (s.location ? [s.location] : [])

/**
 * `list`: for each brand with a linked Google account, every location the account manages, a
 * `*` before each one the brand reads now. Lines of text, for the log.
 */
export async function listLocations(call: Call): Promise<string[]> {
  const lines: string[] = []
  for (const brand of await brandsOf(call)) {
    // One brand that fails is named, and the others are still read.
    const setup = await setupOf(call, brand)
    if (typeof setup === 'string') {
      lines.push(brand.name, setup)
      continue
    }
    if (!setup.account) continue
    lines.push(brand.name)
    if (!setup.canPick) {
      lines.push('  (the release person may not list this brand’s locations)')
      for (const l of pickedOf(setup)) lines.push(`  * ${l.title}`)
      continue
    }
    const picked = new Set(pickedOf(setup).map((l) => l.id))
    if (setup.locations.length === 0) lines.push('  (the account manages no location)')
    for (const l of setup.locations) {
      lines.push(`  ${picked.has(l.id) ? '*' : ' '} ${l.title} (locations/${l.id})`)
    }
  }
  if (lines.length === 0) lines.push('No brand has a linked Google account.')
  return lines
}
