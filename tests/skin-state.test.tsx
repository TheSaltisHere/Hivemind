import { expect, mock, test } from 'claude-code/testing'
import type { On } from 'claude-code'

import { DEFAULT_PREFS, listing, parsePrefs } from '../parts/skins/hooks/command'
import { runDesign } from '../parts/skins/hooks/designer'
import { resolveSkin } from '../parts/skins/hooks/custom'
import { forTheme, toLight } from '../parts/skins/hooks/light'
import github from '../parts/skins/hooks/themes/github'

// The made skins and the usage band keep their state across sessions and turns.
const start = { surface: 'desktop', isInteractive: true, cwd: '/work' } as const

function computer(on: On, where = { cwd: '/work' }) {
  const clock = mock.clock(on, { now: 10_000 })
  const store = new Map<string, unknown>()
  let asked = 0
  on('session.cwd', () => ({ value: where.cwd }))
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
  // Only the breakdown the band asks for counts; the flightdeck reads the plain usage.
  on('session.usage', (_$, e) => {
    if ((e as { breakdown?: string }).breakdown === 'summary') asked += 1

    return { value: { startedAt: 0, context: { window: 200000 }, rateLimits: [] } }
  })
  on('turn.complete', () => ({ text: '' }) as never)
  on('process.run', () => ({ value: { exitCode: 0, stdout: 'Dark\n', stderr: '' } }) as never)
  on('theme.set', () => ({ value: { isDrawn: true, requestId: 'theme' } }) as never)
  on('ui.render', () => ({ type: 'Text', props: {}, children: ['stock row'] }))

  return { clock, store, usage: () => asked }
}

test('a skin another session made survives a /skin change and a save here', async ($, on) => {
  const { clock, store } = computer(on)
  const started = $.session.start(start)
  await clock.advance(1000)
  await started

  // Another session saves its skin to the shared store after this one started.
  store.set('custom', { other: { name: 'other', base: 'github' } })

  await $.command.run({ command: 'skin', args: 'rail off' } as never)
  expect(Object.keys(store.get('custom') as object)).toEqual(['other'])

  await $.tool.call({ tool: 'mcp__hivemind__design', action: 'save', name: 'mine', base: 'github', palette: { read: '#abcdef' }, apply: false } as never)
  expect(Object.keys(store.get('custom') as object).sort()).toEqual(['mine', 'other'])
})

test('the usage is not asked for while the band is off, and fills at once when it is turned on', async ($, on) => {
  const { clock, usage } = computer(on)
  const started = $.session.start(start)
  await clock.advance(1000)
  await started
  await $.turn.complete({ reason: 'answer', text: '', turnId: 't1' } as never)
  expect(usage()).toBe(0)

  await $.command.run({ command: 'skin', args: 'band on' } as never)
  expect(usage()).toBe(1)

  // A folder with the band off goes back to a default that has it on.
  await $.command.run({ command: 'skin', args: 'pin' } as never)
  await $.command.run({ command: 'skin', args: 'band off' } as never)
  expect(usage()).toBe(1)
  await $.command.run({ command: 'skin', args: 'unpin' } as never)
  expect(usage()).toBe(2)
})

test('the listing has a row for every on/off setting, countdown too', () => {
  expect(listing(DEFAULT_PREFS, [])).toMatch(/^\| countdown +\| off +\|$/m)
  expect(listing({ ...DEFAULT_PREFS, countdown: true }, [])).toMatch(/^\| countdown +\| on +\|$/m)
})

test('a setting the store holds comes back, and one it does not hold keeps its default', () => {
  expect(parsePrefs({ countdown: true, math: false }, []).countdown).toBe(true)
  expect(parsePrefs({ countdown: true, math: false }, []).math).toBe(false)
  expect(parsePrefs({}, []).math).toBe(DEFAULT_PREFS.math)
})

test('the design tool switches a setting it knows, and names one it does not', () => {
  const state = { prefs: DEFAULT_PREFS, custom: {} }
  const off = runDesign({ action: 'settings', settings: { math: false } }, state)

  expect([off.isError, off.state.prefs.math]).toEqual([false, false])

  const unknown = runDesign({ action: 'settings', settings: { mathh: false } }, state)

  expect(unknown.isError).toBe(true)
  expect(unknown.text).toContain('"mathh"')
  expect(unknown.state).toBe(state)
})

test('a made skin keeps its base’s light colours, and only the painted ones change', () => {
  const made = resolveSkin('mine', { mine: { name: 'mine', label: 'mine', base: 'github', palette: { user: '#123456' }, spinner: [], done: [] } } as never)
  const light = forTheme(made as never, true).palette

  expect({ ...light, user: undefined }).toEqual({ ...github.light, user: undefined })
  expect(light.user).toBe(toLight({ ...github.palette, user: '#123456' }).user)
})

test('a pinned folder keeps its prefs when the session moves into a worktree', async ($, on) => {
  const where = { cwd: '/work' }
  const { clock, store } = computer(on, where)
  const started = $.session.start(start)
  await clock.advance(1000)
  await started

  await $.command.run({ command: 'skin', args: 'pin' } as never)
  where.cwd = '/work/tree'
  await $.command.run({ command: 'skin', args: 'band off' } as never)
  expect(Object.keys(store.get('folders') as object)).toEqual(['/work'])

  await $.command.run({ command: 'skin', args: 'unpin' } as never)
  expect(Object.keys(store.get('folders') as object)).toEqual([])
})

test('reading the design tool saves nothing, so another session\u2019s prefs stay', async ($, on) => {
  const { clock, store } = computer(on)
  const started = $.session.start(start)
  await clock.advance(1000)
  await started

  const saved = { ...DEFAULT_PREFS, countdown: true }
  store.set('prefs', saved)
  await $.tool.call({ tool: 'mcp__hivemind__design', action: 'show' } as never)
  expect(store.get('prefs')).toBe(saved)
})

test('pin pins the folder the session is in now, and a later change saves there', async ($, on) => {
  const where = { cwd: '/work' }
  const { clock, store } = computer(on, where)
  const started = $.session.start(start)
  await clock.advance(1000)
  await started

  where.cwd = '/elsewhere'
  await $.command.run({ command: 'skin', args: 'pin' } as never)
  await $.command.run({ command: 'skin', args: 'band off' } as never)
  expect(Object.keys(store.get('folders') as object)).toEqual(['/elsewhere'])
  expect((store.get('folders') as Record<string, { band: boolean }>)['/elsewhere']?.band).toBe(false)
})

test('unpin unpins the folder the session was loaded in, though it has moved', async ($, on) => {
  const where = { cwd: '/work' }
  const { clock, store } = computer(on, where)
  const started = $.session.start(start)
  await clock.advance(1000)
  await started

  await $.command.run({ command: 'skin', args: 'pin' } as never)
  where.cwd = '/elsewhere'
  await $.command.run({ command: 'skin', args: 'unpin' } as never)
  expect(Object.keys(store.get('folders') as object)).toEqual([])
})
