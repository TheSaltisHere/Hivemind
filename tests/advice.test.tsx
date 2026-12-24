import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'

// An architect's answer shows as plain text: its markdown bold marks are taken off, as the other advice lines are.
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
  on('agent.spawn', (_$, e) => ({ agentId: `id-${String(e.description)}`, model: 'claude-haiku-5-5' }) as never)
  on('ui.render', () => ({ type: 'Text', props: {}, children: ['stock row'] }))
  return { clock }
}

test('an architect answer with bold marks shows without them', async ($: Engine, on) => {
  const { clock } = computer(on)
  const started = $.session.start({ surface: 'desktop', isInteractive: true, cwd: '/work' })
  await clock.advance(1000)
  await started

  await $.agent.spawn({ subagentType: 'architect', name: 'advisor', description: 'review' } as never)
  await $.turn.complete({ reason: 'answer', text: '', answer: '**Bold** first line', turnId: 't1', agentId: 'id-review', durationMs: 1, isAborted: false } as never)
  await clock.advance(1000)

  const drawn = JSON.stringify(await $.ui.render({ plugin: 'hivemind', viewport: { columns: 100, rows: 30 }, surface: 'desktop', component: 'Pane', requestId: 'flightdeck', props: { bodyColumns: 100, bodyRows: 40, placement: 'dock' } } as never))

  expect(drawn.includes('Bold first line')).toBe(true)
  expect(drawn.includes('**')).toBe(false)
})
