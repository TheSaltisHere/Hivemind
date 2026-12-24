import { COLUMNS, GRID_H, GRID_W } from '../parts/pet/hooks/pixels'
import { POSES } from '../parts/pet/hooks/poses'
import { sprite } from '../parts/pet/hooks/sprite'
import { expect, test } from 'claude-code/testing'

const SITE = { maxColumns: 10, floatRows: 10, floatColumns: 80, view: {} }
const beside = (isWorking: boolean) =>
  ({ plugin: 'hivemind', surface: 'desktop', component: 'BesidePrompt', props: { ...SITE, isWorking } }) as never

// A color only that pose draws.
const BOOK = '#1158c7'
const LENS = '#a5d6ff'
const LAND = '#db61a2' // the surfer's shirt
const COFFEE = '#6f4e37'
const RED = '#f85149'
const BUBBLE = '#484f58'
const CAP = '#58a6ff'

type Ui = { findAll: (query: object) => Promise<unknown[]>; advance: (ms: number) => Promise<void>; unmount: () => Promise<void> }
const drawn = async (ui: unknown) => JSON.stringify(await (ui as Ui).findAll({ type: 'Box', in: 'pet' }))

test('it acts out the tool in use, then goes back to thinking', async ($, on) => {
  on('tool.call', () => ({ result: 'ok' }) as never)
  const ui = (await $.ui.mount(beside(true))) as unknown as Ui

  for (const [tool, color] of [['Read', BOOK], ['Grep', LENS], ['WebFetch', LAND]] as const) {
    await $.tool.call({ tool, file_path: '/a', pattern: 'a', url: 'https://example.com', prompt: 'a' } as never)
    await ui.advance(1250) // the scene before it keeps its moment
    expect(await drawn(ui)).toContain(color)
  }

  await ui.advance(3000)
  expect((await drawn(ui)).includes(LAND)).toBe(false)
  expect(await drawn(ui)).toContain(BUBBLE)
  await ui.unmount()
})

test('a tool call passes through the pet unchanged', async ($, on) => {
  let seen = ''
  on('tool.call', (_$, e) => {
    seen = (e as { command?: string }).command ?? ''

    return { result: 'ok' } as never
  })
  await $.tool.call({ tool: 'Bash', command: 'ls -la' } as never)
  expect(seen).toBe('ls -la')
})

test('a little one shows up for each helper, and leaves when it ends', async ($, on) => {
  on('turn.start', () => ({ turnId: 't' }))
  on('turn.complete', () => ({ text: '' }))
  const ui = (await $.ui.mount(beside(true))) as unknown as Ui
  const count = async () => (await ui.findAll({ type: 'Box', in: 'pet' })).length
  await ui.advance(125)
  const alone = await count()

  await $.turn.start({ text: 'go', turnId: 't', agentId: 'a1' } as never)
  await ui.advance(125)
  expect((await count()) > alone + 4).toBe(true)

  await $.turn.complete({ reason: 'answer', text: '', turnId: 't', agentId: 'a1' } as never)
  await ui.advance(4000) // the check shows for two seconds, then it runs off
  expect((await count()) <= alone + 4).toBe(true)
  await ui.unmount()
})

test('at rest it takes a coffee break, and naps in the end', async $ => {
  const ui = (await $.ui.mount(beside(false))) as unknown as Ui
  await ui.advance(10_000)
  expect((await drawn(ui)).includes(COFFEE)).toBe(false)

  // The breaks are shuffled, so coffee comes at some time before the nap.
  let hadCoffee = false
  for (let i = 0; i < 121; i += 1) {
    await ui.advance(4000)
    hadCoffee ||= (await drawn(ui)).includes(COFFEE)
  }
  expect(hadCoffee).toBe(true)

  await ui.advance(9000)
  expect(await drawn(ui)).toContain(CAP)
  await ui.unmount()
})

test('the pet worries when a turn fails, and not when the turn is stopped', async ($, on) => {
  on('turn.complete', () => ({ text: '' }))
  const ui = (await $.ui.mount(beside(false))) as unknown as Ui
  const end = (reason: string) => $.turn.complete({ reason, text: '', turnId: 't' } as never)

  await end('aborted')
  await ui.advance(500)
  expect((await drawn(ui)).includes(RED)).toBe(false)

  await end('error')
  await ui.advance(500)
  expect(await drawn(ui)).toContain(RED)

  await ui.advance(4000)
  expect((await drawn(ui)).includes(RED)).toBe(false)
  await ui.unmount()
})

test('each click gets a different trick: a hop, then hearts', async $ => {
  const ui = (await $.ui.mount(beside(false))) as unknown as Ui
  const click = () => clickOn(ui)

  await click()
  await ui.advance(500)
  expect((await drawn(ui)).includes(RED)).toBe(false)

  await click()
  await ui.advance(500)
  expect(await drawn(ui)).toContain(RED)
  await ui.unmount()
})

const GOLD_CUP = '#bb8009'
const PORTHOLE = '#a5d6ff'
const BRICK = '#c4594c'
const CARTON = '#582f0e'
const GOGGLES = '#6e7681'

type Pointer = { pointer: (e: object) => Promise<void> }
// In the pet's corner, at the right end of the stage.
const clickOn = async (ui: unknown) => {
  await (ui as Pointer).pointer({ type: 'down', x: 49, y: 5, button: 'left' })
  await (ui as Pointer).pointer({ type: 'up', x: 49, y: 5, button: 'left' })
}

// Each command, how it came out, and the color of the show it earns, if any.
const COMMANDS: [string, object, string | undefined][] = [
  ['npm test', { result: { stdout: '12 passed, 0 failed', stderr: '' } }, GOLD_CUP],
  ['cd app && npx vitest run', { result: { stdout: 'ok', stderr: '' } }, GOLD_CUP],
  ['pytest -q | tail -3', { result: { stdout: '2 failed, 9 passed', stderr: '' } }, undefined],
  ['npm test', { isError: true, result: 'Exit code 1' }, undefined],
  ['npm test', { deny: 'no' }, undefined],
  ['npm test', { result: { stdout: '', stderr: '', backgroundTaskId: 'b1' } }, undefined],
  ['git push -u origin main', { result: { stdout: '', stderr: 'main -> main' } }, PORTHOLE],
  ['git push', { result: { stdout: '', stderr: '! [rejected] main -> main' } }, undefined],
  ['git push --dry-run', { result: { stdout: '', stderr: '' } }, undefined],
  ['echo "npm test"', { result: { stdout: '', stderr: '' } }, undefined],
]

test('passed tests and a push get a show; anything that failed, or only names them, does not', async ($, on) => {
  let answer: object = {}
  on('clock.now', () => ({ value: 1 }) as never) // the dashboard asks for it once a call has failed
  on('tool.call', () => answer as never)

  for (const [command, result, color] of COMMANDS) {
    answer = result
    const ui = (await $.ui.mount(beside(true))) as unknown as Ui
    await $.tool.call({ tool: 'Bash', command } as never)
    await ui.advance(750)
    const now = await drawn(ui)

    for (const show of [GOLD_CUP, PORTHOLE]) {
      expect([command, show, now.includes(show)]).toEqual([command, show, show === color])
    }
    await ui.unmount()
  }
})

test('the end of the turn does not cut a show short', async ($, on) => {
  on('tool.call', () => ({ result: { stdout: 'ok', stderr: '' } }) as never)
  on('turn.complete', () => ({ text: '' }))
  const ui = (await $.ui.mount(beside(true))) as unknown as Ui
  await $.tool.call({ tool: 'Bash', command: 'npm test' } as never)
  await ui.advance(500)
  await $.turn.complete({ reason: 'answer', text: '', turnId: 't' } as never)
  await ui.advance(1000)
  expect(await drawn(ui)).toContain(GOLD_CUP)
  await ui.advance(5000)
  expect((await drawn(ui)).includes(GOLD_CUP)).toBe(false)
  await ui.unmount()
})

test('it has a scene for tests, for installs, and for a command that takes long', async ($, on) => {
  const ends: (() => void)[] = []
  on('tool.call', () => new Promise(resolve => ends.push(() => resolve({ result: 'ok' } as never))) as never)

  for (const [command, color, wait] of [['npm install zod', CARTON, 500], ['npm run test', GOGGLES, 500], ['make all', BRICK, 25_000]] as const) {
    const ui = (await $.ui.mount(beside(true))) as unknown as Ui
    const call = $.tool.call({ tool: 'Bash', command } as never)
    // The call is under way, and stays so, once it reaches the bottom.
    for (let i = 0; i < 50 && ends.length === 0; i += 1) {
      await ui.advance(125)
    }
    expect(ends.length).toBe(1)
    await ui.advance(wait)
    expect(await drawn(ui)).toContain(color)
    ends.pop()?.()
    await call
    await ui.unmount()
  }
})

test('too many quick clicks make it dizzy, and slow ones do not', async $ => {
  const ui = (await $.ui.mount(beside(false))) as unknown as Ui
  const faces = async () => JSON.stringify(await ui.findAll({ type: 'Box', in: 'pet' }))

  for (let i = 0; i < 5; i += 1) {
    await clickOn(ui)
    await ui.advance(250)
  }
  await ui.advance(500)
  // Two of the four stars are gold, two bars each, and a bar is listed by itself and in its parent.
  const quick = ((await faces()).match(/#e3b341/g) ?? []).length
  expect(quick).toBe(8)
  await ui.unmount()

  const slow = (await $.ui.mount(beside(false))) as unknown as Ui
  for (let i = 0; i < 5; i += 1) {
    await clickOn(slow)
    await slow.advance(4000)
  }
  await clickOn(slow)
  await slow.advance(500)
  expect(await drawn(slow)).toContain('#d2a8ff') // the sixth trick: a dance, with notes
  await slow.unmount()
})

test('woken from a nap it is cross, then gets over it', async $ => {
  const PUFF = '#8b949e'
  const ui = (await $.ui.mount(beside(false))) as unknown as Ui
  await ui.advance(496_000)
  expect(await drawn(ui)).toContain(CAP)
  await clickOn(ui)
  await ui.advance(500)
  expect(await drawn(ui)).toContain(PUFF)
  expect(await drawn(ui)).toContain(CAP)
  await ui.advance(4000)
  expect((await drawn(ui)).includes(CAP)).toBe(false)
  await ui.unmount()
})

const PLAIN = ['#d97757', '#e58c6e', '#bf6243', '#ea9a86', '#0a0c10', '#e6edf3']

test('standing still it wears nothing: only its own colors', () => {
  for (let tick = 0; tick < 40; tick += 1) {
    for (const { color } of sprite({ pose: 'idle', tick, helpers: 0, gaze: 0 })) {
      expect(PLAIN).toContain(color)
    }
  }
})

test('every scene keeps the pet in it, stays inside its corner and is light to draw', () => {
  const poses = Object.keys(POSES)
  expect(poses).toHaveLength(55)

  for (const pose of poses) {
    for (let tick = 0; tick < 110; tick += 1) {
      const pixels = sprite({ pose: pose as never, tick, helpers: 2, gaze: 0 })
      expect(pixels.length < 260).toBe(true)
      expect(
        pixels.every(p => p.x >= 0 && p.y >= 0 && p.x + p.w <= GRID_W + 0.001 && p.y + p.h <= GRID_H + 0.001 && Number.isFinite(p.x + p.y + p.w + p.h))
      ).toBe(true)
    }
    expect(sprite({ pose: pose as never, tick: 1, helpers: 0, gaze: 0 }).some(p => p.color === '#d97757')).toBe(true)
  }
  expect(COLUMNS).toBe(14)
})

test('the busiest scenes leave the pet as it is, without a costume', () => {
  for (const pose of ['thinking', 'reading', 'running', 'training', 'reviewing', 'planning'] as const) {
    const top = Math.min(...sprite({ pose, tick: 0, helpers: 0, gaze: 0 }).filter(p => p.color === '#e58c6e').map(p => p.y))
    const figure = sprite({ pose, tick: 0, helpers: 0, gaze: 0 }).filter(p => p.color === '#d97757' && p.w === 24)
    expect(figure).toHaveLength(1)
    expect(figure[0]?.y).toBe(top)
  }
})
