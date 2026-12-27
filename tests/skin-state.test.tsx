import { expect, mock, test } from 'claude-code/testing'
import type { On } from 'claude-code'

import { DEFAULT_PREFS, listing, parsePrefs } from '../parts/skins/hooks/command'
import { runDesign } from '../parts/skins/hooks/designer'
import { resolveSkin } from '../parts/skins/hooks/custom'
import { forTheme, toLight } from '../parts/skins/hooks/light'
import github from '../parts/skins/hooks/themes/github'

// The made skins and the usage band keep their state across sessions and turns.
const start = { surface: 'desktop', isInteractive: true, cwd: '/work' } as const

// A usage that cannot be read makes every call to it throw.
// `refuse` names a saved key the store turns down while it is set; `beforeSet` runs first on every write to the store.
// `hold` keeps each 'prefs' write waiting for its own gate, in the order they come; `refuseRead` makes the store refuse to read a key.
function computer(
  on: On,
  where: { cwd: string; usageFails?: boolean; refuse?: string; beforeSet?: (key: string) => void; hold?: Gate[]; refuseRead?: string } = { cwd: '/work' },
) {
  const clock = mock.clock(on, { now: 10_000 })
  const store = new Map<string, unknown>()
  const versions = new Map<string, number>()
  let asked = 0
  on('session.cwd', () => ({ value: where.cwd }))
  on('session.start', () => ({ cwd: '/work' }))
  on('env.get', () => ({ value: undefined }))
  on('config.list', () => ({ value: [] }) as never)
  on('store.get', (_$, e) => {
    if (where.refuseRead === e.key) throw new Error('the store cannot be read')

    const value = store.get(e.key)

    return (e.isVersioned === true ? { value, version: versions.get(e.key) ?? 0 } : { value }) as never
  })
  on('store.set', (_$, e) => {
    where.beforeSet?.(e.key)

    const answer = () => {
      const isSet = where.refuse !== e.key && (e.ifVersion === undefined || e.ifVersion === (versions.get(e.key) ?? 0))

      if (isSet) {
        store.set(e.key, e.value)
        versions.set(e.key, (versions.get(e.key) ?? 0) + 1)
      }

      return { value: { isSet, version: versions.get(e.key) ?? 0 } } as never
    }

    // A held answer comes only for the prefs, so the other writes stay as they were.
    const gate = e.key === 'prefs' ? where.hold?.shift() : undefined

    if (gate === undefined) {
      return answer()
    }

    gate.arrive()

    return gate.open.then(answer) as never
  })
  on('ui.log', () => ({ value: undefined }))
  on('ui.toast', () => ({ value: undefined }))
  on('ui.status', () => ({ value: undefined }))
  on('ui.open', () => ({ value: { isPlaced: true as const } }))
  on('command.register', (_$, e) => ({ value: { command: e.name } }))
  on('tool.register', () => ({ value: { tool: 'mcp__hivemind__design' } }))
  // Only the breakdown the band asks for counts; the flightdeck reads the plain usage.
  on('session.usage', (_$, e) => {
    if (where.usageFails === true) throw new Error('usage cannot be read')

    if ((e as { breakdown?: string }).breakdown === 'summary') asked += 1

    return { value: { startedAt: 0, context: { window: 200000 }, rateLimits: [] } }
  })
  on('turn.start', () => ({ turnId: 't' }) as never)
  on('turn.complete', () => ({ text: '' }) as never)
  on('process.run', () => ({ value: { exitCode: 0, stdout: 'Dark\n', stderr: '' } }) as never)
  on('theme.set', () => ({ value: { isDrawn: true, requestId: 'theme' } }) as never)
  on('ui.render', () => ({ type: 'Text', props: {}, children: ['stock row'] }))

  // Another chat's write: the store changes and its version moves on, so a write that was read before misses.
  const put = (key: string, value: unknown) => {
    store.set(key, value)
    versions.set(key, (versions.get(key) ?? 0) + 1)
  }

  return { clock, store, put, usage: () => asked }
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

const SPINNER = { plugin: 'hivemind', viewport: { columns: 100, rows: 30 }, surface: 'terminal', component: 'Spinner', requestId: 's', props: { word: 'Working', message: null } } as const

test('a setting another chat changed stays when this one changes another', async ($, on) => {
  const { clock, store } = computer(on)
  const started = $.session.start(start)
  await clock.advance(1000)
  await started

  await $.command.run({ command: 'skin', args: 'compact on' } as never)
  // Another chat saves its own rail and skin after this one saved its compact.
  store.set('prefs', { ...(store.get('prefs') as object), rail: false, skin: 'dracula' })
  await $.command.run({ command: 'skin', args: 'shimmer off' } as never)

  expect(store.get('prefs')).toMatchObject({ rail: false, skin: 'dracula', shimmer: false, compact: true })
})

test('a skin another chat made stays chosen when this one changes a setting', async ($, on) => {
  const { clock, store } = computer(on)
  const started = $.session.start(start)
  await clock.advance(1000)
  await started

  store.set('custom', { other: { name: 'other', base: 'github' } })
  store.set('prefs', { ...DEFAULT_PREFS, skin: 'other' })
  await $.command.run({ command: 'skin', args: 'shimmer off' } as never)

  expect((store.get('prefs') as { skin: string }).skin).toBe('other')
})

test('a pinned folder keeps what another chat changed in it, and other folders are left alone', async ($, on) => {
  const { clock, store } = computer(on)
  const started = $.session.start(start)
  await clock.advance(1000)
  await started

  await $.command.run({ command: 'skin', args: 'pin' } as never)
  store.set('folders', {
    ...(store.get('folders') as object),
    '/work': { ...DEFAULT_PREFS, rail: false },
    '/else': { ...DEFAULT_PREFS, skin: 'dracula' },
  })
  await $.command.run({ command: 'skin', args: 'shimmer off' } as never)

  const folders = store.get('folders') as Record<string, Record<string, unknown>>
  expect(folders['/work']).toMatchObject({ rail: false, shimmer: false })
  expect(folders['/else']).toMatchObject({ skin: 'dracula' })
})

test('a turn ends and the timers start even when the usage cannot be read', async ($, on) => {
  const where = { cwd: '/work', usageFails: true }
  const { clock, store } = computer(on, where)
  store.set('prefs', { ...DEFAULT_PREFS, band: true })
  const turns: Record<string, unknown> = {}
  let frames = 0
  on('state.set', (_$, e, next) => {
    const value = (e as { value?: unknown }).value

    if (e.key === 'frame') frames += 1
    if (e.key === 'turns') Object.assign(turns, value)

    return next(e)
  })

  const started = $.session.start(start)
  await clock.advance(1000)
  await started

  await $.turn.complete({ reason: 'answer', text: '', turnId: 't1', durationMs: 5000 } as never)
  expect(Object.keys(turns)).toEqual(['d5000'])

  await $.turn.start({ turnId: 't2' } as never)
  await $.ui.render(SPINNER as never)
  await clock.advance(90)
  expect(frames).toBeGreaterThan(0)
})

test('no frame is written while no terminal spinner is drawn, and frames move on while one is', async ($, on) => {
  const { clock } = computer(on)
  let frames = 0
  on('state.set', (_$, e, next) => {
    if (e.key === 'frame') frames += 1

    return next(e)
  })
  const started = $.session.start(start)
  await clock.advance(1000)
  await started

  await $.turn.start({ turnId: 't1' } as never)
  await clock.advance(10_000)
  expect(frames).toBe(0)

  for (let tick = 0; tick < 3; tick += 1) {
    await $.ui.render(SPINNER as never)
    await clock.advance(90)
  }
  expect(frames).toBeGreaterThan(1)
})

test('calm is saved whole over another chat\u2019s settings', async ($, on) => {
  const { clock, store } = computer(on)
  store.set('prefs', { ...DEFAULT_PREFS, rail: false })
  const started = $.session.start(start)
  await clock.advance(1000)
  await started

  store.set('prefs', { ...(store.get('prefs') as object), rail: true })
  await $.command.run({ command: 'skin', args: 'calm on' } as never)

  expect(store.get('prefs')).toMatchObject({ rail: false, shimmer: false, quiet: true })
  expect((store.get('prefs') as { calm: unknown }).calm).not.toBeNull()
})

test('a setting asked for by name is saved even when this chat shows it already', async ($, on) => {
  const { clock, store } = computer(on)
  store.set('prefs', { ...DEFAULT_PREFS, skin: 'dracula', clipOutput: true })
  const started = $.session.start(start)
  await clock.advance(1000)
  await started

  store.set('prefs', { ...(store.get('prefs') as object), skin: 'github', clipOutput: false })
  await $.command.run({ command: 'skin', args: 'dracula' } as never)
  expect((store.get('prefs') as { skin: string }).skin).toBe('dracula')

  await $.command.run({ command: 'skin', args: 'clip on' } as never)
  expect((store.get('prefs') as { clipOutput: boolean }).clipOutput).toBe(true)
})

test('a refused frame does not stop the spinner\u2019s shimmer', async ($, on) => {
  const { clock } = computer(on)
  let attempts = 0
  on('state.set', (_$, e, next) => {
    if (e.key === 'frame') {
      attempts += 1

      if (attempts === 1) return { deny: 'busy' } as never
    }

    return next(e)
  })
  const started = $.session.start(start)
  await clock.advance(1000)
  await started

  await $.turn.start({ turnId: 't1' } as never)
  await $.ui.render(SPINNER as never)
  await clock.advance(1000)

  expect(attempts).toBeGreaterThan(1)
})

test('a folder pinned or unpinned in another chat is saved to where it belongs now', async ($, on) => {
  const { clock, store } = computer(on)
  const started = $.session.start(start)
  await clock.advance(1000)
  await started

  store.set('folders', { '/work': { ...DEFAULT_PREFS } })
  const prefs = store.get('prefs')
  await $.command.run({ command: 'skin', args: 'rail off' } as never)
  expect(store.get('folders')).toMatchObject({ '/work': { rail: false } })
  expect(store.get('prefs')).toBe(prefs)

  await $.command.run({ command: 'skin', args: 'pin' } as never)
  store.set('folders', {})
  await $.command.run({ command: 'skin', args: 'shimmer off' } as never)
  expect(store.get('folders')).toEqual({})
  expect(store.get('prefs')).toMatchObject({ shimmer: false })
})

test('unpin takes a default skin that another chat made', async ($, on) => {
  const { clock, store } = computer(on)
  const started = $.session.start(start)
  await clock.advance(1000)
  await started

  await $.command.run({ command: 'skin', args: 'pin' } as never)
  store.set('custom', { other: { name: 'other', base: 'github' } })
  store.set('prefs', { ...DEFAULT_PREFS, skin: 'other' })
  await $.command.run({ command: 'skin', args: 'unpin' } as never)

  const listed = (await $.command.run({ command: 'skin', args: 'list' } as never)) as { text?: string }
  expect(listed.text).toContain('other (current)')
})

test('calm and skins on are saved even when this chat shows them already', async ($, on) => {
  const { clock, store } = computer(on)
  const started = $.session.start(start)
  await clock.advance(1000)
  await started

  // This chat has calm on, and the store has the defaults.
  await $.command.run({ command: 'skin', args: 'calm on' } as never)
  store.set('prefs', { ...DEFAULT_PREFS })
  await $.command.run({ command: 'skin', args: 'calm on' } as never)
  expect(store.get('prefs')).toMatchObject({ rail: false, shimmer: false, quiet: true })
  expect((store.get('prefs') as { calm: unknown }).calm).not.toBeNull()

  // This chat has calm off, and the store has it on.
  await $.command.run({ command: 'skin', args: 'calm off' } as never)
  store.set('prefs', { ...(store.get('prefs') as object), calm: { shimmer: true, rail: true, quiet: false } })
  await $.command.run({ command: 'skin', args: 'calm off' } as never)
  expect((store.get('prefs') as { calm: unknown }).calm).toBeNull()

  // This chat shows dracula, and the store has the skin off.
  await $.command.run({ command: 'skin', args: 'dracula' } as never)
  store.set('prefs', { ...(store.get('prefs') as object), skin: 'off' })
  await $.command.run({ command: 'skin', args: 'on' } as never)
  expect((store.get('prefs') as { skin: string }).skin).toBe('dracula')
})

test('the design tool saves the settings it was asked for, even when this chat has them already', async ($, on) => {
  const { clock, store } = computer(on)
  store.set('prefs', { ...DEFAULT_PREFS, skin: 'dracula', rail: false })
  const started = $.session.start(start)
  await clock.advance(1000)
  await started

  store.set('prefs', { ...(store.get('prefs') as object), skin: 'github', rail: true })
  await $.tool.call({ tool: 'mcp__hivemind__design', action: 'settings', settings: { rail: false, math: false } } as never)
  expect(store.get('prefs')).toMatchObject({ rail: false, math: false, skin: 'github' })

  await $.tool.call({ tool: 'mcp__hivemind__design', action: 'apply', name: 'dracula' } as never)
  expect((store.get('prefs') as { skin: string }).skin).toBe('dracula')
})

test('the design tool refuses settings it cannot use, and the store keeps what it has', async ($, on) => {
  const { clock, store } = computer(on)
  const started = $.session.start(start)
  await clock.advance(1000)
  await started

  const state = { prefs: DEFAULT_PREFS, custom: {} }
  for (const settings of ['{"math":false}', { rail: null }, { rail: 'yes', tables: 'bogus' }]) {
    const outcome = runDesign({ action: 'settings', settings }, state)
    expect(outcome.isError).toBe(true)
    expect(outcome.state).toBe(state)
  }

  const saved = { ...(store.get('prefs') as object), rail: false }
  store.set('prefs', saved)
  const refused = await $.tool.call({ tool: 'mcp__hivemind__design', action: 'settings', settings: { rail: null } } as never)
  expect(JSON.stringify(refused)).toContain('takes true or false')
  expect(store.get('prefs')).toBe(saved)

  for (const [settings, field, value] of [
    [{ tables: true }, 'tables', 'on'],
    [{ tables: 'text' }, 'tables', 'text'],
    [{ icons: 'ascii' }, 'icons', 'ascii'],
    [{ clip: true }, 'clipOutput', true],
  ] as const) {
    const outcome = runDesign({ action: 'settings', settings }, state)
    expect(outcome.isError).toBe(false)
    expect(outcome.state.prefs[field]).toBe(value)
  }
})

test('a calm off keeps the rail, shimmer and quiet that another chat saved', async ($, on) => {
  const { clock, store } = computer(on)
  const started = $.session.start(start)
  await clock.advance(1000)
  await started
  store.set('prefs', { ...(store.get('prefs') as object), rail: false, shimmer: false, quiet: true })
  await $.command.run({ command: 'skin', args: 'calm off' } as never)
  expect(store.get('prefs')).toMatchObject({ rail: false, shimmer: false, quiet: true })
})

test('a setting is saved after a refused save, and the list shows the setting as it is saved', async ($, on) => {
  const where: { cwd: string; refuse?: string } = { cwd: '/work', refuse: 'prefs' }
  const { clock, store } = computer(on, where)
  const started = $.session.start(start)
  await clock.advance(1000)
  await started

  await $.command.run({ command: 'skin', args: 'rail off' } as never).catch(() => undefined)
  const listed = (await $.command.run({ command: 'skin', args: 'list' } as never)) as { text?: string }
  expect(listed.text).toMatch(/\| rail +\| on +\|/)

  where.refuse = undefined
  await $.command.run({ command: 'skin', args: 'rail off' } as never)
  expect(store.get('prefs')).toMatchObject({ rail: false })
})

test('a skin another chat saved just before a setting is kept', async ($, on) => {
  let done = false
  const where: { cwd: string; beforeSet?: (key: string) => void } = { cwd: '/work' }
  const { clock, store, put } = computer(on, where)
  const started = $.session.start(start)
  await clock.advance(1000)
  await started

  where.beforeSet = key => {
    if (key === 'prefs' && !done) {
      done = true
      put('custom', { fresh: { name: 'fresh', base: 'github' } })
      put('prefs', { ...(store.get('prefs') as object), skin: 'fresh' })
    }
  }
  await $.command.run({ command: 'skin', args: 'math off' } as never)
  expect(store.get('prefs')).toMatchObject({ skin: 'fresh', math: false })
})

test('the list says whether this folder is pinned, as another chat left it', async ($, on) => {
  const { clock, store } = computer(on)
  const started = $.session.start(start)
  await clock.advance(1000)
  await started

  store.set('folders', { '/work': { ...DEFAULT_PREFS } })
  expect(((await $.command.run({ command: 'skin', args: 'list' } as never)) as { text?: string }).text).toContain('pinned')

  store.set('folders', {})
  expect(((await $.command.run({ command: 'skin', args: 'list' } as never)) as { text?: string }).text).toContain('follows the default')
})

test('a folder another chat unpins before a setting is saved stays unpinned, and the setting is saved as the default', async ($, on) => {
  let done = false
  const where: { cwd: string; beforeSet?: (key: string) => void } = { cwd: '/work' }
  const { clock, store, put } = computer(on, where)
  const started = $.session.start(start)
  await clock.advance(1000)
  await started

  await $.command.run({ command: 'skin', args: 'pin' } as never)
  where.beforeSet = key => {
    if (key === 'folders' && !done) {
      done = true
      put('folders', {})
    }
  }
  await $.command.run({ command: 'skin', args: 'shimmer off' } as never)
  expect(store.get('folders')).toEqual({})
  expect(store.get('prefs')).toMatchObject({ shimmer: false })
})

test('a design save that applies its skin keeps it where another chat changed the skin', async ($, on) => {
  const { clock, store, put } = computer(on)
  const started = $.session.start(start)
  await clock.advance(1000)
  await started

  const make = { tool: 'mcp__hivemind__design', name: 'mine', base: 'github', palette: { read: '#abcdef' } }
  await $.tool.call({ ...make, action: 'save' } as never)
  put('prefs', { ...(store.get('prefs') as object), skin: 'github' })
  await $.tool.call({ tool: 'mcp__hivemind__design', action: 'show' } as never)
  await $.tool.call({ ...make, action: 'save' } as never)
  expect((store.get('prefs') as { skin: string }).skin).toBe('mine')

  put('custom', {})
  await $.tool.call({ ...make, action: 'save', apply: false } as never)
  expect(Object.keys(store.get('custom') as object)).toEqual(['mine'])
})

// A store that answers a 'prefs' write only when its gate is released; `arrived` says the write has reached the store.
type Gate = { open: Promise<void>; arrived: Promise<void>; arrive: () => void; release: () => void }
function gate(): Gate {
  let release = (): void => undefined
  let arrive = (): void => undefined
  const open = new Promise<void>(resolve => {
    release = resolve
  })
  const arrived = new Promise<void>(resolve => {
    arrive = resolve
  })

  return { open, arrived, arrive, release }
}

test('two quick changes both count, saved and shown', async ($, on) => {
  const first = gate()
  const second = gate()
  const { clock, store } = computer(on, { cwd: '/work', hold: [first, second] })
  store.set('prefs', { ...DEFAULT_PREFS, rail: true, shimmer: true })
  const started = $.session.start(start)
  await clock.advance(1000)
  await started

  const pressed = [$.command.run({ command: 'skin', args: 'rail off' } as never)]
  await first.arrived
  pressed.push($.command.run({ command: 'skin', args: 'shimmer off' } as never))
  await second.arrived
  first.release()
  second.release()
  await Promise.all(pressed)

  expect(store.get('prefs')).toMatchObject({ rail: false, shimmer: false })
  const listed = ((await $.command.run({ command: 'skin', args: 'list' } as never)) as { text?: string }).text ?? ''
  expect(listed).toMatch(/\| rail +\| off +\|/)
  expect(listed).toMatch(/\| shimmer +\| off +\|/)
})

test('a second change before the first save has ended starts from the first', async ($, on) => {
  const first = gate()
  const second = gate()
  const { clock, store } = computer(on, { cwd: '/work', hold: [first, second] })
  const started = $.session.start(start)
  await clock.advance(1000)
  await started

  const pressed = [$.command.run({ command: 'skin', args: 'rail off' } as never)]
  await first.arrived
  pressed.push($.command.run({ command: 'skin', args: 'rail on' } as never))
  await second.arrived
  first.release()
  second.release()
  await Promise.all(pressed)

  expect(store.get('prefs')).toMatchObject({ rail: true })
  const listed = ((await $.command.run({ command: 'skin', args: 'list' } as never)) as { text?: string }).text ?? ''
  expect(listed).toMatch(/\| rail +\| on +\|/)
})

test('the list still answers when the folders cannot be read', async ($, on) => {
  const where: { cwd: string; refuseRead?: string } = { cwd: '/work' }
  const { clock } = computer(on, where)
  const started = $.session.start(start)
  await clock.advance(1000)
  await started

  where.refuseRead = 'folders'
  const listed = (await $.command.run({ command: 'skin', args: 'list' } as never)) as { text?: string }
  expect(listed.text).toContain('follows the default')
})

test('pressing a skin in the settings pane saves it where this chat shows it already', async ($, on) => {
  const { clock, store } = computer(on)
  store.set('prefs', { ...DEFAULT_PREFS, skin: 'dracula' })
  const started = $.session.start(start)
  await clock.advance(1000)
  await started
  store.set('prefs', { ...(store.get('prefs') as object), skin: 'github' })

  const ui = (await $.ui.mount({
    plugin: 'hivemind',
    viewport: { columns: 100, rows: 30 },
    surface: 'desktop',
    component: 'Pane',
    requestId: 'skins-settings',
    props: { bodyColumns: 80, bodyRows: 40, placement: 'dock' },
  } as never)) as unknown as { press: (q: object) => Promise<void>; unmount: () => Promise<void> }
  await ui.press({ key: 'skin-dracula' })

  expect((store.get('prefs') as { skin: string }).skin).toBe('dracula')
  await ui.unmount()
})
