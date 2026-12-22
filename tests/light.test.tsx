import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'

import github from '../parts/skins/hooks/themes/github'

// The window follows the computer or the person's choice, and whatever is drawn on it has to go with it.
const CALL = { tool_use_id: 'c1', tool: 'Bash', input: { command: 'ls -la' }, isRunning: false, isErrored: false, isInterrupted: false }
const REPLY = '# Title\n\nSome `code`\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n```ts\nconst a = 1\n```'

type Setup = { isLight: boolean; isPainted: boolean; setting?: string; saved?: string }
type Set = { overrideColorScheme?: string; backdrop?: { color?: string } }

function computer(on: On, { isLight, isPainted, setting, saved }: Setup) {
  const clock = mock.clock(on, { now: 10_000 })
  const store = new Map<string, unknown>(saved === undefined ? [] : [['look', saved]])
  const system = { isLight }
  const sets: Set[] = []
  on('session.cwd', () => ({ value: '/work' }))
  on('session.start', () => ({ cwd: '/work' }))
  on('env.get', () => ({ value: undefined }))
  on('config.list', () => ({ value: setting === undefined ? [] : [{ key: 'theme', value: setting }] }) as never)
  on('store.get', (_$, e) => ({ value: store.get(e.key) }) as never)
  on('store.set', (_$, e) => (store.set(e.key, e.value), { value: undefined }))
  on('ui.log', () => ({ value: undefined }))
  on('ui.toast', () => ({ value: undefined }))
  on('ui.status', () => ({ value: undefined }))
  on('ui.open', () => ({ value: { isPlaced: true as const } }))
  on('command.register', (_$, e) => ({ value: { command: e.name } }))
  on('tool.register', () => ({ value: { tool: 'mcp__hivemind__design' } }))
  on('session.usage', () => ({ value: { startedAt: 0, context: { window: 200000 }, rateLimits: [] } }))
  on('process.run', () => ({
    value: system.isLight ? { exitCode: 1, stdout: '', stderr: 'does not exist' } : { exitCode: 0, stdout: 'Dark\n', stderr: '' },
  }) as never)
  on('theme.set', (_$, e) => {
    if (!isPainted) {
      throw new Error('no theme')
    }

    sets.push(e as Set)

    return { value: { isDrawn: true, requestId: 'theme' } } as never
  })
  on('ui.render', () => ({ type: 'Text', props: {}, children: ['stock row'] }))

  return { clock, sets, store, system }
}

const SITE = { plugin: 'hivemind', viewport: { columns: 100, rows: 30 }, surface: 'desktop' }
const only = (palette: object, other: object) => Object.values(palette).filter(color => !Object.values(other).includes(color))
const WRONG = { light: only(github.palette, github.light ?? {}), dark: only(github.light ?? {}, github.palette) }

// The colors of a tool's row and a reply that do not belong to the mode.
async function misfits($: Engine, mode: 'light' | 'dark', surface = 'desktop') {
  const row = await $.ui.render({ ...SITE, surface, component: 'ToolUse', requestId: 'c1', props: CALL } as never)
  const reply = await $.ui.render({ ...SITE, surface, component: 'AssistantMessage', requestId: 'm1', props: { text: REPLY, isStreaming: false } } as never)
  const drawn = (JSON.stringify([row, reply]).match(/#[0-9a-f]{6}\b/gi) ?? []).map(color => color.toLowerCase())
  expect(drawn.length > 0).toBe(true)

  return drawn.filter(color => WRONG[mode].includes(color))
}

const start = { surface: 'desktop', isInteractive: true, cwd: '/work' } as const

const CASES = [
  { name: 'a dark computer', isLight: false, isPainted: true, surface: 'desktop', mode: 'dark' },
  { name: 'a light computer', isLight: true, isPainted: true, surface: 'desktop', mode: 'light' },
  { name: 'a dark computer with Light chosen', isLight: false, isPainted: true, saved: 'light', surface: 'desktop', mode: 'light' },
  { name: 'a light computer with Dark chosen', isLight: true, isPainted: true, saved: 'dark', surface: 'desktop', mode: 'dark' },
  { name: 'a dark computer with a light theme setting', isLight: false, isPainted: true, setting: 'light', surface: 'desktop', mode: 'dark' },
  { name: 'a dark computer with a broken saved choice', isLight: false, isPainted: true, saved: 'purple', surface: 'desktop', mode: 'dark' },
  { name: 'a light computer whose window stayed as it was', isLight: true, isPainted: false, surface: 'desktop', mode: 'light' },
  { name: 'a light terminal, which the window colors never reach', isLight: true, isPainted: true, saved: 'dark', surface: 'terminal', mode: 'light' },
] as const

for (const { name, surface, mode, ...rest } of CASES) {
  test(`window and chat go together on ${name}`, async ($, on) => {
    const { clock, sets } = computer(on, rest)
    const started = $.session.start(start)
    await clock.advance(1000)
    await started

    expect(await misfits($, mode, surface)).toEqual([])

    if (surface === 'desktop' && rest.isPainted) {
      expect(sets.map(set => [set.overrideColorScheme, set.backdrop?.color])).toEqual([[mode, mode === 'light' ? '#f4ecdd' : '#0a0c10']])
    }
  })
}

type Ui = { find: (q: object) => Promise<{ props?: { variant?: string } } | undefined>; press: (q: object) => Promise<void>; unmount: () => Promise<void> }
const PANE = { ...SITE, component: 'Pane', requestId: 'flightdeck', props: { bodyColumns: 60, bodyRows: 40, placement: 'dock' } } as never

test('the buttons in the dashboard switch window, chat and pet, and the choice is kept', async ($, on) => {
  const { clock, sets, store } = computer(on, { isLight: false, isPainted: true })
  const started = $.session.start(start)
  await clock.advance(1000)
  await started
  const ui = (await $.ui.mount(PANE)) as unknown as Ui
  const chosen = async () => {
    const all = await Promise.all(['auto', 'light', 'dark'].map(async name => [name, (await ui.find({ key: `look-${name}` }))?.props?.variant] as const))
    return all.filter(([, variant]) => variant === 'primary').map(([name]) => name)
  }
  const pet = async () => JSON.stringify(
    await $.ui.render({ ...SITE, component: 'BesidePrompt', requestId: 'b', props: { isWorking: false, floatColumns: 100, maxColumns: 4 } } as never)
  )

  expect(await chosen()).toEqual(['auto'])

  for (const mode of ['light', 'dark'] as const) {
    await ui.press({ key: `look-${mode}` })
    expect(await chosen()).toEqual([mode])
    expect(store.get('look')).toBe(mode)
    expect(sets.at(-1)?.overrideColorScheme).toBe(mode)
    expect(await misfits($, mode)).toEqual([])
    expect(await pet()).toContain(`"isLight":${mode === 'light'}`)
  }

  await ui.unmount()
})

test('on Auto it follows the computer while the session runs, and paints only on a change', async ($, on) => {
  const { clock, sets, system } = computer(on, { isLight: false, isPainted: true })
  const started = $.session.start(start)
  await clock.advance(30_000)
  await started
  expect(sets.map(set => set.overrideColorScheme)).toEqual(['dark'])
  system.isLight = true
  await clock.advance(11_000)
  expect(sets.map(set => set.overrideColorScheme)).toEqual(['dark', 'light'])
  expect(await misfits($, 'light')).toEqual([])
})

test('a choice made in one session reaches another that is open', async ($, on) => {
  const { clock, sets, store } = computer(on, { isLight: false, isPainted: true })
  const started = $.session.start(start)
  await clock.advance(1000)
  await started
  store.set('look', 'light')
  await clock.advance(11_000)
  expect(sets.map(set => set.overrideColorScheme)).toEqual(['dark', 'light'])
})

test('after a reload the window is painted again', async ($, on) => {
  const { clock, sets } = computer(on, { isLight: false, isPainted: true })
  const started = $.session.start(start)
  await clock.advance(1000)
  await started

  // Stands in for a reload by a second start with the state kept: the mod's theme is gone, but `$.state` still says 'dark'.
  const reloaded = $.session.start(start)
  await clock.advance(1000)
  await reloaded
  expect(sets.map(set => set.overrideColorScheme)).toEqual(['dark', 'dark'])

  await clock.advance(30_000)
  expect(sets.map(set => set.overrideColorScheme)).toEqual(['dark', 'dark'])
})

test('pressing the look that is already chosen paints again', async ($, on) => {
  const { clock, sets } = computer(on, { isLight: false, isPainted: true, saved: 'dark' })
  const started = $.session.start(start)
  await clock.advance(1000)
  await started
  const before = sets.filter(set => set.overrideColorScheme === 'dark').length

  const ui = (await $.ui.mount(PANE)) as unknown as Ui
  await ui.press({ key: 'look-dark' })
  expect(sets.filter(set => set.overrideColorScheme === 'dark').length).toBe(before + 1)
  await ui.unmount()
})

test('after a clear the window mode is known again', async ($, on) => {
  const { clock, sets } = computer(on, { isLight: false, isPainted: true, saved: 'light' })
  // As after /clear: the state of the window mode reads as never written, until it is written again.
  let cleared = false
  const writes: unknown[] = []
  on('state.get', async (_$, e, next) => {
    const real = await next(e)

    if (cleared && JSON.stringify(e).includes('windowMode')) {
      return { value: { version: (real as { value?: { version?: unknown } }).value?.version } } as never
    }

    return real
  })
  on('state.set', async (_$, e, next) => {
    if (cleared && JSON.stringify(e).includes('windowMode')) {
      writes.push((e as { value?: unknown }).value)
      cleared = false
    }

    return next(e)
  })

  const started = $.session.start(start)
  await clock.advance(1000)
  await started
  const before = sets.length
  cleared = true

  await clock.advance(11_000)
  expect(writes).toEqual(['light'])
  expect(await misfits($, 'light')).toEqual([])
  expect(sets.length).toBe(before + 1)
  expect(sets.at(-1)?.overrideColorScheme).toBe('light')

  await clock.advance(30_000)
  expect(sets.length).toBe(before + 1)
})
