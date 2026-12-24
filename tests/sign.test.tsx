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
const signed = (count: number, over: object = {}) => props({ sign: { count, shown: 0, lines: ['5h 85%', '1h'] }, ...over })

test('a sign goes up, stays 64 ticks, then goes back to idle', () => {
  const up = step(START, signed(1))
  expect(up.pose).toBe('limit')
  expect(run(up, signed(1), 63).pose).toBe('limit')
  expect(run(up, signed(1), 64).pose).toBe('idle')
})

test('at work the sign goes back to the work', () => {
  const reading = props({ isWorking: true, doing: { count: 1, work: 'reading', isOver: false } })
  const working = run(START, reading, 30)
  const up = step(working, { ...reading, sign: { count: 1, shown: 0, lines: ['5h 85%', '1h'] } })
  expect(up.pose).toBe('limit')
  expect(run(up, { ...reading, sign: { count: 1, shown: 0, lines: ['5h 85%', '1h'] } }, 64).pose).toBe('reading')
})

test('a sign waits for a question to be answered, and a pending question ends it at once', () => {
  const asking = props({ isWorking: true, doing: { count: 2, work: 'asking', isOver: false }, sign: { count: 1, shown: 0, lines: ['5h 85%', '1h'] } })
  const waiting = run(START, asking, 3)
  expect(waiting.pose).not.toBe('limit')
  const answered = props({ doing: { count: 2, work: 'asking', isOver: true }, sign: { count: 1, shown: 0, lines: ['5h 85%', '1h'] } })
  expect(step(waiting, answered).pose).toBe('limit')

  const up = step(START, signed(1))
  expect(step(up, { ...signed(1), doing: { count: 3, work: 'asking', isOver: false }, isWorking: true }).pose).not.toBe('limit')
})

const BESIDE = { plugin: 'hivemind', surface: 'desktop', component: 'BesidePrompt', props: { maxColumns: 10, floatRows: 10, floatColumns: 80, view: {}, isWorking: false } } as never
type Ui = {
  findAll: (query: object) => Promise<unknown[]>
  advance: (ms: number) => Promise<void>
  unmount: () => Promise<void>
  post: (data: object) => Promise<void>
  setWindowFocused: (isFocused: boolean) => Promise<void>
}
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
  for (let i = 0; i < 400 && (!seen.has('cheering') || isAwake(ended, shown as never, false, false)); i += 1) {
    shown = step(shown, ended)
    seen.add(shown.pose)
  }
  expect(seen.has('cheering')).toBe(true)
})

test('a win while the sign is up is shown as a trophy once the sign is down, and the timer runs until then', () => {
  const busy = run(step(START, signed(1)), signed(1), 5)
  const won = signed(1, { won: { count: 1, win: 'trophy' } })
  expect(run(busy, won, 58).pose).toBe('limit')
  expect(step(run(busy, won, 58), won).pose).toBe('trophy')

  const seen = new Set<string>()
  let shown = busy
  for (let i = 0; i < 400 && (!seen.has('trophy') || isAwake(won, shown as never, false, false)); i += 1) {
    shown = step(shown, won)
    seen.add(shown.pose)
  }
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

// A measure for one window: its reset, and the measure itself, so a test can read back what was warned of.
const windowAt = (minutes: number) => {
  const resetsAt = soon(minutes)
  return { reset: Date.parse(resetsAt), measure: { ...MEASURE, rateLimits: [{ kind: 'five_hour', percentUsed: 85, resetsAt }] } as never }
}
const ONE_HOUR = windowAt(60)

test('a sign that is waiting still goes up for a pet mounted after the measure', async ($, on) => {
  on('session.measure', () => ({ changed: ['rateLimits'] }) as never)
  mock.clock(on, { now: Date.now() })
  on('session.surfaces', () => ({ value: ['desktop'] }) as never)
  await $.session.measure(ONE_HOUR.measure) // no pet on the screen yet
  const ui = (await $.ui.mount(BESIDE)) as unknown as Ui
  await ui.advance(5000)
  expect(await drawn(ui)).toContain(POLE)
  await ui.advance(SIGN_OVER)
  expect(await drawn(ui)).not.toContain(POLE)
  await ui.unmount()
})

test('a question that takes a sign down is no showing: it is not saved, and the sign goes up again once the question is answered', async ($, on) => {
  on('session.measure', () => ({ changed: ['rateLimits'] }) as never)
  mock.clock(on, { now: Date.now() })
  on('session.surfaces', () => ({ value: ['desktop'] }) as never)
  let answer: unknown = { result: 'ok' }
  let finish = () => {}
  on('tool.call', () => answer as never)
  const saved = kept(on)
  const ui = (await $.ui.mount(BESIDE)) as unknown as Ui
  await ui.advance(5000)
  await $.session.measure(ONE_HOUR.measure)
  await ui.advance(250)
  expect(await drawn(ui)).toContain(POLE)
  await ui.advance(2000)

  answer = new Promise(resolve => {
    finish = () => resolve({ result: 'ok' })
  })
  const call = $.tool.call({ tool: 'AskUserQuestion', questions: [] } as never)
  for (let i = 0; i < 50 && (await drawn(ui)).includes(POLE); i += 1) {
    await ui.advance(125)
  }
  expect(await drawn(ui)).not.toContain(POLE)
  expect(saved.has('warned')).toBe(false)

  finish()
  await call
  await ui.advance(250)
  expect(await drawn(ui)).toContain(POLE)
  await ui.advance(SIGN_OVER)
  expect(saved.get('warned')).toEqual({ five_hour: ONE_HOUR.reset })
  await ui.unmount()
})

test('a window the person looks away from: the sign stands still, is not saved while away, and runs on when they are back', async ($, on) => {
  on('session.measure', () => ({ changed: ['rateLimits'] }) as never)
  mock.clock(on, { now: Date.now() })
  on('session.surfaces', () => ({ value: ['desktop'] }) as never)
  const saved = kept(on)
  const ui = (await $.ui.mount(BESIDE)) as unknown as Ui
  await ui.advance(5000)
  await $.session.measure(ONE_HOUR.measure)
  await ui.advance(250)
  expect(await drawn(ui)).toContain(POLE)
  await ui.advance(2000)

  await ui.setWindowFocused(false)
  await ui.advance(60_000)
  expect(await drawn(ui)).toContain(POLE)
  expect(saved.has('warned')).toBe(false)

  await ui.setWindowFocused(true)
  await ui.advance(SIGN_OVER)
  expect(await drawn(ui)).not.toContain(POLE)
  expect(saved.get('warned')).toEqual({ five_hour: ONE_HOUR.reset })
  await ui.unmount()
})

test('a sign shown in full is saved for its window, and a pet mounted after does not raise it again', async ($, on) => {
  on('session.measure', () => ({ changed: ['rateLimits'] }) as never)
  mock.clock(on, { now: Date.now() })
  on('session.surfaces', () => ({ value: ['desktop'] }) as never)
  const saved = kept(on)
  const ui = (await $.ui.mount(BESIDE)) as unknown as Ui
  await ui.advance(5000)
  await $.session.measure(ONE_HOUR.measure)
  await ui.advance(250)
  expect(saved.has('warned')).toBe(false) // a measure saves nothing: the sign is not shown yet
  await ui.advance(SIGN_OVER)
  expect(saved.get('warned')).toEqual({ five_hour: ONE_HOUR.reset })
  await ui.unmount()

  const again = (await $.ui.mount(BESIDE)) as unknown as Ui
  await again.advance(5000)
  expect(await drawn(again)).not.toContain(POLE)
  await again.unmount()
})

test('two measures of one window while the sign waits move its count once: the count is the one the sign shows', async ($, on) => {
  on('session.measure', () => ({ changed: ['rateLimits'] }) as never)
  mock.clock(on, { now: Date.now() })
  on('session.surfaces', () => ({ value: ['desktop'] }) as never)
  const saved = kept(on)
  await $.session.measure(ONE_HOUR.measure)
  await $.session.measure(ONE_HOUR.measure)
  const ui = (await $.ui.mount(BESIDE)) as unknown as Ui
  expect(saved.has('warned')).toBe(false)
  await ui.post({ shown: 1 }) // the count is 1: a second move would make this count stale
  await ui.advance(250)
  expect(saved.get('warned')).toEqual({ five_hour: ONE_HOUR.reset })
  await ui.unmount()
})

test('another session has warned of the window: a sign waiting here is not raised', async ($, on) => {
  on('session.measure', () => ({ changed: ['rateLimits'] }) as never)
  mock.clock(on, { now: Date.now() })
  on('session.surfaces', () => ({ value: ['desktop'] }) as never)
  const saved = kept(on)
  await $.session.measure(ONE_HOUR.measure)
  saved.set('warned', { five_hour: ONE_HOUR.reset })
  const ui = (await $.ui.mount(BESIDE)) as unknown as Ui
  await ui.advance(5000)
  expect(await drawn(ui)).not.toContain(POLE)
  await ui.unmount()
})

test('a sign whose reset has passed while it waited is not raised', async ($, on) => {
  on('session.measure', () => ({ changed: ['rateLimits'] }) as never)
  const clock = mock.clock(on, { now: Date.now() })
  on('session.surfaces', () => ({ value: ['desktop'] }) as never)
  const soonest = windowAt(9)
  await $.session.measure(soonest.measure)
  await clock.advance(10 * MIN)
  const ui = (await $.ui.mount(BESIDE)) as unknown as Ui
  await ui.advance(5000)
  expect(await drawn(ui)).not.toContain(POLE)
  await ui.unmount()
})

// The timer: a sign waiting in another window does not keep it going, and a sign that is up is not left up for ever.
test('a waiting sign keeps the timer going only while the window has the focus', () => {
  expect(isAwake(signed(1), START as never, false, false)).toBe(false)
  expect(isAwake(signed(1), START as never, true, false)).toBe(true)
})

test('a sign waits in another window, and is not raised there', () => {
  expect(step(START, signed(1), false, true).pose).not.toBe('limit')
  let up = step(START, signed(1))
  expect(up.pose).toBe('limit')
  for (let i = 0; i < 100; i += 1) up = step(up, signed(1), false, true)
  expect(up.pose).toBe('limit')
  expect(up.tick).toBe(0) // it stood still from the moment it went up
})

test('a question takes a sign down: the sign is not counted as shown, and it is due again once the question is answered', () => {
  const up = step(START, signed(1))
  const asked = step(up, { ...signed(1), doing: { count: 2, work: 'asking', isOver: false }, isWorking: true })
  expect(asked.pose).toBe('asking')
  expect(asked.seenSign).toBe(0)
  expect(step(asked, signed(1)).pose).toBe('limit')
})

// A click while the sign is up does nothing: a turn that ends meanwhile is cheered once the sign is down, for its full time.
test('a click does nothing while the sign is up: the sign keeps its 64 ticks, and a turn that ends meanwhile is cheered after', () => {
  const up = step(START, signed(1))
  const clicked = step(up, signed(1), true)
  expect(clicked.pose).toBe('limit')
  const ended = signed(1, { ended: { count: 1, isGood: true } })
  const later = run(clicked, ended, 5)
  expect(later.pose).toBe('limit')
  expect(run(later, ended, 57).pose).toBe('limit')
  expect(step(run(later, ended, 57), ended).pose).toBe('cheering')
})

// A sign the pet no longer has a board for (another session showed it, or its reset passed) is no reason to stand there.
test('a sign that is gone from the props is no sign to hold: the pet does not stand there', () => {
  const up = step(START, signed(1))
  expect(up.pose).toBe('limit')
  expect(step(up, props()).pose).not.toBe('limit')
})

// The sign's lettering, relative to its board: the same text gives the same dots, whatever else the pet draws.
type Painted = { left: number; top: number; width: number; height: number; backgroundColor: string }
const paintedOf = (found: unknown): Painted[] => {
  const out: Painted[] = []
  const walk = (node: unknown): void => {
    if (typeof node !== 'object' || node === null) return
    const { left, top, width, height, backgroundColor } = node as Record<string, unknown>
    if ([left, top, width, height].every(value => typeof value === 'number') && typeof backgroundColor === 'string') {
      out.push({ left, top, width, height, backgroundColor } as Painted)
    }
    Object.values(node).forEach(walk)
  }
  walk(found)
  return out
}
const lettering = async (ui: Ui) => {
  const boxes = paintedOf(await ui.findAll({ type: 'Box', in: 'pet' }))
  const board = boxes.filter(box => box.backgroundColor === WHITE).sort((a, b) => b.width - a.width)[0]
  if (board === undefined) return ''
  const inside = boxes.filter(
    box =>
      box.backgroundColor === DARK &&
      box.left >= board.left && box.left < board.left + board.width &&
      box.top >= board.top && box.top < board.top + board.height,
  )
  return JSON.stringify(inside.map(box => [box.left - board.left, box.top - board.top]))
}

// A limit waiting to be shown keeps its lines while another limit of the same measure is nearly spent, and that one is due after it.
test('a sign waiting for one limit keeps its lines when another limit of the measure is due; the other is due once the first is shown', async ($, on) => {
  on('session.measure', () => ({ changed: ['rateLimits'] }) as never)
  mock.clock(on, { now: Date.now() })
  on('session.surfaces', () => ({ value: ['desktop'] }) as never)
  const saved = kept(on)
  const ui = (await $.ui.mount(BESIDE)) as unknown as Ui
  await ui.advance(5000)
  const resetsAt = soon(60)
  const fiveHour = { kind: 'five_hour', percentUsed: 85, resetsAt }
  const seven = { kind: 'seven_day', percentUsed: 92, resetsAt: soon(2880) }
  await $.session.measure({ ...MEASURE, rateLimits: [fiveHour] } as never)
  await ui.advance(250)
  expect(await drawn(ui)).toContain(POLE)
  const shownFive = await lettering(ui)

  await $.session.measure({ ...MEASURE, rateLimits: [fiveHour, seven] } as never)
  await ui.advance(250)
  expect(await drawn(ui)).toContain(POLE)
  expect(await lettering(ui)).toBe(shownFive)

  await ui.advance(SIGN_OVER)
  expect(saved.get('warned')).toEqual({ five_hour: Date.parse(resetsAt) })

  await $.session.measure({ ...MEASURE, rateLimits: [seven] } as never)
  await ui.advance(250)
  expect(await drawn(ui)).toContain(POLE)
  expect(await lettering(ui)).not.toBe(shownFive)
  await ui.unmount()
})

// A sign that another session has shown meanwhile is not waiting any more: it must not hold up the sign for another limit.
test('a waiting sign that another session has shown does not hold up the sign for another limit', async ($, on) => {
  on('session.measure', () => ({ changed: ['rateLimits'] }) as never)
  mock.clock(on, { now: Date.now() })
  on('session.surfaces', () => ({ value: ['desktop'] }) as never)
  const saved = kept(on)
  const resetsAt = soon(60)
  const fiveHour = { kind: 'five_hour', percentUsed: 85, resetsAt }
  await $.session.measure({ ...MEASURE, rateLimits: [fiveHour] } as never)
  saved.set('warned', { five_hour: Date.parse(resetsAt) })

  const seven = { kind: 'seven_day', percentUsed: 92, resetsAt: soon(2880) }
  await $.session.measure({ ...MEASURE, rateLimits: [fiveHour, seven] } as never)
  const ui = (await $.ui.mount(BESIDE)) as unknown as Ui
  await ui.advance(5000)
  expect(await drawn(ui)).toContain(POLE)
  await ui.unmount()
})

// A window shown here is done here too, when the store cannot save it: the next measure does not raise it again.
test('a sign shown here is not raised again here when the store cannot save it', async ($, on) => {
  on('session.measure', () => ({ changed: ['rateLimits'] }) as never)
  mock.clock(on, { now: Date.now() })
  on('session.surfaces', () => ({ value: ['desktop'] }) as never)
  on('store.get', () => ({ value: null }) as never)
  on('store.set', () => {
    throw new Error('store is out')
  })
  const ui = (await $.ui.mount(BESIDE)) as unknown as Ui
  await ui.advance(5000)
  await $.session.measure(ONE_HOUR.measure)
  await ui.advance(250)
  expect(await drawn(ui)).toContain(POLE)
  await ui.advance(SIGN_OVER)
  expect(await drawn(ui)).not.toContain(POLE)

  await $.session.measure(ONE_HOUR.measure)
  await ui.advance(250)
  expect(await drawn(ui)).not.toContain(POLE)
  await ui.unmount()
})

// A sign whose reset has passed is dropped before the saved warnings are read.
test('a sign whose reset has passed is not raised, and the saved warnings are not read for it', async ($, on) => {
  on('session.measure', () => ({ changed: ['rateLimits'] }) as never)
  const clock = mock.clock(on, { now: Date.now() })
  on('session.surfaces', () => ({ value: ['desktop'] }) as never)
  const reads: string[] = []
  let isCounting = false
  on('store.get', (_$, e) => {
    if (isCounting) reads.push(e.key)
    return { value: null } as never
  })
  const soonest = windowAt(9)
  await $.session.measure(soonest.measure)
  await clock.advance(10 * MIN)
  isCounting = true
  const ui = (await $.ui.mount(BESIDE)) as unknown as Ui
  await ui.advance(5000)
  expect(await drawn(ui)).not.toContain(POLE)
  expect(reads).not.toContain('warned')
  await ui.unmount()
})
