import type { On, RenderElement } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'

// The four parts in one session, with nothing saved: what a new or resumed session starts from.
const SITE = { plugin: 'hivemind', viewport: { columns: 100, rows: 30 }, surface: 'desktop' } as const
const STOCK: RenderElement = { type: 'Text', props: {}, children: ['stock row'] }

function session(on: On, theme: 'ok' | 'fails') {
  const clock = mock.clock(on, { now: 10_000 })
  const seen = { grounds: [] as unknown[], commands: [] as string[], opened: [] as string[], status: [] as unknown[], fetched: 0 }
  on('session.cwd', () => ({ value: '/work' }))
  on('session.start', () => ({ cwd: '/work' }))
  on('env.get', () => ({ value: undefined }))
  on('config.list', () => ({ value: [] }))
  on('store.get', () => ({ value: undefined }))
  on('store.set', () => ({ value: undefined }))
  on('ui.log', () => ({ value: undefined }))
  on('ui.toast', () => ({ value: undefined }))
  on('ui.status', (_$, e) => (seen.status.push(e.text), { value: undefined }))
  on('ui.open', (_$, e) => (seen.opened.push(e.id), { value: { isPlaced: true as const } }))
  on('http.fetch', () => {
    seen.fetched += 1
    throw new Error('nothing here goes online')
  })
  on('command.register', (_$, e) => (seen.commands.push(e.name), { value: { command: e.name } }))
  on('tool.register', () => ({ value: { tool: 'mcp__hivemind__design' } }))
  on('session.usage', () => ({ value: { startedAt: 0, context: { window: 200000, percent: 85, tokens: 170000 }, rateLimits: [] } }))
  on('theme.set', (_$, e) => {
    if (theme === 'fails') {
      throw new Error('no theme')
    }
    seen.grounds.push((e as { backdrop?: { color?: string } }).backdrop?.color)

    return { value: { isDrawn: true } } as never
  })
  on('turn.complete', () => ({ text: '' }))
  on('ui.render', () => STOCK)

  return { clock, seen }
}

const BAND = {
  ...SITE,
  component: 'AbovePrompt',
  requestId: 'band',
  props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 4, bodyColumns: 100, scroll: { offset: 0, bodyRows: 3 }, view: {} },
} as never
const PET = {
  ...SITE,
  component: 'BesidePrompt',
  requestId: 'pet',
  props: { maxColumns: 10, floatRows: 10, floatColumns: 80, view: {}, isWorking: false },
} as never
const ROW = {
  ...SITE,
  component: 'ToolUse',
  requestId: 'c1',
  props: { tool_use_id: 'c1', tool: 'Bash', input: { command: 'ls' }, isRunning: false, isErrored: false, isInterrupted: false },
} as never

for (const theme of ['ok', 'fails'] as const) {
  test(`all four parts start with nothing saved, the colors ${theme}`, async ($, on) => {
    const { clock, seen } = session(on, theme)
    const start = $.session.start({ surface: 'desktop', isInteractive: true, cwd: '/work' })
    await clock.advance(5000)
    await start

    expect(seen.grounds).toEqual(theme === 'ok' ? ['#0a0c10'] : [])
    expect([...seen.commands].sort()).toEqual(['hivemind', 'skin'])
    expect(seen.opened).toEqual(['flightdeck'])
    expect(seen.fetched).toBe(0)
    // Nothing of the dashboard's in the bar under the message box, although the session has usage to show.
    expect(seen.status.filter(text => /ctx|agents/.test(String(text)))).toEqual([])

    const row = await $.ui.mount(ROW)
    expect(JSON.stringify(await row.find({ key: 'disclose' }))).toContain('Show ▾')

    // The usage bar stays away although the session has usage to show.
    const band = await $.ui.mount(BAND)
    expect(await band.find({ key: 'compact' })).toBeUndefined()
    expect(await band.findAll({ type: 'Svg' })).toHaveLength(0)

    const pet = (await $.ui.mount(PET)) as unknown as { findAll: (q: object) => Promise<unknown[]>; advance: (ms: number) => Promise<void> }
    await $.turn.complete({ reason: 'error', text: '', answer: '', turnId: 't', durationMs: 1, isAborted: false } as never)
    await pet.advance(500)
    expect(JSON.stringify(await pet.findAll({ type: 'Box', in: 'pet' }))).toContain('#f85149')
  })
}
