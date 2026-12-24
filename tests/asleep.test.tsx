import type { PetProps } from '../types'
import { spentUntil } from '../parts/pet/hooks/sign'
import { step } from '../parts/pet/hooks/pet'
import type { State } from '../parts/pet/hooks/pet'
import { TICK_MS } from '../parts/pet/hooks/pixels'
import { expect, mock, test } from 'claude-code/testing'

const NOW = Date.parse('2026-12-24T12:00:00Z')
const MIN = 60_000
const seconds = (count: number) => Math.round((count * 1000) / TICK_MS)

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
const spent = (over: object = {}) => props({ isSpent: true, ...over })
const run = (state: State, now: PetProps, ticks: number, isAway = false) =>
  Array.from({ length: ticks }).reduce<State>(last => step(last, now, false, isAway), state)
const poses = (state: State, now: PetProps, ticks: number) => {
  const seen: string[] = []
  let last = state
  for (let i = 0; i < ticks; i += 1) {
    last = step(last, now)
    seen.push(last.pose)
  }
  return seen
}

test('spentUntil: the reset of the fullest limit at 80 percent or more, with a reset to come', () => {
  expect(spentUntil([{ kind: 'five_hour', pct: 100, resetsAt: NOW + 60 * MIN }], NOW)).toBe(NOW + 60 * MIN)
  expect(spentUntil([{ kind: 'five_hour', pct: 79.9, resetsAt: NOW + 60 * MIN }], NOW)).toBeNull()
  expect(
    spentUntil(
      [
        { kind: 'five_hour', pct: 85, resetsAt: NOW + 60 * MIN },
        { kind: 'seven_day', pct: 97, resetsAt: NOW + 2000 * MIN },
      ],
      NOW,
    ),
  ).toBe(NOW + 2000 * MIN)
})

test('spentUntil: of two equally full, the later reset', () => {
  expect(
    spentUntil(
      [
        { kind: 'five_hour', pct: 100, resetsAt: NOW + 60 * MIN },
        { kind: 'seven_day', pct: 100, resetsAt: NOW + 120 * MIN },
      ],
      NOW,
    ),
  ).toBe(NOW + 120 * MIN)
})

test('spentUntil: a reset past is no reset to wait for; an unknown kind, no reset and an empty list are nothing', () => {
  expect(spentUntil([{ kind: 'five_hour', pct: 100, resetsAt: NOW - 1 }], NOW)).toBeNull()
  expect(spentUntil([{ kind: 'five_hour', pct: 100, resetsAt: null }], NOW)).toBeNull()
  expect(spentUntil([{ kind: 'spend_limit', pct: 100, resetsAt: NOW + 60 * MIN }], NOW)).toBeNull()
  expect(spentUntil([], NOW)).toBeNull()
})

test('spent: worried first, then asleep at once, with no wait for the nap', () => {
  const ended = spent({ ended: { count: 1, isGood: false } })
  const seen = poses(START, ended, seconds(3) + 3)
  const firstAsleep = seen.indexOf('asleep')

  expect(seen[0]).toBe('worried')
  expect(firstAsleep).toBeGreaterThan(0)
  expect(seen.slice(0, firstAsleep).every(pose => pose === 'worried')).toBe(true)
  expect(firstAsleep).toBeLessThanOrEqual(seconds(3) + 1)
})

test('spent: a sign due is shown before the sleep', () => {
  const seen = poses(START, spent({ sign: { count: 1, shown: 0, lines: ['5h 100%', '1h'] } }), 200)

  expect(seen.indexOf('limit')).toBeGreaterThanOrEqual(0)
  expect(seen.indexOf('limit')).toBeLessThan(seen.indexOf('asleep'))
})

test('not spent any more: the pet is idle within 2 ticks, not asleep', () => {
  const asleep = run(START, spent(), 200)
  expect(asleep.pose).toBe('asleep')

  const awake = poses(asleep, props(), 2)
  expect(awake).not.toContain('asleep')
  expect(awake[1]).toBe('idle')
})

test('a click on the sleeping pet: grumpy, then asleep again while the limit is still spent', () => {
  const asleep = run(START, spent(), 200)
  const grumpy = step(asleep, spent(), true)

  expect(grumpy.pose).toBe('grumpy')
  const after = poses(grumpy, spent(), seconds(3) + 5)
  expect(after.at(-1)).toBe('asleep')
})

test('spent and away: the flag waits as before, then the pet sleeps once back', () => {
  const ended = spent({ ended: { count: 1, isGood: true } })
  const away = run(START, ended, 100, true)

  expect(away.pose).not.toBe('asleep')
  expect(run(away, ended, 200).pose).toBe('asleep')
})

// The pet, mounted beside the prompt on the desktop, and the limit's reset from the clock.
type Ui = {
  findAll: (query: object) => Promise<unknown[]>
  advance: (ms: number) => Promise<void>
  unmount: () => Promise<void>
}
const BESIDE = {
  plugin: 'hivemind',
  surface: 'desktop',
  component: 'BesidePrompt',
  props: { maxColumns: 10, floatRows: 10, floatColumns: 80, view: {}, isWorking: false },
} as never
const usage = (percentUsed: number, resetsAt = NOW + 60 * MIN) => ({
  value: { startedAt: 0, context: { window: 200000 }, rateLimits: [{ kind: 'five_hour', percentUsed, resetsAt: new Date(resetsAt).toISOString() }] },
})
// Whether the pet is told it is spent: the prop it is mounted with.
const isSpentOf = async (ui: Ui) => {
  const [client] = (await ui.findAll({ type: 'Client' })) as { props: { props: { isSpent?: boolean } } }[]
  return client?.props.props.isSpent === true
}

test('the main reply stops with rate_limit at 100 percent: the pet is told it is spent', async ($, on) => {
  mock.clock(on, { now: NOW })
  on('classic.StopFailure', () => ({ value: undefined }) as never) // the stop itself is answered as the engine would
  on('session.usage', () => usage(100) as never)
  const ui = (await $.ui.mount(BESIDE)) as unknown as Ui
  expect(await isSpentOf(ui)).toBe(false)

  await $.classic.StopFailure({ error: 'rate_limit' } as never)
  await ui.advance(125)
  expect(await isSpentOf(ui)).toBe(true)
  await ui.unmount()
})

test('a subagent stop, another error, or a limit at 40 percent: the pet is not spent', async ($, on) => {
  mock.clock(on, { now: NOW })
  on('classic.StopFailure', () => ({ value: undefined }) as never)
  let percent = 40
  on('session.usage', () => usage(percent) as never)
  const ui = (await $.ui.mount(BESIDE)) as unknown as Ui
  await $.classic.StopFailure({ error: 'rate_limit' } as never)
  await ui.advance(125)
  expect(await isSpentOf(ui)).toBe(false)

  percent = 100
  await $.classic.StopFailure({ error: 'rate_limit', agent_id: 'a1' } as never)
  await $.classic.StopFailure({ error: 'server_error' } as never)
  await ui.advance(125)
  expect(await isSpentOf(ui)).toBe(false)
  await ui.unmount()
})

test('the reset passes: the pet is no longer spent', async ($, on) => {
  const clock = mock.clock(on, { now: NOW })
  on('classic.StopFailure', () => ({ value: undefined }) as never) // the stop itself is answered as the engine would
  on('session.usage', () => usage(100) as never)
  const ui = (await $.ui.mount(BESIDE)) as unknown as Ui
  await $.classic.StopFailure({ error: 'rate_limit' } as never)
  await ui.advance(125)
  expect(await isSpentOf(ui)).toBe(true)

  await clock.advance(61 * MIN)
  await ui.advance(125)
  expect(await isSpentOf(ui)).toBe(false)
  await ui.unmount()
})

test('the next main turn: the pet is no longer spent', async ($, on) => {
  mock.clock(on, { now: NOW })
  on('turn.start', () => ({ turnId: 't' }) as never)
  on('classic.StopFailure', () => ({ value: undefined }) as never) // the stop itself is answered as the engine would
  on('session.usage', () => usage(100) as never)
  const ui = (await $.ui.mount(BESIDE)) as unknown as Ui
  await $.classic.StopFailure({ error: 'rate_limit' } as never)
  await ui.advance(125)
  expect(await isSpentOf(ui)).toBe(true)

  await $.turn.start({ text: 'go', turnId: 't' } as never)
  await ui.advance(125)
  expect(await isSpentOf(ui)).toBe(false)
  await ui.unmount()
})

test('session.usage throws: nothing breaks, and the answer of the next hook is returned', async ($, on) => {
  mock.clock(on, { now: NOW })
  on('session.usage', () => {
    throw new Error('no usage')
  })
  const answer = { stopReason: 'from the next hook' }
  on('classic.StopFailure', () => answer as never)

  expect(await $.classic.StopFailure({ error: 'rate_limit' } as never)).toEqual(answer as never)
})
