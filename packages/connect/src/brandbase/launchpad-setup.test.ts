import { createCore } from '@brandfactory/core/src/app'
import { expect, it } from 'vitest'
import { LAUNCHPAD_AGENT, setUpLaunchpad } from '../../../../packs/brandbase/demo/launchpad-setup'
import { launchpadCalendarRoutes } from './launchpad-calendar'
import { testCore } from './test-core'

const KEY = 'l'.repeat(40)

it('makes the agent Launchpad finds people as, twice with the same end, and it may do nothing else', async () => {
  const { db, core } = await testCore()
  const app = createCore(core)
  app.route(
    '/',
    launchpadCalendarRoutes(core, {
      secret: KEY,
      as: LAUNCHPAD_AGENT,
      web: 'https://brandbase.example.com',
    }),
  )
  const calendars = () =>
    app.request('/launchpad/calendars?user=member%40example.com', {
      headers: { 'x-launchpad-secret': KEY },
    })
  expect((await calendars()).ok).toBe(false)
  await setUpLaunchpad(db, db, 'local')
  await setUpLaunchpad(db, db, 'local')
  const res = await calendars()
  expect(res.status).toBe(200)
  expect(JSON.stringify(await res.json())).toContain('casa')
  const loadouts = await db.query(
    `select principal, ops from packs.loadouts where principal like 'launchpad-service%' order by principal`,
  )
  expect(loadouts).toEqual([
    { principal: 'launchpad-service', ops: ['launchpad.person'] },
    { principal: LAUNCHPAD_AGENT, ops: ['launchpad.person'] },
  ])
  const [table] = await db.query<{ forced: boolean }>(
    `select relforcerowsecurity as forced from pg_class where oid = 'brandbase.launchpad_readers'::regclass`,
  )
  expect(table).toEqual({ forced: true })
})
