import { draftOf } from '../parts/pet/hooks/work'
import { expect, test } from 'claude-code/testing'

const SITE = { maxColumns: 10, floatRows: 10, floatColumns: 80, view: {} }
const BESIDE = { plugin: 'hivemind', surface: 'desktop', component: 'BesidePrompt', props: { ...SITE, isWorking: true } } as never
type Ui = { findAll: (query: object) => Promise<unknown[]>; advance: (ms: number) => Promise<void>; unmount: () => Promise<void> }
const drawn = async (ui: Ui) => JSON.stringify(await ui.findAll({ type: 'Box', in: 'pet' }))
const BEANIE = '#2b313b'
const BOOK = '#1158c7'

const json = (call: object) => JSON.stringify(call)
const cut = (call: object, length: number) => json(call).slice(0, length)

test('the pet knows a call from its beginning', () => {
  const script = { command: "cd app && python3 - <<'EOF'\nimport os\n" + 'x = 1\n'.repeat(50) + 'EOF' }
  const drafts: [string, string, string | undefined][] = [
    ['Write', '', 'typing'],
    ['Write', cut({ file_path: '/a/Dockerfile', content: 'FROM python\nRUN pip' }, 45), 'deploying'],
    ['Write', cut({ file_path: '/a/db/x.sql', content: 'a' }, 18), 'typing'], // half a path tells nothing yet
    ['Edit', cut({ file_path: '/a/b.py', old_string: 'say "file_path": "x.sql"', new_string: 'b' }, 70), 'typing'],
    ['Bash', '', undefined],
    ['Bash', cut({ command: 'cat app/main.py | head' }, 20), undefined],
    ['Bash', cut(script, 120), 'typing'],
    ['Bash', cut({ command: "psql app <<'EOF'\nselect 1;\nselect 2;\nselect 3;\nEOF" }, 60), 'querying'],
    ['Bash', json({ command: 'venv/bin/python -m pytest -q' }), 'testing'],
    ['Bash', json({ command: './something.bin' }), undefined],
    ['Bash', cut({ command: 'cd backend && ../venv/bin/python -m pytest -q tests/test_a.py "\\n"' }, 80), 'testing'],
    ['AskUserQuestion', '', undefined],
    ['Read', '', 'reading'],
  ]
  for (const [tool, text, work] of drafts) expect([tool, text, draftOf(tool, text)]).toEqual([tool, text, work])
})

const tool = (name: string) => ({ kind: 'tool', index: 1, id: 'c1', name, ref: 2 })
const input = (text: string, ref: number) => ({ kind: 'input', index: 1, json: text, ref })
const RESULT = { turnId: 't', index: 0, answer: 'hi', toolUses: [], stopReason: 'tool_use', usage: null }

const PIECES = [
  { kind: 'text', index: 0, text: 'hi', ref: 1 }, tool('Write'), input('{"file_path":"/a/b.py",', 3),
  input('"content":"' + 'x'.repeat(9000), 4), input('"}', 5),
  { kind: 'stop', stopReason: 'tool_use', usage: null, ref: 6 },
]

test('it puts the beanie on while the code is being written, and passes every piece on', async ($, on) => {
  on('turn.step', async function* () {
    for (const piece of PIECES) yield piece as never
    return RESULT as never
  })
  const ui = (await $.ui.mount(BESIDE)) as unknown as Ui
  const stream = $.turn.step({ turnId: 't', index: 0, model: 'm', messageCount: 1 } as never) as unknown as AsyncGenerator<unknown, unknown>
  const got: unknown[] = []
  got.push((await stream.next()).value)
  await ui.advance(500)
  expect((await drawn(ui)).includes(BEANIE)).toBe(false)

  got.push((await stream.next()).value, (await stream.next()).value)
  await ui.advance(500)
  expect(await drawn(ui)).toContain(BEANIE)

  let last = await stream.next()
  for (; last.done !== true; last = await stream.next()) got.push(last.value)
  expect(got).toEqual(PIECES)
  expect(last.value).toEqual(RESULT)
  await ui.advance(2500)
  expect((await drawn(ui)).includes(BEANIE)).toBe(false)
  await ui.unmount()
})

// Apart from the test above: every look at the pet during a reply costs half a second, and a test has five.
test('long after a tool call’s own moment would be over, it still writes', async ($, on) => {
  on('turn.step', async function* () {
    for (const piece of PIECES) yield piece as never
    return RESULT as never
  })
  const ui = (await $.ui.mount(BESIDE)) as unknown as Ui
  const stream = $.turn.step({ turnId: 't', index: 0, model: 'm', messageCount: 1 } as never) as unknown as AsyncGenerator<unknown, unknown>
  for (let piece = 0; piece < 3; piece += 1) await stream.next()
  await ui.advance(12_000)
  expect(await drawn(ui)).toContain(BEANIE)
  while ((await stream.next()).done !== true);
  await ui.unmount()
})

test('a reply that breaks off leaves the pet thinking, and a helper’s writing is not the pet’s', async ($, on) => {
  on('turn.step', async function* () {
    yield tool('Read') as never
    throw new Error('cut')
  })
  const ui = (await $.ui.mount(BESIDE)) as unknown as Ui
  const read = async (more: object) => {
    try {
      for await (const _ of $.turn.step({ turnId: 't', index: 0, model: 'm', messageCount: 1, ...more } as never) as unknown as AsyncIterable<unknown>);
    } catch {
      // As the engine would, on a lost connection.
    }
  }
  await read({ agentId: 'a1' })
  await ui.advance(500)
  expect((await drawn(ui)).includes(BOOK)).toBe(false)
  await read({})
  await ui.advance(500)
  expect(await drawn(ui)).toContain(BOOK)
  await ui.advance(2500)
  expect((await drawn(ui)).includes(BOOK)).toBe(false)
  await ui.unmount()
})
