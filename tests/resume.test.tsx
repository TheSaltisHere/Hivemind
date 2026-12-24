import type { PetProps } from '../types'
import { BREAKS, step } from '../parts/pet/hooks/pet'
import type { State } from '../parts/pet/hooks/pet'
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
const run = (state: State, now: PetProps, ticks: number) => Array.from({ length: ticks }).reduce<State>(last => step(last, now), state)
const HOP = 24 // ticks

test('a click during a work scene: a trick, then the same scene from the same moment', () => {
  const reading = props({ isWorking: true, doing: { count: 1, work: 'reading', isOver: false } })
  const before = run(START, reading, 30)
  expect(before.pose).toBe('reading')

  const trick = step(before, reading, true)
  expect(trick.pose).toBe('hop')
  const after = run(trick, reading, HOP)
  expect([after.pose, after.tick]).toEqual(['reading', before.tick + 1])
})

test('when the work moved on during the trick, the pet does the new work', () => {
  const reading = props({ isWorking: true, doing: { count: 1, work: 'reading', isOver: false } })
  const testing = props({ isWorking: true, doing: { count: 2, work: 'testing', isOver: false } })
  expect(run(step(run(START, reading, 30), reading, true), testing, HOP).pose).toBe('testing')

  const done = props({ isWorking: true, doing: { count: 1, work: 'reading', isOver: true } })
  expect(run(step(run(START, reading, 30), reading, true), done, HOP).pose).toBe('thinking')
})

test('a click during an idle scene: a trick, then the rest of that scene', () => {
  // The break is drawn at random, so the test takes whichever one it is.
  const before = run(START, props(), 140)
  const kind = before.pose
  expect(BREAKS as string[]).toContain(kind)
  const after = run(step(before, props(), true), props(), HOP)
  expect([after.pose, after.tick]).toEqual([kind, before.tick + 1])
  expect(run(after, props(), 10).pose).toBe(kind)
  // It ends on time, and the next one is another.
  expect(run(after, props(), 60).pose).toBe('idle')
  const next = run(after, props(), 120).pose
  expect(BREAKS as string[]).toContain(next)
  expect(next).not.toBe(kind)
})

test('a click during a trophy: a trick, then the trophy, even when the turn ends meanwhile', () => {
  const won = props({ isWorking: true, won: { count: 1, win: 'trophy' } })
  const over = props({ won: { count: 1, win: 'trophy' }, ended: { count: 1, isGood: true } })
  const before = run(START, won, 10)
  expect(before.pose).toBe('trophy')
  const clicked = step(before, won, true)
  expect(run(clicked, won, HOP).pose).toBe('trophy')
  expect(run(clicked, over, HOP).pose).toBe('trophy')
  expect(run(clicked, over, 120).pose).toBe('idle')
  // Bad news does not wait.
  expect(run(clicked, props({ won: { count: 1, win: 'trophy' }, ended: { count: 1, isGood: false } }), 1).pose).toBe('worried')
})

test('several clicks, and then dizzy: it still goes back', () => {
  const reading = props({ isWorking: true, doing: { count: 1, work: 'reading', isOver: false } })
  let state = run(START, reading, 30)
  for (let i = 0; i < 5; i += 1) state = run(step(state, reading, true), reading, 2)
  expect(state.pose).toBe('dizzy')
  expect(run(state, reading, 32).pose).toBe('reading')
})

test('a question comes back after a click, and is gone once answered', () => {
  const asking = props({ doing: { count: 1, work: 'asking', isOver: false } })
  const clicked = step(run(START, asking, 20), asking, true)
  expect(run(clicked, asking, HOP).pose).toBe('asking')
  expect(run(clicked, props({ doing: { count: 1, work: 'asking', isOver: true } }), HOP).pose).toBe('idle')
})

test('thinking for long, it turns to a plan and back', () => {
  const musing = props({ isWorking: true })
  const poses = new Set<string>()
  let state = { ...START, pose: 'thinking' as const } as State
  for (let i = 0; i < 400; i += 1) poses.add((state = step(state, musing)).pose)
  expect([...poses].sort()).toEqual(['planning', 'thinking'])
})
