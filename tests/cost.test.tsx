import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'

import { costAfter, costOf, spentOf } from '../parts/flightdeck/hooks/core'

const NOW = new Date(2026, 11, 24, 12, 0).getTime()
const ALL = 'main,fuel,architect,gate,agents,loops,receipt,level,pulse,spend,log'

// The state starts with `kept` (what the engine restores ahead of session.start); the host's counter is `cost.usd`.
// Every state write is recorded with its `lasts`, as the engine receives it.
function computer(on: On, kept: Record<string, unknown>, cost: { usd: number | null }) {
  const clock = mock.clock(on, { now: NOW })
  const store = new Map<string, unknown>()
  const state = new Map<string, unknown>(Object.entries(kept))
  const versions = new Map<string, number>(Object.keys(kept).map(key => [key, 1]))
  const put = (key: string, value: unknown) => {
    state.set(key, value)
    versions.set(key, (versions.get(key) ?? 0) + 1)
  }
  const writes: { key: string; lasts?: string }[] = []
  on('session.cwd', () => ({ value: '/work' }))
  on('session.start', () => ({ cwd: '/work' }))
  on('env.get', () => ({ value: undefined }))
  on('config.list', () => ({ value: [] }) as never)
  on('store.get', (_$, e) => {
    const stored = store.has(e.key) ? store.get(e.key) : null
    return (e.isVersioned ? { value: stored, version: 1 } : { value: stored }) as never
  })
  on('store.set', (_$, e) => (store.set(e.key, e.value), { value: { isSet: true, version: 2 } }) as never)
  on('state.get', (_$, e) => ({ value: { value: state.get(e.key), version: versions.get(e.key) ?? 0 } }) as never)
  on('state.set', (_$, e) => {
    const isSet = e.ifVersion === undefined || e.ifVersion === (versions.get(e.key) ?? 0)
    if (isSet) {
      writes.push({ key: e.key, lasts: e.lasts })
      put(e.key, e.value)
    }
    return { value: { isSet, version: versions.get(e.key) ?? 0 } } as never
  })
  on('session.end', () => ({ sessionId: 's' }) as never)
  on('ui.log', () => ({ value: undefined }))
  on('ui.toast', () => ({ value: undefined }))
  on('ui.status', () => ({ value: undefined }))
  on('ui.open', () => ({ value: { isPlaced: true as const } }))
  on('command.register', (_$, e) => ({ value: { command: e.name } }))
  on('tool.register', () => ({ value: { tool: 'mcp__hivemind__design' } }))
  on('session.usage', () => ({
    value: {
      startedAt: 0,
      context: { window: 200000, tokens: 120000 },
      rateLimits: [],
      ...(cost.usd === null ? {} : { cost: { usd: cost.usd } }),
    },
  }) as never)
  on('session.state', (_$, e) => ({ status: e.status }) as never)
  on('session.measure', (_$, e) => ({ changed: e.changed }) as never)
  on('ui.render', () => ({ type: 'Text', props: {}, children: ['stock row'] }))
  return { clock, writes, put }
}

async function started($: Engine, on: On, kept: Record<string, unknown>, cost: { usd: number | null }) {
  const made = computer(on, kept, cost)
  const start = $.session.start({ surface: 'desktop', isInteractive: true, cwd: '/work' })
  await made.clock.advance(1000)
  await start
  return made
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

async function drawn($: Engine) {
  return JSON.stringify(await $.ui.render(PANE(66, 'desktop')))
}

// Money in cents, so that a sum of floats compares as the cents it shows.
const cents = (n: number | null) => Math.round((n ?? 0) * 100) / 100

const measure = ($: Engine, usd: number) =>
  $.session.measure({ context: { window: 200000, tokens: 1000 }, rateLimits: [], cost: { usd }, changed: ['cost'] } as never)

test('with nothing kept, the cost is the counter as it reads', () => {
  expect(costAfter(null, 4.8)).toEqual({ past: 0, now: 4.8 })
})

test('a counter that goes up only moves the current run', () => {
  expect(cents(spentOf(costAfter(costAfter(null, 4.8), 6.25)))).toBe(6.25)
  expect(costAfter({ past: 3, now: 4 }, 4)).toEqual({ past: 3, now: 4 })
})

test('a counter that reads lower than before means the program started again, and the old run is kept', () => {
  const after = costAfter(costAfter(null, 10.82), 0)
  expect(after).toEqual({ past: 10.82, now: 0 })
  expect(cents(spentOf(costAfter(after, 0.5)))).toBe(11.32)
  expect(cents(spentOf(costAfter(costAfter(after, 0.5), 0.2)))).toBe(11.52)
})

test('a value that is not a cost is read as nothing kept', () => {
  for (const bad of [null, 'x', {}, { past: -1, now: 1 }, { past: NaN, now: 1 }, { past: '1', now: 1 }]) {
    expect([bad, costOf(bad)]).toEqual([bad, null])
    expect([bad, spentOf(bad)]).toEqual([bad, null])
  }
})

test('the spent box adds the kept run to the counter when the program starts again', { options: { panels: ALL } }, async ($, on) => {
  await started($, on, { cost: { past: 6, now: 10.82 } }, { usd: 0.5 })
  expect(await drawn($)).toContain('$17.32')
})

test('the spent box keeps adding up after a measure reports the counter', { options: { panels: ALL } }, async ($, on) => {
  const cost = { usd: 0 as number | null }
  await started($, on, { cost: { past: 6, now: 10.82 } }, cost)
  cost.usd = 0.5
  await measure($, 0.5)
  expect(await drawn($)).toContain('$17.32')
})

test('a measure without a cost leaves the shown total as it was', { options: { panels: ALL } }, async ($, on) => {
  const cost = { usd: 4.8 as number | null }
  await started($, on, {}, cost)
  cost.usd = null
  await $.session.measure({ context: { window: 200000, tokens: 1000 }, rateLimits: [], changed: [] } as never)
  expect(await drawn($)).toContain('$4.80')
})

test('a measure that comes late with an older cost is no restart: nothing counts twice', { options: { panels: ALL } }, async ($, on) => {
  const cost = { usd: 4.8 as number | null }
  await started($, on, {}, cost)
  cost.usd = 5.2
  await measure($, 5.2)
  await measure($, 5)
  expect(await drawn($)).toContain('$5.20')
})

test('a cost written while the counter was being read is read again', { options: { panels: ALL } }, async ($, on) => {
  const cost = { usd: 4.8 as number | null }
  const { put } = await started($, on, {}, cost)
  let reads = 0
  // The first reading is 5; before it is written, another hook writes 9. One reading looks at the cost twice.
  Object.defineProperty(cost, 'usd', {
    get: () => {
      reads += 1
      if (reads === 1) put('cost', { past: 0, now: 9 })
      return reads <= 2 ? 5 : 9
    },
  })
  await measure($, 5)
  expect(await drawn($)).toContain('$9.00')
})

test('every write of the cost carries lasts "transcript"', { options: { panels: ALL } }, async ($, on) => {
  on('turn.start', () => ({ turnId: 't1' }) as never)
  const cost = { usd: 4.8 as number | null }
  const { writes } = await started($, on, {}, cost)
  cost.usd = 6.1
  await measure($, 6.1)
  await $.turn.start({ text: 'again', turnId: 't1' } as never)
  const mine = writes.filter(w => w.key === 'cost')
  expect(mine.length).toBeGreaterThan(0)
  for (const w of mine) expect([w.key, w.lasts]).toEqual([w.key, 'transcript'])
})
