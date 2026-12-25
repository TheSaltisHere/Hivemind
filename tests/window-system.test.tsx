import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'

// What the systems answer: dark, light, nothing usable, or a probe that fails or runs out of time.
const DARK = { exitCode: 0, stdout: 'Dark\n', stderr: '' }
const LIGHT = { exitCode: 1, stdout: '', stderr: 'does not exist' }
const NO_ANSWER = { exitCode: 1, stdout: '', stderr: 'unknown' }
type Answer = 'dark' | 'light' | 'none' | 'fails'

// Every probe asks the same answer; `asked` keeps each call as it was made.
function systems(on: On, answer: () => Answer) {
  const asked: string[] = []

  on('process.run', (_$, e) => {
    asked.push(JSON.stringify(e))

    const given = answer()

    if (given === 'fails') {
      throw new Error('timed out')
    }

    return { value: { dark: DARK, light: LIGHT, none: NO_ANSWER }[given] } as never
  })

  return asked
}

// The window's own colors, as the start paints them: the mode each paint asked for, and what the bottom bar was told.
function window(
  on: On,
  clock: { advance: (ms: number) => Promise<void> },
  sets: string[],
  told: unknown[] = [],
  result: () => object = () => ({ isDrawn: true, requestId: 'theme' }),
) {
  on('session.cwd', () => ({ value: '/work' }))
  on('session.start', () => ({ cwd: '/work' }))
  on('session.usage', () => ({ value: { startedAt: 0, context: { window: 200000 }, rateLimits: [] } }))
  on('env.get', () => ({ value: undefined }))
  on('config.list', () => ({ value: [] }) as never)
  on('store.get', () => ({ value: undefined }) as never)
  on('store.set', () => ({ value: undefined }))
  on('ui.log', () => ({ value: undefined }))
  on('ui.toast', () => ({ value: undefined }))
  on('ui.status', (_$, e) => (told.push((e as { text?: string }).text), { value: undefined }))
  on('command.register', (_$, e) => ({ value: { command: e.name } }))
  on('tool.register', () => ({ value: { tool: 'mcp__hivemind__design' } }))
  on('theme.set', (_$, e) => {
    sets.push((e as { overrideColorScheme?: string }).overrideColorScheme ?? '')

    return { value: result() } as never
  })

  return (engine: Engine) => engine.session.start({ surface: 'desktop', isInteractive: true, cwd: '/work' } as never).then(async started => {
    await clock.advance(1000)
    return started
  })
}

test('a light Mac answers light; when every probe then fails, the window stays light', async ($, on) => {
  const clock = mock.clock(on, { now: 10_000 })
  const sets: string[] = []
  let answer: Answer = 'light'
  systems(on, () => answer)
  const start = window(on, clock, sets)

  await start($)
  expect(sets.at(-1)).toBe('light')

  answer = 'fails'
  sets.length = 0
  await start($)
  expect(sets.at(-1)).toBe('light')
})

test('a start where every probe fails asks the Mac once for the window, not twice', async ($, on) => {
  const clock = mock.clock(on, { now: 10_000 })
  const sets: string[] = []
  let answer: Answer = 'dark'
  const asked = systems(on, () => answer)
  const start = window(on, clock, sets)

  await start($)
  answer = 'fails'
  asked.length = 0
  await start($)

  // One ask from the window and one from the theme's own check: each asks every probe once.
  expect(asked.filter(call => call.includes('AppleInterfaceStyle')).length).toBe(2)
})

test('a system that does not answer at start is asked again, and its later answer repaints the window', async ($, on) => {
  const clock = mock.clock(on, { now: 10_000 })
  const sets: string[] = []
  let answer: Answer = 'none'
  systems(on, () => answer)
  const start = window(on, clock, sets)

  await start($)
  expect(sets).toEqual(['dark'])

  // The 1 s ask came during the start, while nothing answered; the 5 s one is the answer that repaints.
  answer = 'light'
  await clock.advance(5000)
  expect(sets).toEqual(['dark', 'light'])
})

test('colors that wait for their window say nothing in the bottom bar; colors that do not stand say why, until they do', async ($, on) => {
  const clock = mock.clock(on, { now: 10_000 })
  const told: unknown[] = []
  let result: object = { isDrawn: false, reason: 'the colors were refused' }
  systems(on, () => 'dark')
  const start = window(on, clock, [], told, () => result)

  await start($)
  expect(told.at(-1)).toBe('the colors were refused')

  result = { isDrawn: false, requestId: 'theme', reason: 'no attached desktop or mobile client draws themes' }
  await start($)
  expect(told.at(-1)).toBe(undefined)
})
