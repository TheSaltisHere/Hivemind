import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'

import { dayKey } from '../parts/flightdeck/hooks/stats'

// Mid-afternoon, so the five-hour window below is an hour old and its empty time reads as 12:10 PM.
const NOW = new Date(2026, 11, 24, 12, 0).getTime()
const HOUR = 60 * 60_000
const ALL = 'main,fuel,architect,gate,agents,loops,receipt,level,pulse,spend,log'
const WITHOUT_FUEL = 'main,architect,gate,agents,loops,receipt,level,pulse,spend,log'

// The store and the state start empty; the state is answered from a map, as the store is.
function computer(on: On, five: { percentUsed: number; resetsAt: string } | null) {
  const clock = mock.clock(on, { now: NOW })
  const store = new Map<string, unknown>()
  const state = new Map<string, unknown>()
  on('session.cwd', () => ({ value: '/work' }))
  on('session.start', () => ({ cwd: '/work' }))
  on('env.get', () => ({ value: undefined }))
  on('config.list', () => ({ value: [] }) as never)
  // Each answer is wrapped as `{ value }`, the op's own result inside it.
  on('store.get', (_$, e) => {
    const stored = store.has(e.key) ? store.get(e.key) : null
    return (e.isVersioned ? { value: stored, version: 1 } : { value: stored }) as never
  })
  on('store.set', (_$, e) => (store.set(e.key, e.value), { value: { isSet: true, version: 2 } }) as never)
  on('state.get', (_$, e) => ({ value: { value: state.get(e.key), version: state.has(e.key) ? 1 : 0 } }) as never)
  on('state.set', (_$, e) => (state.set(e.key, e.value), { value: { isSet: true, version: 1 } }) as never)
  on('ui.log', () => ({ value: undefined }))
  on('ui.toast', () => ({ value: undefined }))
  on('ui.status', () => ({ value: undefined }))
  on('ui.open', () => ({ value: { isPlaced: true as const } }))
  on('command.register', (_$, e) => ({ value: { command: e.name } }))
  on('tool.register', () => ({ value: { tool: 'mcp__hivemind__design' } }))
  on('session.usage', () =>
    ({
      value: {
        startedAt: 0,
        context: { window: 200000, tokens: 120000 },
        rateLimits: five ? [{ kind: 'five_hour', percentUsed: five.percentUsed, resetsAt: five.resetsAt }] : [],
      },
    }) as never,
  )
  on('session.state', (_$, e) => ({ status: e.status }) as never)
  on('session.measure', (_$, e) => ({ changed: e.changed }) as never)
  on('ui.render', () => ({ type: 'Text', props: {}, children: ['stock row'] }))
  return { clock, store, state }
}

// Every box with something in it: a limit near its cap, a level, calls in the last minutes, a week of spend, a wait.
const FIVE = { percentUsed: 82, resetsAt: new Date(NOW + 4 * HOUR).toISOString() }
const SAVED: Record<string, unknown> = {
  main: { model: 'claude-opus-5-5', effort: 'high', mode: 'auto', steps: 12, isRunning: true, speed: null },
  gate: {
    recent: [{ id: 't1', bucket: 'shell', verdict: 'ask', inSubagent: false, detail: 'Bash → npm test' }],
    totals: {},
  },
  score: { xp: 2740, tests: 12, commits: 5, merges: 2 },
  pulse: [
    { at: Math.floor(NOW / 60_000) - 2, calls: 3, errors: 1 },
    { at: Math.floor(NOW / 60_000), calls: 6, errors: 0 },
  ],
  spend: { [dayKey(NOW)]: 4.8 },
  view: {},
  costSeen: 4.8,
}

const PANE = (bodyColumns: number, surface: string) =>
  ({
    plugin: 'hivemind',
    viewport: { columns: 100, rows: 30 },
    surface,
    component: 'Pane',
    requestId: 'flightdeck',
    props: { bodyColumns, bodyRows: 40, placement: 'dock' },
  }) as never

async function drawn($: Engine, bodyColumns: number, surface: string) {
  return JSON.stringify(await $.ui.render(PANE(bodyColumns, surface)))
}

// Starts a session, then sets the atoms it is given, as a session that has been running holds them.
async function started($: Engine, on: On, atoms: Record<string, unknown>, five: typeof FIVE | null = FIVE) {
  const { clock, store, state } = computer(on, five)
  const start = $.session.start({ surface: 'desktop', isInteractive: true, cwd: '/work' })
  await clock.advance(1000)
  await start
  for (const [key, value] of Object.entries(atoms)) state.set(key, value)
  return { clock, store, state }
}

for (const surface of ['terminal', 'desktop'] as const) {
  for (const columns of [24, 40, 66, 120]) {
    test(`each new box draws its title and value at ${columns} columns on ${surface}`, { options: { panels: ALL } }, async ($, on) => {
      await started($, on, SAVED)
      const text = await drawn($, columns, surface)

      for (const title of ['FUEL', 'LEVEL 7', 'PULSE', 'SPENT', '82%', '$4.80']) {
        expect([title, text.includes(title)]).toEqual([title, true])
      }
      if (columns >= 40) {
        for (const value of ['at this pace: empty around 12:10 PM', '640/700 XP', 'tests 12 · commits 5 · merges 2', 'last 30 min', 'all extras earned']) {
          expect([value, text.includes(value)]).toEqual([value, true])
        }
      }
    })
  }
}

test('the waiting box says what the session waits on, and goes when the session is busy again', { options: { panels: ALL } }, async ($, on) => {
  await started($, on, { gate: SAVED.gate })
  expect(await drawn($, 66, 'desktop')).not.toContain('WAITING FOR YOU')

  await $.session.state({ status: 'waiting', waitingFor: 'permission prompt' } as never)
  const waiting = await drawn($, 66, 'desktop')
  expect(waiting).toContain('WAITING FOR YOU')
  expect(waiting).toContain('wants to run: Bash → npm test')
  expect(waiting).toContain('WAITING')

  await $.session.state({ status: 'busy' } as never)
  const busy = await drawn($, 66, 'desktop')
  expect(busy).not.toContain('WAITING FOR YOU')
})

test('a waiting session keeps its wait while it waits on the same thing', { options: { panels: ALL } }, async ($, on) => {
  const { clock, state } = await started($, on, {})
  await $.session.state({ status: 'waiting', waitingFor: 'input needed' } as never)
  const first = state.get('waiting') as { since: number }
  await clock.advance(5000)
  await $.session.state({ status: 'waiting', waitingFor: 'input needed' } as never)
  expect((state.get('waiting') as { since: number }).since).toBe(first.since)
  expect(await drawn($, 66, 'desktop')).toContain('has a question for you')
})

test('the waiting row is the first row in mini, without a box', { options: { panels: ALL } }, async ($, on) => {
  await started($, on, { ...SAVED, waiting: { since: NOW - 90_000, on: 'permission prompt' }, view: { layout: 'mini' } })
  for (const surface of ['terminal', 'desktop'] as const) {
    expect((await drawn($, 66, surface)).includes('WAITING FOR YOU')).toBe(true)
  }
})

test('the main box keeps the limits when fuel is left out of the panels', { options: { panels: WITHOUT_FUEL } }, async ($, on) => {
  await started($, on, SAVED)
  const text = await drawn($, 66, 'desktop')
  expect(text).not.toContain('FUEL')
  expect(text).toContain('5h ')
  expect(text).toContain('82%')
})

test('the fuel box stays empty when no limit is known', { options: { panels: ALL } }, async ($, on) => {
  await started($, on, SAVED, null)
  expect(await drawn($, 66, 'desktop')).not.toContain('FUEL')
})

test('a cost step under a cent is not saved until the steps add up', { options: { panels: ALL } }, async ($, on) => {
  const { store } = await started($, on, {})
  const measure = (usd: number) =>
    $.session.measure({ context: { window: 200000, tokens: 1000 }, rateLimits: [], cost: { usd }, changed: ['cost'] } as never)
  const before = store.get('spend')

  await measure(0.004)
  await measure(0.008)
  expect(store.get('spend')).toEqual(before)

  await measure(0.012)
  const spend = store.get('spend') as Record<string, number>
  expect(Math.abs(spend[dayKey(NOW)]! - 0.012) < 1e-9).toBe(true)
})
