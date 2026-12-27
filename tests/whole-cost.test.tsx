import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'

import { DEFAULT_MAIN, costAfter, costOf, costWith } from '../parts/flightdeck/hooks/core'
import { noteCost, readBill } from '../parts/flightdeck/hooks/history'
import type { Bill } from '../parts/flightdeck/hooks/history'
import { priceOf } from '../parts/flightdeck/hooks/prices'

const MIN = 60_000
const NOW = new Date(2026, 11, 24, 12, 0).getTime()
const iso = (ms: number) => new Date(ms).toISOString()
const T0 = NOW - 10 * MIN
const row = (o: Record<string, unknown>) => JSON.stringify(o)

// Dollars to the nano-dollar, so that a sum of floats compares as the value it stands for.
const usd = (n: number) => Math.round(n * 1e9) / 1e9

// One reply of Opus 5.6 with the given usage.
const reply = (id: string, at: number, usage: Record<string, unknown>, model = 'claude-opus-5-6') =>
  row({ type: 'assistant', timestamp: iso(at), message: { id, model, usage } })
const derived = (sessions: Array<{ id: string; via: string }>) => row({ type: 'derived-from', sessions: sessions.map(s => ({ type: 'session', ...s })) })
const BLANK = { input_tokens: 0, output_tokens: 0, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 }

test('priceOf reads each kind of token at its own price', () => {
  expect(usd(priceOf('claude-opus-5-6', { input_tokens: 1_000_000 }))).toBe(4)
  expect(usd(priceOf('claude-opus-5-6', { output_tokens: 1_000_000 }))).toBe(20)
  expect(usd(priceOf('claude-opus-5-6', { cache_read_input_tokens: 1_000_000 }))).toBe(0.2)
  expect(usd(priceOf('claude-opus-5-6', { cache_creation_input_tokens: 1_000_000 }))).toBe(5)
  expect(usd(priceOf('claude-opus-5-6', { cache_creation: { ephemeral_1h_input_tokens: 1_000_000 } }))).toBe(8)
})

test('Haiku 5.5 costs five times over 100,000 input tokens, and not at them', () => {
  expect(usd(priceOf('claude-haiku-5-5', { input_tokens: 100_000 }))).toBe(0.01)
  expect(usd(priceOf('claude-haiku-5-5', { input_tokens: 100_001 }))).toBe(0.0500005)
})

test('a fast reply costs double, and each web search adds a cent', () => {
  expect(usd(priceOf('claude-opus-5-6', { input_tokens: 1_000_000, speed: 'fast' }))).toBe(8)
  expect(usd(priceOf('claude-opus-5-6', { server_tool_use: { web_search_requests: 3 } }))).toBe(0.03)
})

test('a name the table does not know costs as its family newest, and what has no price is free', () => {
  expect(usd(priceOf('claude-opus-9', { input_tokens: 1_000_000 }))).toBe(4)
  expect(usd(priceOf('claude-opus-4-20250514', { input_tokens: 1_000_000 }))).toBe(15)
  expect(usd(priceOf('claude-opus-4-5-20251101', { input_tokens: 1_000_000 }))).toBe(5)
  expect(priceOf('<synthetic>', { input_tokens: 1_000_000 })).toBe(0)
  expect(priceOf('claude-opus-5-6', null)).toBe(0)
  expect(priceOf('claude-opus-5-6', { input_tokens: -5, output_tokens: 'x' })).toBe(0)
})

test('a version that another number follows is not the name it contains', () => {
  // `opus-5` is not `claude-opus-5-7`: that is the family's newest row (4 dollars), not the opus-5 row (5).
  expect(usd(priceOf('claude-opus-5-7', { input_tokens: 1_000_000 }))).toBe(4)
  // A dated name is still its row: `fable-5-2` is not `claude-fable-5-20260101`, which is the fable-5 row (10).
  expect(usd(priceOf('claude-fable-5-20260101', { input_tokens: 1_000_000 }))).toBe(10)
  expect(usd(priceOf('us.anthropic.claude-opus-5-6-v1:0', { input_tokens: 1_000_000 }))).toBe(4)
  // The added names: `opus-4-1` is the opus-4 row (15), not the family's newest (4).
  expect(usd(priceOf('claude-opus-4-1', { input_tokens: 1_000_000 }))).toBe(15)
  expect(usd(priceOf('claude-sonnet-4-5', { input_tokens: 1_000_000 }))).toBe(3)
  expect(usd(priceOf('claude-sonnet-4-6', { input_tokens: 1_000_000 }))).toBe(3)
  expect(usd(priceOf('claude-sonnet-4-0', { input_tokens: 1_000_000 }))).toBe(3)
})

test('noteCost counts a reply written on several lines once, at its highest price', () => {
  const bill: Bill = { until: T0 + MIN, replies: new Map(), earlier: new Set() }
  noteCost(bill, reply('msg_1', T0, { input_tokens: 1_000_000 }))
  noteCost(bill, reply('msg_1', T0, { input_tokens: 1_000_000, output_tokens: 1_000_000 }))
  noteCost(bill, reply('msg_1', T0, { input_tokens: 1 }))
  expect(bill.replies.size).toBe(1)
  expect(usd(bill.replies.get('msg_1')!)).toBe(24)
})

test('a copy of a reply with every count at 0 never lowers its price, whichever line comes first', () => {
  const full = reply('m1', T0, { input_tokens: 1_000_000 })
  const blank = reply('m1', T0, BLANK)
  for (const order of [[full, blank], [blank, full]]) {
    const bill: Bill = { until: T0 + MIN, replies: new Map(), earlier: new Set() }
    for (const line of order) noteCost(bill, line!)
    expect(usd(bill.replies.get('m1')!)).toBe(4)
  }
})

test('noteCost leaves out a reply after `until`, a quoted one, and a half line', () => {
  const bill: Bill = { until: T0 + MIN, replies: new Map(), earlier: new Set() }
  noteCost(bill, reply('late', T0 + 2 * MIN, { input_tokens: 1_000_000 }))
  noteCost(bill, row({ type: 'user', message: { content: 'x "type":"assistant" "usage":{ y' } }))
  noteCost(bill, '{"type":"assistant","timestamp":"2026-12-24T10:0')
  expect(bill.replies.size).toBe(0)
})

test('noteCost follows a compacted or forked file, and not a launch nor an id that is a path', () => {
  const bill: Bill = { until: T0 + MIN, replies: new Map(), earlier: new Set() }
  noteCost(
    bill,
    derived([
      { id: 'old_compact', via: 'compact' },
      { id: 'old_fork', via: 'fork' },
      { id: 'other_chat', via: 'launch' },
      { id: '../x', via: 'fork' },
    ]),
  )
  expect([...bill.earlier].sort()).toEqual(['old_compact', 'old_fork'])
})

// The fake disk: files by path, and the folders are those the paths lead through. `onRead` runs before each read;
// `failOnce` is a path whose first read throws.
type DiskOpts = { onRead?: (path: string) => Promise<void> | void; failOnce?: string }
function disk(files: Record<string, string>, opts: DiskOpts = {}) {
  const text = new Map(Object.entries(files))
  const reads: string[] = []
  let failing = opts.failOnce
  const list = (dir: string) => {
    const out = new Map<string, 'file' | 'dir'>()
    for (const p of text.keys()) {
      if (!p.startsWith(dir + '/')) continue
      const [head, ...rest] = p.slice(dir.length + 1).split('/')
      out.set(head!, rest.length > 0 ? 'dir' : 'file')
    }
    return [...out].map(([name, kind]) => ({ name, kind, size: 0, mtimeMs: 0, isLink: false }))
  }
  const fs = {
    exists: async (path: string) => text.has(path),
    stat: async (path: string) => ({ kind: 'file', size: (text.get(path) ?? '').length, mtimeMs: 0, isLink: false }),
    list: async (dir: string) => list(dir.replace(/\\/g, '/')),
    read: async (path: string, o?: { offset?: number; length?: number }) => {
      reads.push(path)
      await opts.onRead?.(path)
      if (failing === path) {
        failing = undefined
        throw new Error('read failed')
      }
      const body = text.get(path) ?? ''
      const from = o?.offset ?? 0
      return body.slice(from, o?.length === undefined ? body.length : from + o.length)
    },
  }
  return { text, reads, fs }
}

const CHAT = '/home/x/projects/a/cur.jsonl'
const PROJECTS = '/home/x/projects'
const HELPER_OF_OLD1 = `${PROJECTS}/a/old1/subagents/agent-3.jsonl`

// A chat in folder a, carried over from old1 (same folder), old2 (folder b) and old3 (folder c, named only by old1),
// with a helper's file, a missing earlier file and a launch that must not be followed. Each reply is 4 dollars,
// the helper's 20, and m1 is also in old1: 36 dollars in all.
const CHAT_FILES: Record<string, string> = {
  [CHAT]: [derived([{ id: 'old1', via: 'compact' }, { id: 'old2', via: 'fork' }, { id: 'gone', via: 'compact' }, { id: 'cur', via: 'compact' }, { id: 'launched', via: 'launch' }]), reply('m1', T0, { input_tokens: 1_000_000 })].join('\n'),
  [`${PROJECTS}/a/cur/subagents/agent-1.jsonl`]: reply('h1', T0, { output_tokens: 1_000_000 }) + '\n',
  [`${PROJECTS}/a/old1.jsonl`]: [derived([{ id: 'old3', via: 'compact' }]), reply('m1', T0, { input_tokens: 1_000_000 }), reply('m2', T0, { input_tokens: 1_000_000 })].join('\n'),
  [`${PROJECTS}/b/old2.jsonl`]: reply('m3', T0, { input_tokens: 1_000_000 }) + '\n',
  [`${PROJECTS}/c/old3.jsonl`]: reply('m4', T0, { input_tokens: 1_000_000 }) + '\n',
  [`${PROJECTS}/a/launched.jsonl`]: reply('m9', T0, { input_tokens: 1_000_000 }) + '\n',
}

test('readBill counts a chat over its files, its helpers and the earlier files, each once', async () => {
  const fake = disk(CHAT_FILES)
  const billed = await readBill({ fs: fake.fs } as never, CHAT, T0 + MIN)
  // m1 once (4), the helper (20), m2, m3 and m4 (4 each).
  expect(usd(billed!)).toBe(36)
  expect(fake.reads.includes(`${PROJECTS}/a/launched.jsonl`)).toBe(false)
  expect(new Set(fake.reads).size).toBe(fake.reads.length)
})

test("readBill counts the helper's file of an earlier file", async () => {
  const fake = disk({ ...CHAT_FILES, [HELPER_OF_OLD1]: reply('h2', T0, { output_tokens: 1_000_000 }) + '\n' })
  expect(usd((await readBill({ fs: fake.fs } as never, CHAT, T0 + MIN))!)).toBe(56)
})

test('readBill takes a zero-count copy of a reply in the chat as it is, whichever file has the price', async () => {
  const fake = disk({
    [CHAT]: [derived([{ id: 'old1', via: 'compact' }]), reply('m1', T0, BLANK)].join('\n'),
    [`${PROJECTS}/a/old1.jsonl`]: reply('m1', T0, { input_tokens: 1_000_000 }) + '\n',
  })
  expect(usd((await readBill({ fs: fake.fs } as never, CHAT, T0 + MIN))!)).toBe(4)
})

test('readBill of a chat with no file yet is null', async () => {
  expect(await readBill({ fs: disk({}).fs } as never, CHAT, T0 + MIN)).toBeNull()
})

test('readBill leaves out an earlier file that is missing, and reads the chat once', async () => {
  const fake = disk({ [CHAT]: derived([{ id: 'gone', via: 'compact' }]) + '\n' + reply('m1', T0, { input_tokens: 1_000_000 }) })
  expect(usd((await readBill({ fs: fake.fs } as never, CHAT, T0 + MIN))!)).toBe(4)
  expect(fake.reads).toEqual([CHAT])
})

test('costWith and costAfter keep what the chat cost before, and a count the kept total already passes leaves it', () => {
  expect(costAfter({ past: 6, now: 10, before: 6 }, 0)).toEqual({ past: 16, now: 0, before: 6 })
  expect(costWith(null, 10.5, 0.5)).toEqual({ past: 10, now: 0.5, before: 10 })
  expect(costWith({ past: 6, now: 10.82 }, 3, 0.5)).toEqual({ past: 6, now: 10.82, before: 0 })
  expect(costOf({ past: 1, now: 2, before: -1 })).toEqual({ past: 1, now: 2 })
})

// The state, the counter, the transcript and the files, as the panel tests need them. The counter is `cost.usd`.
function computer(on: On, kept: Record<string, unknown>, cost: { usd: number | null }, files: Record<string, string>, opts: DiskOpts = {}, session = { path: CHAT }) {
  const clock = mock.clock(on, { now: NOW })
  const state = new Map<string, unknown>(Object.entries(kept))
  const versions = new Map<string, number>(Object.keys(kept).map(key => [key, 1]))
  const fake = disk(files, opts)
  on('session.cwd', () => ({ value: '/work' }))
  on('session.start', () => ({ cwd: '/work' }))
  on('env.get', () => ({ value: undefined }))
  on('config.list', () => ({ value: [] }) as never)
  on('store.get', () => ({ value: null }) as never)
  on('store.set', () => ({ value: { isSet: true, version: 2 } }) as never)
  on('state.get', (_$, e) => ({ value: { value: state.get(e.key), version: versions.get(e.key) ?? 0 } }) as never)
  on('state.set', (_$, e) => {
    const isSet = e.ifVersion === undefined || e.ifVersion === (versions.get(e.key) ?? 0)
    if (isSet) {
      state.set(e.key, e.value)
      versions.set(e.key, (versions.get(e.key) ?? 0) + 1)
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
  on('turn.start', () => ({ turnId: 't' }) as never)
  on('session.info', () => ({ value: { transcriptPath: session.path } }) as never)
  on('session.usage', () => ({
    value: { startedAt: 0, context: { window: 200000, tokens: 120000 }, rateLimits: [], ...(cost.usd === null ? {} : { cost: { usd: cost.usd } }) },
  }) as never)
  on('session.state', (_$, e) => ({ status: e.status }) as never)
  on('session.measure', (_$, e) => ({ changed: e.changed }) as never)
  on('ui.render', () => ({ type: 'Text', props: {}, children: ['stock row'] }))
  on('fs.exists', async (_$, e) => ({ value: await fake.fs.exists(e.path) }) as never)
  on('fs.stat', async (_$, e) => ({ value: await fake.fs.stat(e.path) }) as never)
  on('fs.list', async (_$, e) => ({ value: await fake.fs.list(e.path) }) as never)
  on('fs.read', async (_$, e) => ({ value: await fake.fs.read(e.path, e) }) as never)
  return { clock, state, fake, session }
}

async function started($: Engine, on: On, kept: Record<string, unknown>, cost: { usd: number | null }, files: Record<string, string>, opts?: DiskOpts, session?: { path: string }) {
  const made = computer(on, kept, cost, files, opts, session)
  const start = $.session.start({ surface: 'desktop', isInteractive: true, cwd: '/work' })
  await made.clock.advance(1000)
  await start
  for (let i = 0; i < 5; i++) await made.clock.advance(1000)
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

const ALL = 'main,fuel,architect,gate,agents,loops,receipt,level,pulse,spend,log'
const drawn = async ($: Engine) => JSON.stringify(await $.ui.render(PANE(66, 'desktop')))
const measure = ($: Engine, n: number) =>
  $.session.measure({ context: { window: 200000, tokens: 1000 }, rateLimits: [], cost: { usd: n }, changed: ['cost'] } as never)
const runTurn = async (made: ReturnType<typeof computer>, $: Engine, turnId: string) => {
  await $.turn.start({ text: 'go', turnId } as never)
  for (let i = 0; i < 5; i++) await made.clock.advance(1000)
}

// Ten dollars and a half of replies: the chat's own files say 10.50.
const TEN_FIFTY = { [CHAT]: reply('m1', T0, { input_tokens: 2_625_000 }) + '\n' }
// The main is kept as whole, so that only the chat's files are read for a count of the cost.
const WHOLE = { main: { ...DEFAULT_MAIN, isWhole: true } }

test('a chat begun before Hivemind counted shows its whole cost as about', { options: { panels: ALL } }, async ($, on) => {
  const cost = { usd: 0.5 as number | null }
  const made = await started($, on, {}, cost, TEN_FIFTY)
  expect(costOf(made.state.get('cost'))?.before).toBe(10)
  expect(await drawn($)).toContain('about $10.50')
  cost.usd = 1.5
  await measure($, 1.5)
  expect(await drawn($)).toContain('about $11.50')
})

test('a chat whose files are kept is never read again', { options: { panels: ALL } }, async ($, on) => {
  const made = await started($, on, { cost: { past: 10, now: 0.5, before: 10 }, ...WHOLE }, { usd: 0.5 }, TEN_FIFTY)
  expect(made.fake.reads).toEqual([])
  await runTurn(made, $, 't2')
  expect(made.fake.reads).toEqual([])
})

test('a new chat with no file yet shows its counter, and is counted at the next turn', { options: { panels: ALL } }, async ($, on) => {
  const made = await started($, on, {}, { usd: 0.5 }, {})
  expect(await drawn($)).toContain('$0.50')
  expect(await drawn($)).not.toContain('about')
  expect(costOf(made.state.get('cost'))?.before).toBeUndefined()
  made.fake.text.set(CHAT, reply('m1', T0, { input_tokens: 2_625_000 }) + '\n')
  await runTurn(made, $, 't3')
  expect(await drawn($)).toContain('about $10.50')
})

test('a chat whose files are worth no more than the counter shows no about', { options: { panels: ALL } }, async ($, on) => {
  await started($, on, {}, { usd: 0.5 }, { [CHAT]: reply('m1', T0, { input_tokens: 125_000 }) + '\n' })
  const shown = await drawn($)
  expect(shown).toContain('$0.50')
  expect(shown).not.toContain('about')
})

test('a kept total from before, with the counter restarted, is the files: about $415.00, and then about $416.00', { options: { panels: ALL } }, async ($, on) => {
  const cost = { usd: 0 as number | null }
  await started($, on, { cost: { past: 0, now: 24 } }, cost, { [CHAT]: reply('m1', T0, { input_tokens: 103_750_000 }) + '\n' })
  expect(await drawn($)).toContain('about $415.00')
  cost.usd = 1
  await measure($, 1)
  expect(await drawn($)).toContain('about $416.00')
})

test('the counter moves while the files are read: the files count as they were, and the counter after', { options: { panels: ALL } }, async ($, on) => {
  const cost = { usd: 0.5 as number | null }
  const made = await started($, on, { ...WHOLE }, cost, TEN_FIFTY, {
    onRead: () => {
      cost.usd = 2
    },
  })
  expect(costOf(made.state.get('cost'))?.before).toBe(10)
  await measure($, 2)
  expect(await drawn($)).toContain('about $12.00')
})

test('a transcript that changes while the files are read keeps no before', { options: { panels: ALL } }, async ($, on) => {
  const session = { path: CHAT }
  const made = await started($, on, { ...WHOLE }, { usd: 0.5 }, TEN_FIFTY, {
    onRead: () => {
      session.path = '/home/x/projects/a/other.jsonl'
    },
  }, session)
  expect(session.path).not.toBe(CHAT)
  expect(costOf(made.state.get('cost'))?.before).toBeUndefined()
})

test("the chat's own file failing once keeps no before, and the next turn counts it", { options: { panels: ALL } }, async ($, on) => {
  const made = await started($, on, { ...WHOLE }, { usd: 0.5 }, TEN_FIFTY, { failOnce: CHAT })
  expect(costOf(made.state.get('cost'))?.before).toBeUndefined()
  await runTurn(made, $, 't4')
  expect(costOf(made.state.get('cost'))?.before).toBe(10)
  expect(await drawn($)).toContain('about $10.50')
})

test('a turn that starts while the files are read does not read them again', { options: { panels: ALL } }, async ($, on) => {
  let release = (): void => undefined
  const held = new Promise<void>(done => {
    release = done
  })
  let gated = false
  const made = computer(on, { ...WHOLE }, { usd: 0.5 }, TEN_FIFTY, {
    onRead: async path => {
      if (path === CHAT && !gated) {
        gated = true
        await held
      }
    },
  })
  const start = $.session.start({ surface: 'desktop', isInteractive: true, cwd: '/work' })
  await made.clock.advance(1000)
  await start
  for (let i = 0; i < 5; i++) await made.clock.advance(1000)
  await runTurn(made, $, 't5')
  release()
  for (let i = 0; i < 5; i++) await made.clock.advance(1000)
  expect(made.fake.reads.filter(p => p === CHAT).length).toBe(1)
  expect(costOf(made.state.get('cost'))?.before).toBe(10)
})
