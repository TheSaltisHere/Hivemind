import { PITCH, crewPixels, muster, pitchFor, seatsFor } from '../parts/pet/hooks/crew'
import type { Crew, Mate } from '../parts/pet/hooks/crew'
import { onLight } from '../parts/pet/hooks/daylight'
import { STAGE_H, STAGE_ROWS, go, scene, setOut } from '../parts/pet/hooks/moves'
import { isAwake } from '../parts/pet/hooks/pet'
import { GREEN } from '../parts/pet/hooks/pixels'
import type { Pixel } from '../parts/pet/hooks/pixels'
import type { Helper, PetProps, Work } from '../types'
import { expect, test } from 'claude-code/testing'
import { boxesOf } from './stage'

type Ui = { findAll: (query: object) => Promise<unknown[]>; advance: (ms: number) => Promise<void>; unmount: () => Promise<void> }

const WORK: Work[] = [
  'thinking', 'planning', 'reading', 'studying', 'searching', 'browsing', 'typing', 'debugging', 'running', 'testing', 'installing',
  'building', 'reviewing', 'deploying', 'querying', 'asking', 'training', 'evaluating', 'sorting', 'chatting', 'delegating',
  'securing', 'playing', 'wiring', 'launching', 'designing', 'publishing', 'minting',
  'tidying', 'deleting', 'untangling', 'packing',
]
const FLOOR = STAGE_H
const WIDTH = 380
const HOME = WIDTH - 42 // the pet's corner
const ENV = { home: HOME, pet: HOME, seats: 4, pitch: PITCH, isStill: false }
const NONE: Crew = { mates: [], more: 0 }

// An agent's little one as the pet is told: its newest call, how many it has made, and whether that call is over.
const h = (id: string, work: Work, count = 1, isOver = false, end?: Helper['end']): Helper => ({
  id, work, count, isOver, ...(end === undefined ? {} : { end }),
})

const seat = (n: number) => HOME - 28 - n * PITCH
const mate = (id: string, n: number, work: Work, phase: Mate['phase'] = 'at', since = 0): Mate => ({
  id, seat: n, x: seat(n), work, since, phase, tick: 0, seen: 0, held: 0,
})
const key = (p: Pixel) => JSON.stringify(p)

// Runs the crew on for some ticks with the same helpers, and hands back where it stands.
const run = (start: Crew, helpers: Helper[], ticks: number, env = ENV): Crew => {
  let now = start
  for (let i = 0; i < ticks; i += 1) now = muster(now, helpers, env)
  return now
}

// Ticks until a condition holds, counted from now; the crew is left where it is then.
const until = (start: Crew, helpers: Helper[], holds: (crew: Crew) => boolean, env = ENV): { crew: Crew; ticks: number } => {
  let now = start
  let ticks = 0
  while (!holds(now) && ticks < 80) {
    now = muster(now, helpers, env)
    ticks += 1
  }
  return { crew: now, ticks }
}

const BLUE_LINE = '#1158c7' // the reading act's lines: a dark blue, which reads on the page in both looks

// The little ones as scene() draws them: it keeps them on the stage, so that is what the bounds are for.
const drawnCrew = (pixels: Pixel[]): Pixel[] => {
  const going = setOut(WIDTH)
  const look = { pose: 'idle' as const, tick: 0, helpers: 0, gaze: 0 }
  const alone = scene(going, look)
  const both = scene(going, look, pixels)

  return both.slice(0, both.length - alone.length)
}

test('every kind of work has an act of its own, in its place beside the little one', () => {
  // The body alone, standing where the act puts it: the pixels that are not an act.
  const body = new Set(drawnCrew(crewPixels({ mates: [mate('a', 0, 'thinking', 'in')].map(m => ({ ...m, x: 20 })), more: 0 }, 0, false)).map(key))
  const at = (work: Work, since: number) =>
    drawnCrew(crewPixels({ mates: [{ ...mate('a', 0, work, 'at', since), x: 20 }], more: 0 }, 0, false))

  for (const work of WORK) {
    let most = 0
    for (let since = 0; since < 60; since += 1) {
      const pixels = at(work, since)
      const acts = pixels.filter(p => !body.has(key(p)))
      most = Math.max(most, acts.length)

      // One check a frame, not one a pixel: that many checks take seconds.
      const isOut = pixels.filter(p => !(p.x - 20 >= -9.2 && p.x + p.w - 20 <= 13.001 && p.y - (FLOOR - 9) >= -8.5 && p.y + p.h - (FLOOR - 9) <= 9.001))
      const isEmpty = pixels.filter(p => !(Number.isFinite(p.x + p.y + p.w + p.h) && p.w > 0 && p.h > 0))
      expect([work, since, isOut, isEmpty]).toEqual([work, since, [], []])
      expect([work, acts.length <= 24]).toEqual([work, true])
    }
    expect([work, most >= 1]).toEqual([work, true])
  }

  const acts = WORK.map(work => JSON.stringify(at(work, 14).filter(p => !body.has(key(p)))))
  expect(new Set(acts).size).toBe(WORK.length)
})

test('two agents at once: each act follows its own call', async ($, on) => {
  on('turn.start', () => ({ turnId: 't' }) as never)
  let finish = (): void => undefined
  on('tool.call', (_$, e) =>
    (e.agentId === 'a1' ? new Promise(resolve => { finish = () => resolve({ result: 'ok' }) }) : { result: 'ok' }) as never,
  )
  await $.turn.start({ text: 'a', turnId: 't1', agentId: 'a1' } as never)
  await $.turn.start({ text: 'b', turnId: 't2', agentId: 'a2' } as never)
  const ui = (await $.ui.mount({ plugin: 'hivemind', surface: 'desktop', component: 'BesidePrompt', props: { maxColumns: 10, floatRows: 10, floatColumns: 80,
    view: {}, isWorking: true } } as never)) as unknown as Ui
  await ui.advance(2000)

  // With 56 columns of stage, seat 0 (a1) is drawn about columns 36 to 42, seat 1 (a2) about 26 to 32.
  const drawnIn = async (from: number, to: number) => {
    const found = await ui.findAll({ type: 'Box', in: 'pet' })

    return boxesOf(found).filter(box => box.left >= from && box.left < to).map(box => box.backgroundColor)
  }

  const call = $.tool.call({ tool: 'Read', file_path: '/a', agentId: 'a1' } as never)
  let a1Blue = false
  let a2Blue = false

  for (let i = 0; i < 4; i += 1) {
    await ui.advance(250)
    a1Blue ||= (await drawnIn(36, 42)).includes(BLUE_LINE)
    a2Blue ||= (await drawnIn(26, 32)).includes(BLUE_LINE)
  }

  finish()
  await call
  await ui.unmount()
  expect([a1Blue, a2Blue]).toEqual([true, false])
})

test('an act stays two seconds though the next call comes sooner; thinking gives way at once', () => {
  // Its little one is in its seat, and has been for a while; the two seconds count from there.
  let now = until(NONE, [h('a', 'reading', 1, false)], c => c.mates[0]?.phase === 'at').crew
  expect(now.mates[0]?.work).toBe('reading')

  // A new call comes sooner; the reading act is kept for its full two seconds.
  const after = until(now, [h('a', 'searching', 2, false)], c => c.mates[0]?.work === 'searching')
  expect([after.ticks >= 15, after.ticks <= 17]).toEqual([true, true])

  // Thinking gives way to the next call at once.
  now = until(NONE, [h('b', 'thinking', 0, true)], c => c.mates[0]?.phase === 'at').crew
  const quick = until(now, [h('b', 'reading', 1, false)], c => c.mates[0]?.work === 'reading')
  expect(quick.ticks <= 1).toBe(true)
})

test('a call that starts and ends within one tick shows its act for two seconds, then the dots', () => {
  let now = until(NONE, [h('a', 'thinking', 0, true)], c => c.mates[0]?.phase === 'at').crew

  // Begun and over between two ticks: the tick still takes it.
  now = run(now, [h('a', 'reading', 1, true)], 1)
  expect(now.mates[0]?.work).toBe('reading')

  const shown = until(now, [h('a', 'reading', 1, true)], c => c.mates[0]?.work === 'thinking')
  expect([shown.ticks >= 15, shown.ticks <= 17]).toEqual([true, true])
})

test('ten quick calls of one kind, 300 ms apart, keep that act all the time, never the dots between', () => {
  let now = until(NONE, [h('a', 'thinking', 0, true)], c => c.mates[0]?.phase === 'at').crew
  const seen: string[] = []

  for (let n = 1; n <= 10; n += 1) {
    now = run(now, [h('a', 'reading', n, false)], 1)
    now = run(now, [h('a', 'reading', n, true)], 2) // 300 ms is about two ticks and a bit
    seen.push(now.mates[0]?.work ?? '')
  }

  expect(seen.every(work => work === 'reading')).toBe(true)
})

test('a quick call of another kind during an act is shown after it', () => {
  let now = until(NONE, [h('a', 'thinking', 0, true)], c => c.mates[0]?.phase === 'at').crew
  now = run(now, [h('a', 'reading', 1, true)], 1)
  now = run(now, [h('a', 'reading', 1, true)], 3)
  expect(now.mates[0]?.work).toBe('reading')

  // The typing call came and went while the reading act was on; it is shown once the act has had its two seconds.
  const after = until(now, [h('a', 'typing', 2, true)], c => c.mates[0]?.work === 'typing')
  expect([after.crew.mates[0]?.work, after.ticks <= 17]).toEqual(['typing', true])
})

test('a call of ten seconds is shown for the ten seconds', () => {
  let now = until(NONE, [h('a', 'thinking', 0, true)], c => c.mates[0]?.phase === 'at').crew
  const shown: string[] = []

  for (let tick = 0; tick < 80; tick += 1) {
    now = run(now, [h('a', 'running', 1, false)], 1)
    shown.push(now.mates[0]?.work ?? '')
  }

  expect(shown.every(work => work === 'running')).toBe(true)
})

test('done: a green check, then gone and its seat free; failed: no check, gone; an ended agent does not come back', () => {
  for (const end of ['good', 'bad'] as const) {
    const busy = run(NONE, [h('a', 'reading', 1, false)], 10)
    const ended = run(busy, [h('a', 'reading', 1, true, end)], 1)
    const checks = crewPixels(ended, 0, false).filter(p => p.color === GREEN).length
    expect([end, checks > 0]).toEqual([end, end === 'good'])

    const gone = until(ended, [h('a', 'reading', 1, true, end)], c => c.mates.length === 0)
    expect([end, gone.ticks <= 16 + 12]).toEqual([end, true])

    const back = run(gone.crew, [h('a', 'reading', 1, true, end)], 5)
    expect(back.mates).toHaveLength(0)

    const next = run(back, [h('b', 'typing')], 1)
    expect(next.mates[0]?.seat).toBe(0)
  }
})

test('six agents: four mates and two waiting; one leaves, the fifth takes its seat', () => {
  const six: Helper[] = ['a', 'b', 'c', 'd', 'e', 'f'].map(id => h(id, 'thinking', 0, true))
  const first = run(NONE, six, 1)
  expect([first.mates.length, first.more]).toEqual([4, 2])

  const rest = six.filter(helper => helper.id !== 'a')
  const left = until(first, rest, c => !c.mates.some(m => m.id === 'a'))
  expect(left.ticks < 40).toBe(true)
  expect(left.crew.more).toBe(1)
  const fifth = left.crew.mates.find(m => m.id === 'e')
  expect([fifth?.seat, left.crew.mates.map(m => m.id).sort()]).toEqual([0, ['b', 'c', 'd', 'e']])
})

test('a narrow stage has fewer seats; none, and the pet carries up to two as before; text close by, nobody left of it', () => {
  expect([seatsFor(HOME, 14), seatsFor(60, 14), seatsFor(40, 14)]).toEqual([4, 1, 0])
  expect(seatsFor(HOME, 250)).toBe(2)

  const four: Helper[] = ['a', 'b', 'c', 'd'].map(id => h(id, 'thinking', 0, true))
  const none = run(NONE, four, 3, { ...ENV, seats: 0 })
  expect([none.mates.length, none.more]).toEqual([0, 4])

  const close = run(NONE, four, 12, { ...ENV, seats: seatsFor(HOME, 250) })
  expect(close.mates.length).toBe(2)
  expect(close.mates.every(m => m.x - 9 >= 250)).toBe(true)
})

test('the seats spread over the room there is, never closer than two bodies and a prop, and keep clear of the text', () => {
  expect([14, 160, 200, 250].map(low => pitchFor(HOME, low))).toEqual([56, 40, 32, 32])

  for (const home of [120, 182, 260, HOME, 500]) {
    for (let low = 14; low < home; low += 6) {
      const count = seatsFor(home, low)
      const last = home - 28 - Math.max(0, count - 1) * pitchFor(home, low)
      expect(count === 0 || last - 9 >= low).toBe(true)
    }
  }
})

test('the pet does not walk through its helpers: it goes to its corner while they work, and walks again after', () => {
  const props = (helpers: Helper[]) => ({ isWorking: true, helpers, won: { count: 0, win: 'none' } }) as unknown as PetProps
  const walk = (start: ReturnType<typeof setOut>, helpers: Helper[]) => {
    let going = start
    for (let i = 0; i < 160; i += 1) going = go(going, { pose: 'typing', props: props(helpers), width: WIDTH, beneath: [], isStill: false })
    return going
  }
  const alone = walk(setOut(WIDTH), [])
  expect(alone.x < HOME - 40).toBe(true)
  const withHelper = walk(alone, [h('a', 'reading')])
  expect(withHelper.x).toBe(HOME)
  expect(walk(withHelper, [h('a', 'reading', 1, false, 'good')]).x < HOME - 40).toBe(true)
})

test('a window made wider or narrower takes the helpers along with the corner, at once', () => {
  const four: Helper[] = ['a', 'b', 'c', 'd'].map(id => h(id, 'reading'))
  const there = run(NONE, four, 40)
  for (const by of [-120, 240]) {
    const after = run(there, four, 1, { ...ENV, home: HOME + by, pet: HOME + by })
    expect(after.mates.map(m => m.x)).toEqual(there.mates.map(m => m.x + by))
  }
})

test('a mate whose seat goes away while its agent works leaves; its agent waits or takes a free seat', () => {
  const four: Helper[] = ['a', 'b', 'c', 'd'].map(id => h(id, 'reading', 1, false))
  let now = run(NONE, four, 30) // the last seat is far off: a run of about 23 ticks
  expect(now.mates.map(m => m.phase)).toEqual(['at', 'at', 'at', 'at'])

  now = run(now, four, 48, { ...ENV, seats: 2 })
  expect([now.mates.length, now.more]).toEqual([2, 2])
  expect(now.mates.some(m => m.phase === 'off')).toBe(false)

  now = run(now, four, 1, ENV)
  expect(now.mates.length).toBe(4)
})

test('on a narrow window the pet carries up to two of the agents still', async ($, on) => {
  on('turn.start', () => ({ turnId: 't' }) as never)
  const ui = (await $.ui.mount({ plugin: 'hivemind', surface: 'desktop', component: 'BesidePrompt', props: { maxColumns: 10, floatRows: 10, floatColumns: 22,
    view: {}, isWorking: true } } as never)) as unknown as Ui
  await ui.advance(250)
  const count = async () => ((await ui.findAll({ type: 'Box', in: 'pet' })).length)
  const alone = await count()

  for (const id of ['a', 'b', 'c']) await $.turn.start({ text: id, turnId: id, agentId: id } as never)
  await ui.advance(250)
  const riding = (await count()) - alone
  expect([riding > 0, riding < 7 * 3]).toEqual([true, true])
  await ui.unmount()
})

test('reduced motion: they stand at their seats at once, and nothing moves over 20 ticks', () => {
  const still = { ...ENV, isStill: true }
  const helpers: Helper[] = [h('a', 'running', 1, false), h('b', 'typing', 1, false)]
  let now = run(NONE, helpers, 1, still)
  expect(now.mates.map(m => [m.phase, m.x])).toEqual([['at', seat(0)], ['at', seat(1)]])

  const first = JSON.stringify(crewPixels(now, 0, true))
  for (let i = 1; i <= 20; i += 1) {
    now = muster(now, helpers, still)
    expect(JSON.stringify(crewPixels(now, i, true))).toBe(first)
  }
})

test('a tool call of an agent passes through the pet unchanged, and the result too', async ($, on) => {
  const result = { result: 'ok', detail: [1, 2] }
  let agent = ''
  on('tool.call', (_$, e) => {
    agent = (e as { agentId?: string }).agentId ?? ''
    return result as never
  })
  expect(await $.tool.call({ tool: 'Bash', command: 'npm test', agentId: 'a9' } as never)).toEqual(result)
  expect(agent).toBe('a9')
})

test('the pet’s own scene and four mates stay under 400 pixels at any tick, for every kind of work', () => {
  for (const work of WORK) {
    for (let tick = 0; tick < 120; tick += 1) {
      const four: Crew = { mates: [0, 1, 2, 3].map(n => ({ ...mate(`m${n}`, n, work), since: tick })), more: 0 }
      const pixels = scene(setOut(WIDTH), { pose: work, tick, helpers: 0, gaze: 0 }, crewPixels(four, tick, false))
      expect([work, tick, pixels.length < 400]).toEqual([work, tick, true])
    }
  }
})

const BESIDE_80 = { plugin: 'hivemind', surface: 'desktop', component: 'BesidePrompt', props: { maxColumns: 10, floatRows: 10, floatColumns: 80, view: {},
  isWorking: true } } as never
const NARROW = { plugin: 'hivemind', surface: 'desktop', component: 'BesidePrompt', props: { maxColumns: 10, floatRows: 10, floatColumns: 22, view: {},
  isWorking: true } } as never
const TEST_GREEN = '#1a6b2c' // the testing act's marks: a dark green, which reads on the page in both looks
type Shown = { findAll: (query: object) => Promise<unknown[]> }

// The stage's boxes in columns [from, to) by color; a box is listed in its parent too, so the colors are counted per box.
const colorsIn = async (ui: unknown, from: number, to: number) =>
  boxesOf(await (ui as Shown).findAll({ type: 'Box', in: 'pet' })).filter(box => box.left >= from && box.left < to).map(box => box.backgroundColor)

// Bodies drawn: one light line per body, counted by where it stands.
const bodiesIn = async (ui: unknown) => {
  const places = new Set<string>()
  const walk = (node: unknown): void => {
    if (typeof node !== 'object' || node === null) return
    const { left, top, backgroundColor } = node as Record<string, unknown>
    if (typeof left === 'number' && typeof top === 'number' && backgroundColor === '#e58c6e') places.add(`${left},${top}`)
    Object.values(node).forEach(walk)
  }
  walk(await (ui as Shown).findAll({ type: 'Box', in: 'pet' }))
  return places.size
}

test('the end of a call leads back to the dots', async ($, on) => {
  on('turn.start', () => ({ turnId: 't' }) as never)
  let finish = (): void => undefined
  on('tool.call', (_$, e) =>
    (e.agentId === 'a1' ? new Promise(resolve => { finish = () => resolve({ result: 'ok' }) }) : { result: 'ok' }) as never,
  )
  await $.turn.start({ text: 'a', turnId: 't1', agentId: 'a1' } as never)
  const ui = (await $.ui.mount(BESIDE_80)) as unknown as Ui
  const call = $.tool.call({ tool: 'Read', file_path: '/a', agentId: 'a1' } as never)
  // It runs out to its seat and shows the reading act: its blue lines.
  for (let i = 0; i < 24 && !(await colorsIn(ui, 36, 42)).includes(BLUE_LINE); i += 1) await ui.advance(125)
  expect((await colorsIn(ui, 36, 42)).includes(BLUE_LINE)).toBe(true)

  finish()
  await call
  await ui.advance(4000)
  expect((await colorsIn(ui, 36, 42)).includes(BLUE_LINE)).toBe(false)
  await ui.unmount()
})

test('an agent that ends with a reason other than an answer shows no check', async ($, on) => {
  on('turn.start', () => ({ turnId: 't' }) as never)
  on('turn.complete', () => ({ text: '' }) as never)
  await $.turn.start({ text: 'a', turnId: 't1', agentId: 'a1' } as never)
  await $.turn.start({ text: 'b', turnId: 't2', agentId: 'a2' } as never)
  const ui = (await $.ui.mount(BESIDE_80)) as unknown as Ui
  await ui.advance(1500)
  await $.turn.complete({ reason: 'error', text: '', turnId: 't1', agentId: 'a1' } as never)
  await $.turn.complete({ reason: 'answer', text: '', turnId: 't2', agentId: 'a2' } as never)
  await ui.advance(250)
  // a1 failed: no check in its zone (columns 36 to 42); a2 answered: a check in its zone (30 to 36).
  expect([(await colorsIn(ui, 36, 42)).includes(GREEN), (await colorsIn(ui, 26, 32)).includes(GREEN)]).toEqual([false, true])
  await ui.unmount()
})

test('a quick call that ends beside a long one takes the long one back up', async ($, on) => {
  on('turn.start', () => ({ turnId: 't' }) as never)
  let finish = (): void => undefined
  on('tool.call', (_$, e) =>
    (e.tool === 'Bash' ? new Promise(resolve => { finish = () => resolve({ result: { stdout: '', stderr: '' } }) }) : { result: 'ok' }) as never,
  )
  await $.turn.start({ text: 'a', turnId: 't1', agentId: 'a1' } as never)
  const ui = (await $.ui.mount(BESIDE_80)) as unknown as Ui
  const long = $.tool.call({ tool: 'Bash', command: 'npm test', agentId: 'a1' } as never)
  await ui.advance(1500)
  await $.tool.call({ tool: 'Read', file_path: '/a', agentId: 'a1' } as never)
  await ui.advance(4000) // the quick read and its two seconds are long over

  let greens = 0
  for (let i = 0; i < 8; i += 1) {
    await ui.advance(125)
    greens += (await colorsIn(ui, 36, 42)).includes(TEST_GREEN) ? 1 : 0
  }
  finish()
  await long
  await ui.unmount()
  expect(greens > 0).toBe(true)
})

test('on a narrow window the pet carries two of the agents, as before: one body, then three', async ($, on) => {
  on('turn.start', () => ({ turnId: 't' }) as never)
  const ui = (await $.ui.mount(NARROW)) as unknown as Ui
  await ui.advance(250)
  const alone = await bodiesIn(ui)
  for (const id of ['a', 'b', 'c']) await $.turn.start({ text: id, turnId: id, agentId: id } as never)
  await ui.advance(250)
  expect([alone, await bodiesIn(ui)]).toEqual([1, 3])
  await ui.unmount()
})

test('the timer runs while an agent works or a mate is on the stage, and stops after the last one', () => {
  const none = { crew: { mates: [], more: 0 } } as never
  const busy = { isWorking: false, doing: { count: 0, work: 'thinking', isOver: true }, helpers: [{ id: 'a', work: 'reading', count: 1, isOver: false }] } as never
  const quiet = { isWorking: false, doing: { count: 0, work: 'thinking', isOver: true }, helpers: [] } as never
  const onStage = { crew: { mates: [mate('a', 0, 'thinking')], more: 0 } } as never
  expect([
    isAwake(busy, none, false, false),
    isAwake(quiet, onStage, false, false),
    isAwake(quiet, none, false, false),
    isAwake(quiet, none, true, false),
  ]).toEqual([true, true, false, true])
})

test('standing still a little one acts out the work at its tick 14, the prop in its place', () => {
  const at = (work: Work, since: number, isStill: boolean) =>
    JSON.stringify(crewPixels({ mates: [{ ...mate('a', 0, work, 'at', since), x: 20 }], more: 0 }, 0, isStill))
  for (const work of WORK) expect([work, at(work, 3, true) === at(work, 14, false)]).toEqual([work, true])
})

test('a mate outside the window after it narrows comes back to its side at once', () => {
  let now = until(NONE, [h('a', 'thinking', 0, true)], c => c.mates[0]?.phase === 'at').crew
  now = muster(now, [h('a', 'thinking', 0, true)], { ...ENV, home: 150, pet: 150 })
  expect(now.mates[0]?.x).toBeLessThanOrEqual(150 + 11)
})

// Relative luminance and the contrast of two colors, as the WCAG ratio.
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map(i => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0)
}
const contrast = (a: string, b: string) => {
  const [lighter, darker] = [luminance(a), luminance(b)].sort((p, q) => q - p)
  return ((lighter ?? 0) + 0.05) / ((darker ?? 0) + 0.05)
}

test('every mark on a page or a screen reads on it, in the dark and on the light window', () => {
  const failures: string[] = []
  for (const work of WORK) {
    for (let since = 0; since < 48; since += 1) {
      const raw = crewPixels({ mates: [{ ...mate('a', 0, work, 'at', since), x: 20 }], more: 0 }, 0, false)
      const lit = onLight(raw)
      // Marks: the act's own pixels, after the body (seven boxes) and on a surface drawn earlier.
      raw.forEach((mark, i) => {
        raw.slice(0, i).forEach((under, j) => {
          // A mark is another color than the surface under it; a part of the same shape is not one.
          if (i < 7 || j < 7 || mark.color === under.color || !['#e6edf3', '#e3b341', '#0d1117'].includes(under.color)) return
          const x = mark.x + mark.w / 2
          const y = mark.y + mark.h / 2
          if (!(x > under.x && x < under.x + under.w && y > under.y && y < under.y + under.h)) return
          const dark = contrast(mark.color, under.color)
          const light = contrast(lit[i]?.color ?? '', lit[j]?.color ?? '')
          if (dark < 1.5 || light < 1.5) failures.push(`${work}@${since} ${mark.color} on ${under.color}: dark ${dark.toFixed(2)} light ${light.toFixed(2)}`)
        })
      })
    }
  }
  expect([...new Set(failures)]).toEqual([])
})

test('an agent that has ended does not come back when a call of it returns late', async ($, on) => {
  on('turn.start', () => ({ turnId: 't' }) as never)
  on('turn.complete', () => ({ text: '' }))
  const finish: (() => void)[] = []
  on('tool.call', () => new Promise(resolve => { finish.push(() => resolve({ result: 'ok' })) }) as never)
  const ui = (await $.ui.mount(BESIDE_80)) as unknown as Ui
  await $.turn.start({ text: 'a', turnId: 't1', agentId: 'a1' } as never)
  const older = $.tool.call({ tool: 'Bash', command: 'npm test', agentId: 'a1' } as never)
  await ui.advance(125)
  const newer = $.tool.call({ tool: 'Read', file_path: '/a', agentId: 'a1' } as never)
  await ui.advance(125)
  await $.turn.complete({ reason: 'aborted', text: '', turnId: 't1', agentId: 'a1' } as never)
  for (let i = 0; i < 9; i += 1) await $.turn.start({ text: 'b', turnId: `b${i}`, agentId: 'a2' } as never)
  finish[1]?.()
  await newer
  await ui.advance(8000)
  expect(await bodiesIn(ui)).toBe(2)
  finish[0]?.()
  await older
  await ui.unmount()
})

test('when Claude’s turn ends, an agent that waits keeps its little one, and one that is gone does not', async ($, on) => {
  on('turn.start', () => ({ turnId: 't' }) as never)
  on('turn.complete', () => ({ text: '' }))
  on('agent.list', () => ({ value: [{ id: 'a1', status: 'waiting' }, { id: 'a2', status: 'pending' }, { id: 'a3', status: 'completed' }] }) as never)
  const ui = (await $.ui.mount(BESIDE_80)) as unknown as Ui
  for (const id of ['a1', 'a2', 'a3']) await $.turn.start({ text: id, turnId: id, agentId: id } as never)
  await ui.advance(4000)
  const before = await bodiesIn(ui)
  await $.turn.complete({ reason: 'answer', text: '', turnId: 't' } as never)
  await ui.advance(6000)
  expect([before, await bodiesIn(ui)]).toEqual([4, 3])
  await ui.unmount()
})

test('an agent met in the middle of its work gets a little one too', async ($, on) => {
  on('tool.call', () => ({ result: 'ok' }) as never)
  const ui = (await $.ui.mount(BESIDE_80)) as unknown as Ui
  await $.tool.call({ tool: 'Read', file_path: '/a', agentId: 'late' } as never)
  await ui.advance(3000)
  expect(await bodiesIn(ui)).toBe(2)
  await ui.unmount()
})

test('text beside the pet takes the seats only after a while, not at every passing line', async ($, on) => {
  on('turn.start', () => ({ turnId: 't' }) as never)
  const ui = await $.ui.mount(BESIDE_80) as unknown as {
    advance: (ms: number) => Promise<void>
    resize: (size: object) => Promise<void>
    setBeneath: (shapes: object[]) => Promise<void>
    unmount: () => Promise<void>
  }
  await ui.resize({ columns: 56, rows: Math.ceil(STAGE_ROWS) })
  for (const id of ['a', 'b', 'c', 'd']) await $.turn.start({ text: id, turnId: id, agentId: id } as never)
  await ui.advance(4000)
  const before = await bodiesIn(ui)
  const text = [{ x: 0, y: 6, columns: 32, rows: 1, kind: 'conversation' }]

  await ui.setBeneath(text)
  await ui.advance(1000)
  // The farthest one, about columns 8 to 11, would have run off by now.
  const isSeated = (await colorsIn(ui, 8, 11)).includes('#d97757')
  await ui.setBeneath([])
  await ui.advance(1000)
  await ui.setBeneath(text)
  await ui.advance(6000)
  // Only the nearest seat is clear of this text.
  expect([before, isSeated, await bodiesIn(ui)]).toEqual([5, true, 2])
  await ui.unmount()
})
