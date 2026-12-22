import { BREAKS } from '../parts/pet/hooks/pet'
import { POSES } from '../parts/pet/hooks/sprite'
import { workOf } from '../parts/pet/hooks/work'
import { expect, test } from 'claude-code/testing'

const SITE = { maxColumns: 10, floatRows: 10, floatColumns: 80, view: {} }
const beside = (isWorking: boolean) =>
  ({ plugin: 'hivemind', surface: 'desktop', component: 'BesidePrompt', props: { ...SITE, isWorking } }) as never
type Ui = { findAll: (query: object) => Promise<unknown[]> }
const drawn = async (ui: unknown) => JSON.stringify(await (ui as Ui).findAll({ type: 'Box', in: 'pet' }))

const WRITING: [string, string][] = [
  ["cd app && ls; cat > src/a.py <<'EOF'\nprint(1)\nEOF", 'typing'],
  ["cat <<'EOF' > src/a.ts\nx\nEOF\nls src", 'typing'],
  ["mkdir -p a; tee a/b.js <<EOF\nx\nEOF", 'typing'],
  ["sed -i '' 's/a/b/' src/a.ts && grep -n b src/a.ts", 'typing'],
  ["python3 - <<'EOF'\np='a.ts'; s=open(p).read()\nopen(p,'w').write(s)\nEOF\ngrep -n x a.ts", 'typing'],
  ["cat > README.md <<'EOF'\n# hi\nEOF", 'typing'],
  ["cat > site.css <<'EOF'\na{}\nEOF", 'typing'],
  ["cat > a.py <<'EOF'\nx\nEOF\npytest -q", 'testing'],
  ['cat src/a.py | head -5', 'reading'],
  ['grep -rn x . 2>/dev/null | head', 'searching'],
  ['ls -la > /dev/null', 'reading'],
  ["python3 - <<'EOF'\nprint(open('a').read())\nEOF", 'running'],
]

test('code written from the terminal is writing, not reading', () => {
  for (const [command, work] of WRITING) {
    expect([command, workOf('Bash', { command })]).toEqual([command, work])
  }
  expect(workOf('Bash', { command: WRITING[0]?.[0] }, true)).toBe('debugging')
})

const BOOK = '#1158c7'
const LENS = '#a5d6ff'

test('a scene stays up long enough to see, then the newest one follows', async ($, on) => {
  on('tool.call', () => ({ result: 'ok' }) as never)
  const ui = await $.ui.mount(beside(true))
  await $.tool.call({ tool: 'Read', file_path: '/a' } as never)
  await ui.advance(500)
  expect(await drawn(ui)).toContain(BOOK)

  await $.tool.call({ tool: 'Grep', pattern: 'a' } as never)
  await ui.advance(500)
  expect(await drawn(ui)).toContain(BOOK)
  await ui.advance(1000)
  expect(await drawn(ui)).toContain(LENS)
  await ui.unmount()
})

test('there are thirty scenes, and idle he shows them all but the ones that would mislead', () => {
  const OTHER = ['idle', 'asleep', 'hop', 'love', 'backflip', 'magic', 'wave', 'dance', 'dizzy', 'grumpy']
  const scenes = Object.keys(POSES).filter(pose => !OTHER.includes(pose))
  expect(scenes).toHaveLength(30)
  // A question, a result or an alarm shows only when there is one.
  expect(scenes.filter(pose => !(BREAKS as string[]).includes(pose)).sort()).toEqual(['asking', 'cheering', 'commit', 'rocket', 'trophy', 'worried'])
  expect(new Set(BREAKS).size).toBe(BREAKS.length)
})

// A color that only one break shows, for telling the order.
const MARKS: [string, string][] = [
  ['coffee', '#1a7f45'], ['owl', '#94694a'], ['rocker', '#ff8ac4'], ['paper', '#f2e36b'], ['reader', '#1158c7'],
  ['surfer', '#db61a2'], ['captain', '#1b2a4a'],
]

test('idle, the breaks come in another order each time, every one once, with calm between', async $ => {
  const orders = new Set<string>()

  for (let run = 0; run < 6; run += 1) {
    const ui = await $.ui.mount(beside(false))
    const order: string[] = []
    const count = async () => (await (ui as unknown as Ui).findAll({ type: 'Box', in: 'pet' })).length
    await ui.advance(13_000)
    const still = await count()
    for (let i = 0; i < BREAKS.length; i += 1) {
      await ui.advance(6000)
      const now = await drawn(ui)
      order.push(...MARKS.filter(([, color]) => now.includes(color)).map(([name]) => name))
      await ui.advance(5500)
      expect((await count()) <= still + 2).toBe(true)
      await ui.advance(3500)
    }
    expect([...order].sort()).toEqual(MARKS.map(([name]) => name).sort())
    orders.add(order.join())
    await ui.unmount()
  }
  // Six shuffles of seven marked breaks all alike would be one chance in 5040 to the fifth.
  expect(orders.size > 1).toBe(true)
})
