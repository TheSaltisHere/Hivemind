import { expect, test } from 'claude-code/testing'
import { GREEN, GREY, RED } from '../parts/pet/hooks/pixels'

const SITE = { maxColumns: 10, floatRows: 10, floatColumns: 80, view: {} }
const beside = (isWorking: boolean) =>
  ({ plugin: 'hivemind', surface: 'desktop', component: 'BesidePrompt', props: { ...SITE, isWorking } }) as never

const FAIL = { isError: true, result: 'Exit code 1' } // a test run that failed
const PASS = { result: { stdout: '12 passed, 0 failed', stderr: '' } } // a test run that passed
const REFUSED = "The user doesn't want to proceed with this tool use. The tool use was rejected"
const CUT = '[Request interrupted by user for tool use]'
const cut = (text: string) => ({ isError: true, result: text, text }) // a run the person stopped or refused

type Box = { left: number; top: number | null; width: number | null; height: number | null; backgroundColor: string }
type Ui = { findAll: (query: object) => Promise<unknown[]>; advance: (ms: number) => Promise<void>; setWindowFocused: (isFocused: boolean) => Promise<void>; unmount: () => Promise<void> }
const drawn = async (ui: Ui) => JSON.stringify(await ui.findAll({ type: 'Box', in: 'pet' }))

// Every box drawn on the stage with a color; a box is listed in its parent too.
const boxesOf = (found: unknown): Box[] => {
  const out: Box[] = []
  const walk = (node: unknown): void => {
    if (typeof node !== 'object' || node === null) {
      return
    }

    const { left, top, width, height, backgroundColor } = node as Record<string, unknown>

    if (typeof left === 'number' && typeof backgroundColor === 'string') {
      out.push({
        left,
        top: typeof top === 'number' ? top : null,
        width: typeof width === 'number' ? width : null,
        height: typeof height === 'number' ? height : null,
        backgroundColor,
      })
    }

    Object.values(node).forEach(walk)
  }

  walk(found)

  return out
}

// The red flag is its red cloth on the top of the grey pole, right beside it; no other red thing is drawn that way.
const isFlagUp = async (ui: Ui) => {
  const stage = boxesOf(await ui.findAll({ type: 'Box', in: 'pet' }))

  return stage.some(cloth => cloth.backgroundColor === RED && stage.some(pole => pole.backgroundColor === GREY
    && (pole.height ?? 0) >= 3 && Math.abs(cloth.left - (pole.left + (pole.width ?? 0))) < 0.1 && Math.abs(cloth.top! - pole.top!) < 0.1))
}

// The window is away, so the pet holds the flag up until it is lowered, not for a few seconds.
const away = async ($: { ui: { mount: (props: never) => Promise<unknown> } }) => {
  const ui = (await $.ui.mount(beside(true))) as unknown as Ui
  await ui.setWindowFocused(false)
  return ui
}

const hasColor = async (ui: Ui, color: string) => boxesOf(await ui.findAll({ type: 'Box', in: 'pet' })).some(box => box.left >= 43 && box.backgroundColor === color)

// Advances a quarter second at a time until the flag is up or down as asked, and says whether it got there.
const untilFlag = async (ui: Ui, isUp: boolean, within: number) => {
  for (let waited = 0; waited < within; waited += 250) {
    if ((await isFlagUp(ui)) === isUp) {
      return true
    }

    await ui.advance(250)
  }

  return (await isFlagUp(ui)) === isUp
}

test('three failed test runs in a row raise the red flag, and a fourth leaves it up', async ($, on) => {
  on('clock.now', () => ({ value: 1 }) as never) // the dashboard asks for it once a call has failed
  on('ui.log', () => ({ value: undefined }) as never)
  on('tool.call', () => FAIL as never)
  const ui = await away($)

  for (let i = 0; i < 3; i += 1) {
    await $.tool.call({ tool: 'Bash', command: 'npm test' } as never)
  }
  expect(await untilFlag(ui, true, 3000)).toBe(true)

  await $.tool.call({ tool: 'Bash', command: 'npm test' } as never)
  await ui.advance(100)
  expect(await isFlagUp(ui)).toBe(true)
  await ui.unmount()
})

test('the red flag goes up once a turn: when you have seen it, a fourth failure does not raise it again', async ($, on) => {
  on('clock.now', () => ({ value: 1 }) as never) // the dashboard asks for it once a call has failed
  on('ui.log', () => ({ value: undefined }) as never)
  on('tool.call', () => FAIL as never)
  const ui = (await $.ui.mount(beside(true))) as unknown as Ui

  for (let i = 0; i < 3; i += 1) {
    await $.tool.call({ tool: 'Bash', command: 'npm test' } as never)
  }
  expect(await untilFlag(ui, true, 3000)).toBe(true)
  expect(await untilFlag(ui, false, 9000)).toBe(true)

  await $.tool.call({ tool: 'Bash', command: 'npm test' } as never)
  expect(await untilFlag(ui, true, 3000)).toBe(false)
  await ui.unmount()
})

test('two failed test runs do not raise the red flag', async ($, on) => {
  on('clock.now', () => ({ value: 1 }) as never) // the dashboard asks for it once a call has failed
  on('ui.log', () => ({ value: undefined }) as never)
  on('tool.call', () => FAIL as never)
  const ui = await away($)

  for (let i = 0; i < 2; i += 1) {
    await $.tool.call({ tool: 'Bash', command: 'npm test' } as never)
  }
  await ui.advance(3000)
  expect(await isFlagUp(ui)).toBe(false)
  await ui.unmount()
})

test('two failed runs, a pass, then two more do not raise it: the pass starts the count again', async ($, on) => {
  on('clock.now', () => ({ value: 1 }) as never) // the dashboard asks for it once a call has failed
  on('ui.log', () => ({ value: undefined }) as never)
  let answer: object = FAIL
  on('tool.call', () => answer as never)
  const ui = await away($)

  for (let i = 0; i < 2; i += 1) {
    await $.tool.call({ tool: 'Bash', command: 'npm test' } as never)
  }
  answer = PASS
  await $.tool.call({ tool: 'Bash', command: 'npm test' } as never)
  answer = FAIL
  for (let i = 0; i < 2; i += 1) {
    await $.tool.call({ tool: 'Bash', command: 'npm test' } as never)
  }
  await ui.advance(3000)
  expect(await isFlagUp(ui)).toBe(false)
  await ui.unmount()
})

test('an edit between the failures does not reset the count', async ($, on) => {
  on('clock.now', () => ({ value: 1 }) as never) // the dashboard asks for it once a call has failed
  on('ui.log', () => ({ value: undefined }) as never)
  on('tool.call', (_$, e) => (e.tool === 'Bash' ? FAIL : { result: 'ok' }) as never)
  const ui = await away($)

  await $.tool.call({ tool: 'Bash', command: 'npm test' } as never)
  await $.tool.call({ tool: 'Edit', file_path: '/a', old_string: 'a', new_string: 'b' } as never)
  await $.tool.call({ tool: 'Bash', command: 'npm test' } as never)
  await $.tool.call({ tool: 'Edit', file_path: '/a', old_string: 'b', new_string: 'c' } as never)
  await $.tool.call({ tool: 'Bash', command: 'npm test' } as never)
  expect(await untilFlag(ui, true, 3000)).toBe(true)
  await ui.unmount()
})

test('a pass after the red flag is up takes it down', async ($, on) => {
  on('turn.complete', () => ({ text: '' }) as never)
  on('clock.now', () => ({ value: 1 }) as never) // the dashboard asks for it once a call has failed
  on('ui.log', () => ({ value: undefined }) as never)
  let answer: object = FAIL
  on('tool.call', () => answer as never)
  const ui = await away($)

  for (let i = 0; i < 3; i += 1) {
    await $.tool.call({ tool: 'Bash', command: 'npm test' } as never)
  }
  expect(await untilFlag(ui, true, 3000)).toBe(true)

  answer = PASS
  await $.tool.call({ tool: 'Bash', command: 'npm test' } as never)
  // The pass is shown as a trophy first, so the flag is looked for only after that scene is over.
  await ui.advance(10000)
  expect(await isFlagUp(ui)).toBe(false)

  // Not working any more, a turn that then ends well shows the green flag: the red one is not still held behind it.
  await ui.unmount()
  const idle = (await $.ui.mount(beside(false))) as unknown as Ui
  await idle.setWindowFocused(false)
  await $.turn.complete({ reason: 'answer', text: '', turnId: 't1' } as never)
  let isGreen = false
  let isRed = false
  for (let waited = 0; waited < 20000 && !isGreen; waited += 250) {
    await idle.advance(250)
    isGreen = await hasColor(idle, GREEN)
    isRed = isRed || (await isFlagUp(idle))
  }
  expect(isRed).toBe(false)
  expect(isGreen).toBe(true)
  await idle.unmount()
})

test('a new turn starts the count again and takes the flag down, so three more failures raise it again', async ($, on) => {
  on('clock.now', () => ({ value: 1 }) as never) // the dashboard asks for it once a call has failed
  on('ui.log', () => ({ value: undefined }) as never)
  on('turn.start', () => ({ turnId: 't' }) as never)
  on('tool.call', () => FAIL as never)
  const ui = await away($)

  for (let i = 0; i < 3; i += 1) {
    await $.tool.call({ tool: 'Bash', command: 'npm test' } as never)
  }
  expect(await untilFlag(ui, true, 3000)).toBe(true)

  await $.turn.start({ text: 'again', turnId: 't2' } as never)
  expect(await untilFlag(ui, false, 6000)).toBe(true)

  for (let i = 0; i < 2; i += 1) {
    await $.tool.call({ tool: 'Bash', command: 'npm test' } as never)
  }
  await ui.advance(3000)
  expect(await isFlagUp(ui)).toBe(false)
  await $.tool.call({ tool: 'Bash', command: 'npm test' } as never)
  expect(await untilFlag(ui, true, 3000)).toBe(true)
  await ui.unmount()
})

test('a turn nobody typed keeps the count: three failures, that turn, three more keep the flag up', async ($, on) => {
  on('clock.now', () => ({ value: 1 }) as never) // the dashboard asks for it once a call has failed
  on('ui.log', () => ({ value: undefined }) as never)
  on('turn.start', () => ({ turnId: 't' }) as never)
  on('tool.call', () => FAIL as never)
  const ui = await away($)

  for (let i = 0; i < 2; i += 1) {
    await $.tool.call({ tool: 'Bash', command: 'npm test' } as never)
  }
  await $.turn.start({ text: '', turnId: 't2' } as never)
  await $.tool.call({ tool: 'Bash', command: 'npm test' } as never)
  expect(await untilFlag(ui, true, 3000)).toBe(true)

  await $.turn.start({ text: '', turnId: 't3' } as never)
  await ui.advance(6000)
  expect(await isFlagUp(ui)).toBe(true)
  await ui.unmount()
})

test('runs the person stopped or refused never raise the red flag, however many', async ($, on) => {
  on('clock.now', () => ({ value: 1 }) as never) // the dashboard asks for it once a call has failed
  on('ui.log', () => ({ value: undefined }) as never)
  let answer: object = cut(REFUSED)
  on('tool.call', () => answer as never)
  const ui = await away($)

  for (let i = 0; i < 3; i += 1) {
    await $.tool.call({ tool: 'Bash', command: 'npm test' } as never)
  }
  answer = cut(CUT)
  for (let i = 0; i < 3; i += 1) {
    await $.tool.call({ tool: 'Bash', command: 'npm test' } as never)
  }
  await ui.advance(3000)
  expect(await isFlagUp(ui)).toBe(false)
  await ui.unmount()
})

test('a failed call still returns its own result unchanged', async ($, on) => {
  on('clock.now', () => ({ value: 1 }) as never) // the dashboard asks for it once a call has failed
  on('ui.log', () => ({ value: undefined }) as never)
  on('tool.call', () => FAIL as never)
  const ui = await away($)

  let last: unknown
  for (let i = 0; i < 3; i += 1) {
    last = await $.tool.call({ tool: 'Bash', command: 'npm test' } as never)
  }
  expect(last).toEqual(FAIL)
  await ui.unmount()
})

test('nothing calls ui.notify, however many failures', async ($, on) => {
  on('clock.now', () => ({ value: 1 }) as never) // the dashboard asks for it once a call has failed
  on('ui.log', () => ({ value: undefined }) as never)
  let calls = 0
  on('ui.notify', (_$, e, next) => {
    calls += 1
    return next(e)
  })
  on('tool.call', () => FAIL as never)
  const ui = await away($)

  for (let i = 0; i < 6; i += 1) {
    await $.tool.call({ tool: 'Bash', command: 'npm test' } as never)
  }
  expect(await untilFlag(ui, true, 3000)).toBe(true)
  expect(calls).toBe(0)
  await ui.unmount()
})

test('a run the person stopped is no failure: a pass after one failure and one stopped run is no comeback', async ($, on) => {
  on('clock.now', () => ({ value: 1 }) as never)
  on('ui.log', () => ({ value: undefined }) as never)
  const runs = [cut(CUT), FAIL, PASS]
  on('tool.call', () => runs.shift() as never)

  for (let i = 0; i < 3; i += 1) {
    await $.tool.call({ tool: 'Bash', command: 'npm test' } as never)
  }
  expect(JSON.stringify(await $.ui.render(beside(false)))).toContain('"isComeback":false')
})

test('two failed runs and a pass are a comeback, whatever stopped run came before them', async ($, on) => {
  on('clock.now', () => ({ value: 1 }) as never)
  on('ui.log', () => ({ value: undefined }) as never)
  const runs = [cut(CUT), FAIL, FAIL, PASS]
  on('tool.call', () => runs.shift() as never)

  for (let i = 0; i < 4; i += 1) {
    await $.tool.call({ tool: 'Bash', command: 'npm test' } as never)
  }
  expect(JSON.stringify(await $.ui.render(beside(false)))).toContain('"isComeback":true')
})
