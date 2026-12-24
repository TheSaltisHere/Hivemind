import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'

import { DEFAULT_PREFS } from '../parts/skins/hooks/command'

// Charts and formulas draw their vector element on the desktop, whatever the tables setting; a
// terminal draws a Mermaid fence as the code it is.
const DESKTOP = { plugin: 'hivemind', viewport: { columns: 100, rows: 30 }, surface: 'desktop' }
const TERMINAL = { ...DESKTOP, surface: 'terminal' }
const start = { surface: 'desktop', isInteractive: true, cwd: '/work' } as const
const FLOW = '```mermaid\nflowchart LR\n  A --> B\n```'
const FORMULA = '$$x^2$$'
const GANTT = '```mermaid\ngantt\n  title Plan\n  dateFormat YYYY-MM-DD\n  section Build\n  Code :a1, 2024-01-01, 3d\n```'
// The app drops a whole reply to its own drawing past this many characters of a drawing's source.
const MAX_SVG_SOURCE = 131072

function computer(on: On, tables: 'on' | 'text') {
  const clock = mock.clock(on, { now: 10_000 })
  const store = new Map<string, unknown>([['prefs', { ...DEFAULT_PREFS, tables }]])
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
  on('process.run', () => ({ value: { exitCode: 0, stdout: 'Dark\n', stderr: '' } }) as never)
  on('theme.set', () => ({ value: { isDrawn: true, requestId: 'theme' } }) as never)
  on('ui.render', () => ({ type: 'Text', props: {}, children: ['stock row'] }))

  return { clock }
}

async function started($: Engine, on: On, tables: 'on' | 'text') {
  const { clock } = computer(on, tables)
  const session = $.session.start(start)
  await clock.advance(1000)
  await session
}

// Every node of the drawn tree, at any depth.
type Node = { type?: string; props?: Record<string, unknown> }
function nodesOf(value: unknown, out: Node[] = []): Node[] {
  if (Array.isArray(value)) {
    for (const item of value) {
      nodesOf(item, out)
    }
  } else if (value !== null && typeof value === 'object') {
    const node = value as Node & Record<string, unknown>

    if (node.type !== undefined) {
      out.push(node)
    }

    for (const child of Object.values(node)) {
      nodesOf(child, out)
    }
  }

  return out
}

const reply = async ($: Engine, surface: typeof DESKTOP | typeof TERMINAL, text: string) => {
  const tree = await $.ui.render({ ...surface, component: 'AssistantMessage', requestId: 'm1', props: { text, isStreaming: false } } as never)
  const nodes = nodesOf(tree)
  const svgs = nodes.filter(node => node.type === 'Svg')

  return { tree, text: JSON.stringify(tree), svgs, sources: svgs.map(node => String(node.props?.source ?? '')) }
}

const BOX = /[\u2500-\u257f]/

test('on the desktop with tables as text, a flowchart and a formula still draw as vectors, with no box characters', async ($, on) => {
  await started($, on, 'text')
  const drawn = await reply($, DESKTOP, `${FLOW}\n\n${FORMULA}`)

  expect(drawn.svgs).toHaveLength(2)
  expect(drawn.text.includes('stock row')).toBe(false)
  expect(BOX.test(drawn.text)).toBe(false)
})

test('a 200-row table followed by a code block keeps the drawing: the table as text rows, the code as a card', async ($, on) => {
  await started($, on, 'on')
  const header = '| c0 | c1 | c2 | c3 | c4 | c5 |'
  const rows = Array.from({ length: 200 }, (_, row) => `| r${row} | ${row} | ${row * 2} | value ${row} | ${row % 7} | ${row * 3} |`)
  const table = [header, '|---|---|---|---|---|---|', ...rows].join('\n')
  const drawn = await reply($, DESKTOP, `${table}\n\n\`\`\`ts\nconst a = 1\n\`\`\``)

  expect(drawn.text.includes('stock row')).toBe(false)
  expect(drawn.sources.every(source => source.length <= MAX_SVG_SOURCE)).toBe(true)
  expect(drawn.svgs).toHaveLength(1)
  expect(drawn.text.includes('c0') && drawn.text.includes('value 0')).toBe(true)
})

test('on the terminal a Mermaid fence is an ordinary code block', async ($, on) => {
  await started($, on, 'on')
  const drawn = await reply($, TERMINAL, FLOW)

  expect(drawn.svgs).toHaveLength(0)
  expect(drawn.text.includes('flowchart LR')).toBe(true)
  expect(drawn.text.includes('A --> B')).toBe(true)
})

test('on the desktop a gantt chart still draws as a vector', async ($, on) => {
  await started($, on, 'on')
  const drawn = await reply($, DESKTOP, GANTT)

  expect(drawn.svgs).toHaveLength(1)
  expect(drawn.text.includes('stock row')).toBe(false)
})

test('a formula past the cap shows its source, and the reply is not dropped', async ($, on) => {
  await started($, on, 'on')
  const drawn = await reply($, DESKTOP, `$$${'x+'.repeat(4400)}$$`)

  expect(drawn.text.includes('stock row')).toBe(false)
  expect(drawn.svgs).toHaveLength(0)
  expect(drawn.text.includes('MATH')).toBe(false)
  expect(drawn.text.includes('x+x+')).toBe(true)
})

test('code too dense to draw stays text, and the table after it still draws', async ($, on) => {
  await started($, on, 'on')
  const dense = Array.from({ length: 20 }, () => 'a(1,2);b(3,4);'.repeat(31)).join('\n')
  const drawn = await reply($, { ...DESKTOP, viewport: { columns: 400, rows: 30 } }, `\`\`\`ts\n${dense}\n\`\`\`\n\n| a | b |\n|---|---|\n| 1 | 2 |`)

  expect(drawn.text.includes('stock row')).toBe(false)
  expect(drawn.svgs).toHaveLength(1)
  expect(drawn.sources.every(source => source.length <= MAX_SVG_SOURCE)).toBe(true)
})
