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
  const failSaves = { spend: false } // a save of the spend is refused, as a full or locked store refuses it
  on('session.cwd', () => ({ value: '/work' }))
  on('session.start', () => ({ cwd: '/work' }))
  on('env.get', () => ({ value: undefined }))
  on('config.list', () => ({ value: [] }) as never)
  // Each answer is wrapped as `{ value }`, the op's own result inside it.
  on('store.get', (_$, e) => {
    const stored = store.has(e.key) ? store.get(e.key) : null
    return (e.isVersioned ? { value: stored, version: 1 } : { value: stored }) as never
  })
  on('store.set', (_$, e) => (failSaves.spend && e.key === 'spend' ? { value: { isSet: false, version: 2 } } : (store.set(e.key, e.value), { value: { isSet: true, version: 2 } })) as never)
  on('state.get', (_$, e) => ({ value: { value: state.get(e.key), version: state.has(e.key) ? 1 : 0 } }) as never)
  on('state.set', (_$, e) => (state.set(e.key, e.value), { value: { isSet: true, version: 1 } }) as never)
  on('session.end', () => ({ sessionId: 's' }) as never)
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
  return { clock, store, state, failSaves }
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
  const { clock, store, state, failSaves } = computer(on, five)
  const start = $.session.start({ surface: 'desktop', isInteractive: true, cwd: '/work' })
  await clock.advance(1000)
  await start
  for (const [key, value] of Object.entries(atoms)) state.set(key, value)
  return { clock, store, state, failSaves }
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
        for (const value of ['at this pace: empty around 12:10 PM', '640/700 XP', 'tests 12 · commits 5 · merges 2', 'last 30 min', 'all earned']) {
          expect([value, text.includes(value)]).toEqual([value, true])
        }
      }
    })
  }
}

// A Bash call that asks for the person's OK, and stays open until it is released, as a call does while it waits.
function holdAsk(on: On) {
  const finishers: Array<() => void> = []
  on('tool.check', () => ({ decision: 'ask' }) as never)
  on('tool.call', () => new Promise(done => finishers.push(() => done({ result: 'ok' }) as never)) as never)
  return () => finishers.forEach(finish => finish())
}

test('the waiting box says what the session waits on, and goes when the session is busy again', { options: { panels: ALL } }, async ($, on) => {
  const release = holdAsk(on)
  await started($, on, {})
  expect(await drawn($, 66, 'desktop')).not.toContain('WAITING FOR YOU')

  // The permission check asks; the call it guards is held open until the person answers.
  await $.tool.check({ tool: 'Bash', input: { command: 'npm test' }, tool_use_id: 'c1' } as never)
  void $.tool.call({ tool: 'Bash', command: 'npm test', tool_use_id: 'c1' } as never).catch(() => undefined)
  await $.session.state({ status: 'waiting', waitingFor: 'permission prompt' } as never)
  const waiting = await drawn($, 66, 'desktop')
  expect(waiting).toContain('WAITING FOR YOU')
  expect(waiting).toContain('wants to run: Bash → npm test')
  expect(waiting).toContain('WAITING')
  release()

  await $.session.state({ status: 'busy' } as never)
  const busy = await drawn($, 66, 'desktop')
  expect(busy).not.toContain('WAITING FOR YOU')
})

test('a prompt whose call has ended is no longer waited on', { options: { panels: ALL } }, async ($, on) => {
  on('tool.check', () => ({ decision: 'ask' }) as never)
  await started($, on, {})
  await $.tool.check({ tool: 'Bash', input: { command: 'npm test' }, tool_use_id: 'c1' } as never)
  await $.session.state({ status: 'waiting', waitingFor: 'permission prompt' } as never)
  expect(await drawn($, 66, 'desktop')).toContain('needs your OK')
})

test('of two open prompts, the oldest is the one the box names', { options: { panels: ALL } }, async ($, on) => {
  const release = holdAsk(on)
  await started($, on, {})
  const asks = [['c1', 'npm test'], ['c2', 'npm run build']] as const
  for (const [id, command] of asks) await $.tool.check({ tool: 'Bash', input: { command }, tool_use_id: id } as never)
  for (const [id, command] of asks) void $.tool.call({ tool: 'Bash', command, tool_use_id: id } as never).catch(() => undefined)
  await $.session.state({ status: 'waiting', waitingFor: 'permission prompt' } as never)
  const waiting = await drawn($, 66, 'desktop')
  expect(waiting).toContain('wants to run: Bash → npm test')
  expect(waiting).not.toContain('npm run build')
  release()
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

test('with the pet off, the level box names no next extra, since the pet wears none', { options: { panels: ALL, pet: false } }, async ($, on) => {
  await started($, on, { ...SAVED, score: { xp: 50, tests: 1, commits: 0, merges: 0 } })
  const text = await drawn($, 66, 'desktop')
  expect(text).toContain('LEVEL 1')
  expect(text).not.toContain('next:')
})

test('with the pet on, the level box names the next extra', { options: { panels: ALL } }, async ($, on) => {
  await started($, on, { ...SAVED, score: { xp: 50, tests: 1, commits: 0, merges: 0 } })
  expect(await drawn($, 66, 'desktop')).toContain('next: scarf')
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

// A cost step is counted once: a session that resumes starts from its first reading, and a clear starts the count over.
const measured = ($: Engine, usd: number) =>
  $.session.measure({ context: { window: 200000, tokens: 1000 }, rateLimits: [], cost: { usd }, changed: ['cost'] } as never)

test('a resumed session counts its cost from the first reading on, not from what it cost before', { options: { panels: ALL } }, async ($, on) => {
  const { store } = await started($, on, {})
  await $.session.end({ reason: 'resume' } as never)
  await measured($, 10)
  expect(store.get('spend')).toBeUndefined()

  await measured($, 10.5)
  expect(Math.abs((store.get('spend') as Record<string, number>)[dayKey(NOW)]! - 0.5) < 1e-9).toBe(true)
})

test('a cleared session starts its count at zero, so the cost after the clear is all counted', { options: { panels: ALL } }, async ($, on) => {
  const { store } = await started($, on, {})
  await measured($, 0.04)
  await $.session.end({ reason: 'clear' } as never)
  await measured($, 0.3)
  expect(Math.abs((store.get('spend') as Record<string, number>)[dayKey(NOW)]! - 0.34) < 1e-9).toBe(true)
})

test('a cost whose save fails is counted again when a later save works', { options: { panels: ALL } }, async ($, on) => {
  const { store, failSaves } = await started($, on, {})
  await measured($, 0)
  failSaves.spend = true
  await measured($, 0.5)
  expect(store.get('spend')).toBeUndefined()

  failSaves.spend = false
  await measured($, 0.8)
  expect(Math.abs((store.get('spend') as Record<string, number>)[dayKey(NOW)]! - 0.8) < 1e-9).toBe(true)
})

test('a clear empties the state, and the next turn reads the week\'s spend back from the store', { options: { panels: ALL } }, async ($, on) => {
  on('turn.start', () => ({ turnId: 't1' }) as never)
  const { store, state } = await started($, on, {})
  store.set('spend', { [dayKey(NOW)]: 4.8 })
  state.clear()
  await $.turn.start({ text: 'again', turnId: 't1' } as never)

  expect(Math.abs((state.get('spend') as Record<string, number>)[dayKey(NOW)]! - 4.8) < 1e-9).toBe(true)
})

test('a clear empties the state, yet the first cost after it is counted from zero', { options: { panels: ALL } }, async ($, on) => {
  const { store, state } = await started($, on, {})
  await measured($, 0.04)
  await $.session.end({ reason: 'clear' } as never)
  state.clear() // what the clear leaves of the state: the count is not in it
  await measured($, 0.3)
  expect(Math.abs((store.get('spend') as Record<string, number>)[dayKey(NOW)]! - 0.34) < 1e-9).toBe(true)
})
