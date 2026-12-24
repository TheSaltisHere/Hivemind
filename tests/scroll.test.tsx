import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'

// The dashboard pane on a desktop: scrolling it draws the same panel again, and no picture in it can change its height.
const SITE = { plugin: 'hivemind', viewport: { columns: 100, rows: 30 }, surface: 'desktop' }
const PANE = { ...SITE, component: 'Pane', requestId: 'flightdeck', props: { bodyColumns: 60, bodyRows: 40, placement: 'dock' } }
const TITLES = ['alpha', 'bravo', 'delta', 'echo']

// The same computer as in panel-colors.test.tsx: a session that starts, with the window painted.
function computer(on: On) {
  const clock = mock.clock(on, { now: 10_000 })
  const store = new Map<string, unknown>()
  on('session.cwd', () => ({ value: '/work' }))
  on('session.start', () => ({ cwd: '/work' }))
  on('env.get', () => ({ value: undefined }))
  on('config.list', () => ({ value: [] }))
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
  on('turn.complete', () => ({ text: '' }))
  on('tool.call', () => ({ result: 'ok' }) as never)
  // A spawned agent starts and runs as the engine's own agent would; the plugin's hooks see it on the way.
  on('agent.spawn', (_$, e) => ({ agentId: `id-${String(e.description)}`, model: 'claude-haiku-5-5' }) as never)

  return { clock }
}

const start = { surface: 'desktop', isInteractive: true, cwd: '/work' } as const

// The drawn pane, as JSON, with the given scroll offset.
async function drawn($: Engine, offset: number) {
  const props = { ...PANE.props, scroll: { offset, bodyRows: 40 } }

  return JSON.stringify(await $.ui.render({ ...PANE, props } as never))
}

type Node = { type?: string; props?: Record<string, unknown>; children?: unknown[] }

// Each picture in a drawn tree, with the element around it.
function picturesIn(node: unknown, parent?: Node): { alt: string; parent: Node | undefined }[] {
  if (node === null || typeof node !== 'object') return []
  if (Array.isArray(node)) return node.flatMap(n => picturesIn(n, parent))
  const { type, props, children } = node as Node
  if (type === 'Svg') return [{ alt: String(props?.alt), parent }]
  return picturesIn(children ?? [], node as Node)
}

test('scrolling the dashboard draws the same panel again, with no picture that can change its height', async ($, on) => {
  const { clock } = computer(on)
  const started = $.session.start(start)
  await clock.advance(1000)
  await started

  for (const title of TITLES) {
    await $.agent.spawn({ subagentType: 'general-purpose', name: 'worker', description: title } as never)
    // One after another, so that their bars move along the axis as time goes on.
    await clock.advance(20_000)
    await $.turn.complete({ reason: 'answer', text: '', answer: 'ok', turnId: `t-${title}`, agentId: `id-${title}`, durationMs: 1, isAborted: false } as never)
  }
  await $.tool.call({ tool: 'Bash', command: 'npm test', tool_use_id: 'c1' } as never)
  await clock.advance(5000)

  const top = await drawn($, 0)
  await clock.advance(5000)
  const down = await drawn($, 10)

  // (a) The app takes a picture out of the panel while it redraws. Only a box with a height of its own keeps the panel
  // as tall in that moment; without it, the scroll is pulled back up on every step.
  for (const pane of [top, down]) {
    const pictures = picturesIn(JSON.parse(pane))
    expect(pictures.map(p => p.alt)).toEqual([expect.stringContaining('1 action')])
    expect(pictures.map(p => [p.parent?.type, p.parent?.props])).toEqual([['Box', { flexDirection: 'column', height: 3, flexShrink: 0 }]])
  }
  // (b) every agent is in both trees, so the pane is not empty
  for (const title of TITLES) {
    expect([title, top.includes(`"${title}"`), down.includes(`"${title}"`)]).toEqual([title, true, true])
  }
})
