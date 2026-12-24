import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'

import { addCard, agentCount, normalizeCard, redact, stepLoop } from '../parts/flightdeck/hooks/core'
import type { Loop } from '../types'
import type { AgentCard } from '../types'
import { noteLine } from '../parts/flightdeck/hooks/history'
import type { Past } from '../parts/flightdeck/hooks/history'

const MIN = 60_000
const HOUR = 60 * MIN
const NOW = new Date(2026, 11, 24, 12, 0).getTime()
const iso = (ms: number) => new Date(ms).toISOString()
const row = (o: Record<string, unknown>) => JSON.stringify(o)
const T0 = NOW - 10 * MIN
const ALL = 'main,fuel,architect,gate,agents,loops,receipt,level,pulse,spend,log'

// The cards the agents store keeps, as the spawn hook adds them: one agent per id, `n` counted by the reducer.
const card = (id: string, status = 'done') => ({ ...normalizeCard({}), id, description: `task ${id}`, status })

// ---- agents: the count is every agent of the session, not the cards kept

test('thirty finished agents: 24 cards kept, and the count is 30', () => {
  let cards: AgentCard[] = []
  for (let i = 1; i <= 30; i += 1) cards = addCard(cards, card(`a${i}`))
  expect(cards.length).toBe(24)
  expect(agentCount(cards)).toBe(30)
  expect(cards[0]?.n).toBe(7)
})

test('thirty running agents: none is dropped', () => {
  let cards: AgentCard[] = []
  for (let i = 1; i <= 30; i += 1) cards = addCard(cards, card(`a${i}`, 'running'))
  expect(cards.length).toBe(30)
  expect(agentCount(cards)).toBe(30)
})

test('an agent resumed under its id does not raise the count', () => {
  let cards = addCard([], card('a1'))
  cards = addCard(cards, card('a1', 'running'))
  expect([cards.length, agentCount(cards), cards[0]?.n]).toEqual([1, 1, 1])
})

test('old stored cards that have no number count by their length', () => {
  const old = [{ id: 'a' }, { id: 'b' }, { id: 'c' }].map(normalizeCard)
  expect(agentCount(old)).toBe(3)
  expect(addCard(old, card('d')).at(-1)?.n).toBe(4)
})

test('seventy loops count seventy', () => {
  let loops: Loop[] = []
  for (let i = 0; i < 70; i += 1) loops = stepLoop(loops, `loop${i}`, i)
  expect(loops.length).toBe(70)
})

test('thirty spawns in one turn: the header says thirty, and the receipt says thirty agents', { options: { panels: 'agents' } }, async ($, on) => {
  on('turn.start', () => ({ turnId: 't' }) as never)
  on('turn.complete', () => ({ text: '' }) as never)
  on('agent.spawn', (_$, e) => ({ agentId: `id-${String(e.description)}`, model: 'claude-haiku-5-5' }) as never)
  const { clock, state } = computer(on, [])
  const start = $.session.start({ surface: 'desktop', isInteractive: true, cwd: '/work' })
  await clock.advance(1000)
  await start
  await $.turn.start({ text: 'go', turnId: 't1' } as never)
  for (let i = 1; i <= 30; i += 1) await $.agent.spawn({ subagentType: 'agent', name: `a${i}`, description: `task ${i}` } as never)
  await clock.advance(1000)
  expect(await drawn($, 66, 'desktop')).toContain('30 total')
  await $.turn.complete({ reason: 'answer', text: '', answer: '', turnId: 't1', durationMs: 1, isAborted: false } as never)
  expect((state.get('receipt') as { agents: number }).agents).toBe(30)
})

// ---- history: the request of a line is its own, not one inside a tool's input

test('a requestId inside a tool input is not the request of its line', () => {
  const past: Past = { until: Infinity, requests: new Set(), calls: new Map() }
  const line = row({
    type: 'assistant',
    isSidechain: false,
    timestamp: iso(T0),
    message: { role: 'assistant', content: [{ type: 'tool_use', id: 'b1', name: 'browser', input: { requestId: '42.7' } }] },
    requestId: 'req_A',
  })
  noteLine(past, line, true)
  noteLine(past, line, true)
  expect([...past.requests]).toEqual(['req_A'])
})

test('a user line with a requestId in its result counts no request', () => {
  const past: Past = { until: Infinity, requests: new Set(), calls: new Map() }
  noteLine(past, row({
    type: 'user',
    isSidechain: false,
    timestamp: iso(T0),
    message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 't9', content: [{ type: 'text', text: 'ok' }], requestId: 'req_U' }] },
  }), true)
  expect([...past.requests]).toEqual([])
  expect([...past.calls.keys()]).toEqual(['t9'])
})

// ---- the log: three more kinds of key are masked

test('a key in a header, in an address, or as an address\'s user is masked', () => {
  const cases: [string, string][] = [
    ['curl -H "X-Auth-Key: abc123def456" u', 'curl -H "X-Auth-Key: •••" u'],
    ['curl "https://x.io/?key=AbC123secretvalue&page=2"', 'curl "https://x.io/?key=•••&page=2"'],
    ['git remote add o https://abc123tokenvalue@github.com/a/b', 'git remote add o https://•••@github.com/a/b'],
  ]
  for (const [input, masked] of cases) expect([input, redact(input)]).toEqual([input, masked])
})

test('those keys are hidden in every form they are written in', () => {
  const key = 'AbC123secretvalue99'
  const forms = [
    `{"X-Auth-Key": "${key}"}`,
    `{'X-Auth-Key': '${key}'}`,
    `-d "{\\"X-Auth-Key\\": \\"${key}\\"}"`,
    `git clone https://${key}:x-oauth-basic@github.com/a/b`,
    `git clone https://${key}:@github.com/a/b`,
    `https://s3.x/?X-Amz-Date=1&X-Amz-Signature=${key}&b=2`,
    `https://s.x/?X-Goog-Signature=${key}`,
    `https://x.io/?subscription-key=${key}`,
  ]
  for (const form of forms) expect([form, redact(form).includes(key)]).toEqual([form, false])
  expect(redact(`{"X-Auth-Key": "${key}", "page": "2"}`)).toBe('{"X-Auth-Key": "•••", "page": "2"}')
})

test('text that only looks like those keys stays readable', () => {
  const plain = ['git clone ssh://git@github.com/a/b', 'curl "https://x.io/?page=2"', 'max-key: 5']
  for (const input of plain) expect([input, redact(input)]).toEqual([input, input])
})

test('the three new patterns run in linear time on long inputs', () => {
  const blocks = ['x-', '?key=', '://a', '?a-', 'x-key:', '://aaaaaaaaaaaaaaaaaaaa:', 'a']
  redact('warm up')
  for (const block of blocks) {
    const input = block.repeat(Math.ceil(200_000 / block.length)).slice(0, 200_000)
    let took = Infinity
    for (let i = 0; i < 3 && took >= 300; i += 1) {
      const started = performance.now()
      redact(input)
      took = Math.min(took, performance.now() - started)
    }
    expect([block, took < 300]).toEqual([block, true])
  }
})

// ---- fuel: a limit whose reset has passed is not drawn

function computer(on: On, rateLimits: { kind: string; percentUsed: number; resetsAt: string }[]) {
  const clock = mock.clock(on, { now: NOW })
  const store = new Map<string, unknown>()
  const state = new Map<string, unknown>()
  on('session.cwd', () => ({ value: '/work' }))
  on('session.start', () => ({ cwd: '/work' }))
  on('env.get', () => ({ value: undefined }))
  on('config.list', () => ({ value: [] }) as never)
  on('store.get', (_$, e) => ({ value: store.has(e.key) ? store.get(e.key) : null }) as never)
  on('store.set', (_$, e) => (store.set(e.key, e.value), { value: { isSet: true, version: 2 } }) as never)
  on('state.get', (_$, e) => ({ value: { value: state.get(e.key), version: state.has(e.key) ? 1 : 0 } }) as never)
  on('state.set', (_$, e) => (state.set(e.key, e.value), { value: { isSet: true, version: 1 } }) as never)
  on('session.end', () => ({ sessionId: 's' }) as never)
  on('ui.log', () => ({ value: undefined }))
  on('ui.toast', () => ({ value: undefined }))
  on('ui.status', () => ({ value: undefined }))
  on('ui.open', () => ({ value: { isPlaced: true as const } }))
  on('command.register', (_$, e) => ({ value: { command: e.name } }))
  on('tool.register', () => ({ value: { tool: 'mcp__hivemind__design' } }))
  on('session.usage', () => ({ value: { startedAt: 0, context: { window: 200000, tokens: 120000 }, rateLimits } }))
  on('session.state', (_$, e) => ({ status: e.status }) as never)
  on('session.measure', (_$, e) => ({ changed: e.changed }) as never)
  on('ui.render', () => ({ type: 'Text', props: {}, children: ['stock row'] }))
  return { clock, state }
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

async function fuelOf($: Engine, on: On, rateLimits: { kind: string; percentUsed: number; resetsAt: string }[]) {
  const { clock } = computer(on, rateLimits)
  const start = $.session.start({ surface: 'desktop', isInteractive: true, cwd: '/work' })
  await clock.advance(1000)
  await start
  return drawn($, 66, 'desktop')
}

test('a five-hour limit at 100% whose reset has passed is not drawn', { options: { panels: ALL } }, async ($, on) => {
  const text = await fuelOf($, on, [{ kind: 'five_hour', percentUsed: 100, resetsAt: iso(NOW - MIN) }])
  expect(text).not.toContain('FUEL')
  expect(text).not.toContain('100%')
})

test('an expired limit is left out, and a weekly one still to come is drawn', { options: { panels: ALL } }, async ($, on) => {
  const text = await fuelOf($, on, [
    { kind: 'five_hour', percentUsed: 100, resetsAt: iso(NOW - MIN) },
    { kind: 'seven_day', percentUsed: 40, resetsAt: iso(NOW + 48 * HOUR) },
  ])
  expect(text).toContain('FUEL')
  expect(text).toContain('40%')
  expect(text).not.toContain('100%')
})

test('a five-hour limit at 100% with its reset to come is drawn', { options: { panels: ALL } }, async ($, on) => {
  const text = await fuelOf($, on, [{ kind: 'five_hour', percentUsed: 100, resetsAt: iso(NOW + 4 * HOUR) }])
  expect(text).toContain('FUEL')
  expect(text).toContain('100%')
})
