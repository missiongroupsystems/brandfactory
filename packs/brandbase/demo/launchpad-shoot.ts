/**
 * One made-up shoot on staging, to watch it go through Launchpad: made with a guest and invited,
 * moved and given another guest three minutes later, then dropped. Launchpad reads each minute, so
 * each state is on the brand's calendar there while the script waits. Staging's workflow runs it
 * (task `launchpad-shoot`), as the release person, on the first brand they reach. The shoot's id is
 * the workflow run's (SHOOT_ID), so the run's last step, `launchpad-shoot.ts drop`, takes it away
 * whatever happened before it: a cancelled run ends this script with no word.
 *
 * The guests are at example.com, which receives nothing, and the staging Launchpad has no Google
 * to invite from. Any host but staging's is refused.
 */
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { runSafely } from './safe-exit'

const HOST = 'https://brandfactory-staging.fly.dev'
const HOLD_MS = 3 * 60_000

await runSafely('launchpad-shoot', async () => {
  const session = JSON.parse(
    readFileSync(join(homedir(), '.config/brandbase-core/session.json'), 'utf8'),
  ) as { token: string }
  const op = async <T>(name: string, input: object): Promise<T> => {
    const res = await fetch(`${HOST}/ops/brandbase/${name}`, {
      method: 'POST',
      headers: { authorization: `Bearer ${session.token}`, 'content-type': 'application/json' },
      body: JSON.stringify(input),
    })
    const body = (await res.json().catch(() => null)) as T & { code?: string }
    if (!res.ok && !(name === 'shoot.drop' && res.status === 404))
      throw new Error(`${name} answered ${res.status} ${body?.code ?? ''}`)
    return body
  }
  const hold = () => new Promise((done) => setTimeout(done, HOLD_MS))

  const id = process.env.SHOOT_ID
  if (!id) throw new Error('SHOOT_ID is required')
  const [brand] = await op<{ id: string }[]>('brand.list', {})
  if (!brand) throw new Error('the release person reaches no brand here')
  const shoot = { brand: brand.id, id }
  if (process.argv[2] === 'drop') {
    await op('shoot.drop', shoot)
    console.info('the test shoot is gone')
    return
  }
  const day = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10)
  const guest = (n: number) => ({
    ...shoot,
    crewId: randomUUID(),
    name: `Test guest ${n}`,
    role: 'Photographer',
    email: `guest-${n}@example.com`,
  })
  await op('shoot.create', {
    ...shoot,
    title: 'Launchpad test shoot',
    origin: 'manual',
    day,
    start: '10:00',
    end: '12:00',
  })
  await op('shoot.add_crew', guest(1))
  await op('shoot.invite', shoot)
  console.info(`${brand.id}: invited, ${day} 10:00 to 12:00, one guest`)
  await hold()
  await op('shoot.edit', { ...shoot, start: '14:00', end: '16:00' })
  await op('shoot.add_crew', guest(2))
  await op('shoot.invite', shoot)
  console.info('moved to 14:00 to 16:00, a second guest invited')
  await hold()
  await op('shoot.drop', shoot)
  console.info('dropped')
})
