import type { PetProps } from '../types'
import { isAwake, step } from '../parts/pet/hooks/pet'
import type { State } from '../parts/pet/hooks/pet'
import { GREEN, GREY, RED } from '../parts/pet/hooks/pixels'
import type { Pose } from '../parts/pet/hooks/pixels'
import { expect, test } from 'claude-code/testing'

const START: State = {
  pose: 'idle',
  tick: 0,
  seenEnd: 0,
  seenDoing: 0,
  seenWon: 0,
  quiet: 0,
  deck: [],
  break: -1,
  sincePoke: 99,
  pokesInRow: 0,
  pokes: 0,
  gaze: 0,
}
const props = (over: object = {}) => ({
  isWorking: false,
  helpers: [] as PetProps['helpers'],
  ended: { count: 0, isGood: true },
  doing: { count: 0, work: 'thinking', isOver: true },
  won: { count: 0, win: 'trophy' },
  ...over,
}) as PetProps
const run = (state: State, now: PetProps, ticks: number, isAway = false) =>
  Array.from({ length: ticks }).reduce<State>(last => step(last, now, false, isAway), state)
const poses = (state: State, now: PetProps, ticks: number, isAway = false) => {
  const seen: Pose[] = []
  let last = state
  for (let i = 0; i < ticks; i += 1) {
    last = step(last, now, false, isAway)
    seen.push(last.pose)
  }
  return seen
}

const FLAGS: Pose[] = ['finished', 'stuck']
const reading = props({ isWorking: true, doing: { count: 1, work: 'reading', isOver: false } })
const done = (isGood: boolean, over: object = {}) => props({ ended: { count: 1, isGood }, ...over })
const READING = run(START, reading, 30)

test('away, a good end: it cheers, then holds up a green flag, still up after 5000 ticks', () => {
  const ended = done(true)
  const cheer = step(READING, ended, false, true)
  expect(cheer.pose).toBe('cheering')

  const up = run(cheer, ended, 30, true)
  expect(up.pose).toBe('finished')
  expect(run(up, ended, 5000, true).pose).toBe('finished')
})

test('back: the flag is up for 32 more ticks, then idle', () => {
  const ended = done(true)
  const away = run(run(step(READING, ended, false, true), ended, 30, true), ended, 5000, true)
  expect(away.pose).toBe('finished')

  const back = done(true)
  expect(run(away, back, 31).pose).toBe('finished')
  expect(run(away, back, 32).pose).toBe('idle')
})

test('away, a bad end: it worries, then holds up a red flag', () => {
  const ended = done(false)
  const worry = step(READING, ended, false, true)
  expect(worry.pose).toBe('worried')
  expect(run(worry, ended, 30, true).pose).toBe('stuck')
})

test('in focus, a turn ends with no flag at all', () => {
  const ended = done(true)
  const seen = poses(step(READING, ended, false, false), ended, 150, false)
  expect(seen.some(pose => FLAGS.includes(pose))).toBe(false)
})

test('new work takes a green flag down at once', () => {
  const up = run(run(step(READING, done(true), false, true), done(true), 30, true), done(true), 1, true)
  expect(up.pose).toBe('finished')
  const working = props({ isWorking: true, ended: { count: 1, isGood: true }, doing: { count: 1, work: 'reading', isOver: false } })
  expect(step(up, working).pose).toBe('reading')
})

test('a trophy still playing when the turn ends away: trophy to its end, then finished', () => {
  const won = props({ won: { count: 1, win: 'trophy' } })
  const shown = run(START, won, 10)
  expect(shown.pose).toBe('trophy')

  const over = props({ won: { count: 1, win: 'trophy' }, ended: { count: 1, isGood: true } })
  const during = step(shown, over, false, true)
  expect(during.pose).toBe('trophy')
  expect(run(during, over, 29, true).pose).toBe('trophy')
  expect(run(during, over, 30, true).pose).toBe('finished')
})

test('a stuck run while working in focus: the red flag for 6 s, then the work again', () => {
  const stuck = props({ isWorking: true, doing: { count: 1, work: 'reading', isOver: false }, stuck: { count: 1, isOn: true } })
  const flagged = step(READING, stuck)
  expect(flagged.pose).toBe('stuck')
  expect(run(flagged, stuck, 47).pose).toBe('stuck')
  expect(run(flagged, stuck, 48).pose).toBe('reading')
})

test('away at work, the red flag is held until it is lowered, then the work goes on', () => {
  const held = props({ isWorking: true, doing: { count: 1, work: 'testing', isOver: false }, stuck: { count: 1, isOn: true } })
  const flagged: State = { ...START, pose: 'stuck', tick: 0, seenDoing: 1, seenStuck: 1 }
  expect(run(flagged, held, 500, true).pose).toBe('stuck')

  const lowered = props({ isWorking: true, doing: { count: 1, work: 'testing', isOver: false }, stuck: { count: 1, isOn: false } })
  expect(step(run(flagged, held, 500, true), lowered, false, true).pose).toBe('testing')
})

test('a question beats the red flag, and the red flag comes after the question', () => {
  const asking = props({ isWorking: true, doing: { count: 2, work: 'asking', isOver: false }, stuck: { count: 1, isOn: true } })
  const during = run(READING, asking, 5)
  expect(during.pose).toBe('asking')

  const answered = props({ doing: { count: 2, work: 'asking', isOver: true }, stuck: { count: 1, isOn: true } })
  expect(step(during, answered).pose).toBe('stuck')
})

test('a click on a flag: a trick, then the flag', () => {
  const up = run(run(step(READING, done(true), false, true), done(true), 30, true), done(true), 1, true)
  expect(up.pose).toBe('finished')

  const after = done(true)
  const clicked = step(up, after, true, true)
  expect(clicked.pose).toBe('hop')
  expect(run(clicked, after, 30, true).pose).toBe('finished')
})

const AGENT = { id: 'a2', work: 'reading', count: 1, isOver: false } as PetProps['helpers'][number]
const ENDED_AGENT = { ...AGENT, end: 'good' } as PetProps['helpers'][number]

test('away, a good end with an agent still at work: no green flag, the pet directs it', () => {
  const ended = done(true, { helpers: [AGENT] })
  const seen = poses(step(READING, ended, false, true), ended, 200, true)
  expect(seen.some(pose => pose === 'finished')).toBe(false)
  expect(seen[seen.length - 1]).toBe('delegating')
})

test('away, a good end with every agent done: the green flag, as before', () => {
  const ended = done(true, { helpers: [ENDED_AGENT] })
  expect(run(step(READING, ended, false, true), ended, 30, true).pose).toBe('finished')
})

test('away, a bad end with an agent still at work: the red flag still goes up', () => {
  const ended = done(false, { helpers: [AGENT] })
  expect(run(step(READING, ended, false, true), ended, 60, true).pose).toBe('stuck')
})

test('a green flag that is up when an agent starts is moot: the pet directs the agent', () => {
  const up = run(run(step(READING, done(true), false, true), done(true), 30, true), done(true), 1, true)
  expect(up.pose).toBe('finished')
  const directing = props({ ended: { count: 1, isGood: true }, helpers: [AGENT] })
  expect(step(up, directing).pose).toBe('delegating')
})

test('a raised flag that has waited no longer keeps the timer on', () => {
  const idle = props()
  const shown = (pose: Pose, tick: number) => ({ ...START, pose, tick }) as never
  expect(isAwake(idle, shown('finished', 15), false, false)).toBe(true)
  expect(isAwake(idle, shown('finished', 16), false, false)).toBe(false)
  expect(isAwake(idle, shown('stuck', 16), false, false)).toBe(false)
})

// Advances until the color is on the stage, a quarter second at a time, and says whether it came.
const untilColor = async (ui: Ui, color: string, within: number) => {
  for (let waited = 0; waited < within; waited += 250) {
    if (await hasColor(ui, color)) {
      return true
    }

    await ui.advance(250)
  }

  return hasColor(ui, color)
}

test('unfocused with nothing at work: the green flag goes up after a turn and then stands still; in focus it goes', async ($, on) => {
  on('turn.start', () => ({ turnId: 't' }) as never)
  on('turn.complete', () => ({ text: '' }) as never)
  await $.turn.start({ text: 'a', turnId: 't1' } as never)
  const ui = (await $.ui.mount(IDLE_80)) as unknown as Ui
  await ui.advance(2000)
  await ui.setWindowFocused(false)
  await ui.advance(1000)
  await $.turn.complete({ reason: 'answer', text: '', turnId: 't1' } as never)

  // The cheer can show grey too, so once the pole and the flag are both up, wait out the flag's whole wait before looking.
  expect(await untilColor(ui, GREY, 12000)).toBe(true)
  await ui.advance(5500)
  expect(await hasColor(ui, GREEN)).toBe(true)
  const still = await drawnStage(ui)
  await ui.advance(3000)
  expect(await drawnStage(ui)).toEqual(still)

  await ui.setWindowFocused(true)
  await ui.advance(6000)
  expect(await hasColor(ui, GREY)).toBe(false)
  await ui.unmount()
})

test('unfocused, a turn that goes wrong holds up the red flag', async ($, on) => {
  on('turn.start', () => ({ turnId: 't' }) as never)
  on('turn.complete', () => ({ text: '' }) as never)
  await $.turn.start({ text: 'a', turnId: 't1', agentId: 'a1' } as never)
  const ui = (await $.ui.mount(IDLE_80)) as unknown as Ui
  await ui.advance(2000)
  await ui.setWindowFocused(false)
  await ui.advance(1000)
  await $.turn.complete({ reason: 'error', text: '', turnId: 't1' } as never)

  expect(await untilColor(ui, RED, 12000)).toBe(true)
  await ui.unmount()
})

const FAILED_RUN = { isError: true, result: 'Exit code 1' }
const RUN_TESTS = { tool: 'Bash', command: 'npm test' }

test('three failed runs raise the red flag, unless the session was cleared in between', async ($, on) => {
  on('clock.now', () => ({ value: 1 }) as never) // the dashboard asks for it once a call has failed
  on('turn.start', () => ({ turnId: 't' }) as never)
  on('session.end', () => ({ sessionId: 's' }) as never)
  on('tool.call', () => FAILED_RUN as never)
  await $.turn.start({ text: 'a', turnId: 't1' } as never)
  const ui = (await $.ui.mount(IDLE_80)) as unknown as Ui
  await ui.advance(2000)
  for (let i = 0; i < 2; i += 1) {
    await $.tool.call(RUN_TESTS as never)
  }
  await $.session.end({ reason: 'clear' } as never)
  await $.tool.call(RUN_TESTS as never)
  expect(await untilColor(ui, RED, 6000)).toBe(false)

  await $.tool.call(RUN_TESTS as never)
  await $.tool.call(RUN_TESTS as never)
  expect(await untilColor(ui, RED, 6000)).toBe(true)
  await ui.unmount()
})

type Shown = { findAll: (query: object) => Promise<unknown[]> }
type Ui = { findAll: (query: object) => Promise<unknown[]>; advance: (ms: number) => Promise<void>; setWindowFocused: (isFocused: boolean) => Promise<void>; unmount: () => Promise<void> }

const IDLE_80 = { plugin: 'hivemind', surface: 'desktop', component: 'BesidePrompt', props: { maxColumns: 10, floatRows: 10, floatColumns: 80, view: {},
  isWorking: false } } as never

// The pet's own boxes, from column 43 on as the other tests have it: the little ones stand to its left and go on by themselves.
const petBoxes = async (ui: unknown) => boxesOf(await (ui as Shown).findAll({ type: 'Box', in: 'pet' })).filter(box => box.left >= 43)
const drawnStage = async (ui: unknown) => (await petBoxes(ui)).map(box => JSON.stringify(box)).sort()
const hasColor = async (ui: unknown, color: string) => (await petBoxes(ui)).some(box => box.backgroundColor === color)

// Every box drawn on the stage with a color; a box is listed in its parent too.
const boxesOf = (found: unknown): { left: number; top: number | null; width: number | null; height: number | null; backgroundColor: string }[] => {
  const out: { left: number; top: number | null; width: number | null; height: number | null; backgroundColor: string }[] = []
  const walk = (node: unknown): void => {
    if (typeof node !== 'object' || node === null) {
      return
    }

    const { left, top, width, height, backgroundColor } = node as Record<string, unknown>

    if (typeof left === 'number' && typeof backgroundColor === 'string') {
      out.push({
        left,
        top: typeof top === 'number' ? top : null,
        width: typeof width === 'number' ? width : null,
        height: typeof height === 'number' ? height : null,
        backgroundColor,
      })
    }

    Object.values(node).forEach(walk)
  }

  walk(found)

  return out
}

test('away, a turn that ends well while the red flag is up: worried, then the red flag, never a cheer', () => {
  const ended = done(true, { stuck: { count: 1, isOn: true } })
  const first = step({ ...READING, seenStuck: 1 }, ended, false, true)
  expect(first.pose).toBe('worried')

  const seen = poses(first, ended, 60, true)
  expect(seen.some(pose => pose === 'cheering' || pose === 'finished')).toBe(false)
  expect(seen[seen.length - 1]).toBe('stuck')
})
