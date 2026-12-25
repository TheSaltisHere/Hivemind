// The running-agent clock (drawn on the frame clock, one timer per clock) and the architect's advice
// as the Pane and the log show it: a SubagentHandback call, a turn that opens with the report, and a masked key.
import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import Elapsed from '../parts/flightdeck/hooks/elapsed'

// A surface whose Text keeps its colour, with state and one interval that the test can fire by hand.
function clockSurface() {
  let state: { ref: unknown } | undefined
  const ticks: Array<() => void> = []
  const intervals: number[] = []
  const surface = {
    columns: 40,
    elements: {
      Text: (p: { color?: string; children?: unknown }) => ({ type: 'Text', color: p.color, text: [p.children].flat().join('') }),
    },
    get state() {
      return state
    },
    setState: (s: { ref: unknown }) => {
      state = s
    },
    every: (ms: number, fn: () => void) => {
      intervals.push(ms)
      ticks.push(fn)
    },
  }
  const tick = () => ticks.forEach(fn => fn())
  return { surface, intervals, tick }
}

type Clock = { since: number; now: number; endAt: number | null; color: string }
const draw = (surface: unknown, props: Clock) => JSON.stringify(Elapsed(props as never, surface as never))

test('the clock draws the time since its start, in minutes and seconds, in its colour', () => {
  const { surface } = clockSurface()

  expect(draw(surface, { since: 1000, now: 66000, endAt: null, color: '#x' }).includes('"color":"#x","text":"1:05"')).toBe(true)
})

test('the clock ticks every second on one timer, however often it is drawn', () => {
  const { surface, intervals, tick } = clockSurface()
  const props = { since: 1000, now: 66000, endAt: null, color: '#x' }
  draw(surface, props)
  draw(surface, props)
  draw(surface, props)
  expect(intervals).toEqual([1000])
  tick()
  tick()

  expect(draw(surface, props).includes('"text":"1:07"')).toBe(true)
  expect(draw(surface, { ...props, now: 70000 }).includes('"text":"1:09"')).toBe(true)
})

test('a fixed end time draws the length of the run and the ticks do not change it', () => {
  const { surface, tick } = clockSurface()
  const props = { since: 1000, now: 66000, endAt: 31000, color: '#x' }
  draw(surface, props)
  tick()
  tick()

  expect(draw(surface, props).includes('"text":"0:30"')).toBe(true)
})

test('a running clock that gets an end time stops at that length', () => {
  const { surface, tick } = clockSurface()
  draw(surface, { since: 1000, now: 66000, endAt: null, color: '#x' })
  tick()
  const drawn = draw(surface, { since: 1000, now: 71000, endAt: 71000, color: '#x' })
  tick()
  tick()

  expect(drawn.includes('"text":"1:10"')).toBe(true)
  expect(draw(surface, { since: 1000, now: 71000, endAt: 71000, color: '#x' }).includes('"text":"1:10"')).toBe(true)
})

test('an hour and five minutes draws as 1h05', () => {
  const { surface } = clockSurface()

  expect(draw(surface, { since: 0, now: 3900000, endAt: null, color: '#x' }).includes('"text":"1h05"')).toBe(true)
})

// The architect's advice, drawn in the Pane as in advice.test.tsx.
function computer(on: On) {
  const clock = mock.clock(on, { now: 10_000 })
  on('session.cwd', () => ({ value: '/work' }))
  on('session.start', () => ({ cwd: '/work' }))
  on('env.get', () => ({ value: undefined }))
  on('config.list', () => ({ value: [] }))
  on('store.get', () => ({ value: undefined }) as never)
  on('store.set', () => ({ value: undefined }) as never)
  on('ui.log', () => ({ value: undefined }))
  on('ui.toast', () => ({ value: undefined }))
  on('ui.status', () => ({ value: undefined }))
  on('ui.open', () => ({ value: { isPlaced: true as const } }))
  on('command.register', (_$, e) => ({ value: { command: e.name } }))
  on('tool.register', () => ({ value: { tool: 'mcp__hivemind__design' } }))
  on('session.usage', () => ({ value: { startedAt: 0, context: { window: 200000 }, rateLimits: [] } }))
  on('turn.complete', () => ({ text: '' }))
  on('tool.call', () => ({ result: 'ok' }) as never)
  on('turn.start', () => ({ turnId: 't2' }) as never)
  on('agent.spawn', (_$, e) => ({ agentId: `id-${String(e.description)}`, model: 'claude-haiku-5-5' }) as never)
  on('ui.render', () => ({ type: 'Text', props: {}, children: ['stock row'] }))
  return { clock }
}

async function started($: Engine, on: On) {
  const { clock } = computer(on)
  const session = $.session.start({ surface: 'desktop', isInteractive: true, cwd: '/work' })
  await clock.advance(1000)
  await session
}

async function pane($: Engine) {
  return JSON.stringify(await $.ui.render({ plugin: 'hivemind', viewport: { columns: 100, rows: 30 }, surface: 'desktop', component: 'Pane', requestId: 'flightdeck', props: { bodyColumns: 100, bodyRows: 40, placement: 'dock' } } as never))
}

test('advice handed back by a background architect shows in the Pane and the log', async ($: Engine, on) => {
  await started($, on)
  await $.agent.spawn({ subagentType: 'architect', name: 'advisor', description: 'review' } as never)
  await $.tool.call({ tool: 'SubagentHandback', agentId: 'id-review', message: '## **Use** a queue here\nmore' } as never)

  const drawn = await pane($)
  expect(drawn.includes('"» ","Use a queue here"')).toBe(true)
  expect(drawn.includes('advice: Use a queue here')).toBe(true)
})

test('a handback from an agent that is no architect is not shown as advice', async ($: Engine, on) => {
  await started($, on)
  await $.agent.spawn({ subagentType: 'Explore', name: 'looker', description: 'look' } as never)
  await $.tool.call({ tool: 'SubagentHandback', agentId: 'id-look', message: '## **Use** a queue here\nmore' } as never)

  expect((await pane($)).includes('advice: ')).toBe(false)
})

test('advice that opens a turn as an agent message is shown as advice', async ($: Engine, on) => {
  await started($, on)
  await $.agent.spawn({ subagentType: 'architect', name: 'advisor', description: 'review' } as never)
  await $.turn.start({ turnId: 't2', text: '<agent-message from="id-review">\nThe report follows:\n**Keep** it small\n</agent-message>' } as never)

  expect((await pane($)).includes('advice: Keep it small')).toBe(true)
})

test('a key in the advice is masked in the Pane', async ($: Engine, on) => {
  await started($, on)
  await $.agent.spawn({ subagentType: 'architect', name: 'advisor', description: 'review' } as never)
  await $.tool.call({ tool: 'SubagentHandback', agentId: 'id-review', message: `Use sk-ant-api03-${'a'.repeat(40)}` } as never)

  const drawn = await pane($)
  expect(drawn.includes('advice: Use •••')).toBe(true)
  expect(drawn.includes('a'.repeat(40))).toBe(false)
})
