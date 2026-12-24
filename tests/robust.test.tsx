import { expect, test } from 'claude-code/testing'

import { commandOf, workOf } from '../parts/pet/hooks/work'

const beside = (isWorking: boolean) => ({
  plugin: 'hivemind', surface: 'desktop', component: 'BesidePrompt',
  props: { maxColumns: 10, floatRows: 10, floatColumns: 80, view: {}, isWorking },
}) as never
type Ui = { findAll: (query: object) => Promise<unknown[]>; advance: (ms: number) => Promise<void>; unmount: () => Promise<void> }
const drawn = async (ui: Ui) => JSON.stringify(await ui.findAll({ type: 'Box', in: 'pet' }))
const BOOK = '#1158c7'
const LENS = '#a5d6ff'
const SIGN = '#1f6feb'

/** Time goes on until something has happened. */
// Each body has one line of its own light color: the pet, and each little one. A box is listed in its parent too, so the places are counted.
const bodies = async (ui: Ui) => {
  const places = new Set<string>()
  const walk = (node: unknown): void => {
    if (typeof node !== 'object' || node === null) return
    const { left, top, backgroundColor } = node as Record<string, unknown>
    if (typeof left === 'number' && typeof top === 'number' && backgroundColor === '#e58c6e') places.add(`${left},${top}`)
    Object.values(node).forEach(walk)
  }
  walk(await ui.findAll({ type: 'Box', in: 'pet' }))
  return places.size
}

const until = async (ui: Ui, isSo: () => boolean) => {
  for (let i = 0; i < 50 && !isSo(); i += 1) await ui.advance(125)
  expect(isSo()).toBe(true)
}

test('two calls at once: when the newer ends the pet goes back to the one still running', async ($, on) => {
  const ends: Record<string, () => void> = {}
  on('tool.call', (_$, e) => new Promise(done => (ends[e.tool] = () => done({ result: 'ok' } as never))))
  const ui = (await $.ui.mount(beside(true))) as unknown as Ui
  const reading = $.tool.call({ tool: 'Read', file_path: '/a' } as never)
  await until(ui, () => ends.Read !== undefined)
  const searching = $.tool.call({ tool: 'Grep', pattern: 'a' } as never)
  await until(ui, () => ends.Grep !== undefined)
  await ui.advance(2000)
  expect(await drawn(ui)).toContain(LENS)
  ends.Grep?.()
  await searching
  await ui.advance(4000)
  expect(await drawn(ui)).toContain(BOOK)
  ends.Read?.()
  await reading
  await ui.advance(2500)
  expect((await drawn(ui)).includes(BOOK)).toBe(false)
  await ui.unmount()
})

test('a question cut off by a stopped turn does not leave its sign up', async ($, on) => {
  let isUp = false
  on('tool.call', () => ((isUp = true), new Promise(() => undefined)))
  on('turn.complete', () => ({ text: '' }))
  const ui = (await $.ui.mount(beside(false))) as unknown as Ui
  await ui.advance(5000) // the pet's hello comes first
  void Promise.resolve($.tool.call({ tool: 'AskUserQuestion', questions: [] } as never)).catch(() => undefined)
  await until(ui, () => isUp)
  await ui.advance(1000)
  expect(await drawn(ui)).toContain(SIGN)
  await $.turn.complete({ reason: 'aborted', text: '', turnId: 't' } as never)
  await ui.advance(1000)
  expect((await drawn(ui)).includes(SIGN)).toBe(false)
  await ui.unmount()
})

test('a helper still at work stays when you write again; one that is gone does not', async ($, on) => {
  on('turn.start', () => ({ turnId: 't' }))
  on('agent.list', () => ({ value: [{ id: 'a1', status: 'running' }] }) as never)
  const ui = (await $.ui.mount(beside(true))) as unknown as Ui
  await ui.advance(125)
  const alone = await bodies(ui)
  for (const agentId of ['a1', 'a2']) await $.turn.start({ text: 'go', turnId: 't', agentId } as never)
  await ui.advance(1500) // both take their seats
  const two = await bodies(ui)
  await $.turn.start({ text: 'hi', turnId: 't2' } as never)
  await ui.advance(4000) // the one that is gone runs off first
  const one = await bodies(ui)
  expect([alone, two, one]).toEqual([1, 3, 2])
  await ui.unmount()
})

test('when the agent list cannot be read, no little one leaves: not when a turn starts, nor when it ends', async ($, on) => {
  let isReadable = true
  on('clock.now', () => ({ value: 1 }) as never)
  on('ui.log', () => ({ value: undefined }) as never)
  on('turn.start', () => ({ turnId: 't' }))
  on('turn.complete', () => ({ text: '' }))
  on('agent.list', () => {
    if (!isReadable) throw new Error('agent list unreadable')
    return { value: [{ id: 'a1', status: 'running' }, { id: 'a2', status: 'running' }] } as never
  })
  const ui = (await $.ui.mount(beside(true))) as unknown as Ui
  await ui.advance(125)
  for (const agentId of ['a1', 'a2']) await $.turn.start({ text: 'go', turnId: 't', agentId } as never)
  await ui.advance(1500)
  const two = await bodies(ui)

  isReadable = false
  await $.turn.start({ text: 'hi', turnId: 't2' } as never)
  await ui.advance(4000)
  expect(await bodies(ui)).toBe(two)

  await $.turn.complete({ reason: 'aborted', text: '', turnId: 't2' } as never)
  await ui.advance(4000)
  expect([two, await bodies(ui)]).toEqual([two, two])
  await ui.unmount()
})

test('texts fed to a command are left out, however many and however long', () => {
  const of = (command: string) => commandOf('Bash', { command })
  expect(of("cat > a <<'EOF'\npytest\nEOF\nls").includes('pytest')).toBe(false)
  expect(of('cat <<A <<B\ngit push\nA\nnpm test\nB\nls')).toBe('cat <<A <<B\n\n\nls')
  expect(of('git commit -m "$(cat <<\'EOF\'\nrun pytest\nEOF\n)"').includes('pytest')).toBe(false)
  expect(workOf('Bash', { command: `cat > a.html <<'EOF'\n${'<p>x</p>\n'.repeat(9000)}EOF\nvenv/bin/python -m pytest` })).toBe('testing')
  expect(workOf('Bash', { command: `python3 - <<'EOF'\n${'x = 1\n'.repeat(9000)}open('a.py','w').write(x)\nEOF` })).toBe('typing')
})
