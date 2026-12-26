import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'

// The on/off switches of the plugin: each one leaves its part out of the session, and the rest goes on as before.
const SITE = { plugin: 'hivemind', surface: 'desktop' }
const BESIDE = { ...SITE, component: 'BesidePrompt', props: { maxColumns: 10, floatRows: 10, floatColumns: 80, view: {}, isWorking: false } } as never
const PANE = { ...SITE, component: 'Pane', requestId: 'flightdeck', props: { bodyColumns: 60, bodyRows: 40, placement: 'dock' } } as never
const start = { surface: 'desktop', isInteractive: true, cwd: '/work' } as const

type Ui = { findAll: (query: object) => Promise<unknown[]>; unmount: () => Promise<void> }

// The stand-ins a session starts with, as the other tests have them; `saved` is what the look and the pet read.
function computer(on: On, saved: Map<string, unknown>) {
  const clock = mock.clock(on, { now: 10_000 })
  const sets: unknown[] = []
  const names: string[] = []
  on('session.cwd', () => ({ value: '/work' }))
  on('session.start', () => ({ cwd: '/work' }))
  on('env.get', () => ({ value: undefined }))
  on('config.list', () => ({ value: [] }) as never)
  on('store.get', (_$, e) => ({ value: saved.get(e.key) }) as never)
  on('store.set', (_$, e) => (saved.set(e.key, e.value), { value: undefined }))
  on('state.get', (_$, e) => ({ value: { value: saved.get(e.key) } }) as never)
  on('state.set', (_$, e) => (saved.set(e.key, e.value), { value: { isSet: true, value: e.value } }) as never)
  on('ui.log', () => ({ value: undefined }))
  on('ui.toast', () => ({ value: undefined }))
  on('ui.status', () => ({ value: undefined }))
  on('ui.open', () => ({ value: { isPlaced: true as const } }))
  on('command.register', (_$, e) => (names.push(e.name), { value: { command: e.name } }) as never)
  on('tool.register', () => ({ value: { tool: 'mcp__hivemind__design' } }))
  on('session.usage', () => ({ value: { startedAt: 0, context: { window: 200000 }, rateLimits: [] } }))
  on('process.run', () => ({ value: { exitCode: 0, stdout: 'Dark\n', stderr: '' } }) as never)
  on('theme.set', (_$, e) => (sets.push(e), { value: { isDrawn: true, requestId: 'theme' } }) as never)
  on('ui.render', () => ({ type: 'Text', props: {}, children: ['stock row'] }))

  return { clock, sets, names }
}

test('with the pet off, the pet draws nothing beside the prompt and the pane still draws', { options: { pet: false } }, async ($, on) => {
  computer(on, new Map())
  const ui = (await $.ui.mount(BESIDE)) as unknown as Ui
  // Without the pet there is no Client keyed "pet" to find, so the search has nothing to return.
  expect(await ui.findAll({ type: 'Box', in: 'pet' }).catch(() => [])).toEqual([])
  await ui.unmount()

  const pane = (await $.ui.mount(PANE)) as unknown as Ui
  expect((await pane.findAll({ type: 'Box' })).length > 0).toBe(true)
  await pane.unmount()
})

test('with the pet on, the pet draws beside the prompt', async ($, on) => {
  computer(on, new Map())
  const ui = (await $.ui.mount(BESIDE)) as unknown as Ui
  expect((await ui.findAll({ type: 'Box', in: 'pet' })).length > 0).toBe(true)
  await ui.unmount()
})

test('with the dashboard off, /hivemind is still registered and the pet still draws', { options: { dashboard: false } }, async ($, on) => {
  const { names } = computer(on, new Map())
  const started = $.session.start(start)
  await started
  expect(names.includes('hivemind')).toBe(true)

  const ui = (await $.ui.mount(BESIDE)) as unknown as Ui
  expect((await ui.findAll({ type: 'Box', in: 'pet' })).length > 0).toBe(true)
  await ui.unmount()
})

test('with the dashboard on, /hivemind is registered', async ($, on) => {
  const { names } = computer(on, new Map())
  await $.session.start(start)
  expect(names.includes('hivemind')).toBe(true)
})

test('with the GitHub look off, the window is never painted, and the saved window mode is cleared', { options: { look: false } }, async ($, on) => {
  const saved = new Map<string, unknown>([['windowMode', 'dark']])
  const { clock, sets } = computer(on, saved)
  const started = $.session.start(start)
  await clock.advance(1000)
  await started

  expect(sets).toEqual([])
  expect(saved.get('windowMode')).toBe(null)
})
