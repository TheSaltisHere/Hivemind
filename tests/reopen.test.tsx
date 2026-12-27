import { expect, mock, test } from 'claude-code/testing'

const BAR = { plugin: 'hivemind', surface: 'desktop', component: 'SessionMode', requestId: 'mode', props: { modes: [] } } as never
const MENU = { plugin: 'hivemind', surface: 'desktop', component: 'ContextMenu', requestId: 'menu', props: {} } as never
type Ui = {
  find: (q: object) => Promise<unknown>
  findAll: (q: object) => Promise<unknown[]>
  press: (q: object) => Promise<void>
  unmount: () => Promise<void>
}

test('the bottom bar has a button that opens the dashboard, whether it was closed, never shown or is open', async ($, on) => {
  mock.clock(on, { now: 10_000 })
  const opened: string[] = []
  // The app takes the pane but does not show it, as when its side panel is hidden.
  on('ui.open', (_$, e) => (opened.push(e.id), { value: { isPlaced: false as const, reason: 'hidden' } }))
  on('ui.close', () => ({ value: undefined }))
  on('ui.toast', () => ({ value: undefined }))
  on('ui.render', () => ({ type: 'Text', props: {}, children: ['focus'] }))
  const ui = (await $.ui.mount(BAR)) as unknown as Ui
  const button = async () => JSON.stringify(await ui.find({ key: 'reopen' }))

  expect(await button()).toContain('Hivemind ▸')
  // The app's own mode labels stay beside it.
  expect(JSON.stringify(await ui.findAll({ type: 'Text' }))).toContain('focus')

  await ui.press({ key: 'reopen' })
  expect(opened).toEqual(['flightdeck'])
  expect(await button()).toContain('Hivemind ▸')

  await $.command.run({ command: 'hivemind', args: 'close' } as never)
  expect(await button()).toContain('Hivemind ▸')
  await ui.unmount()
})

test('the right-click menu opens it too', async ($, on) => {
  mock.clock(on, { now: 10_000 })
  const opened: string[] = []
  on('ui.open', (_$, e) => (opened.push(e.id), { value: { isPlaced: true as const } }))
  const ui = (await $.ui.mount(MENU)) as unknown as Ui
  await ui.press({ key: 'hivemind' })
  expect(opened).toEqual(['flightdeck'])
  await ui.unmount()
})
