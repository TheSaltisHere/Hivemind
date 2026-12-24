import { expect, test } from 'claude-code/testing'

import { parseMermaid } from '../parts/skins/hooks/mermaid'
import { chartSvg } from '../parts/skins/hooks/svg-chart'
import { linear, mathArt, parseTex } from '../parts/skins/hooks/math'
import { mathSvg } from '../parts/skins/hooks/svg-math'
import { measure } from '../parts/skins/hooks/svg-kit'
import github from '../parts/skins/hooks/themes/github'

const palette = github.palette

// A loop from a box back to itself is drawn with an arrow and its label.
test('a flowchart arrow from a box to itself is drawn, with its label, down and across', () => {
  for (const direction of ['TD', 'LR']) {
    const drawn = chartSvg(parseMermaid(`flowchart ${direction}\n A --> B\n A -->|retry| A`) as never, palette, 480)
    const source = drawn?.source ?? ''
    const loop = [...source.matchAll(/<path d="(M[^"]*)"[^>]*marker-end/g)].map(match => match[1] ?? '')

    expect(source.includes('>retry<')).toBe(true)
    expect(loop.length).toBe(2)
    // The loop's two ends differ, so its path is not flat.
    const start = loop[1]?.match(/^M([\d.]+ [\d.]+)/)?.[1]
    const end = loop[1]?.match(/([\d.]+ [\d.]+)$/)?.[1]
    expect(start === end).toBe(false)
  }
})

// Across, the curve's lowest point is three quarters of the way to its control points.
test('the label of an arrow that goes back sits below its curve', () => {
  for (const edge of ['A -->|retry| A', 'B -->|retry| A']) {
    const source = chartSvg(parseMermaid(`flowchart LR\n A --> B\n ${edge}`) as never, palette, 480)?.source ?? ''
    const [, foot, reach] = /<path d="M[\d.]+ ([\d.]+)C[\d.]+ ([\d.]+) [^"]*"[^>]*\/><text[^>]*>retry</.exec(source) ?? []
    const label = Number(/<text x="[\d.]+" y="([\d.]+)"[^>]*>retry</.exec(source)?.[1])
    const lowest = Number(foot) + (Number(reach) - Number(foot)) * 0.75

    expect([edge, label - 8 > lowest]).toEqual([edge, true])
  }
})

test('a loop on a box and an arrow that goes back would lie on each other, so the source is shown', () => {
  for (const direction of ['TD', 'LR']) {
    const both = parseMermaid(`flowchart ${direction}\n A --> B\n B --> C\n B -->|again| B\n C -->|back| A`)

    expect(both === null).toBe(false)
    expect(chartSvg(both as never, palette, 480)).toBe(null)
  }
})

test('a long label on a loop stays clear of the arrow under its box', () => {
  const source = chartSvg(parseMermaid('flowchart TD\n A --> B\n A -->|try it again later on| A') as never, palette, 480)?.source ?? ''
  const label = /<text x="([\d.]+)" y="[\d.]+" text-anchor="end"[^>]*>(try[^<]*)</.exec(source)
  const arrow = Number(/<path d="M([\d.]+) [\d.]+C/.exec(source)?.[1])

  expect(Number(label?.[1]) - measure(label?.[2] ?? '', false, 11) > arrow).toBe(true)
})

// Ticks are counted, so the axis ends even with very large numbers.
test('y-axis ticks: 0 to 100 gives 0, 25, 50, 75, 100', () => {
  const drawn = chartSvg(parseMermaid('xychart-beta\n  y-axis 0 --> 100\n  x-axis [a, b]\n  bar [10, 20]') as never, palette, 480)

  for (const tick of ['0', '25', '50', '75', '100']) {
    expect(drawn?.source.includes(`>${tick}</text>`)).toBe(true)
  }
})

test('y-axis with very large numbers finishes and draws', () => {
  const started = Date.now()
  const drawn = chartSvg(parseMermaid('xychart-beta\n  y-axis 100000000000000000 --> 100000000000000016\n  x-axis [a]\n  bar [100000000000000001]') as never, palette, 480)

  expect(Date.now() - started < 1000).toBe(true)
  expect(drawn === null).toBe(false)
})

test('a y-axis from -1 to 1 shows 0 and not a tiny number', () => {
  const drawn = chartSvg(parseMermaid('xychart-beta\n  y-axis -1 --> 1\n  x-axis [a, b]\n  bar [0.5, -0.5]') as never, palette, 480)

  expect(drawn?.source.includes('>0</text>')).toBe(true)
  expect(/>-?0\.0+\d*<\/text>|>-?\d+e-\d+<\/text>/.test(drawn?.source ?? '')).toBe(false)
})

// A journey score of 3 is a warning, not an error.
test('a journey score of 3.5 is drawn as a warning, not in the error colour', () => {
  const drawn = chartSvg(parseMermaid('journey\n  title J\n  section S\n  Task: 3.5: Me') as never, palette, 480)

  expect(drawn?.source.includes(palette.err)).toBe(false)
  expect(drawn?.source.includes(palette.warn)).toBe(true)
})

// A task under a second says so in milliseconds, under a minute in seconds.
test('gantt durations: a 500 ms task says ms, a 30 s task says s', () => {
  const drawn = chartSvg(parseMermaid('gantt\n  dateFormat x\n  section A\n  Quick :a, 0, 500ms\n  Slow :b, 0, 30s') as never, palette, 480)
  const source = drawn?.source ?? ''

  expect(source.includes('>500ms<')).toBe(true)
  expect(source.includes('>30s<')).toBe(true)
  expect(source.includes('>0m<')).toBe(false)
})

// A sankey's flows are drawn to scale even when they are tiny.
test('sankey flows of 0.001 and 0.002 differ in height', () => {
  const drawn = chartSvg(parseMermaid('sankey-beta\na,b,0.001\na,c,0.002') as never, palette, 480)
  const heights = [...(drawn?.source ?? '').matchAll(/<rect[^>]*width="10"[^>]*height="([\d.]+)"/g)].map(match => Number(match[1]))
  // Boxes in order: a, then b, then c.
  const b = heights[1] ?? 0
  const c = heights[2] ?? 0

  expect(b > 0 && c > 0).toBe(true)
  expect(Math.abs(c / b - 2) < 0.1).toBe(true)
})

// A link between two boxes of one row with a box between them goes under the row, labelled.
test('a block link past a box of its own row goes under the row, with its label', () => {
  const drawn = chartSvg(parseMermaid('block-beta\n columns 3\n a b c\n a -- "reads" --> c') as never, palette, 480)
  const source = drawn?.source ?? ''
  const height = Number(source.match(/height="([\d.]+)"/)?.[1])
  const lowest = [...source.matchAll(/<path d="M[\d.]+ [\d.]+V([\d.]+)H/g)].map(match => Number(match[1]))
  // The boxes are the filled rectangles; the card's own border is not one.
  const boxes = [...source.matchAll(/<rect x="[\d.]+" y="([\d.]+)" width="[\d.]+" height="([\d.]+)"[^>]*fill-opacity=".12"/g)].map(match => Number(match[1]) + Number(match[2]))

  expect(source.includes('>reads<')).toBe(true)
  expect(lowest.length).toBe(1)
  expect((lowest[0] ?? 0) > Math.max(...boxes)).toBe(true)
  expect((lowest[0] ?? height) < height).toBe(true)
})

// Two links under one row that overlap would lie on each other, so the source is shown.
test('two overlapping links under one row are not drawn', () => {
  expect(chartSvg(parseMermaid('block-beta\n columns 4\n a b c d\n a --> c\n b --> d') as never, palette, 480)).toBe(null)
})

// A link that goes up past a box in its column still takes a lane.
test('a vertical link past a box in its column still takes a lane', () => {
  const drawn = chartSvg(parseMermaid('block-beta\n columns 1\n a\n b\n c\n a --> c') as never, palette, 480)

  expect(drawn?.source.includes('V')).toBe(true)
  expect(/<path d="M[\d.]+ [\d.]+H[\d.]+V/.test(drawn?.source ?? '')).toBe(true)
})

// A brace takes its script as a label, not as a power or a subscript.
test('a brace reads as its formula with its script in brackets', () => {
  expect(linear(parseTex('\\underbrace{a+b}_{n}'))).toBe('a + b (n)')
  expect(linear(parseTex('\\overbrace{x+x}^{k}'))).toBe('x + x (k)')
  expect(mathArt(parseTex('\\underbrace{a+b}_{n}'), 200).join('\n').includes('ₙ')).toBe(false)
  expect(mathArt(parseTex('\\overbrace{x+x}^{k}'), 200).join('\n').includes('ᵏ')).toBe(false)
})

// The label of an underbrace sits on a row below the formula.
test('the label of an underbrace is on a row below the body, and it draws', () => {
  const rows = mathArt(parseTex('\\underbrace{a+b}_{n}'), 200)
  const body = rows.findIndex(row => row.includes('a'))
  const label = rows.findIndex(row => row.includes('n'))

  expect(label > body).toBe(true)
  expect(mathSvg('\\underbrace{a+b}_{n}', palette, 480) === null).toBe(false)
  expect(mathSvg('\\underbrace{a+b}', palette, 480) === null).toBe(false)
})

// The brace is one more path than the same formula without it, and its label sits lower.
test('an underbrace adds one path, and its label is below the body', () => {
  const braced = mathSvg('\\underbrace{a+b}_{n}', palette, 480)?.source ?? ''
  const plain = mathSvg('a+b_{n}', palette, 480)?.source ?? ''
  const yOf = (source: string, glyph: string): number => Number(source.match(new RegExp(`y="([\\d.-]+)"[^>]*>${glyph}</text>`))?.[1])

  expect([...braced.matchAll(/<path /g)].length - [...plain.matchAll(/<path /g)].length).toBe(1)
  expect(yOf(braced, 'n') > yOf(braced, 'a')).toBe(true)
})

// A formula too small to read is not drawn; the source is shown instead.
test('a formula of 150 terms at 700 wide is not drawn; a normal one is', () => {
  const long = Array.from({ length: 150 }, (_, i) => `x_{${i}}`).join('+')

  expect(mathSvg(long, palette, 700)).toBe(null)
  expect(mathSvg('x^2', palette, 700) === null).toBe(false)
})

test('a link along a row passes under the tallest thing it goes by', () => {
  const source = chartSvg(parseMermaid('block-beta\n columns 3\n a\n block:g\n columns 1\n x\n y\n z\n end\n c\n a -- "reads" --> c') as never, palette, 700)?.source ?? ''
  const line = Number(/<path d="M[\d.]+ [\d.]+V([\d.]+)H/.exec(source)?.[1])
  const feet = [...source.matchAll(/<rect x="[\d.]+" y="([\d.]+)" width="[\d.]+" height="([\d.]+)"/g)].slice(0, -1).map(match => Number(match[1]) + Number(match[2]))

  // The group and its three boxes, and the two ends; the card's own border comes last and is left out.
  expect(feet.length).toBe(6)
  expect(line > Math.max(...feet)).toBe(true)
  expect(line + 12 < Number(/height="([\d.]+)"/.exec(source)?.[1])).toBe(true)
})

test('a loop on a box does not reach the box beside it', () => {
  const source = chartSvg(parseMermaid('flowchart TD\n R --> A\n R --> B\n A -->|retry| A') as never, palette, 480)?.source ?? ''
  const [, from, reach] = /<path d="M([\d.]+) [\d.]+C([\d.]+) [^"]*"[^>]*\/><text[^>]*>retry</.exec(source) ?? []
  const lefts = [...source.matchAll(/<rect x="([\d.]+)"/g)].map(match => Number(match[1])).filter(x => x > Number(from))

  expect(lefts.length > 0).toBe(true)
  expect(Number(from) + (Number(reach) - Number(from)) * 0.75 < Math.min(...lefts)).toBe(true)
})
