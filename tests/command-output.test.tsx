import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'

import { openedRows } from '../parts/skins/hooks/detail-rows'
import type { Opened } from '../parts/skins/hooks/detail-rows'
import { commandSegments } from '../parts/skins/hooks/command-output'
import { shellOutputOf } from '../parts/skins/hooks/svg-terminal'

// What a slash command prints as a table of its key: value lines, and a shell call's output on the
// terminal: its lines folded to a head and a tail, with a control to show them whole, and the opened
// row's answer under a `show all` control.

const TERMINAL = { plugin: 'hivemind', viewport: { columns: 100, rows: 30 }, surface: 'terminal' } as const
const start = { surface: 'desktop', isInteractive: true, cwd: '/work' } as const
const COST = [['Cost', '$1.20'], ['Time', '3m']]

function computer(on: On) {
  const clock = mock.clock(on, { now: 10_000 })
  const store = new Map<string, unknown>()
  on('session.cwd', () => ({ value: '/work' }))
  on('session.start', () => ({ cwd: '/work' }))
  on('env.get', () => ({ value: undefined }))
  on('config.list', () => ({ value: [] }) as never)
  on('store.get', (_$, e) => ({ value: store.get(e.key) }) as never)
  on('store.set', (_$, e) => (store.set(e.key, e.value), { value: undefined }))
  on('ui.log', () => ({ value: undefined }))
  on('ui.toast', () => ({ value: undefined }))
  on('ui.status', () => ({ value: undefined }))
  on('ui.open', () => ({ value: { isPlaced: true as const } }))
  on('command.register', (_$, e) => ({ value: { command: e.name } }))
  on('tool.register', () => ({ value: { tool: 'mcp__hivemind__design' } }))
  on('session.usage', () => ({ value: { startedAt: 0, context: { window: 200000 }, rateLimits: [] } }))
  on('ui.render', () => ({ type: 'Text', props: {}, children: ['stock row'] }))

  return { clock }
}

async function started($: Engine, on: On) {
  const { clock } = computer(on)
  const session = $.session.start(start)
  await clock.advance(1000)
  await session
}

type Ui = {
  find: (q: object) => Promise<unknown>
  findAll: (q: object) => Promise<unknown[]>
  press: (q: object) => Promise<void>
  unmount: () => Promise<void>
}

// Every node of a drawn tree, at any depth.
function nodesOf(value: unknown, out: Record<string, unknown>[] = []): Record<string, unknown>[] {
  if (Array.isArray(value)) {
    for (const item of value) {
      nodesOf(item, out)
    }
  } else if (value !== null && typeof value === 'object') {
    const node = value as Record<string, unknown>

    out.push(node)

    for (const child of Object.values(node)) {
      nodesOf(child, out)
    }
  }

  return out
}

// The line numbers a drawing shows, as `line 9` words (so `line 1` is not `line 17`).
const has = (drawn: string, words: string) => new RegExp(`(^|[^\\w])${words}($|[^\\w])`).test(drawn)

// ---- commandSegments: the text a slash command prints, as segments

test('key: value lines become one two-column table headed by the command', () => {
  expect(commandSegments('Cost: $1.20\nTime: 3m', 'cost')).toEqual([
    { kind: 'table', header: ['cost', ''], align: ['left', 'left'], rows: COST },
  ])
})

test('a command with no name heads its table with output', () => {
  expect(commandSegments('Cost: $1.20\nTime: 3m', '')).toEqual([
    { kind: 'table', header: ['output', ''], align: ['left', 'left'], rows: COST },
  ])
})

test('colour codes do not change the rows', () => {
  expect(commandSegments('\u001b[1mCost:\u001b[0m $1.20\nTime: 3m', 'cost')).toEqual([
    { kind: 'table', header: ['cost', ''], align: ['left', 'left'], rows: COST },
  ])
})

test('one key: value line alone is not a table', () => {
  expect(commandSegments('Cost: $1.20', 'cost')).toBeNull()
})

test('plain sentences with no key: value lines are not a table', () => {
  expect(commandSegments('Just a sentence.\nAnother one.', 'cost')).toBeNull()
})

test('prose around a run of pairs keeps every line, in order', () => {
  expect(commandSegments('Hello there\nCost: $1.20\nTime: 3m\nBye', 'cost')).toEqual([
    { kind: 'text', text: 'Hello there' },
    { kind: 'table', header: ['cost', ''], align: ['left', 'left'], rows: COST },
    { kind: 'text', text: 'Bye' },
  ])
})

test('a fenced code block in the output is kept as a code segment', () => {
  const segments = commandSegments('Here:\n```js\nconst a = 1\n```', 'cost')

  expect(segments?.some(segment => segment.kind === 'code')).toBe(true)
})

// ---- CommandOutput drawn on the terminal

test('a key: value output draws its keys and values, not the stock row', async ($, on) => {
  await started($, on)
  const drawn = JSON.stringify(
    await $.ui.render({ ...TERMINAL, component: 'CommandOutput', requestId: 'o1', props: { command: 'cost', text: 'Cost: $1.20\nTime: 3m', args: '', isErrored: false } } as never),
  )

  expect(['Cost', '$1.20', 'Time', '3m'].every(word => drawn.includes(`"${word}"`))).toBe(true)
  expect(drawn.includes('stock row')).toBe(false)
})

test('an errored command output keeps Claude Code\u2019s own drawing', async ($, on) => {
  await started($, on)
  const drawn = JSON.stringify(
    await $.ui.render({ ...TERMINAL, component: 'CommandOutput', requestId: 'o2', props: { command: 'cost', text: 'Cost: $1.20\nTime: 3m', args: '', isErrored: true } } as never),
  )

  expect(drawn.includes('stock row')).toBe(true)
})

// ---- shellOutputOf: the record a shell call's output is read from

test('output that is not a shell record gives null', () => {
  expect(shellOutputOf(null)).toBeNull()
  expect(shellOutputOf('text')).toBeNull()
  expect(shellOutputOf({ stdout: 'a' })).toBeNull()
})

test('stdout and stderr give the record, not interrupted', () => {
  expect(shellOutputOf({ stdout: 'a', stderr: 'b' })).toEqual({ stdout: 'a', stderr: 'b', interrupted: false })
})

test('an interrupted call keeps its timeout and its return code reading', () => {
  expect(shellOutputOf({ stdout: 'a', stderr: 'b', interrupted: true, timedOutAfterMs: 5, returnCodeInterpretation: 'No matches' })).toEqual({
    stdout: 'a',
    stderr: 'b',
    interrupted: true,
    timedOutAfterMs: 5,
    returnCodeInterpretation: 'No matches',
  })
})

test('a timeout that is not a number is dropped', () => {
  expect(shellOutputOf({ stdout: 'a', stderr: 'b', timedOutAfterMs: '5' })).toEqual({ stdout: 'a', stderr: 'b', interrupted: false })
})

// ---- a Bash call's output on the terminal

const lines = (count: number) => Array.from({ length: count }, (_, i) => `line ${i + 1}`).join('\n')
const bash = (output: unknown, isErrored = false) => ({ ...TERMINAL, component: 'ToolResult', requestId: 'c1', props: { tool_use_id: 'c1', tool: 'Bash', output, isErrored } })

test('a long output folds to its head and tail, with a control that shows the count folded', async ($, on) => {
  await started($, on)
  const ui = (await $.ui.mount(bash({ stdout: lines(20), stderr: '', interrupted: false }) as never)) as unknown as Ui
  const drawn = JSON.stringify(await ui.findAll({ type: 'Text' }))

  expect(has(drawn, 'line 1') && has(drawn, 'line 8') && has(drawn, 'line 17') && has(drawn, 'line 20')).toBe(true)
  expect(has(drawn, 'line 9') || has(drawn, 'line 16')).toBe(false)
  expect(JSON.stringify(await ui.find({ key: 'fold-output' }))).toContain('8 more')
  await ui.unmount()
})

test('pressing the fold control shows all 20 lines, and the control says less', async ($, on) => {
  await started($, on)
  const ui = (await $.ui.mount(bash({ stdout: lines(20), stderr: '', interrupted: false }) as never)) as unknown as Ui
  await ui.press({ key: 'fold-output' })
  const drawn = JSON.stringify(await ui.findAll({ type: 'Text' }))

  expect(has(drawn, 'line 9') && has(drawn, 'line 16')).toBe(true)
  expect(JSON.stringify(await ui.find({ key: 'fold-output' }))).toContain('less')
  await ui.unmount()
})

test('a 13-line output is drawn whole, with no control', async ($, on) => {
  await started($, on)
  const ui = (await $.ui.mount(bash({ stdout: lines(13), stderr: '', interrupted: false }) as never)) as unknown as Ui
  const drawn = JSON.stringify(await ui.findAll({ type: 'Text' }))

  expect(has(drawn, 'line 1') && has(drawn, 'line 9') && has(drawn, 'line 13')).toBe(true)
  expect(await ui.find({ key: 'fold-output' })).toBeUndefined()
  await ui.unmount()
})

test('stderr after stdout has its own label, and both texts are drawn', async ($, on) => {
  await started($, on)
  const ui = (await $.ui.mount(bash({ stdout: 'good out', stderr: 'bad err', interrupted: false }) as never)) as unknown as Ui
  const drawn = JSON.stringify(await ui.findAll({ type: 'Text' }))

  expect(drawn.includes('"stderr"')).toBe(true)
  expect(drawn.includes('good out') && drawn.includes('bad err')).toBe(true)
  await ui.unmount()
})

test('an empty output says so', async ($, on) => {
  await started($, on)
  const ui = (await $.ui.mount(bash({ stdout: '', stderr: '', interrupted: false }) as never)) as unknown as Ui

  expect(JSON.stringify(await ui.findAll({ type: 'Text' }))).toContain('no output')
  await ui.unmount()
})

test('a failed call shows its exit code and its error text', async ($, on) => {
  await started($, on)
  const ui = (await $.ui.mount({ ...TERMINAL, component: 'ToolUse', requestId: 'c2', props: { tool_use_id: 'c2', tool: 'Bash', input: { command: 'npm test' }, output: 'Exit code 2\nboom', isErrored: true, isRunning: false } } as never)) as unknown as Ui
  const drawn = JSON.stringify(await ui.findAll({ type: 'Text' }))

  expect(drawn.includes('exit 2')).toBe(true)
  expect(drawn.includes('boom')).toBe(true)
  await ui.unmount()
})

// ---- openedRows: the answer of an opened row, with its `show all` control

const plain = {
  Box: (p: { children?: unknown }) => ({ box: [p.children].flat() }),
  Text: (p: { children?: unknown }) => ({ text: [p.children].flat().join('') }),
  Button: (p: { label: string; onPress: () => void }) => ({ button: p.label, onPress: p.onPress }),
  Code: (p: { source: string }) => ({ code: p.source }),
}
const look = {
  ui: plain,
  skin: { palette: { muted: '#m', fg: '#f', err: '#e' } },
  prefs: { icons: 'unicode', highlight: false, fold: true },
} as never

function opened(lineCount: number, isAll: boolean, toggled: { count: number }): Opened {
  return {
    fields: [],
    body: { kind: 'text', isError: false, text: lines(lineCount) },
    command: '',
    isErrored: false,
    cwd: '/work',
    columns: 100,
    isAll,
    toggleAll: () => {
      toggled.count += 1
    },
    stock: () => Promise.resolve({} as never),
  }
}

// The controls drawn, in order.
const buttonsOf = (value: unknown) => nodesOf(value).filter(node => 'button' in node)

test('a folded answer of 25 lines draws 20 and a control to show all 25', async () => {
  const toggled = { count: 0 }
  const drawn = await openedRows(look, opened(25, false, toggled))
  const json = JSON.stringify(drawn)
  const buttons = buttonsOf(drawn)

  expect(has(json, 'line 20') && !has(json, 'line 21')).toBe(true)
  expect(buttons.map(node => node.button)).toEqual(['show all 25 lines'])
  ;(buttons[0]?.onPress as () => void)()
  expect(toggled.count).toBe(1)
})

test('an answer shown whole draws all 25 lines and a control to show less', async () => {
  const drawn = await openedRows(look, opened(25, true, { count: 0 }))

  expect(has(JSON.stringify(drawn), 'line 25')).toBe(true)
  expect(buttonsOf(drawn).map(node => node.button)).toEqual(['show less'])
})

test('an answer of 20 lines draws no control', async () => {
  const drawn = await openedRows(look, opened(20, false, { count: 0 }))

  expect(has(JSON.stringify(drawn), 'line 20')).toBe(true)
  expect(buttonsOf(drawn)).toEqual([])
})
