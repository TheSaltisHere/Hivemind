import { expect, test } from 'claude-code/testing'

const SITE = { maxColumns: 10, floatRows: 10, floatColumns: 80, view: {} }
const beside = (isWorking: boolean) =>
  ({ plugin: 'hivemind', surface: 'desktop', component: 'BesidePrompt', props: { ...SITE, isWorking } }) as never

const SIGN = '#1f6feb' // the question's bubble
const FAIL = { isError: true, result: 'Exit code 1' } // a test run that failed
const PASS = { result: { stdout: '12 passed, 0 failed', stderr: '' } } // a test run that passed
const STUCK_TEXT = 'The tests failed 3 times in a row.'
const REFUSED = "The user doesn't want to proceed with this tool use. The tool use was rejected"
const CUT = '[Request interrupted by user for tool use]'
const cut = (text: string) => ({ isError: true, result: text, text }) // a run the person stopped or refused

type Ui = { findAll: (query: object) => Promise<unknown[]>; advance: (ms: number) => Promise<void>; unmount: () => Promise<void> }
const drawn = async (ui: Ui) => JSON.stringify(await ui.findAll({ type: 'Box', in: 'pet' }))

test('a question the session waits on shows the pet asking; once it is busy again the sign goes', async ($, on) => {
  on('session.state', (_$, e) => ({ status: e.status }) as never)
  const ui = (await $.ui.mount(beside(false))) as unknown as Ui
  await ui.advance(5000)
  expect((await drawn(ui)).includes(SIGN)).toBe(false)

  await $.session.state({ status: 'waiting', waitingFor: 'permission prompt' } as never)
  for (let i = 0; i < 50 && !(await drawn(ui)).includes(SIGN); i += 1) {
    await ui.advance(125)
  }
  expect((await drawn(ui)).includes(SIGN)).toBe(true)

  await $.session.state({ status: 'busy' } as never)
  await ui.advance(3000)
  expect((await drawn(ui)).includes(SIGN)).toBe(false)
  await ui.unmount()
})

test('three failed test runs in a row send one notice, and a fourth sends none', async ($, on) => {
  on('clock.now', () => ({ value: 1 }) as never) // the dashboard asks for it once a call has failed
  on('ui.log', () => ({ value: undefined }) as never)
  const sent: string[] = []
  on('tool.call', () => FAIL as never)
  on('ui.notify', (_$, e, next) => {
    sent.push(e.text)
    return next(e)
  })
  const ui = (await $.ui.mount(beside(true))) as unknown as Ui

  for (let i = 0; i < 3; i += 1) {
    await $.tool.call({ tool: 'Bash', command: 'npm test' } as never)
  }
  await ui.advance(100)
  expect(sent).toEqual([STUCK_TEXT])

  await $.tool.call({ tool: 'Bash', command: 'npm test' } as never)
  await ui.advance(100)
  expect(sent.length).toBe(1)
  await ui.unmount()
})

test('two failed runs, a pass, then two more send nothing: the pass starts the count again', async ($, on) => {
  on('clock.now', () => ({ value: 1 }) as never) // the dashboard asks for it once a call has failed
  on('ui.log', () => ({ value: undefined }) as never)
  const sent: string[] = []
  let answer: object = FAIL
  on('tool.call', () => answer as never)
  on('ui.notify', (_$, e, next) => {
    sent.push(e.text)
    return next(e)
  })
  const ui = (await $.ui.mount(beside(true))) as unknown as Ui

  for (let i = 0; i < 2; i += 1) {
    await $.tool.call({ tool: 'Bash', command: 'npm test' } as never)
  }
  answer = PASS
  await $.tool.call({ tool: 'Bash', command: 'npm test' } as never)
  answer = FAIL
  for (let i = 0; i < 2; i += 1) {
    await $.tool.call({ tool: 'Bash', command: 'npm test' } as never)
  }
  await ui.advance(100)
  expect(sent).toEqual([])
  await ui.unmount()
})

test('an edit between the failures does not reset the count', async ($, on) => {
  on('clock.now', () => ({ value: 1 }) as never) // the dashboard asks for it once a call has failed
  on('ui.log', () => ({ value: undefined }) as never)
  const sent: string[] = []
  on('tool.call', (_$, e) => (e.tool === 'Bash' ? FAIL : { result: 'ok' }) as never)
  on('ui.notify', (_$, e, next) => {
    sent.push(e.text)
    return next(e)
  })
  const ui = (await $.ui.mount(beside(true))) as unknown as Ui

  await $.tool.call({ tool: 'Bash', command: 'npm test' } as never)
  await $.tool.call({ tool: 'Edit', file_path: '/a', old_string: 'a', new_string: 'b' } as never)
  await $.tool.call({ tool: 'Bash', command: 'npm test' } as never)
  await $.tool.call({ tool: 'Edit', file_path: '/a', old_string: 'b', new_string: 'c' } as never)
  await $.tool.call({ tool: 'Bash', command: 'npm test' } as never)
  await ui.advance(100)
  expect(sent).toEqual([STUCK_TEXT])
  await ui.unmount()
})

test('a pass after the notice takes the notice back', async ($, on) => {
  on('clock.now', () => ({ value: 1 }) as never) // the dashboard asks for it once a call has failed
  on('ui.log', () => ({ value: undefined }) as never)
  let answer: object = FAIL
  let cancelled = 0
  on('tool.call', () => answer as never)
  on('ui.notify', (_$, e, next) => next(e))
  on('ui.cancelNotify', (_$, e, next) => {
    cancelled += 1
    return next(e)
  })
  const ui = (await $.ui.mount(beside(true))) as unknown as Ui

  for (let i = 0; i < 3; i += 1) {
    await $.tool.call({ tool: 'Bash', command: 'npm test' } as never)
  }
  expect(cancelled).toBe(0)

  answer = PASS
  await $.tool.call({ tool: 'Bash', command: 'npm test' } as never)
  await ui.advance(100)
  expect(cancelled).toBe(1)
  await ui.unmount()
})

test('a new turn starts the count again, so three more failures send a second notice', async ($, on) => {
  on('clock.now', () => ({ value: 1 }) as never) // the dashboard asks for it once a call has failed
  on('ui.log', () => ({ value: undefined }) as never)
  const sent: string[] = []
  on('turn.start', () => ({ turnId: 't' }) as never)
  on('tool.call', () => FAIL as never)
  on('ui.notify', (_$, e, next) => {
    sent.push(e.text)
    return next(e)
  })
  const ui = (await $.ui.mount(beside(true))) as unknown as Ui

  for (let i = 0; i < 3; i += 1) {
    await $.tool.call({ tool: 'Bash', command: 'npm test' } as never)
  }
  await $.turn.start({ text: 'again', turnId: 't2' } as never)
  for (let i = 0; i < 3; i += 1) {
    await $.tool.call({ tool: 'Bash', command: 'npm test' } as never)
  }
  await ui.advance(100)
  expect(sent).toEqual([STUCK_TEXT, STUCK_TEXT])
  await ui.unmount()
})

test('with the stuck alert off, three failures send nothing', { options: { stuckAlert: false } }, async ($, on) => {
  on('clock.now', () => ({ value: 1 }) as never) // the dashboard asks for it once a call has failed
  on('ui.log', () => ({ value: undefined }) as never)
  const sent: string[] = []
  on('tool.call', () => FAIL as never)
  on('ui.notify', (_$, e, next) => {
    sent.push(e.text)
    return next(e)
  })
  const ui = (await $.ui.mount(beside(true))) as unknown as Ui

  for (let i = 0; i < 3; i += 1) {
    await $.tool.call({ tool: 'Bash', command: 'npm test' } as never)
  }
  await ui.advance(100)
  expect(sent).toEqual([])
  await ui.unmount()
})

test('the notice names the kind of run and never the command', async ($, on) => {
  on('clock.now', () => ({ value: 1 }) as never) // the dashboard asks for it once a call has failed
  on('ui.log', () => ({ value: undefined }) as never)
  const sent: string[] = []
  on('tool.call', () => FAIL as never)
  on('ui.notify', (_$, e, next) => {
    sent.push(e.text)
    return next(e)
  })
  const ui = (await $.ui.mount(beside(true))) as unknown as Ui

  for (let i = 0; i < 3; i += 1) {
    await $.tool.call({ tool: 'Bash', command: 'npm test -- --token=secret123' } as never)
  }
  await ui.advance(100)
  expect(sent).toEqual([STUCK_TEXT])
  expect(sent[0]).not.toContain('secret123')
  expect(sent[0]).not.toContain('npm')
  await ui.unmount()
})

test('a failed call still returns its own result unchanged', async ($, on) => {
  on('clock.now', () => ({ value: 1 }) as never) // the dashboard asks for it once a call has failed
  on('ui.log', () => ({ value: undefined }) as never)
  on('tool.call', () => FAIL as never)
  on('ui.notify', (_$, e, next) => next(e))
  const ui = (await $.ui.mount(beside(true))) as unknown as Ui

  let last: unknown
  for (let i = 0; i < 3; i += 1) {
    last = await $.tool.call({ tool: 'Bash', command: 'npm test' } as never)
  }
  expect(last).toEqual(FAIL)
  await ui.unmount()
})

test('runs the person stopped or refused send nothing, however many', async ($, on) => {
  on('clock.now', () => ({ value: 1 }) as never) // the dashboard asks for it once a call has failed
  on('ui.log', () => ({ value: undefined }) as never)
  const sent: string[] = []
  let answer: object = cut(REFUSED)
  on('tool.call', () => answer as never)
  on('ui.notify', (_$, e, next) => {
    sent.push(e.text)
    return next(e)
  })
  const ui = (await $.ui.mount(beside(true))) as unknown as Ui

  for (let i = 0; i < 3; i += 1) {
    await $.tool.call({ tool: 'Bash', command: 'npm test' } as never)
  }
  answer = cut(CUT)
  for (let i = 0; i < 3; i += 1) {
    await $.tool.call({ tool: 'Bash', command: 'npm test' } as never)
  }
  await ui.advance(100)
  expect(sent).toEqual([])
  await ui.unmount()
})

test('a turn nobody typed keeps the count: three failures, that turn, three more still send one notice', async ($, on) => {
  on('clock.now', () => ({ value: 1 }) as never) // the dashboard asks for it once a call has failed
  on('ui.log', () => ({ value: undefined }) as never)
  const sent: string[] = []
  let cancelled = 0
  on('turn.start', () => ({ turnId: 't' }) as never)
  on('tool.call', () => FAIL as never)
  on('ui.notify', (_$, e, next) => {
    sent.push(e.text)
    return next(e)
  })
  on('ui.cancelNotify', (_$, e, next) => {
    cancelled += 1
    return next(e)
  })
  const ui = (await $.ui.mount(beside(true))) as unknown as Ui

  for (let i = 0; i < 3; i += 1) {
    await $.tool.call({ tool: 'Bash', command: 'npm test' } as never)
  }
  await $.turn.start({ text: '', turnId: 't2' } as never)
  for (let i = 0; i < 3; i += 1) {
    await $.tool.call({ tool: 'Bash', command: 'npm test' } as never)
  }
  await ui.advance(100)
  expect(sent).toEqual([STUCK_TEXT])
  expect(cancelled).toBe(0)
  await ui.unmount()
})
