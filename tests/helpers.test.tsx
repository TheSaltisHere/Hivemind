import { PITCH, crewPixels, settled } from '../parts/pet/hooks/crew'
import type { Crew, Mate, Room } from '../parts/pet/hooks/crew'
import { GREEN } from '../parts/pet/hooks/pixels'
import type { Work } from '../types'
import { expect, test } from 'claude-code/testing'
import { boxesOf } from './stage'

const HOME = 380 - 42 // the pet's corner, as the crew tests have it
const seat = (n: number) => HOME - 28 - n * PITCH
const mate = (id: string, n: number, work: Work, phase: Mate['phase'] = 'at', since = 0): Mate => ({
  id, seat: n, x: seat(n), work, since, phase, tick: 0, seen: 0, held: 0,
})

const BESIDE_80 = { plugin: 'hivemind', surface: 'desktop', component: 'BesidePrompt', props: { maxColumns: 10, floatRows: 10, floatColumns: 80, view: {},
  isWorking: true } } as never
const IDLE_80 = { plugin: 'hivemind', surface: 'desktop', component: 'BesidePrompt', props: { maxColumns: 10, floatRows: 10, floatColumns: 80, view: {},
  isWorking: false } } as never
const TEST_GREEN = '#1a6b2c' // the testing act's marks, as the crew tests have them
type Shown = { findAll: (query: object) => Promise<unknown[]> }
type Ui = { findAll: (query: object) => Promise<unknown[]>; advance: (ms: number) => Promise<void>; setWindowFocused: (isFocused: boolean) => Promise<void>; unmount: () => Promise<void> }

// The stage's boxes in columns [from, to) by color, as the crew tests count them.
const colorsIn = async (ui: unknown, from: number, to: number) =>
  boxesOf(await (ui as Shown).findAll({ type: 'Box', in: 'pet' })).filter(box => box.left >= from && box.left < to).map(box => box.backgroundColor)

// The stage's boxes from column `from` on, each with its place, size and color, as one text per box.
const boxesFrom = async (ui: unknown, from: number) =>
  boxesOf(await (ui as Shown).findAll({ type: 'Box', in: 'pet' })).filter(box => box.left >= from).map(box => JSON.stringify(box)).sort()


test('an agent that ended keeps its check when the next agent starts at once', async ($, on) => {
  on('turn.start', () => ({ turnId: 't' }) as never)
  on('turn.complete', () => ({ text: '' }) as never)
  await $.turn.start({ text: 'a', turnId: 't1', agentId: 'a1' } as never)
  const ui = (await $.ui.mount(BESIDE_80)) as unknown as Ui
  await ui.advance(2000)
  await $.turn.complete({ reason: 'answer', text: '', turnId: 't1', agentId: 'a1' } as never)
  await $.turn.start({ text: 'b', turnId: 't2', agentId: 'a2' } as never)
  await ui.advance(250)

  // a1 answered: its check stands in its seat, columns 36 to 42, though a2 came after it.
  expect((await colorsIn(ui, 36, 42)).includes(GREEN)).toBe(true)
  await ui.unmount()
})

test('a late return of an earlier run does not end the call of the agent that runs again', async ($, on) => {
  on('turn.start', () => ({ turnId: 't' }) as never)
  on('turn.complete', () => ({ text: '' }) as never)
  const finish: (() => void)[] = []
  on('tool.call', () => new Promise(resolve => { finish.push(() => resolve({ result: { stdout: '', stderr: '' } })) }) as never)
  await $.turn.start({ text: 'a', turnId: 't1', agentId: 'a1' } as never)
  const ui = (await $.ui.mount(BESIDE_80)) as unknown as Ui
  const first = $.tool.call({ tool: 'Read', file_path: '/a', agentId: 'a1' } as never)
  await ui.advance(1500)
  await $.turn.complete({ reason: 'aborted', text: '', turnId: 't1', agentId: 'a1' } as never)
  await $.turn.start({ text: 'b', turnId: 't2', agentId: 'a1' } as never)
  const second = $.tool.call({ tool: 'Bash', command: 'npm test', agentId: 'a1' } as never)
  await ui.advance(1500)
  finish[0]?.()
  await first
  await ui.advance(4000)

  let greens = 0
  for (let i = 0; i < 8; i += 1) {
    await ui.advance(125)
    greens += (await colorsIn(ui, 36, 42)).includes(TEST_GREEN) ? 1 : 0
  }
  finish[1]?.()
  await second
  await ui.unmount()
  expect(greens > 0).toBe(true)
})

test('settled: seats hold through a short wobble, give way after 1.5 s, come back after 3 s', () => {
  // Asked alternately for 1 and 4 seats every 8 ticks: the room never changes.
  let room: Room | undefined = { seats: 4, less: 0, more: 0 }
  const seen = new Set<number>()
  for (let i = 0; i < 240; i += 1) {
    room = settled(room, Math.floor(i / 8) % 2 === 0 ? 1 : 4, 4)
    seen.add(room.seats)
  }
  expect([...seen]).toEqual([4])

  // Asked steadily for 1: 4 seats for 11 ticks, 1 from the 12th.
  room = { seats: 4, less: 0, more: 0 }
  const down: number[] = []
  for (let i = 0; i < 12; i += 1) {
    room = settled(room, 1, 4)
    down.push(room.seats)
  }
  expect(down.slice(0, 11).every(s => s === 4)).toBe(true)
  expect(down[11]).toBe(1)

  // Then asked steadily for 4: 1 seat for 23 ticks, 4 at the 24th.
  const up: number[] = []
  for (let i = 0; i < 24; i += 1) {
    room = settled(room, 4, 4)
    up.push(room.seats)
  }
  expect(up.slice(0, 23).every(s => s === 1)).toBe(true)
  expect(up[23]).toBe(4)

  // The window fits only 2 at all: 2 at once, though 4 were there.
  expect(settled({ seats: 4, less: 0, more: 0 }, 4, 2).seats).toBe(2)
  // Nothing before: the asked seats at once.
  expect(settled(undefined, 3, 4).seats).toBe(3)
})

test('with the window unfocused and an agent at work, the pet directs it; its little ones go on', async ($, on) => {
  on('turn.start', () => ({ turnId: 't' }) as never)
  await $.turn.start({ text: 'a', turnId: 't1', agentId: 'a1' } as never)
  const ui = (await $.ui.mount(IDLE_80)) as unknown as Ui
  await ui.advance(5000)
  await ui.setWindowFocused(false)
  await ui.advance(1000)

  // The pet does not rest while it directs the agent, so its own boxes keep changing.
  const own = await boxesFrom(ui, 43)
  let moved = false
  for (let i = 0; i < 40; i += 1) {
    await ui.advance(1000)
    moved ||= JSON.stringify(await boxesFrom(ui, 43)) !== JSON.stringify(own)
  }
  expect(moved).toBe(true)

  const seats: string[] = []
  for (let i = 0; i < 20; i += 1) {
    await ui.advance(125)
    seats.push(JSON.stringify(await colorsIn(ui, 36, 42)))
  }
  expect(new Set(seats).size > 1).toBe(true)
  await ui.unmount()
})

test('a finished main turn wakes the pet while unfocused; after that it rests again', async ($, on) => {
  on('turn.start', () => ({ turnId: 't' }) as never)
  on('turn.complete', () => ({ text: '' }) as never)
  on('agent.list', () => ({ value: [{ id: 'a1', status: 'running' }] }) as never)
  await $.turn.start({ text: 'a', turnId: 't1', agentId: 'a1' } as never)
  const ui = (await $.ui.mount(IDLE_80)) as unknown as Ui
  await ui.advance(5000)
  await ui.setWindowFocused(false)
  await ui.advance(1000)

  const before = await boxesFrom(ui, 43)
  await $.turn.complete({ reason: 'answer', text: '', turnId: 't1' } as never)
  let moved = false
  for (let i = 0; i < 8 && !moved; i += 1) {
    await ui.advance(125)
    moved = JSON.stringify(await boxesFrom(ui, 43)) !== JSON.stringify(before)
  }
  expect(moved).toBe(true)

  // The agent is still at work, so the pet directs it until the agent is done; then it rests again.
  await $.turn.complete({ reason: 'answer', text: '', turnId: 't1', agentId: 'a1' } as never)
  await ui.advance(10000)
  const rest = await boxesFrom(ui, 43)
  await ui.advance(1000)
  expect(await boxesFrom(ui, 43)).toEqual(rest)
  await ui.unmount()
})

test('a little one that has its check or its puff shows no +N', () => {
  const four = (top: Mate['phase']): Crew => ({
    mates: [mate('a', 0, 'thinking'), mate('b', 1, 'thinking'), mate('c', 2, 'thinking'), mate('d', 3, 'thinking', top)],
    more: 0,
  })
  const withMore = (crew: Crew): Crew => ({ ...crew, more: 2 })

  const good = four('good')
  expect(JSON.stringify(crewPixels(withMore(good), 0, false))).toEqual(JSON.stringify(crewPixels(good, 0, false)))

  const bad = four('bad')
  expect(JSON.stringify(crewPixels(withMore(bad), 0, false))).toEqual(JSON.stringify(crewPixels(bad, 0, false)))

  const at = four('at')
  expect(JSON.stringify(crewPixels(withMore(at), 0, false)) === JSON.stringify(crewPixels(at, 0, false))).toBe(false)
})

test('on a narrow window, with nothing at work, its two little ones go on while the pet rests', async ($, on) => {
  on('turn.start', () => ({ turnId: 't' }) as never)
  const NARROW_IDLE = { plugin: 'hivemind', surface: 'desktop', component: 'BesidePrompt', props: { maxColumns: 10, floatRows: 10, floatColumns: 22, view: {},
    isWorking: false } } as never
  await $.turn.start({ text: 'a', turnId: 't1', agentId: 'a1' } as never)
  const ui = (await $.ui.mount(NARROW_IDLE)) as unknown as Ui
  await ui.advance(2000)
  await ui.setWindowFocused(false)
  await ui.advance(1000)

  const frames: string[] = []
  for (let i = 0; i < 30; i += 1) {
    await ui.advance(125)
    frames.push(JSON.stringify(boxesOf(await ui.findAll({ type: 'Box', in: 'pet' }))))
  }
  expect(new Set(frames).size >= 2).toBe(true)
  await ui.unmount()
})

const NARROW_80 = { plugin: 'hivemind', surface: 'desktop', component: 'BesidePrompt', props: { maxColumns: 10, floatRows: 10, floatColumns: 40, view: {},
  isWorking: false } } as never

// A stage too narrow for seats: no little one is left to keep the timer going, so the pet alone must move on.
test('a narrow stage, unfocused: when the agent ends the pet moves on from directing, then the timer stops', async ($, on) => {
  on('turn.start', () => ({ turnId: 't' }) as never)
  on('turn.complete', () => ({ text: '' }) as never)
  await $.turn.start({ text: 'a', turnId: 't1', agentId: 'a1' } as never)
  const ui = (await $.ui.mount(NARROW_80)) as unknown as Ui
  await ui.advance(2000)
  await ui.setWindowFocused(false)
  await ui.advance(1000)

  const stage = async () => JSON.stringify(await (ui as Shown).findAll({ type: 'Box', in: 'pet' }))
  await $.turn.complete({ reason: 'answer', text: '', turnId: 't1', agentId: 'a1' } as never)
  // Right after the end it still shows the agent's act; a tick later it has moved on to idle.
  const directing = await stage()
  await ui.advance(250)
  expect(await stage()).not.toEqual(directing)

  // At rest, unfocused, the timer has stopped: the drawing stands still.
  await ui.advance(3000)
  const still = await stage()
  await ui.advance(1000)
  expect(await stage()).toEqual(still)
  await ui.unmount()
})

// A new or resumed session starts with no agents: one whose end was never heard must not keep the pet directing.
test('a cleared or resumed session drops its agents, so the pet stops directing them', async ($, on) => {
  on('turn.start', () => ({ turnId: 't' }) as never)
  on('session.end', () => ({ sessionId: 's' }) as never)
  for (const reason of ['clear', 'resume'] as const) {
    await $.turn.start({ text: 'a', turnId: `t-${reason}`, agentId: `a-${reason}` } as never)
    const ui = (await $.ui.mount(IDLE_80)) as unknown as Ui
    await ui.advance(2000)
    await $.session.end({ reason } as never)
    await ui.advance(12000)

    const rest = await boxesFrom(ui, 43)
    await ui.advance(1000)
    expect([reason, await boxesFrom(ui, 43)]).toEqual([reason, rest])
    await ui.unmount()
  }
})

// A merge that clashes leaves the pet untangling until the clash is settled; a cleared session must not keep that.
test('a merge conflict is forgotten when the session is cleared', async ($, on) => {
  const CLASH = 'CONFLICT (content): Merge conflict in a.ts\nAutomatic merge failed; fix conflicts and then commit the result.'
  const works: string[] = []
  on('turn.start', () => ({ turnId: 't' }) as never)
  on('session.end', () => ({ sessionId: 's' }) as never)
  on('tool.call', (_$, e) => ({ result: { stdout: e.tool === 'Bash' ? CLASH : 'ok', stderr: '' } }) as never)
  on('state.set', (_$, e, next) => {
    if (e.key === 'doing') {
      works.push((e.value as { work: string }).work)
    }

    return next(e)
  })
  await $.turn.start({ text: 'a', turnId: 't-clash' } as never)

  const merge = async () => $.tool.call({ tool: 'Bash', command: 'git merge other' } as never)
  const read = async () => {
    const before = works.length
    await $.tool.call({ tool: 'Read', file_path: '/a/model.py' } as never)
    return works.slice(before).includes('untangling')
  }

  await merge()
  expect(['kept', await read()]).toEqual(['kept', true])

  await merge()
  await $.session.end({ reason: 'clear' } as never)
  expect(['cleared', await read()]).toEqual(['cleared', false])
})
