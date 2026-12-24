import { BREAKS } from '../parts/pet/hooks/pet'
import { BRICK, CLAY, GRID_H, GRID_W } from '../parts/pet/hooks/pixels'
import { POSES } from '../parts/pet/hooks/poses'
import { sprite } from '../parts/pet/hooks/sprite'
import { workOf } from '../parts/pet/hooks/work'
import { expect, test } from 'claude-code/testing'

const SITE = { maxColumns: 10, floatRows: 10, floatColumns: 80, view: {} }
const beside = (isWorking: boolean) =>
  ({ plugin: 'hivemind', surface: 'desktop', component: 'BesidePrompt', props: { ...SITE, isWorking } }) as never
type Ui = { findAll: (query: object) => Promise<unknown[]>; advance: (ms: number) => Promise<void>; unmount: () => Promise<void> }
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
  const ui = (await $.ui.mount(beside(true))) as unknown as Ui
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

test('there are forty-five scenes, and idle it shows them all but the ones that would mislead', () => {
  const OTHER = ['idle', 'asleep', 'hop', 'love', 'backflip', 'magic', 'wave', 'dance', 'dizzy', 'grumpy']
  const scenes = Object.keys(POSES).filter(pose => !OTHER.includes(pose))
  expect(scenes).toHaveLength(45)
  // A question, a result or an alarm shows only when there is one.
  expect(scenes.filter(pose => !(BREAKS as string[]).includes(pose)).sort()).toEqual(['asking', 'cheering', 'commit', 'deleting', 'finished', 'merged', 'packing', 'refused', 'rocket', 'stuck', 'trophy', 'untangling', 'worried'])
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
    const ui = (await $.ui.mount(beside(false))) as unknown as Ui
    const order: string[] = []
    const count = async () => (await ui.findAll({ type: 'Box', in: 'pet' })).length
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

const SINGLE_FIELD = ['securing', 'playing', 'wiring', 'launching', 'designing', 'publishing', 'minting'] as const

test('the scenes of the single fields are drawn, move, and stay on the stage', () => {
  for (const pose of SINGLE_FIELD) {
    const drawings = new Set<string>()
    const broken: string[] = []
    for (let tick = 0; tick < 120; tick += 1) {
      const pixels = sprite({ pose, tick, helpers: 0, gaze: 0 })
      if (pixels.length > 160) broken.push(`${tick}: ${pixels.length} pixels`)
      for (const { x, y, w, h, color } of pixels) {
        const onStage = x >= 0 && x <= GRID_W && y >= 0 && y <= GRID_H
        if (![x, y, w, h].every(n => Number.isFinite(n)) || !(w > 0 && h > 0) || !onStage || !/^#[0-9a-f]{6}$/i.test(color)) {
          broken.push(`${tick}: ${JSON.stringify({ x, y, w, h, color })}`)
        }
      }
      drawings.add(JSON.stringify(pixels))
    }
    expect([pose, broken.slice(0, 5)]).toEqual([pose, []])
    expect([pose, drawings.size >= 8]).toEqual([pose, true])
  }
})

type Box = { x: number; y: number; w: number; h: number; color: string }
const near = (a: number, b: number) => Math.abs(a - b) < 1e-6
const overlaps = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h

test('playing: the block goes through the little figure only while the figure is up over it', () => {
  const clashes: number[] = []
  let meetings = 0
  for (let tick = 0; tick < 72; tick += 1) {
    const pixels = sprite({ pose: 'playing', tick, helpers: 0, gaze: 0 }) as Box[]
    const blocks = pixels.filter(p => p.color === BRICK && near(p.w, 2.6) && near(p.h, 3))
    const men = pixels.filter(p => p.color === CLAY && near(p.w, 3.6) && near(p.h, 3.5))
    for (const block of blocks) {
      for (const man of men) {
        meetings += 1
        if (overlaps(block, man)) clashes.push(tick)
      }
    }
  }
  expect(meetings > 0).toBe(true)
  expect(clashes).toEqual([])
})

const CHAIN_COLORS = ['#6e40c9', '#1f6feb', '#238636'] // purple, blue, green

test('minting: each chain block drops one slot a tick, and meets its next place at the loop', () => {
  const chain = (tick: number) =>
    (sprite({ pose: 'minting', tick, helpers: 0, gaze: 0 }) as Box[]).filter(p => near(p.w, 9) && CHAIN_COLORS.includes(p.color))
  const before = chain(39)
  const after = chain(40)
  // The new block falls in at the top: it is the highest box at the start of the loop.
  const top = Math.min(...after.map(p => p.y))
  const settled = after.filter(p => p.y !== top)
  let matched = 0
  for (const box of before) {
    const next = settled.find(p => p.color === box.color)
    if (next === undefined) continue // the one that becomes the new falling block
    matched += 1
    const gap = next.y - box.y
    expect([box.color, gap >= -1e-6 && gap <= 1.5 + 1e-6]).toEqual([box.color, true])
  }
  // At tick 39 the purple block is below the stage, so it is not drawn; the other two are.
  expect(before).toHaveLength(2)
  expect(matched).toBe(2)
})
