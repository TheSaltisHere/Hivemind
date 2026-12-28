import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'

import { OFF_NOTE } from '../parts/switch/state'

// The one switch: `/hivemind off` hides everything in every chat, and `/hivemind` or `/hivemind on` brings it back.
const SITE = { plugin: 'hivemind', surface: 'desktop' }
const BESIDE = { ...SITE, component: 'BesidePrompt', requestId: 'pet', props: { maxColumns: 10, floatRows: 10, floatColumns: 80, view: {}, isWorking: false } } as never
const MODES = { ...SITE, component: 'SessionMode', requestId: 'mode', props: { modes: [] } } as never
const TOOL = {
  ...SITE,
  component: 'ToolUse',
  requestId: 'c1',
  props: { tool_use_id: 'c1', tool: 'Bash', input: { command: 'ls' }, isRunning: false, isErrored: false, isInterrupted: false },
} as never
const start = { surface: 'desktop', isInteractive: true, cwd: '/work' } as const
const PASSED = { result: { stdout: '12 passed, 0 failed', stderr: '' } }
const USAGE =
  'Commands: /hivemind (open the side panel), /hivemind close, /hivemind off, /hivemind on, /hivemind reset, /hivemind layout auto|compact|wide|mini, /hivemind theme (list the themes)'

type Ui = {
  find: (q: object) => Promise<unknown>
  findAll: (q: object) => Promise<unknown[]>
  unmount: () => Promise<void>
}

// The stand-ins a session starts with. `saved` holds what is saved, by key. `themeGate` holds back only the colors calls after the first.
function computer(on: On, saved: Map<string, unknown>, opts: { storeFails?: boolean; themeGate?: Promise<void>; stateStub?: boolean; plainRender?: boolean } = {}) {
  const clock = mock.clock(on, { now: 10_000 })
  const seen = { asked: 0, sets: 0, clears: 0, closed: [] as string[], opened: [] as string[], names: [] as string[], toasts: [] as string[] }
  // The panes open now, as `ui.panes` lists them.
  const panes = new Set<string>()
  // Set to make every read of the store fail, as a store that cannot be read does.
  const flags = { readsFail: false }
  // The state the mod keeps, apart from what is saved: the engine keeps them apart too.
  const state = new Map<string, unknown>()
  let id = 'one'
  on('session.id', () => ({ value: id }) as never)
  on('session.cwd', () => ({ value: '/work' }))
  on('session.start', () => ({ cwd: '/work' }))
  on('env.get', () => ({ value: undefined }))
  on('config.list', () => ({ value: [] }) as never)
  // Saved values carry a version, as the engine keeps them: a save with `ifVersion` is written only at that version.
  const versions = new Map<string, number>()
  on('store.get', (_$, e) => {
    if (flags.readsFail) throw new Error('disk full')

    return (e.isVersioned === true ? { value: saved.get(e.key), version: versions.get(e.key) ?? 0 } : { value: saved.get(e.key) }) as never
  })
  on('store.set', (_$, e) => {
    if (opts.storeFails) throw new Error('disk full')
    const held = versions.get(e.key) ?? 0

    if (e.ifVersion !== undefined && e.ifVersion !== held) {
      return { value: { isSet: false, version: held } } as never
    }

    saved.set(e.key, e.value)
    versions.set(e.key, held + 1)

    return { value: { isSet: true, version: held + 1 } } as never
  })
  // The mod's state is the engine's own, so a drawing that reads it redraws when it changes. Only a test that needs a state it
  // sets itself (a stale one, or an emptied one) asks for this stand-in.
  if (opts.stateStub === true) {
    on('state.get', (_$, e) => ({ value: { value: state.get(e.key) } }) as never)
    on('state.set', (_$, e) => (state.set(e.key, e.value), { value: { isSet: true, value: e.value } }) as never)
  }
  on('ui.log', () => ({ value: undefined }))
  on('ui.toast', (_$, e) => (seen.toasts.push(String((e as { text?: string }).text ?? '')), { value: undefined }))
  on('ui.status', () => ({ value: undefined }))
  on('ui.open', (_$, e) => {
    seen.opened.push(e.id)
    panes.add(e.id)

    return { value: { isPlaced: true as const } }
  })
  on('ui.close', (_$, e) => {
    seen.closed.push(e.id)
    panes.delete(e.id)

    return { value: undefined }
  })
  on('ui.panes', () => ({ value: [...panes].map(id => ({ id, title: id })) }) as never)
  on('command.register', (_$, e) => (seen.names.push(e.name), { value: { command: e.name } }) as never)
  on('tool.register', () => ({ value: { tool: 'mcp__hivemind__design' } }))
  on('session.usage', () => ({ value: { startedAt: 0, context: { window: 200000 }, rateLimits: [] } }))
  on('process.run', () => ({ value: { exitCode: 0, stdout: 'Dark\n', stderr: '' } }) as never)
  on('prompt.compose', () => ({ sections: [] }) as never)
  on('theme.set', async () => {
    seen.asked += 1
    if (seen.asked > 1) await opts.themeGate
    seen.sets += 1

    return { value: { isDrawn: true, requestId: 'theme' } } as never
  })
  on('theme.clear', () => {
    seen.clears += 1

    return { value: { isDrawn: true, requestId: 'theme' } } as never
  })
  // The app's own rows are text. A test that draws the question leaves the engine's own drawing in place instead.
  if (opts.plainRender !== true) {
    on('ui.render', () => ({ type: 'Text', props: {}, children: ['stock row'] }))
  }

  return { clock, seen, state, flags, setId: (value: string) => (id = value) }
}

// Mounts one drawing of the app, as the app does, and returns what it draws.
const mount = async ($: { ui: { mount: (element: never) => Promise<unknown> } }, element: object): Promise<Ui> =>
  (await $.ui.mount(element as never)) as unknown as Ui

const ASK = { ...SITE, component: 'AskUserQuestion', requestId: 'q', props: { tool: 'AskUserQuestion', questions: [{ question: 'Which?', header: 'Color', multiSelect: false, options: [{ label: 'a', description: 'a' }] }] } }
const MENU = { ...SITE, component: 'ContextMenu', requestId: 'menu', props: {} }
const PET_ALT = 'The pet asks you a question'

const textOf = (result: unknown): string => (result as { text?: string } | undefined)?.text ?? ''

test('off: the colors are cleared, the panel closes, and every drawing is the app\'s own', async ($, on) => {
  const saved = new Map<string, unknown>()
  const { seen } = computer(on, saved)
  await $.session.start(start)
  expect(seen.sets).toBe(1)

  const result = await $.command.run({ command: 'hivemind', args: 'off' } as never)
  expect(textOf(result)).toBe(OFF_NOTE)
  expect(seen.clears).toBe(1)
  expect(seen.closed).toEqual(['flightdeck', 'skins-settings', 'skins-gallery'])
  expect(saved.get('off')).toBe(true)

  const pet = (await $.ui.mount(BESIDE)) as unknown as Ui
  expect(await pet.findAll({ type: 'Box', in: 'pet' }).catch(() => [])).toEqual([])
  expect(JSON.stringify(await pet.findAll({ type: 'Text' }))).toContain('stock row')
  await pet.unmount()

  const tool = (await $.ui.mount(TOOL)) as unknown as Ui
  expect(JSON.stringify(await tool.findAll({ type: 'Text' }))).toContain('stock row')
  await tool.unmount()

  const bar = (await $.ui.mount(MODES)) as unknown as Ui
  expect(await bar.find({ key: 'reopen' })).toBeUndefined()
  await bar.unmount()
})

test('a new session that starts off draws nothing, even when the state still says on', async ($, on) => {
  const saved = new Map<string, unknown>([['off', true]])
  const { seen, state } = computer(on, saved, { stateStub: true })
  state.set('isOff', false)
  await $.session.start(start)

  expect(seen.sets).toBe(0)
  expect(seen.opened).toEqual([])
  expect(seen.names).toContain('hivemind')
})

test('/hivemind when off brings everything back: the colors come back, the pane opens and the pet draws', async ($, on) => {
  const saved = new Map<string, unknown>([['off', true]])
  const { seen } = computer(on, saved)
  await $.session.start(start)
  expect(seen.sets).toBe(0)

  const result = await $.command.run({ command: 'hivemind', args: '' } as never)
  expect(saved.get('off')).toBe(false)
  expect(seen.sets).toBe(1)
  expect(seen.opened).toContain('flightdeck')
  expect(textOf(result).startsWith('Side panel opened.')).toBe(true)

  const pet = (await $.ui.mount(BESIDE)) as unknown as Ui
  expect((await pet.findAll({ type: 'Box', in: 'pet' })).length > 0).toBe(true)
  await pet.unmount()
})

test('/hivemind on leaves a panel that was closed before off closed, and opens one that was open', async ($, on) => {
  const saved = new Map<string, unknown>()
  const { seen } = computer(on, saved)
  await $.session.start(start)
  seen.opened.length = 0

  await $.command.run({ command: 'hivemind', args: 'close' } as never)
  await $.command.run({ command: 'hivemind', args: 'off' } as never)
  await $.command.run({ command: 'hivemind', args: 'on' } as never)
  expect(seen.opened).toEqual([])

  // A panel that was open when it was switched off comes back on.
  await $.command.run({ command: 'hivemind', args: 'open' } as never)
  seen.opened.length = 0
  await $.command.run({ command: 'hivemind', args: 'off' } as never)
  await $.command.run({ command: 'hivemind', args: 'on' } as never)
  expect(seen.opened).toEqual(['flightdeck'])
})

test('another open chat follows the switch within five seconds, both ways', async ($, on) => {
  const saved = new Map<string, unknown>()
  const { clock, seen } = computer(on, saved)
  await $.session.start(start)
  expect(seen.sets).toBe(1)

  saved.set('off', true)
  await clock.advance(5000)
  expect(seen.clears).toBe(1)

  saved.set('off', false)
  await clock.advance(5000)
  expect(seen.sets).toBe(2)
})

test('after the state is emptied (a /clear) a saved off still draws nothing', async ($, on) => {
  const saved = new Map<string, unknown>([['off', true]])
  const { seen, state } = computer(on, saved, { stateStub: true })
  await $.session.start(start)
  state.delete('isOff')

  const pet = (await $.ui.mount(BESIDE)) as unknown as Ui
  expect(await pet.findAll({ type: 'Box', in: 'pet' }).catch(() => [])).toEqual([])
  await pet.unmount()
  expect(seen.sets).toBe(0)
})

test('when the switch cannot be saved, it says so and nothing changes', async ($, on) => {
  const saved = new Map<string, unknown>()
  const { seen } = computer(on, saved, { storeFails: true })
  await $.session.start(start)
  const before = seen.clears

  const result = await $.command.run({ command: 'hivemind', args: 'off' } as never)
  expect(textOf(result).startsWith('Could not turn Hivemind off:')).toBe(true)
  expect(seen.clears).toBe(before)
  expect(seen.closed).toEqual([])

  const pet = (await $.ui.mount(BESIDE)) as unknown as Ui
  expect((await pet.findAll({ type: 'Box', in: 'pet' })).length > 0).toBe(true)
  await pet.unmount()
})

test('an unknown word shows the usage and opens nothing; close says the panel closed', async ($, on) => {
  const saved = new Map<string, unknown>()
  const { seen } = computer(on, saved)
  await $.session.start(start)
  seen.opened.length = 0

  expect(textOf(await $.command.run({ command: 'hivemind', args: 'nonsense' } as never))).toBe(USAGE)
  expect(seen.opened).toEqual([])

  expect(textOf(await $.command.run({ command: 'hivemind', args: 'close' } as never))).toBe('Side panel closed.')
})

test('a skin command while off says the switch is off and changes no saved setting', async ($, on) => {
  const saved = new Map<string, unknown>()
  computer(on, saved)
  await $.session.start(start)
  await $.command.run({ command: 'hivemind', args: 'off' } as never)
  const before = JSON.stringify([...saved.entries()])

  expect(textOf(await $.command.run({ command: 'skin', args: 'nord' } as never))).toBe(OFF_NOTE)
  expect(JSON.stringify([...saved.entries()])).toBe(before)
})

test('the skin hint in the prompt does not change for a chat that was on, or one that started off', async ($, on) => {
  const saved = new Map<string, unknown>()
  const { setId } = computer(on, saved)
  const composition = { model: 'claude-haiku-5-5', promptModel: 'claude-haiku-5-5', surfaces: ['desktop'], tools: [], outputStyle: null, traits: [] }
  const hint = async () => ((await $.prompt.compose(composition as never)) as unknown as { sections: { id: string }[] }).sections.map(s => s.id)

  setId('on-chat')
  await $.session.start(start)
  expect(await hint()).toContain('skins:charts')
  await $.command.run({ command: 'hivemind', args: 'off' } as never)
  expect(await hint()).toContain('skins:charts')

  setId('off-chat')
  await $.session.start(start)
  expect(await hint()).not.toContain('skins:charts')
  await $.command.run({ command: 'hivemind', args: 'on' } as never)
  expect(await hint()).not.toContain('skins:charts')
})

test('with the dashboard off, /hivemind is still registered, off and on work, and /hivemind on says there is no panel', { options: { dashboard: false } }, async ($, on) => {
  const saved = new Map<string, unknown>()
  const { seen } = computer(on, saved)
  await $.session.start(start)
  expect(seen.names).toContain('hivemind')

  expect(textOf(await $.command.run({ command: 'hivemind', args: 'off' } as never))).toBe(OFF_NOTE)
  expect(textOf(await $.command.run({ command: 'hivemind', args: 'on' } as never))).toBe('Hivemind is on.')
  expect(textOf(await $.command.run({ command: 'hivemind', args: '' } as never))).toBe(
    'The side panel is turned off in Hivemind\'s settings.',
  )
  expect(seen.opened).toEqual([])
})

test('a colors change still pending when the switch goes off ends with the colors cleared', async ($, on) => {
  const saved = new Map<string, unknown>()
  let release = (): void => undefined
  const themeGate = new Promise<void>(resolve => {
    release = resolve
  })
  const { clock, seen } = computer(on, saved, { themeGate })
  // The first colors go through; a later change waits at the gate.
  await $.session.start(start)
  expect(seen.sets).toBe(1)

  saved.set('look', 'light')
  await clock.advance(5000)
  expect(seen.asked).toBe(2)

  await $.command.run({ command: 'hivemind', args: 'off' } as never)
  release()
  await clock.advance(1)

  expect(seen.sets).toBe(2)
  expect(seen.clears).toBe(2)
})

test('after another chat typed off, /hivemind turns it on for good: no panel closes and no colors clear later', async ($, on) => {
  const saved = new Map<string, unknown>()
  const { clock, seen } = computer(on, saved)
  await $.session.start(start)
  seen.closed.length = 0
  const clears = seen.clears

  saved.set('off', true)
  await $.command.run({ command: 'hivemind', args: '' } as never)
  expect(saved.get('off')).toBe(false)

  await clock.advance(5000)
  expect(seen.closed).toEqual([])
  expect(seen.clears).toBe(clears)
})

test('a panel opened by hand comes back when Hivemind is turned on again, with open on start off', { options: { openOnStart: false } }, async ($, on) => {
  const saved = new Map<string, unknown>()
  const { seen } = computer(on, saved)
  await $.session.start(start)
  await $.command.run({ command: 'hivemind', args: 'open' } as never)
  expect(seen.opened).toEqual(['flightdeck'])
  seen.opened.length = 0

  await $.command.run({ command: 'hivemind', args: 'off' } as never)
  await $.command.run({ command: 'hivemind', args: 'on' } as never)
  expect(seen.opened).toEqual(['flightdeck'])
})

test('a panel that was never opened stays closed when Hivemind is turned on, with open on start off', { options: { openOnStart: false } }, async ($, on) => {
  const saved = new Map<string, unknown>()
  const { seen } = computer(on, saved)
  await $.session.start(start)

  await $.command.run({ command: 'hivemind', args: 'off' } as never)
  await $.command.run({ command: 'hivemind', args: 'on' } as never)
  expect(seen.opened).toEqual([])
})

test('after close, off hides the reopen button, and on brings it back', async ($, on) => {
  const saved = new Map<string, unknown>()
  computer(on, saved)
  await $.session.start(start)
  await $.command.run({ command: 'hivemind', args: 'close' } as never)

  const bar = await mount($, MODES)
  expect(await bar.find({ key: 'reopen' })).toBeDefined()
  await $.command.run({ command: 'hivemind', args: 'off' } as never)
  expect(await bar.find({ key: 'reopen' })).toBeUndefined()
  await $.command.run({ command: 'hivemind', args: 'on' } as never)
  expect(await bar.find({ key: 'reopen' })).toBeDefined()
  await bar.unmount()
})

test('the right-click menu has no Hivemind row while off, and has it again when on', async ($, on) => {
  const saved = new Map<string, unknown>()
  computer(on, saved)
  await $.session.start(start)
  await $.command.run({ command: 'hivemind', args: 'off' } as never)

  const menu = await mount($, MENU)
  expect(await menu.find({ key: 'hivemind' })).toBeUndefined()
  await $.command.run({ command: 'hivemind', args: 'on' } as never)
  expect(await menu.find({ key: 'hivemind' })).toBeDefined()
  await menu.unmount()
})

test('the question has no pet picture while off, and has it when on', async ($, on) => {
  const saved = new Map<string, unknown>()
  computer(on, saved, { plainRender: true })
  await $.session.start(start)
  const picture = async (ui: Ui) => (await ui.findAll({ type: 'Svg' })).filter(node => (node as { props?: { alt?: unknown } }).props?.alt === PET_ALT).length

  await $.command.run({ command: 'hivemind', args: 'off' } as never)
  const off = await mount($, ASK)
  expect(await picture(off)).toBe(0)
  await off.unmount()

  await $.command.run({ command: 'hivemind', args: 'on' } as never)
  const on2 = await mount($, ASK)
  expect(await picture(on2)).toBe(1)
  await on2.unmount()
})

test('a level up while off raises no toast, and the points still count', async ($, on) => {
  const saved = new Map<string, unknown>([['theme', 'classic'], ['score', { xp: 90, tests: 9, commits: 0, merges: 0 }]])
  const { seen } = computer(on, saved)
  on('tool.call', () => PASSED as never)
  await $.session.start(start)
  await $.command.run({ command: 'hivemind', args: 'off' } as never)

  await $.tool.call({ tool: 'Bash', command: 'npm test' } as never)
  expect(saved.get('score')).toMatchObject({ xp: 100 })
  expect(seen.toasts).toEqual([])
})

test('close, reset and layout wide while off all answer that Hivemind is off', async ($, on) => {
  const saved = new Map<string, unknown>()
  const { seen } = computer(on, saved)
  await $.session.start(start)
  await $.command.run({ command: 'hivemind', args: 'off' } as never)
  seen.opened.length = 0

  for (const args of ['close', 'reset', 'layout wide']) {
    expect(textOf(await $.command.run({ command: 'hivemind', args } as never))).toBe(OFF_NOTE)
  }
  expect(seen.opened).toEqual([])
})

test('a store that cannot be read at the five-second check changes nothing', async ($, on) => {
  const saved = new Map<string, unknown>([['off', true]])
  const { clock, seen, flags } = computer(on, saved)
  await $.session.start(start)
  const before = { opened: [...seen.opened], sets: seen.sets, clears: seen.clears }

  flags.readsFail = true
  await clock.advance(5000)

  expect(seen.opened).toEqual(before.opened)
  expect(seen.sets).toBe(before.sets)
  expect(seen.clears).toBe(before.clears)
  expect(textOf(await $.command.run({ command: 'hivemind', args: 'close' } as never))).toBe(OFF_NOTE)
})

test('with the GitHub look off, switching off never clears a theme', { options: { look: false } }, async ($, on) => {
  const saved = new Map<string, unknown>()
  const { seen } = computer(on, saved)
  await $.session.start(start)
  await $.command.run({ command: 'hivemind', args: 'off' } as never)

  expect(seen.sets).toBe(0)
  expect(seen.clears).toBe(0)
})

test('a chat that started off opens the panel when another chat turns it on', async ($, on) => {
  const saved = new Map<string, unknown>([['off', true]])
  const { clock, seen } = computer(on, saved)
  await $.session.start(start)

  saved.set('off', false)
  await clock.advance(5000)
  expect(seen.opened).toEqual(['flightdeck'])
})

test('a panel closed by hand after Hivemind came back stays closed the next time, with open on start off', { options: { openOnStart: false } }, async ($, on) => {
  const saved = new Map<string, unknown>()
  const { seen } = computer(on, saved)
  await $.session.start(start)

  for (const args of ['open', 'off', 'on', 'close']) {
    await $.command.run({ command: 'hivemind', args } as never)
  }
  seen.opened.length = 0

  for (const args of ['off', 'on']) {
    await $.command.run({ command: 'hivemind', args } as never)
  }
  expect(seen.opened).toEqual([])
})
