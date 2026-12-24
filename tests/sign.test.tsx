import type { PetProps } from '../types'
import { dueLimit, signLines, signPixels } from '../parts/pet/hooks/sign'
import { isAwake, step } from '../parts/pet/hooks/pet'
import type { State } from '../parts/pet/hooks/pet'
import { DARK, WHITE, WOOD } from '../parts/pet/hooks/pixels'
import { maker } from '../parts/pet/hooks/pixels'
import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'

const NOW = Date.parse('2026-12-24T12:00:00Z')
const MIN = 60_000
const at = maker(0, 0)

test('signLines: the window and the time it resets in, percent rounded down', () => {
  expect(signLines({ kind: 'five_hour', pct: 82.9, resetsAt: NOW + 70 * MIN }, NOW)).toEqual(['5h 82%', '1h10m'])
  expect(signLines({ kind: 'seven_day', pct: 150, resetsAt: NOW + 3 * 1440 * MIN }, NOW)).toEqual(['7d 100%', '3d0h'])
})

test('dueLimit: at 80 percent or more, with a reset still to come, once per window', () => {
  const limit = (over: object = {}) => ({ kind: 'five_hour', pct: 85, resetsAt: NOW + 60 * MIN, ...over })
  expect(dueLimit([limit({ pct: 79 })], {}, NOW)).toBeUndefined()
  expect(dueLimit([limit({ pct: 80 })], {}, NOW)).toEqual(limit({ pct: 80 }))
  expect(dueLimit([limit()], { five_hour: NOW + 60 * MIN }, NOW)).toBeUndefined()
  expect(dueLimit([limit()], { five_hour: NOW + 40 * MIN }, NOW)).toBeUndefined()
  expect(dueLimit([limit({ resetsAt: NOW + 6 * 60 * MIN })], { five_hour: NOW + 60 * MIN }, NOW)?.resetsAt).toBe(NOW + 6 * 60 * MIN)
  expect(dueLimit([limit({ resetsAt: null })], {}, NOW)).toBeUndefined()
  expect(dueLimit([limit({ kind: 'spend_limit' })], {}, NOW)).toBeUndefined()
})

test('dueLimit: of two due limits, the fuller one', () => {
  const due = dueLimit(
    [
      { kind: 'five_hour', pct: 85, resetsAt: NOW + 60 * MIN },
      { kind: 'seven_day', pct: 97, resetsAt: NOW + 2000 * MIN },
    ],
    {},
    NOW,
  )
  expect(due?.kind).toBe('seven_day')
})

test('signPixels: a white board with a wood pole, and an unknown character is a space', () => {
  const pixels = signPixels(at, ['5h 82%', '1h10m'])
  expect(pixels.some(pixel => pixel.color === WHITE)).toBe(true)
  expect(pixels.some(pixel => pixel.color === DARK)).toBe(true)
  expect(pixels.some(pixel => pixel.color === WOOD)).toBe(true)
  expect(signPixels(at, ['5?h', ''])).toEqual(signPixels(at, ['5 h', '']))
})

const START: State = {
  pose: 'idle', tick: 0, seenEnd: 0, seenDoing: 0, seenWon: 0, quiet: 0, deck: [], break: -1, sincePoke: 99, pokesInRow: 0, pokes: 0, gaze: 0,
}
const props = (over: object = {}) =>
  ({
    isWorking: false,
    helpers: [] as PetProps['helpers'],
    ended: { count: 0, isGood: true },
    doing: { count: 0, work: 'thinking', isOver: true },
    won: { count: 0, win: 'trophy' },
    ...over,
  }) as PetProps
const run = (state: State, now: PetProps, ticks: number) => Array.from({ length: ticks }).reduce<State>(last => step(last, now), state)
const signed = (count: number, over: object = {}) => props({ sign: { count, lines: ['5h 85%', '1h'] }, ...over })

test('a sign goes up, stays 64 ticks, then goes back to idle', () => {
  const up = step(START, signed(1))
  expect(up.pose).toBe('limit')
  expect(run(up, signed(1), 63).pose).toBe('limit')
  expect(run(up, signed(1), 64).pose).toBe('idle')
})

test('at work the sign goes back to the work', () => {
  const reading = props({ isWorking: true, doing: { count: 1, work: 'reading', isOver: false } })
  const working = run(START, reading, 30)
  const up = step(working, { ...reading, sign: { count: 1, lines: ['5h 85%', '1h'] } })
  expect(up.pose).toBe('limit')
  expect(run(up, { ...reading, sign: { count: 1, lines: ['5h 85%', '1h'] } }, 64).pose).toBe('reading')
})

test('a sign waits for a question to be answered, and a pending question ends it at once', () => {
  const asking = props({ isWorking: true, doing: { count: 2, work: 'asking', isOver: false }, sign: { count: 1, lines: ['5h 85%', '1h'] } })
  const waiting = run(START, asking, 3)
  expect(waiting.pose).not.toBe('limit')
  const answered = props({ doing: { count: 2, work: 'asking', isOver: true }, sign: { count: 1, lines: ['5h 85%', '1h'] } })
  expect(step(waiting, answered).pose).toBe('limit')

  const up = step(START, signed(1))
  expect(step(up, { ...signed(1), doing: { count: 3, work: 'asking', isOver: false }, isWorking: true }).pose).not.toBe('limit')
})

const BESIDE = { plugin: 'hivemind', surface: 'desktop', component: 'BesidePrompt', props: { maxColumns: 10, floatRows: 10, floatColumns: 80, view: {}, isWorking: false } } as never
type Ui = { findAll: (query: object) => Promise<unknown[]>; advance: (ms: number) => Promise<void>; unmount: () => Promise<void> }
const drawn = async (ui: Ui) => JSON.stringify(await ui.findAll({ type: 'Box', in: 'pet' }))
const POLE = WOOD
// The resets are counted from the clock the pet reads, so they are still to come.
const soon = (minutes: number) => new Date(Date.now() + minutes * MIN).toISOString()
const MEASURE = {
  context: { window: 200000, tokens: 1000 },
  changed: ['rateLimits'],
  rateLimits: [{ kind: 'five_hour', percentUsed: 85, resetsAt: soon(60) }],
}
// Eight seconds of the sign, then a second's margin.
const SIGN_OVER = 9000

test('one measure at 85 percent holds the sign up once; a second in the same window does not raise it again', async ($, on) => {
  on('session.measure', () => ({ changed: ['rateLimits'] }) as never)
  mock.clock(on, { now: Date.now() }) // the pet reads its time from the clock
  on('session.surfaces', () => ({ value: ['desktop'] }) as never)
  const ui = (await $.ui.mount(BESIDE)) as unknown as Ui
  await ui.advance(5000) // the hello wave comes first; a sign waits for it
  expect(await drawn(ui)).not.toContain(POLE)

  await $.session.measure(MEASURE as never)
  await ui.advance(250)
  expect(await drawn(ui)).toContain(POLE)
  await ui.advance(SIGN_OVER)
  expect(await drawn(ui)).not.toContain(POLE)

  await $.session.measure(MEASURE as never)
  await ui.advance(250)
  expect(await drawn(ui)).not.toContain(POLE)
  await ui.unmount()
})

test('a store that throws still shows the sign once', async ($, on) => {
  on('session.measure', () => ({ changed: ['rateLimits'] }) as never)
  mock.clock(on, { now: Date.now() }) // the pet reads its time from the clock
  on('session.surfaces', () => ({ value: ['desktop'] }) as never)
  on('store.get', () => {
    throw new Error('store is out')
  })
  on('store.set', () => {
    throw new Error('store is out')
  })
  const ui = (await $.ui.mount(BESIDE)) as unknown as Ui
  await ui.advance(5000)
  await $.session.measure({ ...MEASURE, rateLimits: [{ kind: 'seven_day', percentUsed: 91, resetsAt: soon(9) }] } as never)
  await ui.advance(250)
  expect(await drawn(ui)).toContain(POLE)
  await ui.advance(SIGN_OVER)
  await $.session.measure({ ...MEASURE, rateLimits: [{ kind: 'seven_day', percentUsed: 91, resetsAt: soon(9) }] } as never)
  await ui.advance(250)
  expect(await drawn(ui)).not.toContain(POLE)
  await ui.unmount()
})

// A turn that ends, or a win, while the sign is up is not lost: it is shown once the sign is down.
test('a turn that ends while the sign is up is cheered once the sign is down, and the timer runs until then', () => {
  const busy = run(step(START, signed(1)), signed(1), 5)
  const ended = signed(1, { ended: { count: 1, isGood: true } })
  expect(run(busy, ended, 58).pose).toBe('limit')
  expect(step(run(busy, ended, 58), ended).pose).toBe('cheering')

  const seen = new Set<string>()
  let shown = busy
  do {
    shown = step(shown, ended)
    seen.add(shown.pose)
  } while (isAwake(ended, shown as never, false, false))
  expect(seen.has('cheering')).toBe(true)
})

test('a win while the sign is up is shown as a trophy once the sign is down, and the timer runs until then', () => {
  const busy = run(step(START, signed(1)), signed(1), 5)
  const won = signed(1, { won: { count: 1, win: 'trophy' } })
  expect(run(busy, won, 58).pose).toBe('limit')
  expect(step(run(busy, won, 58), won).pose).toBe('trophy')

  const seen = new Set<string>()
  let shown = busy
  do {
    shown = step(shown, won)
    seen.add(shown.pose)
  } while (isAwake(won, shown as never, false, false))
  expect(seen.has('trophy')).toBe(true)
})

// The sign is drawn only in the desktop app, so a measure elsewhere does not use up the warning for the window.
// The store is answered from a map here, so what is saved can be read back.
function kept(on: On) {
  const saved = new Map<string, unknown>()
  on('store.get', (_$, e) => {
    const value = saved.has(e.key) ? saved.get(e.key) : null
    return (e.isVersioned ? { value, version: 1 } : { value }) as never
  })
  on('store.set', (_$, e) => (saved.set(e.key, e.value), { value: undefined }) as never)
  return saved
}

test('no desktop surface: no sign, and the window stays unwarned', async ($, on) => {
  on('session.measure', () => ({ changed: ['rateLimits'] }) as never)
  mock.clock(on, { now: Date.now() }) // the pet reads its time from the clock
  on('session.surfaces', () => ({ value: ['terminal'] }) as never)
  const saved = kept(on)
  const ui = (await $.ui.mount(BESIDE)) as unknown as Ui
  await $.session.measure(MEASURE as never)
  await ui.advance(250)
  expect(await drawn(ui)).not.toContain(POLE)
  expect(saved.has('warned')).toBe(false)
  await ui.unmount()
})

// Another session has warned of the next window, and this one measures it: its own earlier sign is for the window before.
test('a window another session has warned of is not warned of again by this one', async ($, on) => {
  on('session.measure', () => ({ changed: ['rateLimits'] }) as never)
  mock.clock(on, { now: Date.now() }) // the pet reads its time from the clock
  on('session.surfaces', () => ({ value: ['desktop'] }) as never)
  const saved = kept(on)
  const ui = (await $.ui.mount(BESIDE)) as unknown as Ui
  await ui.advance(5000) // the hello wave comes first; a sign waits for it
  await $.session.measure(MEASURE as never)
  await ui.advance(250)
  expect(await drawn(ui)).toContain(POLE)
  await ui.advance(SIGN_OVER)

  const nextWindow = soon(300)
  saved.set('warned', { five_hour: new Date(nextWindow).getTime() })
  await $.session.measure({ ...MEASURE, rateLimits: [{ kind: 'five_hour', percentUsed: 85, resetsAt: nextWindow }] } as never)
  await ui.advance(250)
  expect(await drawn(ui)).not.toContain(POLE)
  await ui.unmount()
})
