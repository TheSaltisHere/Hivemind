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
  const past: Past = { until: Infinity, requests: new Set(), calls: new Map() }
  const lines = [
    call('req_1', 't1', T0),
    call('req_1', 't1x', T0),
    result('t1', T0 + MIN),
    result('t2', T0 + MIN, true, 'boom'),
    result('t3', T0 + MIN, true, '<tool_use_error>This call has not run, because the user said no</tool_use_error>'),
    result('t1', T0 + MIN),
    result('t5', T0 + MIN, true, 'The user doesn\'t want to proceed with this tool use.'),
    result('t6', T0 + MIN, true, 'Permission to use Bash with command ls has been denied.'),
    // This one ran: the words are its own output.
    result('t7', T0 + MIN, true, 'Exit code 1\nremote: Permission to a/b.git has been denied'),
    // A web search: its own id is inside its result.
    row({ type: 'user', timestamp: iso(T0), message: { content: [{ tool_use_id: 't4', type: 'tool_result', content: 'ok' }] }, toolUseResult: { results: [{ tool_use_id: 'srvtoolu_1', content: [] }] } }),
    row({ type: 'assistant', requestId: 'req_9', isSidechain: false, timestamp: iso(T0), message: { role: 'assistant', content: [{ type: 'text', text: '"requestId":"fake" "type":"tool_result" "tool_use_id":"fake"' }] } }),
    '{"type":"user","timestamp":"2026-12-24T10:0',
    '',
  ]
  for (const line of lines) noteLine(past, line, true)
  expect([...past.requests]).toEqual(['req_1', 'req_9'])
  expect([...past.calls.keys()].sort()).toEqual(['t1', 't2', 't4', 't7'])
  expect(past.calls.get('t2')).toEqual({ at: Math.floor((T0 + MIN) / MIN), calls: 1, errors: 1 })
})

test('noteLine of a subagent file adds its calls but no request', () => {
  const past: Past = { until: Infinity, requests: new Set(), calls: new Map() }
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
// the main file, one in its agent's file and one in a workflow's agent's file (the workflow's journal is never read).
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
const WORKFLOW_FILE = result('w1', T0 + 9 * MIN) + '\n'
const JOURNAL_FILE = result('j1', T0 + 9 * MIN) + '\n'
// A row dated after any start in these tests: it must not be counted.
const LATE = result('late', NOW + 5 * MIN) + '\n'
const TRANSCRIPT = '/s/abc.jsonl'

type Opts = { broken?: boolean; slow?: boolean; late?: boolean }

// The host answers with the system's own path: C:\s\abc.jsonl on Windows.
const isMainFile = (path: string) => /[\\/]s[\\/]abc\.jsonl$/.test(path)
const isAgentFile = (path: string) => /[\\/]s[\\/]abc[\\/]subagents[\\/]agent-1\.jsonl$/.test(path)
const isWorkflowFile = (path: string) => /[\\/]s[\\/]abc[\\/]subagents[\\/]workflows[\\/]wf_1[\\/]agent-2\.jsonl$/.test(path)
const isJournalFile = (path: string) => /[\\/]s[\\/]abc[\\/]subagents[\\/]workflows[\\/]wf_1[\\/]journal\.jsonl$/.test(path)

// The fake disk by place.
function fileAt(path: string, late: boolean): string | undefined {
  if (isMainFile(path)) return late ? MAIN_FILE + LATE : MAIN_FILE
  if (isAgentFile(path)) return AGENT_FILE
  if (isWorkflowFile(path)) return WORKFLOW_FILE
  if (isJournalFile(path)) return JOURNAL_FILE
  return undefined
}

// The folders of the fake disk, as fs.list answers them (a path's slashes are turned first, as for the files).
const FOLDERS: Array<[string, Array<{ name: string; kind: 'file' | 'dir' }>]> = [
  ['/s/abc/subagents', [{ name: 'agent-1.jsonl', kind: 'file' }, { name: 'workflows', kind: 'dir' }]],
  ['/s/abc/subagents/workflows', [{ name: 'wf_1', kind: 'dir' }]],
  ['/s/abc/subagents/workflows/wf_1', [{ name: 'agent-2.jsonl', kind: 'file' }, { name: 'journal.jsonl', kind: 'file' }]],
]

// Like tests/panels.test.tsx: the state is a map with a version per key, and the file reads are answered from the fake disk.
// With `slow` each read waits until the test releases it, so that a test can act in the middle of the read.
function computer(on: On, stored: Record<string, unknown>, opts: Opts = {}) {
  const clock = mock.clock(on, { now: NOW })
  const state = new Map<string, unknown>(Object.entries(stored))
  const versions = new Map<string, number>(Object.keys(stored).map(key => [key, 1]))
  const session = { path: TRANSCRIPT }
  const reads = { count: 0, paths: [] as string[], held: [] as Array<() => void> }
  const poke = (key: string, value: unknown) => {
    versions.set(key, (versions.get(key) ?? 0) + 1)
    state.set(key, value)
  }
  on('session.cwd', () => ({ value: '/work' }))
  on('session.start', () => ({ cwd: '/work' }))
  on('env.get', () => ({ value: undefined }))
  on('config.list', () => ({ value: [] }) as never)
  on('store.get', () => ({ value: null }) as never)
  on('store.set', () => ({ value: { isSet: true, version: 2 } }) as never)
  on('state.get', (_$, e) => ({ value: { value: state.get(e.key), version: versions.get(e.key) ?? 0 } }) as never)
  on('state.set', (_$, e) => {
    const current = versions.get(e.key) ?? 0
    if (e.ifVersion !== undefined && e.ifVersion !== current) return { value: { isSet: false, version: current } } as never
    poke(e.key, e.value)
    return { value: { isSet: true, version: current + 1 } } as never
  })
  on('session.end', () => ({ sessionId: 's' }) as never)
  on('ui.log', () => ({ value: undefined }))
  on('ui.toast', () => ({ value: undefined }))
  on('ui.status', () => ({ value: undefined }))
  on('ui.open', () => ({ value: { isPlaced: true as const } }))
  on('command.register', (_$, e) => ({ value: { command: e.name } }))
  on('tool.register', () => ({ value: { tool: 'mcp__hivemind__design' } }))
  on('turn.start', () => ({ turnId: 't' }) as never)
  on('session.info', () => ({ value: { transcriptPath: session.path } }) as never)
  on('session.usage', () => ({ value: { startedAt: 0, context: { window: 200000, tokens: 120000 }, rateLimits: [] } }) as never)
  on('session.state', (_$, e) => ({ status: e.status }) as never)
  on('session.measure', (_$, e) => ({ changed: e.changed }) as never)
  on('fs.exists', (_$, e) => ({ value: fileAt(e.path, opts.late ?? false) !== undefined }) as never)
  on('fs.stat', (_$, e) => {
    if (opts.broken) throw new Error('no stat')
    const text = fileAt(e.path, opts.late ?? false) ?? ''
    return { value: { kind: 'file', size: text.length, mtimeMs: 0, isLink: false } } as never
  })
  on('fs.list', (_$, e) => {
    const hit = FOLDERS.find(([folder]) => e.path.replace(/\\/g, '/').endsWith(folder))
    return { value: (hit?.[1] ?? []).map(f => ({ ...f, size: 0, mtimeMs: 0, isLink: false })) } as never
  })
  on('fs.read', async (_$, e) => {
    reads.count += 1
    reads.paths.push(e.path)
    if (opts.slow) await new Promise<void>(release => reads.held.push(release))
    const text = fileAt(e.path, opts.late ?? false) ?? ''
    const from = e.offset ?? 0
    const to = e.length === undefined ? text.length : from + e.length
    return { value: text.slice(from, to) } as never
  })
  return { clock, state, reads, session, poke }
}

async function started($: Engine, on: On, stored: Record<string, unknown>, opts: Opts = {}) {
  const made = computer(on, stored, opts)
  const start = $.session.start({ surface: 'desktop', isInteractive: true, cwd: '/work' })
  await made.clock.advance(1000)
  await start
  for (let i = 0; i < 5; i++) await made.clock.advance(1000)
  return made
}

/** Lets the clock run until the test's condition holds: a read that waits is then waiting. */
async function until(made: ReturnType<typeof computer>, done: () => boolean) {
  for (let i = 0; i < 100 && !done(); i++) await made.clock.advance(100)
  expect(done()).toBe(true)
}

/** Releases every read that waits, and lets what they start wait and be released in turn, until none is left. */
async function settle(made: ReturnType<typeof computer>) {
  let quiet = 0
  for (let i = 0; i < 500 && quiet < 5; i++) {
    const held = made.reads.held.splice(0)
    for (const release of held) release()
    quiet = held.length === 0 ? quiet + 1 : 0
    await made.clock.advance(100)
  }
}

const minuteNow = Math.floor(NOW / MIN)
const sum = (list: Beat[], key: 'calls' | 'errors') => list.reduce((n, b) => n + b[key], 0)

test('a session that began before the mod counted reads its file once and counts what it did', async ($, on) => {
  const { state, reads, clock } = await started($, on, {
    main: { ...DEFAULT_MAIN, steps: 5 },
    pulse: [{ at: minuteNow - 3, calls: 2, errors: 0 }],
  })
  const main = state.get('main') as Main
  expect(main.isWhole).toBe(true)
  expect(main.steps).toBe(7)
  const pulse = listOf<Beat>(state.get('pulse'))
  // The file's five calls replace the two counted before: the file holds them.
  expect(sum(pulse, 'calls')).toBe(5)
  expect(sum(pulse, 'errors')).toBe(1)
  const before = reads.count
  await $.session.start({ surface: 'desktop', isInteractive: true, cwd: '/work' })
  for (let i = 0; i < 5; i++) await clock.advance(1000)
  expect(reads.count).toBe(before)
})

test('a file that cannot be read leaves the main and the pulse as they were', async ($, on) => {
  const { state } = await started($, on, { main: { ...DEFAULT_MAIN, steps: 5 }, pulse: [{ at: minuteNow - 3, calls: 2, errors: 0 }] }, { broken: true })
  expect((state.get('main') as Main).steps).toBe(5)
  expect((state.get('main') as Main).isWhole).toBe(false)
  expect(listOf<Beat>(state.get('pulse'))).toEqual([{ at: minuteNow - 3, calls: 2, errors: 0 }])
})

test('a session start and a turn that come while its file is read are counted once', async ($, on) => {
  const made = await started($, on, { main: { ...DEFAULT_MAIN }, pulse: [] }, { slow: true })
  const turn = $.turn.start({ text: 'go', turnId: 't1' } as never)
  await until(made, () => made.reads.held.length === 2)
  await settle(made)
  await turn
  const main = made.state.get('main') as Main
  expect(main.isWhole).toBe(true)
  expect(main.steps).toBe(7)
  expect(sum(listOf<Beat>(made.state.get('pulse')), 'calls')).toBe(5)
})

test('a session that changes while its file is read counts nothing of the old one', async ($, on) => {
  const made = await started($, on, { main: { ...DEFAULT_MAIN }, pulse: [] }, { slow: true })
  await until(made, () => made.reads.held.length === 1)
  made.session.path = '/s/def.jsonl'
  await settle(made)
  const main = made.state.get('main') as Main
  expect(main.steps).toBe(0)
  expect(main.isWhole).toBe(false)
  expect(listOf<Beat>(made.state.get('pulse'))).toEqual([])
})

test('a reset by command while the file is read leaves the counts at zero', async ($, on) => {
  const made = await started($, on, { main: { ...DEFAULT_MAIN }, pulse: [] }, { slow: true })
  await until(made, () => made.reads.held.length === 1)
  await $.command.run({ command: 'hivemind', args: 'reset' } as never)
  await settle(made)
  expect((made.state.get('main') as Main).steps).toBe(0)
  expect(listOf<Beat>(made.state.get('pulse'))).toEqual([])
})

test('a call of the start minute that is made while the file is read is counted once, and a row after the start is not', async ($, on) => {
  const made = await started($, on, { main: { ...DEFAULT_MAIN }, pulse: [{ at: minuteNow, calls: 2, errors: 1 }] }, { slow: true, late: true })
  await until(made, () => made.reads.held.length === 1)
  // Two were counted before the read began, and are the file's to tell: the third is new.
  made.poke('pulse', [{ at: minuteNow, calls: 3, errors: 1 }])
  await settle(made)
  const pulse = listOf<Beat>(made.state.get('pulse'))
  expect(pulse.find(b => b.at === minuteNow)?.calls).toBe(1)
  expect(pulse.some(b => b.at === minuteNow + 5)).toBe(false)
  // The file's five calls and the one live call.
  expect(sum(pulse, 'calls')).toBe(6)
})

test('a workflow agent\'s call is counted, and its journal is not read', async ($, on) => {
  const { state, reads } = await started($, on, { main: { ...DEFAULT_MAIN }, pulse: [] })
  const pulse = listOf<Beat>(state.get('pulse'))
  expect(pulse.find(b => b.at === minuteNow - 1)?.calls).toBe(2)
  expect(sum(pulse, 'calls')).toBe(5)
  expect(reads.paths.some(isJournalFile)).toBe(false)
  expect(reads.paths.some(isWorkflowFile)).toBe(true)
})

test('a session opened inside the window is counted from its first turn, and an agent turn reads nothing', async ($, on) => {
  const made = computer(on, { main: { ...DEFAULT_MAIN, steps: 5 }, pulse: [] })
  await $.turn.start({ text: 'go', turnId: 't1' } as never)
  for (let i = 0; i < 5; i++) await made.clock.advance(1000)
  const main = made.state.get('main') as Main
  expect(main.steps).toBe(7)
  expect(main.isWhole).toBe(true)
  expect(sum(listOf<Beat>(made.state.get('pulse')), 'calls')).toBe(5)
  const before = made.reads.count
  await $.turn.start({ text: '', turnId: 'a1', agentId: 'agent-1' } as never)
  for (let i = 0; i < 5; i++) await made.clock.advance(1000)
  expect(made.reads.count).toBe(before)
})
