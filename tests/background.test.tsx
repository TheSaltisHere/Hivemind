import type { Helper, PetProps } from '../types'
import { backgroundWork } from '../parts/pet/hooks/work'
import { go, setOut } from '../parts/pet/hooks/moves'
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
const helper = (over: object = {}): Helper => ({ id: 'a1', work: 'reading', count: 1, isOver: false, ...over })
const run = (state: State, now: PetProps, ticks: number) =>
  Array.from({ length: ticks }).reduce<State>(last => step(last, now), state)
const poses = (state: State, now: PetProps, ticks: number) => {
  const seen: string[] = []
  let last = state
  for (let i = 0; i < ticks; i += 1) {
    last = step(last, now)
    seen.push(last.pose)
  }
  return seen
}
const shell = (command: string, description = '') => ({ id: 'b1', type: 'shell', status: 'running', description, command })

test('backgroundWork: nothing that is not a list of work, and no entry that is not a task, is work', () => {
  expect(backgroundWork(undefined)).toBeNull()
  expect(backgroundWork([])).toBeNull()
  expect(backgroundWork('x')).toBeNull()
  expect(() => backgroundWork([null, 'a', {}])).not.toThrow()
  expect(backgroundWork([null, 'a', {}])).toBeNull()
})

test('backgroundWork: a subagent is no work of the pet to act out', () => {
  expect(backgroundWork([{ id: 'a1', type: 'subagent', status: 'running', description: 'Search the code' }])).toBeNull()
})

test('backgroundWork: a shell command is acted out as the command is', () => {
  expect(backgroundWork([shell('npm test')])).toBe('testing')
})

test('backgroundWork: a wait is still a running command, not thinking', () => {
  const work = backgroundWork([shell('sleep 840; echo done', 'Wait while the next pieces render')])

  expect(work).not.toBe('thinking')
  expect(work).not.toBeNull()
})

test('backgroundWork: a monitor is running', () => {
  expect(backgroundWork([{ id: 'm1', type: 'monitor', status: 'running', description: 'Watch the log' }])).toBe('running')
})

test('backgroundWork: the last of the work still running wins, subagents aside', () => {
  expect(backgroundWork([shell('npm test'), shell('npm run build')])).toBe('building')
  expect(backgroundWork([shell('npm run build'), { id: 'a1', type: 'subagent', status: 'running', description: '' }])).toBe('building')
})

test('background: the pet acts it out for up to half an hour after the reply has ended', () => {
  const background = props({ background: 'building' })

  expect(poses(START, background, seconds(10)).at(-1)).toBe('building')
  expect(run(START, background, seconds(3 * 60)).pose).toBe('building')
  expect(run(START, background, seconds(29 * 60)).pose).toBe('building')
  expect(run(START, background, seconds(31 * 60)).pose).toBe('asleep')
})

test('background and spent: the pet sleeps, as the limit is used up', () => {
  expect(run(START, props({ background: 'building', isSpent: true }), 200).pose).toBe('asleep')
})

test('background and an agent at work: the pet directs the agent', () => {
  expect(run(START, props({ background: 'building', helpers: [helper()] }), 200).pose).toBe('delegating')
})

test('background: a click plays a trick, and then the pet is back at its work', () => {
  const background = props({ background: 'building' })
  const trick = step(run(START, background, 10), background, true)

  expect(['hop', 'love', 'backflip', 'magic', 'wave', 'dance']).toContain(trick.pose)
  expect(poses(trick, background, seconds(3) + 5).at(-1)).toBe('building')
})

test('background: the pet walks back to its corner first, wherever the reply ended', () => {
  let state = START
  let going = setOut(300)
  const live = (now: PetProps, ticks: number) => {
    for (let i = 0; i < ticks; i += 1) {
      state = step(state, now)
      going = go(going, { pose: state.pose, props: now, width: 300, beneath: [], isStill: false })
    }
  }

  live(props({ isWorking: true, doing: { count: 1, work: 'running', isOver: false } }), 150)
  expect(going.x).toBeLessThan(going.end)

  live(props({ ended: { count: 1, isGood: true }, doing: { count: 1, work: 'running', isOver: true }, background: 'running' }), seconds(2 * 60))
  expect(going.x).toBe(going.end)
  expect(state.pose).toBe('running')
})

test('no background: the pet is asleep after 3 minutes, as before', () => {
  expect(run(START, props(), seconds(3 * 60)).pose).toBe('asleep')
})

// The pet, mounted beside the prompt on the desktop, and the work still running after the reply.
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
// The background work the pet is told of: the prop it is mounted with.
const backgroundOf = async (ui: Ui) => {
  const [client] = (await ui.findAll({ type: 'Client' })) as { props: { props: { background?: string } } }[]
  return client?.props.props.background
}
const build = [shell('npm run build')]

test('the main reply ends with a command still running: the pet is told of the work', async ($, on) => {
  mock.clock(on, { now: NOW })
  on('classic.Stop', () => ({ value: undefined }) as never) // the stop itself is answered as the engine would
  const ui = (await $.ui.mount(BESIDE)) as unknown as Ui
  expect(await backgroundOf(ui)).toBeUndefined()

  await $.classic.Stop({ stop_hook_active: false, background_tasks: build } as never)
  await ui.advance(125)
  expect(await backgroundOf(ui)).toBe('building')
  await ui.unmount()
})

test('the main reply ends with no work still running: the pet is not told of any', async ($, on) => {
  mock.clock(on, { now: NOW })
  on('classic.Stop', () => ({ value: undefined }) as never)
  const ui = (await $.ui.mount(BESIDE)) as unknown as Ui
  await $.classic.Stop({ stop_hook_active: false, background_tasks: build } as never)
  await ui.advance(125)
  expect(await backgroundOf(ui)).toBe('building')

  await $.classic.Stop({ stop_hook_active: false, background_tasks: [] } as never)
  await ui.advance(125)
  expect(await backgroundOf(ui)).toBeUndefined()
  await ui.unmount()
})

test('an agent stops with work still running: nothing changes for the pet', async ($, on) => {
  mock.clock(on, { now: NOW })
  on('classic.Stop', () => ({ value: undefined }) as never)
  const ui = (await $.ui.mount(BESIDE)) as unknown as Ui
  await $.classic.Stop({ stop_hook_active: false, agent_id: 'a1', background_tasks: build } as never)
  await ui.advance(125)
  expect(await backgroundOf(ui)).toBeUndefined()
  await ui.unmount()
})

test('the stop passes on: the answer of the next hook is returned unchanged', async ($, on) => {
  mock.clock(on, { now: NOW })
  const answer = { stopReason: 'from the next hook' }
  on('classic.Stop', () => answer as never)

  expect(await $.classic.Stop({ stop_hook_active: false, background_tasks: build } as never)).toEqual(answer as never)
})

test('a session cleared: the pet is no longer told of the work', async ($, on) => {
  mock.clock(on, { now: NOW })
  on('classic.Stop', () => ({ value: undefined }) as never)
  on('session.end', () => ({ sessionId: 's' }) as never)
  const ui = (await $.ui.mount(BESIDE)) as unknown as Ui
  await $.classic.Stop({ stop_hook_active: false, background_tasks: build } as never)
  await ui.advance(125)
  expect(await backgroundOf(ui)).toBe('building')

  await $.session.end({ reason: 'clear' } as never)
  await ui.advance(125)
  expect(await backgroundOf(ui)).toBeUndefined()
  await ui.unmount()
})

test('the next reply is stopped halfway: work from before it is forgotten', async ($, on) => {
  mock.clock(on, { now: NOW })
  on('classic.Stop', () => ({ value: undefined }) as never)
  on('turn.start', () => ({ turnId: 't2' }) as never)
  on('turn.complete', () => ({ text: '' }) as never)
  on('agent.list', () => ({ value: [] }) as never)
  const ui = (await $.ui.mount(BESIDE)) as unknown as Ui
  await $.classic.Stop({ stop_hook_active: false, background_tasks: build } as never)
  await ui.advance(125)
  expect(await backgroundOf(ui)).toBe('building')

  await $.turn.start({ text: 'go', turnId: 't2' } as never)
  await $.turn.complete({ reason: 'aborted', text: '', turnId: 't2' } as never)
  await ui.advance(125)
  expect(await backgroundOf(ui)).toBeUndefined()
  await ui.unmount()
})
