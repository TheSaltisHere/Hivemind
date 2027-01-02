import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'

import { WINDOW_COLORS, fmtUsd, gateSummary, keptGate, keptMain, normalizeGate, recordCheck } from '../parts/flightdeck/hooks/core'
import { PERIODS } from '../parts/flightdeck/hooks/stats'
import { THEMES, THEME_NAMES } from '../parts/themes'

// Mid-afternoon, so the five-hour window below is an hour old and its empty time reads as 12:10 PM.
const NOW = new Date(2026, 11, 24, 12, 0).getTime()
const HOUR = 60 * 60_000
const ALL = 'main,fuel,architect,gate,agents,loops,receipt,level,pulse,spend,log'
const WITHOUT_FUEL = 'main,architect,gate,agents,loops,receipt,level,pulse,spend,log'
const WITHOUT_SPEND = 'main,fuel,architect,gate,agents,loops,receipt,level,pulse,log'
const KEPT = ['main', 'gate', 'log', 'pulse', 'receipt']

// The store and the state start empty; the state is answered from a map, as the store is. The host's cost is `cost`:
// what session.usage reports, or a broken read when `broken`.
function computer(on: On, five: { percentUsed: number; resetsAt: string } | null, cost: { usd: number | null; broken?: boolean }) {
  const clock = mock.clock(on, { now: NOW })
  const store = new Map<string, unknown>()
  const state = new Map<string, unknown>()
  const writes: { key: string; lasts?: string }[] = []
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
  on('state.set', (_$, e) => (writes.push({ key: e.key, lasts: e.lasts }), state.set(e.key, e.value), { value: { isSet: true, version: 1 } }) as never)
  on('session.end', () => ({ sessionId: 's' }) as never)
  on('ui.log', () => ({ value: undefined }))
  on('ui.toast', () => ({ value: undefined }))
  on('ui.status', () => ({ value: undefined }))
  on('ui.open', () => ({ value: { isPlaced: true as const } }))
  on('command.register', (_$, e) => ({ value: { command: e.name } }))
  on('tool.register', () => ({ value: { tool: 'mcp__hivemind__design' } }))
  on('session.usage', () => {
    if (cost.broken) throw new Error('no usage answer')
    return {
      value: {
        startedAt: 0,
        context: { window: 200000, tokens: 120000 },
        rateLimits: five ? [{ kind: 'five_hour', percentUsed: five.percentUsed, resetsAt: five.resetsAt }] : [],
        ...(cost.usd === null ? {} : { cost: { usd: cost.usd } }),
      },
    } as never
  })
  on('session.state', (_$, e) => ({ status: e.status }) as never)
  on('session.measure', (_$, e) => ({ changed: e.changed }) as never)
  on('ui.render', () => ({ type: 'Text', props: {}, children: ['stock row'] }))
  return { clock, store, state, writes }
}

// Every box with something in it: a limit near its cap, a level, calls in the last minutes, the session's cost, a wait.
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
  view: {},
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
async function started($: Engine, on: On, atoms: Record<string, unknown>, five: typeof FIVE | null = FIVE, cost: { usd: number | null; broken?: boolean } = { usd: 4.8 }) {
  const { clock, store, state, writes } = computer(on, five, cost)
  const start = $.session.start({ surface: 'desktop', isInteractive: true, cwd: '/work' })
  await clock.advance(1000)
  await start
  for (const [key, value] of Object.entries(atoms)) state.set(key, value)
  return { clock, store, state, writes }
}

const count = (text: string, part: string) => text.split(part).length - 1

// The pulse's drawing on desktop: its blocks, as the svg source gives them.
const RECT = /<rect x="([\d.]+)" y="([\d.]+)" width="[\d.]+" height="5" rx="1" fill="([^"]+)" opacity="([\d.]+)"\/>/g
async function pulseSource($: Engine, bodyColumns: number) {
  const svgs = nodesIn(await $.ui.render(PANE(bodyColumns, 'desktop'))).filter(n => n.type === 'Svg' && /action/.test(String(n.props?.alt ?? '')))
  return svgs.map(n => String(n.props?.source ?? '')).join('')
}
async function pulseRects($: Engine, bodyColumns: number) {
  return [...(await pulseSource($, bodyColumns)).matchAll(RECT)].map(m => ({ x: Number(m[1]), y: Number(m[2]), fill: m[3] ?? '', opacity: Number(m[4]) }))
}
// Every node of a drawn tree, at any depth.
type Drawn = { type?: string; props?: Record<string, unknown>; children?: unknown }
function nodesIn(value: unknown, out: Drawn[] = []): Drawn[] {
  if (Array.isArray(value)) value.forEach(v => nodesIn(v, out))
  else if (value && typeof value === 'object') {
    if (typeof (value as Drawn).type === 'string') out.push(value as Drawn)
    for (const child of Object.values(value)) nodesIn(child, out)
  }
  return out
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
        for (const value of ['at this pace: empty around 12:10 PM', '640/700 XP', 'tests 12 · commits 5 · merges 2', '"value":"60"', 'all earned']) {
          expect([value, text.includes(value)]).toEqual([value, true])
        }
      }
    })
  }
}

test('a five-hour limit at 100 says it is used up until the reset, not when it empties', { options: { panels: ALL } }, async ($, on) => {
  await started($, on, SAVED, { percentUsed: 100, resetsAt: new Date(NOW + 4 * HOUR).toISOString() })
  const text = await drawn($, 66, 'desktop')
  expect(text.includes('used up until the reset')).toBe(true)
  expect(text.includes('empty around')).toBe(false)
})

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

const measured = ($: Engine, usd: number) =>
  $.session.measure({ context: { window: 200000, tokens: 1000 }, rateLimits: [], cost: { usd }, changed: ['cost'] } as never)

test('the spent box shows the cost the host gives, and an old stored spend is neither shown nor changed', { options: { panels: ALL } }, async ($, on) => {
  const { store } = await started($, on, {})
  store.set('spend', { '2026-12-24': 999 })
  const text = await drawn($, 66, 'desktop')
  expect(text).toContain('$4.80')
  expect(text).not.toContain('$999')
  expect(store.get('spend')).toEqual({ '2026-12-24': 999 })
})

test('the spent box follows the cost as a measure reports it', { options: { panels: ALL } }, async ($, on) => {
  const cost = { usd: 4.8 as number | null }
  await started($, on, {}, FIVE, cost)
  cost.usd = 6.25
  await $.session.measure({ context: { window: 200000, tokens: 1000 }, rateLimits: [], cost: { usd: 6.25 }, changed: ['cost'] } as never)
  expect(await drawn($, 66, 'desktop')).toContain('$6.25')
})

test('the cost is drawn once: in the spent box, or in the main box when the spend box is left out', { options: { panels: ALL } }, async ($, on) => {
  await started($, on, {})
  expect(count(await drawn($, 66, 'desktop'), '$4.80')).toBe(1)
})

test('with the spend box left out, the main box draws the cost once and no spent box', { options: { panels: WITHOUT_SPEND } }, async ($, on) => {
  await started($, on, {})
  const text = await drawn($, 66, 'desktop')
  expect(count(text, '$4.80')).toBe(1)
  expect(text).not.toContain('SPENT')
})

test('the spent box names the last turn\'s cost, and the receipt row does not repeat it', { options: { panels: ALL } }, async ($, on) => {
  on('turn.start', () => ({ turnId: 't1' }) as never)
  on('turn.complete', () => ({ text: '' }) as never)
  const cost = { usd: 10 as number | null }
  await started($, on, {}, FIVE, cost)
  await $.turn.start({ text: 'again', turnId: 't1' } as never)
  cost.usd = 10.5
  await measured($, 10.5)
  await $.turn.complete({ reason: 'answer', text: '', answer: '', turnId: 't1', durationMs: 1, isAborted: false } as never)
  const text = await drawn($, 66, 'desktop')
  expect(text).toContain('last turn $0.50')
  expect(count(text, '+$0.50')).toBe(0)
})

test('after a resume with an empty state, the cost is shown at once', { options: { panels: ALL } }, async ($, on) => {
  on('classic.SessionStart', () => ({ value: undefined }) as never)
  const cost = { usd: 7.5 as number | null }
  const { state } = await started($, on, {}, FIVE, cost)
  state.clear()
  await $.classic.SessionStart({ source: 'resume' } as never)
  expect(await drawn($, 66, 'desktop')).toContain('$7.50')
})

test('a failing cost read breaks no turn, and the cost stays as it was', { options: { panels: ALL } }, async ($, on) => {
  on('turn.start', () => ({ turnId: 't1' }) as never)
  const cost = { usd: 4.8 as number | null, broken: false }
  await started($, on, {}, FIVE, cost)
  cost.broken = true
  await $.turn.start({ text: 'again', turnId: 't1' } as never)
  expect(await drawn($, 66, 'desktop')).toContain('$4.80')
})

test('the kept values are written with lasts "transcript" in a turn with a tool call', { options: { panels: ALL } }, async ($, on) => {
  on('turn.start', () => ({ turnId: 't1' }) as never)
  on('turn.complete', () => ({ text: '' }) as never)
  on('tool.check', () => ({ decision: 'allow' }) as never)
  on('tool.call', () => Promise.resolve({ result: 'ok' }) as never)
  const { writes } = await started($, on, {})
  await $.turn.start({ text: 'edit it', turnId: 't1' } as never)
  await $.tool.check({ tool: 'Bash', input: { command: 'npm test' }, tool_use_id: 'c1' } as never)
  await $.tool.call({ tool: 'Bash', command: 'npm test', tool_use_id: 'c1' } as never)
  await $.turn.complete({ reason: 'answer', text: '', answer: '', turnId: 't1', durationMs: 1, isAborted: false } as never)

  const kept = writes.filter(w => KEPT.includes(w.key))
  expect([...new Set(kept.map(w => w.key))].sort()).toEqual([...KEPT].sort())
  for (const w of kept) expect([w.key, w.lasts]).toEqual([w.key, 'transcript'])
})

test('a plugin\'s own write of the main box is kept as written, running or not', { options: { panels: ALL } }, async ($, on) => {
  on('turn.start', () => ({ turnId: 't1' }) as never)
  const { state } = await started($, on, {})
  await $.turn.start({ text: 'again', turnId: 't1' } as never)
  expect((state.get('main') as { isRunning: boolean }).isRunning).toBe(true)
})

test('a kept main comes back idle, with its steps kept', () => {
  const back = keptMain({ model: 'claude-opus-5-5', effort: 'high', mode: 'auto', steps: 12, isRunning: true, speed: { ttftMs: 300 } })
  expect(back).toEqual({ model: 'claude-opus-5-5', effort: 'high', mode: 'auto', steps: 12, isRunning: false, speed: null, isWhole: false })
  expect(keptMain(null)).toEqual({ model: '', effort: '', mode: '', steps: 0, isRunning: false, speed: null, isWhole: false })
})

test('a kept gate comes back with no question open, and the same total', () => {
  const stored = {
    recent: [
      { id: 'a', bucket: 'shell', verdict: 'ask', inSubagent: false, detail: 'Bash → npm test' },
      { id: 'b', bucket: 'file', verdict: 'cleared', inSubagent: false, detail: 'Read → x' },
    ],
    totals: {
      file: { rule: 0, ask: 0, cleared: 1, deny: 0 },
      shell: { rule: 0, ask: 1, cleared: 0, deny: 0 },
      other: { rule: 0, ask: 0, cleared: 0, deny: 0 },
    },
  }
  const back = keptGate(stored)
  expect(back.recent.map(c => c.verdict)).toEqual(['deny', 'cleared'])
  expect(gateSummary(back).total).toBe(gateSummary(normalizeGate(stored)).total)
  expect(back.totals.shell).toEqual({ rule: 0, ask: 0, cleared: 0, deny: 1 })
})

test('an old pulse kept from before is not drawn as new', { options: { panels: ALL } }, async ($, on) => {
  await started($, on, { pulse: [{ at: Math.floor(NOW / 60_000) - 31 * 1440, calls: 3, errors: 0 }] })
  expect(await drawn($, 66, 'desktop')).not.toContain('PULSE')
})

test('the menu on the pulse picks how far back it looks', { options: { panels: 'pulse' } }, async ($, on) => {
  const { state } = await started($, on, { pulse: [{ at: Math.floor(NOW / 60_000) - 100, calls: 3, errors: 1 }] })
  // Nothing in the last hour: the box is there all the same, so that its menu can be reached.
  const before = await drawn($, 66, 'desktop')
  expect(before).toContain('PULSE')
  expect(before).not.toContain('█')

  await $.ui.select({ plugin: 'hivemind', key: 'pulse-for', value: '1440' } as never)
  expect((state.get('view') as { pulseFor: number }).pulseFor).toBe(1440)
  const after = await drawn($, 66, 'desktop')
  expect(after).toContain('3 actions')

  // A period of an earlier version falls back to the first one.
  state.set('view', { pulseFor: 180 })
  expect(await drawn($, 66, 'desktop')).toContain('"value":"60"')
})

test('the bars of each period fill the width they have, up to 30', { options: { panels: 'pulse' } }, async ($, on) => {
  const { state } = await started($, on, { pulse: [{ at: Math.floor(NOW / 60_000) - 100, calls: 3, errors: 1 }] })
  // 20 cells at the narrowest: each bar stands for twice the time there.
  for (const [width, counts] of [[24, [15, 12, 14, 15]], [40, [30, 24, 28, 30]], [66, [30, 24, 28, 30]]] as const) {
    for (const [i, period] of PERIODS.entries()) {
      state.set('view', { pulseFor: period.minutes })
      const boxes = (await pulseRects($, width)).length / 8
      expect([width, period.minutes, boxes]).toEqual([width, period.minutes, counts[i]])
    }
  }
})

test('the pulse says how many actions ran and how many failed, and where its bars start and end', { options: { panels: 'pulse' } }, async ($, on) => {
  const now = Math.floor(NOW / 60_000)
  const { state } = await started($, on, { pulse: [{ at: now - 100, calls: 5, errors: 1 }, { at: now, calls: 2, errors: 0 }] })
  // The last hour holds the two calls of now: the one that failed is older than that.
  const hour = await drawn($, 66, 'desktop')
  expect(hour).toContain('2 actions')
  expect(hour).not.toContain('failed')
  expect(hour).toContain('1 hour ago')
  expect(hour).toContain('now')

  state.set('view', { pulseFor: 1440 })
  const day = await drawn($, 66, 'desktop')
  expect(day).toContain('7 actions')
  expect(day).toContain('1 failed')
  expect(day).toContain('24 hours ago')
})

test('a bar is as many blocks lit as its share of the busiest one, and its top block red where something failed', { options: { panels: 'pulse' } }, async ($, on) => {
  const now = Math.floor(NOW / 60_000)
  await started($, on, { pulse: [{ at: now - 20, calls: 8, errors: 0 }, { at: now - 10, calls: 4, errors: 1 }] })
  const rects = await pulseRects($, 66)
  expect(rects).toHaveLength(240)
  const lit = new Map<number, number>()
  for (const r of rects.filter(r => r.opacity >= 0.55)) lit.set(r.x, (lit.get(r.x) ?? 0) + 1)
  expect([...lit.values()]).toEqual([8, 4])
  const red = rects.filter(r => r.fill === WINDOW_COLORS.dark.warn)
  expect(red).toHaveLength(1)
  expect([red[0]?.x, red[0]?.y, red[0]?.opacity]).toEqual([[...lit.keys()][1], 26, 1])
  expect(new Set(rects.map(r => r.fill)).size).toBe(3)
})

test('with the window mode unknown, the pulse drawing still uses hex colours only', { options: { panels: 'pulse' } }, async ($, on) => {
  await started($, on, { pulse: [{ at: Math.floor(NOW / 60_000), calls: 2, errors: 0 }] })
  const source = await pulseSource($, 66)
  expect(source).not.toContain('success')
  expect(source).not.toContain('error')
  expect(source).toContain(WINDOW_COLORS.dark.gate)
})

test('on a light window the pulse drawing uses the light green', { options: { panels: 'pulse' } }, async ($, on) => {
  await started($, on, { pulse: [{ at: Math.floor(NOW / 60_000), calls: 2, errors: 0 }], windowMode: 'light' })
  expect(await pulseSource($, 66)).toContain('#187231')
})

test('the pulse says its count beside its title when there is room, and on a line of its own when not', { options: { panels: 'pulse' } }, async ($, on) => {
  await started($, on, { pulse: [{ at: Math.floor(NOW / 60_000), calls: 2, errors: 0 }] })
  const wide = nodesIn(await $.ui.render(PANE(66, 'desktop')))
  expect(wide.some(n => n.type === 'Text' && JSON.stringify(n).includes('PULSE') && JSON.stringify(n).includes('2 actions'))).toBe(true)
  const narrow = nodesIn(await $.ui.render(PANE(40, 'desktop')))
  expect(narrow.some(n => n.type === 'Text' && JSON.stringify(n).includes('PULSE') && JSON.stringify(n).includes('2 actions'))).toBe(false)
  expect(narrow.some(n => n.type === 'Text' && JSON.stringify(n).includes('2 actions'))).toBe(true)
  expect(narrow.some(n => n.type === 'Text' && JSON.stringify(n).includes('PULSE'))).toBe(true)
})

test('the drawn pulse has the sentence as its plain alt text', { options: { panels: 'pulse' } }, async ($, on) => {
  const now = Math.floor(NOW / 60_000)
  const { state } = await started($, on, { pulse: [{ at: now - 100, calls: 5, errors: 1 }, { at: now, calls: 2, errors: 0 }] })
  state.set('view', { pulseFor: 1440 })
  const tree = await $.ui.render(PANE(66, 'desktop'))
  const alts = nodesIn(tree).filter(n => n.type === 'Svg').map(n => String(n.props?.alt ?? ''))
  expect(alts).toEqual(['7 actions, 1 failed in the last 24 hours'])
})

test('one action is said as one', { options: { panels: 'pulse' } }, async ($, on) => {
  await started($, on, { pulse: [{ at: Math.floor(NOW / 60_000), calls: 1, errors: 0 }] })
  const text = await drawn($, 66, 'desktop')
  expect(text).toContain('1 action')
  expect(text).not.toContain('1 actions')
})

test('on the terminal the pulse draws its bars as glyphs, and on desktop as boxes', { options: { panels: 'pulse' } }, async ($, on) => {
  await started($, on, { pulse: [{ at: Math.floor(NOW / 60_000), calls: 2, errors: 0 }] })
  const glyphs = (text: string) => [...text].filter(c => '▁▂▃▄▅▆▇█'.includes(c)).length
  expect(glyphs(await drawn($, 66, 'terminal'))).toBe(30)
  expect(glyphs(await drawn($, 24, 'terminal'))).toBe(15)
  expect(glyphs(await drawn($, 66, 'desktop'))).toBe(0)
})

test('a cost over a hundred dollars keeps its cents', () => {
  expect(fmtUsd(271.7130460600004)).toBe('$271.71')
})

test('a turn that starts shows the cost as it is now, with no measure in between', { options: { panels: ALL } }, async ($, on) => {
  on('turn.start', () => ({ turnId: 't1' }) as never)
  const cost = { usd: 4.8 as number | null }
  await started($, on, {}, FIVE, cost)
  cost.usd = 6.1
  await $.turn.start({ text: 'again', turnId: 't1' } as never)
  expect(await drawn($, 66, 'desktop')).toContain('$6.10')
})

test('a clear writes none of the kept values, which would save them as zeros with the old conversation; a reset by command does', { options: { panels: ALL } }, async ($, on) => {
  const { writes } = await started($, on, {})
  writes.length = 0
  await $.session.end({ reason: 'clear' } as never)
  expect(writes.filter(w => KEPT.includes(w.key))).toEqual([])

  await $.command.run({ command: 'hivemind', args: 'reset' } as never)
  const kept = writes.filter(w => KEPT.includes(w.key))
  expect([...new Set(kept.map(w => w.key))].sort()).toEqual([...KEPT].sort())
  for (const w of kept) expect([w.key, w.lasts]).toEqual([w.key, 'transcript'])
})

test('opening a kind lists its last five checks, however many of another kind came after', { options: { panels: ALL } }, async ($, on) => {
  on('tool.check', () => ({ decision: 'allow' }) as never)
  const { state } = await started($, on, {})
  const check = (tool: string, input: object, id: string) => $.tool.check({ tool, input, tool_use_id: id } as never)
  for (let i = 0; i < 7; i += 1) await check('Read', { file_path: `/work/note${i}.md` }, `f${i}`)
  for (let i = 0; i < 120; i += 1) await check('Bash', { command: `echo ${i}` }, `b${i}`)

  const gate = normalizeGate(state.get('gate'))
  expect(gate.recent.length).toBe(40)
  expect(gate.totals.file.rule).toBe(7)
  expect(gate.totals.shell.rule).toBe(120)
  state.set('view', { gateOpen: 'file' })
  const text = await drawn($, 66, 'desktop')
  for (let i = 0; i < 7; i += 1) expect([i, text.includes(`note${i}.md`)]).toEqual([i, i >= 2])
})

test('a question still open stays, however many checks come after', () => {
  const check = (id: string, verdict: 'ask' | 'rule') => ({ id, bucket: 'shell' as const, verdict, inSubagent: false, detail: 'Bash' })
  let gate = recordCheck(normalizeGate(null), check('wait', 'ask'))
  for (let i = 0; i < 60; i += 1) gate = recordCheck(gate, check(`c${i}`, 'rule'))
  expect([gate.recent.length, gate.recent[0]?.id, gate.recent.at(-1)?.id]).toEqual([40, 'wait', 'c59'])
})

// The strings drawn under a node, at any depth, in the order they are drawn.
function textOf(node: unknown): string {
  if (typeof node === 'string') return node
  if (Array.isArray(node)) return node.map(textOf).join('')
  if (node && typeof node === 'object') return textOf((node as { children?: unknown }).children)
  return ''
}

test('the panels stand half a row apart on desktop, and touch on a terminal', { options: { panels: ALL } }, async ($, on) => {
  await started($, on, SAVED)
  // A panel's wrapper: the box whose child is the bordered panel with that text in it.
  const wrapperOf = (tree: unknown, title: string) =>
    nodesIn(tree).find(n => n.type === 'Box' && Array.isArray((n as { children?: unknown }).children) && ((n as { children: Drawn[] }).children).some(c => c.props?.borderStyle !== undefined && textOf(c).includes(title)))
  const logBox = (tree: unknown) => nodesIn(tree).find(n => n.props?.borderStyle !== undefined && textOf(n).startsWith('LOG · this session'))

  const desktop = await $.ui.render(PANE(66, 'desktop'))
  for (const title of ['FUEL', 'PULSE', 'LEVEL 7', 'SPENT']) expect([title, wrapperOf(desktop, title)?.props?.marginTop]).toEqual([title, 0.5])
  expect(wrapperOf(desktop, ' · main')?.props?.marginTop).toBe(undefined)
  expect(logBox(desktop)?.props?.marginTop).toBe(0.5)
  const holder = nodesIn(desktop).find(n => Array.isArray((n as { children?: unknown }).children) && ((n as { children: unknown[] }).children).includes(wrapperOf(desktop, 'FUEL')))
  // One box per panel drawn: the architect, agents and loops boxes have nothing to show here, so they are left out.
  expect((holder as { children: unknown[] }).children.length).toBe(ALL.split(',').length - 3)

  const terminal = await $.ui.render(PANE(66, 'terminal'))
  for (const title of ['FUEL', 'PULSE', 'LEVEL 7', 'SPENT', ' · main']) expect([title, wrapperOf(terminal, title)?.props?.marginTop]).toEqual([title, undefined])
  expect(logBox(terminal)?.props?.marginTop).toBe(1)
})

test('no gap is added where a connector already joins two panels', { options: { panels: ALL } }, async ($, on) => {
  const agent = { id: 'a1', type: 'Explore', model: 'claude-haiku-5-5', description: 'find the cards', status: 'running', spawnedAt: NOW - 60_000, endedAt: null, ctx: 1000, out: 10, steps: 3, lastStop: null, tools: [], answer: '' }
  const architect = { consults: [{ id: 'c', at: NOW - HOUR, endAt: NOW - HOUR + 1000, moment: 'before a plan' }], ids: ['a'], seen: [], lastAdvice: '' }
  const { state } = await started($, on, { ...SAVED, architect, agents: [agent], loops: [{ id: 'L1', steps: 2, lastAt: NOW, isDone: false }] })
  // The margin of each panel's wrapper, by the panel's name: with every panel drawn, there is one wrapper for each.
  const gaps = async () => {
    const names = ALL.split(',')
    const holder = nodesIn(await $.ui.render(PANE(66, 'desktop'))).find(n => (n as { children?: unknown[] }).children?.length === names.length) as { children: Drawn[] }
    return Object.fromEntries(names.map((name, i) => [name, holder.children[i]?.props?.marginTop ?? 0]))
  }
  // The gate hangs from the architect's connector, the loops from the agents' merge line; the log's own box holds its gap.
  const joined = { main: 0, fuel: 0.5, architect: 0.5, gate: 0, agents: 0.5, loops: 0, receipt: 0.5, level: 0.5, pulse: 0.5, spend: 0.5, log: 0 }
  expect(await gaps()).toEqual(joined)
  // With a card opened under it, the agents panel ends on a plain box, so the loops stand apart from it.
  state.set('view', { expanded: 'a1' })
  expect(await gaps()).toEqual({ ...joined, loops: 0.5 })
})

test('the titles of the agents, loops and log are in capitals, and the agents and loops titles take the agent colour', { options: { panels: ALL } }, async ($, on) => {
  const agent = { id: 'a1', type: 'Explore', model: 'claude-haiku-5-5', description: 'find the cards', status: 'running', spawnedAt: NOW - 60_000, endedAt: null, ctx: 1000, out: 10, steps: 3, lastStop: null, tools: [] }
  await started($, on, { ...SAVED, agents: [agent], loops: [{ id: 'L1', steps: 2, lastAt: NOW, isDone: false }], windowMode: 'dark' })
  const tree = await $.ui.render(PANE(66, 'desktop'))
  const text = JSON.stringify(tree)
  for (const title of ['AGENTS · 1 running · 1 total', 'OTHER LOOPS', 'LOG · this session']) expect([title, text.includes(title)]).toEqual([title, true])
  for (const old of ['agents · ', 'other loops', 'session log']) expect([old, text.includes(old)]).toEqual([old, false])
  for (const title of ['AGENTS · 1 running · 1 total', 'OTHER LOOPS']) {
    const node = nodesIn(tree).find(n => n.type === 'Text' && textOf(n) === title)
    expect([title, node?.props?.color, node?.props?.bold]).toEqual([title, WINDOW_COLORS.dark.agent, true])
  }
})

test('the reset time sits at the right edge of its fuel row, and a narrow row keeps its percentage', { options: { panels: ALL } }, async ($, on) => {
  await started($, on, SAVED)
  const fuelBox = (tree: unknown) => nodesIn(tree).find(n => n.props?.borderStyle !== undefined && textOf(n).startsWith('FUEL'))
  const wide = fuelBox(await $.ui.render(PANE(66, 'desktop')))
  const row = ((wide as { children: Drawn[] }).children).find(c => c.props?.justifyContent === 'space-between') as { children: Drawn[] }
  expect(textOf(row.children.at(-1))).toMatch(/^↻\S+$/)
  expect(textOf(row.children[0])).toContain('82%')
  expect(textOf(row.children[0])).not.toContain('↻')

  expect(textOf(fuelBox(await $.ui.render(PANE(24, 'desktop'))))).toContain('82%')
})

test('one check is said as one, and two as two', { options: { panels: ALL } }, async ($, on) => {
  const zero = { rule: 0, ask: 0, cleared: 0, deny: 0 }
  const { state } = await started($, on, {})
  state.set('gate', { recent: [{ id: 't1', bucket: 'shell', verdict: 'ask', inSubagent: false, detail: 'Bash → npm test' }], totals: { file: zero, shell: { ...zero, ask: 1 }, other: zero } })
  let text = await drawn($, 66, 'desktop')
  expect(text).toContain('1 check')
  expect(text).not.toContain('1 checks')

  state.set('gate', { recent: [], totals: { file: { ...zero, cleared: 1 }, shell: { ...zero, ask: 1 }, other: zero } })
  text = await drawn($, 66, 'desktop')
  expect(text).toContain('2 checks')
})

// Everything at once, for the themes: six helpers, one of them opened, a wait, an opened kind of check and a full log.
const totals = { file: { rule: 5, ask: 0, cleared: 9, deny: 1 }, shell: { rule: 0, ask: 2, cleared: 0, deny: 0 }, other: { rule: 0, ask: 0, cleared: 0, deny: 0 } }
const helper = (i: number, status = 'running') => ({ id: `a${i}`, type: 'Explore', model: 'claude-haiku-5-5', description: `find card ${i}`, status, spawnedAt: NOW - 60_000 - i, endedAt: status === 'running' ? null : NOW - 9000, ctx: 1000, out: 10, steps: 3, lastStop: null, tools: [], answer: '' })
const BUSY = {
  ...SAVED,
  windowMode: 'dark',
  main: { model: 'claude-opus-5-6', effort: 'high', mode: 'auto', steps: 12, isRunning: true, speed: { ttftMs: 900 } },
  gate: { recent: Array.from({ length: 40 }, (_, i) => ({ id: `g${i}`, bucket: 'shell', verdict: ['rule', 'cleared', 'ask', 'deny'][i % 4], inSubagent: i % 5 === 0, detail: 'Bash → npm test' })), totals },
  architect: { consults: [{ id: 'c', at: NOW - HOUR, endAt: NOW - HOUR / 2, moment: 'before a plan' }], ids: ['a'], seen: [], lastAdvice: 'keep it small' },
  agents: [helper(1), helper(2), helper(3), helper(4, 'done'), helper(5, 'failed'), helper(6, 'stopped')],
  loops: Array.from({ length: 30 }, (_, i) => ({ id: `L${i}`, steps: 2, lastAt: NOW, isDone: i % 2 === 0 })),
  waiting: { since: NOW - 90_000, on: 'permission prompt' },
  view: { gateOpen: 'shell', expanded: 'a1' },
}
// The words alone: a theme draws the marks and the bars.
const wordsOf = (tree: unknown) => textOf(tree as Drawn).replace(/[\s▰▱▮▯■●○◐◆◇━─·✗✓]/g, '')

test('the picture behind a panel keeps its height, however low the panel is', { options: { panels: ALL } }, async ($, on) => {
  const { state } = await started($, on, BUSY)
  state.set('theme', 'blueprint')
  state.set('windowMode', 'dark')
  const holding = nodesIn(await $.ui.render(PANE(46, 'desktop'))).filter(n => [n.children].flat(9).some(c => (c as { props?: { height?: number } } | undefined)?.props?.height === 1200))
  expect(holding.length > 5).toBe(true)
  // Without this the app presses it flat, and its pattern with it.
  expect(holding.every(n => n.props?.flexShrink === 0)).toBe(true)
})

for (const [theme, columns] of THEME_NAMES.flatMap(name => [24, 34, 46, 66, 120].map(size => [name, size] as const)))
  test(`${theme} says what the dashboard says without a theme at ${columns} columns, in pictures that are whole and not too long`, { options: { panels: ALL } }, async ($, on) => {
    const { state } = await started($, on, BUSY)
    const plain = await $.ui.render(PANE(columns, 'desktop'))
    state.set('theme', theme)
    state.set('windowMode', 'dark')
    const themed = await $.ui.render(PANE(columns, 'desktop'))

    expect(wordsOf(themed)).toBe(wordsOf(plain))
    const buttons = (tree: unknown) => nodesIn(tree).filter(n => n.type === 'Button' || n.type === 'Select').map(n => n.props?.key)
    expect(buttons(themed)).toEqual(buttons(plain))
    // All of it is sent again at every redraw.
    expect(JSON.stringify(themed).length).toBeLessThan(97_000)

    for (const { props } of nodesIn(themed).filter(n => n.type === 'Svg')) {
      expect(String(props?.source)).not.toMatch(/NaN|undefined|Infinity|(?:width|height|r)="-/)
    }
  })

test('a theme says what the dashboard says without one, with its helpers on cards, and in the small summary', { options: { panels: ALL } }, async ($, on) => {
  const { state } = await started($, on, { ...BUSY, agents: BUSY.agents.slice(2, 5) })

  for (const view of [{}, { layout: 'mini' }]) {
    state.set('view', view)
    state.set('theme', null)
    const plain = wordsOf(await $.ui.render(PANE(66, 'desktop')))
    state.set('windowMode', 'dark')

    for (const theme of THEME_NAMES) {
      state.set('theme', theme)
      expect(wordsOf(await $.ui.render(PANE(66, 'desktop')))).toBe(plain)
    }
  }
})

test('a terminal keeps its own look whatever theme the window has', { options: { panels: ALL } }, async ($, on) => {
  const { state } = await started($, on, BUSY)
  const before = await drawn($, 66, 'terminal')
  state.set('theme', 'dragon')
  state.set('windowMode', 'dark')
  expect(await drawn($, 66, 'terminal')).toBe(before)
})

test('the theme menu saves a theme, and Auto, Light and Dark are offered in every one', { options: { panels: ALL } }, async ($, on) => {
  on('theme.set', () => ({ value: { isDrawn: true, requestId: 'theme' } }) as never)
  const { store } = await started($, on, SAVED)
  await $.command.run({ command: 'hivemind', args: 'theme classic' } as never)
  const keys = async () => nodesIn(await $.ui.render(PANE(66, 'desktop'))).map(n => n.props?.key)
  const looks = ['look-auto', 'look-light', 'look-dark']
  expect((await keys()).filter(key => looks.includes(String(key)))).toEqual(looks)

  await $.ui.select({ plugin: 'hivemind', key: 'theme', value: 'dragon' } as never)
  expect(store.get('theme')).toBe('dragon')
  expect((await keys()).filter(key => looks.includes(String(key)))).toEqual(looks)
})

// The app paints a floating box over its brothers, save one that holds a floating box itself, and it centers a picture in a row.
test('no panel is hidden by what a theme puts behind it', { options: { panels: ALL } }, async ($, on) => {
  const { state } = await started($, on, SAVED)
  state.set('theme', 'dragon')
  state.set('windowMode', 'dark')
  const floats = (node: Drawn | undefined) => node?.props?.position === 'absolute'
  const framed = nodesIn(await $.ui.render(PANE(66, 'desktop'))).filter(node => floats((node.children as Drawn[] | undefined)?.[0]))
  expect(framed.length).toBeGreaterThan(5)

  for (const { children } of framed) {
    const [behind, panel] = children as Drawn[]
    expect(behind?.props?.flexDirection).toBe('column')
    expect((panel?.children as Drawn[]).some(floats)).toBe(true)
  }
})

test('every theme draws any share', () => {
  for (const name of THEME_NAMES) {
    const { art } = THEMES[name]('light')

    for (const share of [-1, 0, 0.5, 1, 3, NaN]) {
      const drawings = [40, 300].flatMap(width => [
        art.bar(width, share, { isHot: false, isMoving: true, pace: share }), art.level(width, share), art.speed?.(width, share) ?? '',
        ...['running', 'done', 'failed', 'stopped'].map(state => art.helper(width, share, share, state)),
      ])
      for (const source of drawings) expect(source).not.toMatch(/NaN|undefined|Infinity|(?:width|height|r)="-/)
    }
  }
})
