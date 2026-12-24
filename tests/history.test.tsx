import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'

import { DEFAULT_MAIN, listOf } from '../parts/flightdeck/hooks/core'
import { noteLine } from '../parts/flightdeck/hooks/history'
import type { Past } from '../parts/flightdeck/hooks/history'
import { beat, gather } from '../parts/flightdeck/hooks/stats'
import type { Beat, Main } from '../types'

const MIN = 60_000
const NOW = new Date(2026, 11, 24, 12, 0).getTime()
const iso = (ms: number) => new Date(ms).toISOString()
const T0 = NOW - 10 * MIN

const row = (o: Record<string, unknown>) => JSON.stringify(o)
const call = (requestId: string, id: string, at: number) =>
  row({ type: 'assistant', requestId, isSidechain: false, timestamp: iso(at), message: { role: 'assistant', content: [{ type: 'tool_use', id, name: 'Bash', input: {} }] } })
const result = (id: string, at: number, isError = false, content = 'ok') =>
  row({ type: 'user', isSidechain: false, timestamp: iso(at), message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: id, is_error: isError, content }] } })

test('noteLine counts each request and call once, and skips what is refused or only quoted', () => {
  const past: Past = { requests: new Set(), calls: new Map() }
  const lines = [
    call('req_1', 't1', T0),
    call('req_1', 't1x', T0),
    result('t1', T0 + MIN),
    result('t2', T0 + MIN, true, 'boom'),
    result('t3', T0 + MIN, true, '<tool_use_error>This call has not run, because the user said no</tool_use_error>'),
    result('t1', T0 + MIN),
    // A web search: its own id is inside its result.
    row({ type: 'user', timestamp: iso(T0), message: { content: [{ tool_use_id: 't4', type: 'tool_result', content: 'ok' }] }, toolUseResult: { results: [{ tool_use_id: 'srvtoolu_1', content: [] }] } }),
    row({ type: 'assistant', requestId: 'req_9', isSidechain: false, timestamp: iso(T0), message: { role: 'assistant', content: [{ type: 'text', text: '"requestId":"fake" "type":"tool_result" "tool_use_id":"fake"' }] } }),
    '{"type":"user","timestamp":"2026-12-24T10:0',
    '',
  ]
  for (const line of lines) noteLine(past, line, true)
  expect([...past.requests]).toEqual(['req_1', 'req_9'])
  expect([...past.calls.keys()].sort()).toEqual(['t1', 't2', 't4'])
  expect(past.calls.get('t2')).toEqual({ at: Math.floor((T0 + MIN) / MIN), calls: 1, errors: 1 })
})

test('noteLine of a subagent file adds its calls but no request', () => {
  const past: Past = { requests: new Set(), calls: new Map() }
  noteLine(past, call('req_a', 'a1', T0), false)
  noteLine(past, result('a1', T0 + MIN), false)
  expect(past.requests.size).toBe(0)
  expect(past.calls.has('a1')).toBe(true)
})

test('gather over a list gives the same totals as beat applied one call at a time', () => {
  let one: Beat[] = []
  const minutes = Array.from({ length: 300 }, (_, i) => NOW / MIN - 2 * 1440 + i * 7)
  for (const m of minutes) one = beat(one, m, m % 3 === 0)
  const all = gather(minutes.map(m => ({ at: m, calls: 1, errors: m % 3 === 0 ? 1 : 0 })), minutes[minutes.length - 1]!)
  const sum = (list: Beat[]) => list.reduce((n, b) => n + b.calls, 0)
  expect(sum(all)).toBe(sum(one))
  expect(sum(all)).toBe(300)
  expect(all.reduce((n, b) => n + b.errors, 0)).toBe(one.reduce((n, b) => n + b.errors, 0))
})

// A session's file on the fake disk: a line that spans the read chunks (3 MB of padding), seven requests, three calls in
// the main file and one in its agent's file.
const LINES = [
  call('req_1', 't1', T0),
  result('t1', T0 + MIN),
  call('req_2', 't2', T0 + 2 * MIN),
  result('t2', T0 + 3 * MIN, true, 'boom'),
  row({ type: 'user', isSidechain: false, timestamp: iso(T0 + 4 * MIN), message: { role: 'user', content: 'x'.repeat(3 * 1024 * 1024) } }),
  call('req_3', 't3', T0 + 5 * MIN),
  result('t3', T0 + 6 * MIN),
  call('req_4', 't4', T0 + 7 * MIN),
  call('req_5', 't5', T0 + 8 * MIN),
  call('req_6', 't6', T0 + 8 * MIN),
  call('req_7', 't7', T0 + 8 * MIN),
]
const MAIN_FILE = LINES.join('\n') + '\n'
const AGENT_FILE = result('a1', T0 + 9 * MIN) + '\n'
const TRANSCRIPT = '/s/abc.jsonl'

// Like tests/panels.test.tsx: the state is a map, and the file reads are answered from the two files above.
function computer(on: On, stored: Record<string, unknown>) {
  const clock = mock.clock(on, { now: NOW })
  const state = new Map<string, unknown>(Object.entries(stored))
  const reads = { count: 0, broken: false }
  on('session.cwd', () => ({ value: '/work' }))
  on('session.start', () => ({ cwd: '/work' }))
  on('env.get', () => ({ value: undefined }))
  on('config.list', () => ({ value: [] }) as never)
  on('store.get', () => ({ value: null }) as never)
  on('store.set', () => ({ value: { isSet: true, version: 2 } }) as never)
  on('state.get', (_$, e) => ({ value: { value: state.get(e.key), version: state.has(e.key) ? 1 : 0 } }) as never)
  on('state.set', (_$, e) => (state.set(e.key, e.value), { value: { isSet: true, version: 1 } }) as never)
  on('session.end', () => ({ sessionId: 's' }) as never)
  on('ui.log', () => ({ value: undefined }))
  on('ui.toast', () => ({ value: undefined }))
  on('ui.status', () => ({ value: undefined }))
  on('ui.open', () => ({ value: { isPlaced: true as const } }))
  on('command.register', (_$, e) => ({ value: { command: e.name } }))
  on('tool.register', () => ({ value: { tool: 'mcp__hivemind__design' } }))
  on('session.info', () => ({ value: { transcriptPath: TRANSCRIPT } }) as never)
  on('session.usage', () => ({ value: { startedAt: 0, context: { window: 200000, tokens: 120000 }, rateLimits: [] } }) as never)
  on('session.state', (_$, e) => ({ status: e.status }) as never)
  on('session.measure', (_$, e) => ({ changed: e.changed }) as never)
  on('fs.exists', (_$, e) => ({ value: e.path === TRANSCRIPT }) as never)
  on('fs.stat', (_$, e) => {
    if (reads.broken) throw new Error('no stat')
    const size = e.path === TRANSCRIPT ? MAIN_FILE.length : AGENT_FILE.length
    return { value: { kind: 'file', size, mtimeMs: 0, isLink: false } } as never
  })
  on('fs.list', () => ({ value: [{ name: 'agent-1.jsonl', kind: 'file', size: 0, mtimeMs: 0, isLink: false }] }) as never)
  on('fs.read', (_$, e) => {
    reads.count += 1
    const text = e.path === TRANSCRIPT ? MAIN_FILE : AGENT_FILE
    const from = e.offset ?? 0
    const to = e.length === undefined ? text.length : from + e.length
    return { value: text.slice(from, to) } as never
  })
  return { clock, state, reads }
}

async function started($: Engine, on: On, stored: Record<string, unknown>, broken = false) {
  const made = computer(on, stored)
  made.reads.broken = broken
  const start = $.session.start({ surface: 'desktop', isInteractive: true, cwd: '/work' })
  await made.clock.advance(1000)
  await start
  for (let i = 0; i < 5; i++) await made.clock.advance(1000)
  return made
}

const minuteNow = Math.floor(NOW / MIN)

test('a session that began before the mod counted reads its file once and counts what it did', async ($, on) => {
  const { state, reads, clock } = await started($, on, {
    main: { ...DEFAULT_MAIN, steps: 5 },
    pulse: [{ at: minuteNow - 3, calls: 2, errors: 0 }],
  })
  const main = state.get('main') as Main
  expect(main.isWhole).toBe(true)
  expect(main.steps).toBe(7)
  const pulse = listOf<Beat>(state.get('pulse'))
  // The file's four calls replace the two counted before: the file holds them.
  expect(pulse.reduce((n, b) => n + b.calls, 0)).toBe(4)
  expect(pulse.reduce((n, b) => n + b.errors, 0)).toBe(1)
  const before = reads.count
  await $.session.start({ surface: 'desktop', isInteractive: true, cwd: '/work' })
  for (let i = 0; i < 5; i++) await clock.advance(1000)
  expect(reads.count).toBe(before)
})

test('a file that cannot be read leaves the main and the pulse as they were', async ($, on) => {
  const { state } = await started($, on, { main: { ...DEFAULT_MAIN, steps: 5 }, pulse: [{ at: minuteNow - 3, calls: 2, errors: 0 }] }, true)
  expect((state.get('main') as Main).steps).toBe(5)
  expect((state.get('main') as Main).isWhole).toBe(false)
  expect(listOf<Beat>(state.get('pulse'))).toEqual([{ at: minuteNow - 3, calls: 2, errors: 0 }])
})
