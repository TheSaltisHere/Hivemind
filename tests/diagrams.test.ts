import { expect, test } from 'claude-code/testing'

import { formatValue, parseMermaid } from '../parts/skins/hooks/mermaid'
import type { Block, Flow, Gantt, Journey, Mindmap, Radar, XyChart } from '../parts/skins/hooks/mermaid'
import * as lex from '../parts/skins/hooks/mermaid-lex'
import { listOf } from '../parts/skins/hooks/mermaid-lex'

const flow = (line: string): Flow | null => parseMermaid(`flowchart LR\n ${line}`) as Flow | null

const edgeOf = (line: string) => flow(line)?.edges[0]

test('styling lines in a mindmap are labels, not dropped', () => {
  const chart = parseMermaid('mindmap\n  root((Work))\n    style guide\n    class design\n    click tracking\n    tests') as Mindmap

  expect(chart.root.children.map(child => child.label)).toEqual(['style guide', 'class design', 'click tracking', 'tests'])
})

test('a gantt task named style is kept', () => {
  const chart = parseMermaid('gantt\n  section A\n  Plan :a1, 2024-01-01, 1d\n  style pass :b, 2024-01-03, 2d') as Gantt

  expect(chart.tasks.length).toBe(2)
  expect(chart.tasks[1]?.label).toBe('style pass')
})

test('a flowchart node named click is an edge, not a styling line', () => {
  const chart = flow('open --> click\n click --> submit') as Flow

  expect(chart.edges.length).toBe(2)
})

test('flowchart styling lines are dropped, and the nodes stay', () => {
  const chart = parseMermaid(
    'flowchart LR\n A --> B\n classDef x fill:#f9f\n class A x\n style A fill:#f9f\n linkStyle 0 stroke:red\n click A "https://x.io"',
  ) as Flow

  expect(chart.nodes.map(node => node.id)).toEqual(['A', 'B'])
})

test('block diagram styling lines are dropped, and the blocks stay', () => {
  const chart = parseMermaid(
    'block-beta\n columns 2\n a b\n classDef x fill:#f9f\n class a x\n style a fill:#f9f\n linkStyle 0 stroke:red\n click a "https://x.io"\n a --> b',
  ) as Block

  expect(chart.boxes).toBe(2)
  expect(chart.links.length).toBe(1)
})

test('graphStatementsOf keeps labels that start like styling', () => {
  expect(lex.graphStatementsOf(['class A x', 'style guide', 'click --> submit', 'click tracking'])).toEqual([
    'style guide',
    'click --> submit',
    'click tracking',
  ])
})

test('broken edges read as null in a flowchart', () => {
  expect(flow('A --x B --> C')).toBe(null)
  expect(flow('A --o B')).toBe(null)
  expect(flow('A ---oB')).toBe(null)
  expect(flow('A -- yes --x B --> C')).toBe(null)
})

test('edges read their label and line', () => {
  expect(edgeOf('A -- yes --> B')).toMatchObject({ from: 'A', to: 'B', label: 'yes', line: 'solid', isArrow: true })
  expect(edgeOf('A -->|yes| B')).toMatchObject({ label: 'yes', line: 'solid', isArrow: true })
  expect(edgeOf('A -.-> B')).toMatchObject({ line: 'dotted', isArrow: true })
  expect(edgeOf('A ==> B')).toMatchObject({ line: 'thick', isArrow: true })
  expect(edgeOf('A --- B')).toMatchObject({ line: 'solid', isArrow: false })
  expect(edgeOf('A -- "a > b" --> B')).toMatchObject({ label: 'a > b' })
  expect(lex.lineOf('-.-')).toBe('dotted')
})

test('a block diagram edge reads its label', () => {
  const chart = parseMermaid('block-beta\n a b\n a -- "reads" --> b') as Block

  expect(chart.links[0]?.label).toBe('reads')
})

test('a block diagram arrow from a box to itself is null', () => {
  expect(parseMermaid('block-beta\n a b\n a --> a')).toBe(null)
})

test('a 20,000 character edge label is read quickly', () => {
  const started = Date.now()
  const chart = flow(`A -- ${'x'.repeat(20000)} --> B`)

  expect(chart?.edges[0]?.label.length).toBe(20000)
  expect(Date.now() - started < 200).toBe(true)
})

test('bars that are all negative hang from zero', () => {
  const chart = parseMermaid('xychart-beta\n  bar [-5, -3]') as XyChart

  expect(chart.max >= 0).toBe(true)
  expect(chart.min <= -5).toBe(true)
})

test('an x-axis range spreads its labels over the points', () => {
  const five = parseMermaid('xychart-beta\n  x-axis 2020 --> 2024\n  bar [1, 2, 3, 4, 5]') as XyChart
  const three = parseMermaid('xychart-beta\n  x-axis 2020 --> 2024\n  bar [1, 2, 3]') as XyChart

  expect(five.labels).toEqual(['2020', '2021', '2022', '2023', '2024'])
  expect(three.labels).toEqual(['2020', '2022', '2024'])
})

test('quoted axis labels keep their commas', () => {
  const chart = parseMermaid('xychart-beta\n  x-axis ["Jan, 2024", "Feb, 2024"]\n  bar [1, 2]') as XyChart

  expect(chart.labels).toEqual(['Jan, 2024', 'Feb, 2024'])
  expect(listOf('a, b,c')).toEqual(['a', 'b', 'c'])
})

test('a long label list is read quickly', () => {
  const started = Date.now()
  const labels = listOf('a'.repeat(100000))

  expect(labels.length).toBe(1)
  expect(Date.now() - started < 200).toBe(true)
})

test('more labels than values shows every label', () => {
  const chart = parseMermaid('xychart-beta\n  x-axis [a, b, c]\n  bar [1, 2]') as XyChart

  expect(chart.labels).toEqual(['a', 'b', 'c'])
})

test('fewer labels than values is null', () => {
  expect(parseMermaid('xychart-beta\n  x-axis [a, b]\n  bar [1, 2, 3]')).toBe(null)
})

test('no labels numbers the points', () => {
  const chart = parseMermaid('xychart-beta\n  bar [1, 2, 3]') as XyChart

  expect(chart.labels).toEqual(['1', '2', '3'])
})

test('a value outside a given y-axis range is null', () => {
  expect(parseMermaid('xychart-beta\n  y-axis 0 --> 10\n  bar [5, 20]')).toBe(null)
})

test('formatValue keeps three significant digits below one', () => {
  expect(formatValue(0.001)).toBe('0.001')
  expect(formatValue(0.0149)).toBe('0.0149')
  expect(formatValue(0.5)).toBe('0.5')
  expect(formatValue(0.1 + 0.2)).toBe('0.3')
  expect(formatValue(1234.567)).toBe('1,234.57')
  expect(formatValue(0)).toBe('0')
})

test('a gantt task reuses an id without taking its dates', () => {
  const chart = parseMermaid('gantt\n  section A\n  A :task2, 2024-01-01, 1d\n  B :2024-03-01, 1d') as Gantt

  expect(chart.tasks[1]?.start).toBe(Date.UTC(2024, 2, 1))
})

test('a gantt cycle is still null', () => {
  expect(parseMermaid('gantt\n  section A\n  A :a, after b, 1d\n  B :b, after a, 1d')).toBe(null)
})

test('a gantt task with only a length follows the one before', () => {
  const chart = parseMermaid('gantt\n  section A\n  A :a1, 2024-01-01, 1d\n  B :2d') as Gantt

  expect(chart.tasks[1]?.start).toBe(Date.UTC(2024, 0, 2))
})

test('impossible gantt dates are null', () => {
  expect(parseMermaid('gantt\n  section A\n  A :a1, 2024-02-30, 1d')).toBe(null)
  expect(parseMermaid('gantt\n  section A\n  A :a1, 2024-13-45, 1d')).toBe(null)
  expect(parseMermaid('gantt\n  section A\n  A :a1, 2024-02-29, 1d')?.kind).toBe('gantt')
})

test('a journey score outside 0 to 5 is null', () => {
  expect(parseMermaid('journey\n  section S\n  Step: 7: Me')).toBe(null)
  expect(parseMermaid('journey\n  section S\n  Step: -1: Me')).toBe(null)
  expect((parseMermaid('journey\n  section S\n  Step: 4: Me') as Journey).steps[0]?.score).toBe(4)
})

test('mind map shapes keep their names', () => {
  const chart = parseMermaid('mindmap\n  root((Circle))\n    [Square]\n    (Round)') as Mindmap

  expect(chart.root.shape).toBe('circle')
  expect(chart.root.children.map(child => child.shape)).toEqual(['square', 'round'])
})

test('a radar value below min or above a given max is null', () => {
  expect(parseMermaid('radar-beta\n  axis a, b, c\n  max 10\n  curve x{-5, 50, 10}')).toBe(null)
  expect((parseMermaid('radar-beta\n  axis a, b, c\n  max 10\n  curve x{1, 5, 10}') as Radar).kind).toBe('radar')
})

test('an edge label may start with a dash or an equals sign', () => {
  for (const [edge, label] of [['-- -1 -->', '-1'], ['-- -v -->', '-v'], ['-- --verbose -->', '--verbose'], ['-- =0 -->', '=0'], ['== =0 ==>', '=0'], ['-. -1 .->', '-1']]) {
    const flow = parseMermaid(`flowchart LR\n A ${edge} B`)

    expect([edge, flow?.kind === 'flow' ? flow.edges.map(one => [one.to, one.label]) : null]).toEqual([edge, [['B', label]]])
  }
})
