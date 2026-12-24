import { STAGE_H, WAYS, clearOf, go, isOnPet, isOnTheMove, scene, setOut } from '../parts/pet/hooks/moves'
import { clip } from '../parts/pet/hooks/pixels'
import type { Going } from '../parts/pet/hooks/moves'
import type { Pose } from '../parts/pet/hooks/pixels'
import type { PetProps, Work } from '../types'
import { expect, test } from 'claude-code/testing'

// Every kind of work that has a way of its own.
const MOVING = Object.keys(WAYS).filter(way => !['long', 'goal'].includes(way)) as Work[]

const WIDTH = 380
const HOME = WIDTH - 42
const props = (over: object = {}) => ({
  isWorking: true,
  helpers: [] as PetProps['helpers'],
  columns: 95,
  ended: { count: 0, isGood: true },
  doing: { count: 0, work: 'thinking', isOver: false },
  won: { count: 0, win: 'trophy' },
  ...over,
}) as PetProps
const line = (x: number, columns: number, y = 6) => ({ x, y, columns, rows: 1, kind: 'conversation' as const })
type More = { width?: number; beneath?: ReturnType<typeof line>[]; isStill?: boolean; hand?: { x: number; y: number }; props?: PetProps }
const now = (pose: Pose, more: More = {}) => ({ pose, props: props(), width: WIDTH, beneath: [], isStill: false, ...more })
const run = (going: Going, pose: Pose, frames: number, more: More = {}) => {
  const all: Going[] = []
  let last = going
  for (let i = 0; i < frames; i += 1) all.push((last = go(last, now(pose, more))))

  return all
}
const last = (all: Going[]) => all.at(-1) as Going
const span = (all: Going[]) => Math.max(...all.map(({ x }) => x)) - Math.min(...all.map(({ x }) => x))

test('each kind of work that has a way takes the pet along the box, and the rest is done where it stands', () => {
  for (const work of MOVING) expect([work, span(run(setOut(WIDTH), work, 900)) > 90]).toEqual([work, true])
  for (const work of ['planning', 'reviewing', 'querying', 'evaluating', 'asking'] as const)
    expect([work, span(run(setOut(WIDTH), work, 300))]).toEqual([work, 0])
})

test('how much it moves goes by the work: busy work goes far in five seconds, quiet work little', () => {
  const far = (work: Pose) => span(run(setOut(WIDTH), work, 80))
  for (const busy of ['running', 'testing', 'deploying', 'browsing', 'debugging', 'training'] as const) expect([busy, far(busy) > 140]).toEqual([busy, true])
  for (const quiet of ['typing', 'reading', 'thinking'] as const) expect([quiet, far(quiet) < 80]).toEqual([quiet, true])
})

test('every way, from anywhere, at any width: drawn within the stage, and light', () => {
  for (const width of [160, WIDTH, 520]) {
    for (const from of [0, 0.6, 1]) {
      for (const work of [...MOVING, 'trophy'] as Pose[]) {
        const start = { ...setOut(width), x: (width - 42) * from }
        const comeback = props({ helpers: 4, won: { count: 1, win: 'trophy', isComeback: true } })
        for (const [i, going] of run(start, work, 420, { width, props: comeback }).entries()) {
          if (i % 12 !== 0) continue
          const pixels = scene(going, { pose: work, tick: i >> 1, helpers: 4, gaze: 0 })
          const isGood = pixels.length < 330 && pixels.every(p =>
            p.x >= 0 && p.y >= 0 && p.x + p.w <= width + 0.01 && p.y + p.h <= STAGE_H + 0.01 && p.w > 0 && p.h > 0
          )
          if (!isGood) expect([width, from, work, i, pixels.length]).toEqual('a drawing within bounds')
        }
      }
    }
  }
})

test('it never leaps from one place to another, but behind the box', () => {
  const ORDER: Pose[] = [
    'typing', 'testing', 'searching', 'building', 'thinking', 'installing', 'running', 'training', 'deploying',
    'delegating', 'reading', 'debugging', 'planning', 'browsing',
  ]
  let going = setOut(WIDTH)
  for (let round = 0; round < 40; round += 1) {
    for (const pose of ORDER) {
      for (const next of run(going, pose, 11 + ((round * 7) % 60))) {
        const isHidden = going.y < -20
        if (!isHidden && Math.abs(next.x - going.x) > 7.01) expect([round, pose, going.x, next.x]).toEqual('a step')
        going = next
      }
    }
  }
})

test('it keeps clear of text, and makes way when the text comes to it', () => {
  const text = [line(0, 40)] // to pixel 160
  for (const work of MOVING) {
    const all = run(setOut(WIDTH), work, 900, { beneath: text })
    expect([work, Math.min(...all.map(({ x }) => x)) >= 160]).toEqual([work, true])
  }

  const away = last(run(setOut(WIDTH), 'running', 100))
  expect(away.x < 160).toBe(true)
  const pushed = run(away, 'running', 30, { beneath: text })
  expect(last(pushed).x >= 160).toBe(true)
  // The pet walks out of the way of the text, it does not leap.
  expect(pushed.every(({ x }, i) => Math.abs(x - (pushed[i - 1] ?? away).x) <= 7.01)).toBe(true)
  // Also when what it does is done on the spot.
  expect(last(run(away, 'planning', 30, { beneath: text })).x >= 160).toBe(true)
})

test('with text all along it stays in its corner; text above its head does not matter', () => {
  expect(span(run(setOut(WIDTH), 'running', 300, { beneath: [line(0, 90)] }))).toBe(0)
  expect(span(run(setOut(WIDTH), 'running', 300, { beneath: [line(0, 90, 0)] })) > 200).toBe(true)
  expect(clearOf([{ ...line(0, 90), kind: 'interface' as const } as never], WIDTH, false)).toBe(14)
})

test('when Claude is done the pet walks home and then rests', () => {
  const away = last(run(setOut(WIDTH), 'running', 100))
  const after = run(away, 'idle', 400, { props: props({ isWorking: false }) })
  const there = last(after)
  expect([there.x, isOnTheMove(there)]).toEqual([HOME, false])
  // At rest nothing is worked out anew.
  expect(go(there, now('idle', { props: props({ isWorking: false }) })) === there).toBe(true)
})

test('who asked for less motion gets none', () => {
  const all = run(setOut(WIDTH), 'running', 200, { isStill: true })
  expect([span(all), isOnTheMove(last(all))]).toEqual([0, false])
})

test('grabbed it follows the hand, thrown it flies, lands within the stage and goes on', () => {
  let going = last(run(setOut(WIDTH), 'planning', 5))
  for (let i = 0; i < 10; i += 1) going = go(going, now('planning', { hand: { x: HOME - i * 8, y: 12 + i * 4 } }))
  expect(going.y > 20).toBe(true)
  const flight = run(going, 'planning', 300)
  expect(flight.every(({ x, y }) => x >= 0 && x <= WIDTH - 32 && y >= 0)).toBe(true)
  expect([last(flight).y, last(flight).air]).toEqual([0, undefined])
  expect(span(run(last(flight), 'running', 200)) > 90).toBe(true)
})

test('a click beside the pet is not one on it', () => {
  const going = setOut(WIDTH)
  expect(isOnPet(going, HOME + 16, 10)).toBe(true)
  expect(isOnPet(going, HOME - 40, 10)).toBe(false)
  expect(isOnPet(going, HOME + 16, 60)).toBe(false)
})

test('a window made narrower takes the pet’s corner along', () => {
  expect(last(run(setOut(WIDTH), 'planning', 40, { width: 200 })).x).toBe(158)
})

test('after three minutes of one turn the pet is tired; a new turn finds it fresh', () => {
  const tired = { ...setOut(WIDTH), worked: 3000 }
  expect(last(run(tired, 'thinking', 5)).way).toBe('long')
  expect(last(run(tired, 'typing', 5)).way).toBe('typing')
  const rested = last(run(tired, 'idle', 3, { props: props({ isWorking: false }) }))
  expect(last(run(rested, 'thinking', 5)).way).toBe('thinking')
})

const SITE = { maxColumns: 10, floatRows: 10, floatColumns: 120, view: {} }
const BESIDE = { plugin: 'hivemind', surface: 'desktop', component: 'BesidePrompt', props: { ...SITE, isWorking: true } } as never
type Ui = { findAll: (query: object) => Promise<unknown[]>; pointer: (e: object) => Promise<void>; advance: (ms: number) => Promise<void>; unmount: () => Promise<void> }
const drawn = async (ui: unknown) => JSON.stringify(await (ui as Ui).findAll({ type: 'Box', in: 'pet' }))
const GOAL_NET = '"height":3,"backgroundColor":"#e6edf3"'

test('on screen: tests that pass after failing twice are worth a goal, a plain pass is not', async ($, on) => {
  on('clock.now', () => ({ value: 1 }) as never)
  on('ui.log', () => ({ value: undefined }) as never)
  let stdout = ''
  on('tool.call', () => ({ result: { stdout, stderr: '' } }) as never)

  for (const [runs, isGoal] of [[['2 failed', '1 failed', '9 passed'], true], [['9 passed'], false], [['1 failed', '9 passed'], false]] as const) {
    const ui = (await $.ui.mount(BESIDE)) as unknown as Ui
    for (stdout of runs) await $.tool.call({ tool: 'Bash', command: 'pytest' } as never)
    await ui.advance(1500)
    expect([runs, (await drawn(ui)).includes(GOAL_NET)]).toEqual([runs, isGoal])
    await ui.unmount()
  }
})

test('on screen: a drag lifts the pet and is no click, and a click on a hurdle is nothing', async $ => {
  const ui = (await $.ui.mount({ ...(BESIDE as object), props: { ...SITE, isWorking: false } } as never)) as unknown as Ui
  const send = (type: string, x: number, y: number) => ui.pointer({ type, x, y, button: 'left' })
  await ui.advance(4000)
  const calm = await drawn(ui)
  await send('down', 10, 6)
  await send('up', 10, 6)
  await ui.advance(250)
  expect((await drawn(ui)).includes('#f85149')).toBe(false)

  await send('down', 89, 5)
  await send('move', 80, 3)
  await ui.advance(250)
  expect((await drawn(ui)) === calm).toBe(false)
  await send('move', 70, 2)
  await ui.advance(125)
  await send('up', 70, 2)
  await ui.advance(20_000)
  // Home again.
  expect(await drawn(ui)).toContain('"left":86.5')
  await ui.unmount()
})

test('goal on a short run-up: the pet never runs back against the way it is going', () => {
  for (const dir of [-1, 1] as const) {
    const from = dir === -1 ? 40 : 30
    const end = dir === -1 ? 70 : 60
    const xs = Array.from({ length: 41 }, (_, frame) => WAYS.goal(frame, end, from))
    const dirs = xs.map(moment => moment.dir)
    expect([dir, dirs.every(d => d === dir)]).toEqual([dir, true])
    for (let i = 1; i < xs.length; i++) {
      const step = ((xs[i]?.x ?? 0) - (xs[i - 1]?.x ?? 0)) * dir
      if (step < 0) expect([dir, i, step]).toEqual([dir, i, 'no step against the way'])
    }
  }
  expect(WAYS.goal(40, 900, 0).x).toBe(110)
})

test('clip keeps the part of a rectangle inside the box, and drops what is outside or thinner than 0.01', () => {
  expect(clip({ x: -5, y: 0, w: 10, h: 2, color: 'a' }, 4, 4)).toEqual([{ x: 0, y: 0, w: 4, h: 2, color: 'a' }])
  expect(clip({ x: 1, y: 1, w: 2, h: 0.005, color: 'a' }, 4, 4)).toEqual([])
  expect(clip({ x: 9, y: 9, w: 2, h: 2, color: 'a' }, 4, 4)).toEqual([])
})
