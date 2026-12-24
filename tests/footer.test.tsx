import { expect, mock, test } from 'claude-code/testing'
import type { On } from 'claude-code'

// The turn footer counts the main turn's tools, whatever the helpers do meanwhile.
const SITE = { plugin: 'hivemind', viewport: { columns: 100, rows: 30 }, surface: 'desktop' }
const start = { surface: 'desktop', isInteractive: true, cwd: '/work' } as const

function computer(on: On) {
  const clock = mock.clock(on, { now: 10_000 })
  const store = new Map<string, unknown>()
  on('session.cwd', () => ({ value: '/work' }))
  on('session.start', () => ({ cwd: '/work' }))
  on('env.get', () => ({ value: undefined }))
  on('config.list', () => ({ value: [] }) as never)
  on('store.get', (_$, e) => ({ value: store.get(e.key) }) as never)
  on('store.set', (_$, e) => (store.set(e.key, e.value), { value: undefined }))
  on('ui.log', () => ({ value: undefined }))
  on('ui.toast', () => ({ value: undefined }))
  on('ui.status', () => ({ value: undefined }))
  on('ui.open', () => ({ value: { isPlaced: true as const } }))
  on('command.register', (_$, e) => ({ value: { command: e.name } }))
  on('tool.register', () => ({ value: { tool: 'mcp__hivemind__design' } }))
  on('session.usage', () => ({ value: { startedAt: 0, context: { window: 200000 }, rateLimits: [] } }))
  on('process.run', () => ({ value: { exitCode: 0, stdout: 'Dark\n', stderr: '' } }) as never)
  on('theme.set', () => ({ value: { isDrawn: true, requestId: 'theme' } }) as never)
  on('ui.render', () => ({ type: 'Text', props: {}, children: ['stock row'] }))

  return clock
}

test('an agent starting its turn leaves the main turn’s footer counts', async ($, on) => {
  const clock = computer(on)
  on('turn.start', () => ({ turnId: 't' }) as never)
  on('tool.call', () => ({ result: 'ok' }) as never)
  on('turn.complete', () => ({ text: '' }) as never)
  const started = $.session.start(start)
  await clock.advance(1000)
  await started

  await $.turn.start({ text: 'go', turnId: 't1' } as never)
  await $.tool.call({ tool: 'Bash', command: 'ls' } as never)
  await $.turn.start({ text: 'helper', turnId: 't2', agentId: 'a1' } as never)
  await $.turn.complete({ reason: 'answer', text: '', turnId: 't1', durationMs: 41_000 } as never)

  const footer = await $.ui.render({ ...SITE, component: 'TurnDuration', requestId: 'd', props: { word: 'Done', durationMs: 41_000 } } as never)
  expect(JSON.stringify(footer)).toContain('1 tool')
})
