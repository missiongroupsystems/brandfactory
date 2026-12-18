/**
 * The Production task `google-locations` (google-locations-plan.ts): prints each brand's Google
 * locations by name, a * before the ones it reads. Read only. It signs in as the release person
 * (the session `core login` keeps) and calls the server's own route. An error prints one safe
 * line (`runSafely`).
 */
import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import path from 'node:path'
import { type Call, listLocations } from './google-locations-plan'
import { runSafely } from './safe-exit'

async function main() {
  const base = process.env.CORE_URL || 'https://brandfactory.fly.dev'
  const session = path.join(homedir(), '.config/brandbase-core/session.json')
  let token: string
  try {
    token = String((JSON.parse(readFileSync(session, 'utf8')) as { token: unknown }).token)
  } catch {
    throw new Error('no session: run core login first')
  }
  const call: Call = async (method, route, body) => {
    const res = await fetch(base + route, {
      method,
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    return { status: res.status, body: await res.json().catch(() => null) }
  }
  for (const line of await listLocations(call)) console.log(line)
}

await runSafely('google-locations', main)
