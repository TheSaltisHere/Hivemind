import { expect, test } from 'claude-code/testing'

import { parseMermaid } from '../parts/skins/hooks/mermaid'
import { statementsOf } from '../parts/skins/hooks/mermaid-lex'
import { linear, parseTex } from '../parts/skins/hooks/math'
import { chartSvg } from '../parts/skins/hooks/svg-chart'
import { codeSvg } from '../parts/skins/hooks/svg-code'
import { streamLines } from '../parts/skins/hooks/svg-terminal'
import { widthOf } from '../parts/skins/hooks/markdown'
import github from '../parts/skins/hooks/themes/github'

const palette = github.palette

// Formulas in one line of Unicode.
test('a fraction or a root right against a letter, a number or a following item gets brackets', () => {
  expect(linear(parseTex('\\frac{a}{b}c'))).toBe('(a/b)c')
  expect(linear(parseTex('\\sqrt{x}y'))).toBe('(√x)y')
  expect(linear(parseTex('x\\frac{a}{b}'))).toBe('x(a/b)')
  expect(linear(parseTex('\\frac{a}{b}(x)'))).toBe('(a/b)(x)')
  expect(linear(parseTex('\\frac{a}{b})'))).toBe('a/b)')
  expect(linear(parseTex('\\frac{a}{b}+c'))).toBe('a/b + c')
  expect(linear(parseTex('\\frac{a}{b}'))).toBe('a/b')
  expect(linear(parseTex('\\frac{1}{2}x'))).toBe('½x')
  expect(linear(parseTex('\\frac{3}{4}x'))).toBe('¾x')
  expect(linear(parseTex('\\frac{12}{7}x'))).toBe('¹²⁄₇x')
})

// Spacing commands inside \text.
test('spacing commands in \\text give a space, and \\! gives nothing', () => {
  expect(linear(parseTex('\\text{50\\,km}'))).toBe('50 km')
  expect(linear(parseTex('\\text{a\\;b\\:c\\ d~e}'))).toBe('a b c d e')
  expect(linear(parseTex('\\text{a\\!b}'))).toBe('ab')
})

// Code cards cut wide characters by their cells, so they stay inside the card.
test('a code line of wide characters is cut by cells, not characters', () => {
  const line = '한'.repeat(200)
  const card = codeSvg(line, 'text', palette, 480)
  const shown = [...card.source.matchAll(/<tspan[^>]*>([^<]*)<\/tspan>/g)].map(match => match[1] ?? '')
  const cells = shown.reduce((sum, text) => sum + widthOf(text), 0)

  expect(shown.some(text => text.endsWith('…'))).toBe(true)
  expect(cells).toBeLessThanOrEqual(Math.floor((480 - (String(1).length * 8 + 24) - 24) / (12.5 * 0.6)))
})

// Terminal output: a lone carriage return starts the line over, escape sequences go.
test('a lone carriage return starts the line over, and a CRLF is still a line end', () => {
  expect(streamLines('10%\r50%\r100%\n', false)).toEqual([{ text: '100%', isErr: false }])
  expect(streamLines('a\r\nb', false).map(line => line.text)).toEqual(['a', 'b'])
  expect(streamLines('abc\r', false).map(line => line.text)).toEqual(['abc'])
})

test('terminal output drops OSC title sequences and charset switches', () => {
  expect(streamLines('a\u001b]0;title\u0007b', false)[0]?.text).toBe('ab')
  expect(streamLines('a\u001b]0;title\u001b\\b', false)[0]?.text).toBe('ab')
  expect(streamLines('a\u001b(Bb', false)[0]?.text).toBe('ab')
  expect(streamLines('a\u001b)0b', false)[0]?.text).toBe('ab')
})

// Legends wrap: a name that would pass the card's right edge starts a new row.
test('a long legend wraps onto more rows, and no name runs past the card', () => {
  const names = ['Series alpha name one', 'Series beta name two', 'Series gamma name three', 'Series delta name four', 'Series epsilon name five', 'Series zeta name six']
  const chart = parseMermaid(`xychart-beta\n  x-axis [a, b]\n${names.map((name, i) => `  line "${name}" [${i}, ${i + 1}]`).join('\n')}`)
  const drawn = chart === null ? null : chartSvg(chart, palette, 420)
  const rows = [...(drawn?.source ?? '').matchAll(/<text x="([\d.]+)" y="([\d.]+)" font-size="11.5"/g)]

  expect(new Set(rows.map(match => match[2])).size).toBeGreaterThan(1)
  expect(rows.every(match => Number(match[1]) + 120 <= 420 - 24)).toBe(true)
})

test('one legend name longer than a row is cut with an ellipsis', () => {
  const long = 'x'.repeat(300)
  const chart = parseMermaid(`xychart-beta\n  x-axis [a, b]\n  line "${long}" [1, 2]\n  bar "B" [2, 3]`)
  const drawn = chart === null ? null : chartSvg(chart, palette, 420)

  expect(drawn?.source.includes('…')).toBe(true)
  expect(drawn?.source.includes(long)).toBe(false)
})

// Mermaid node shapes: the marks of a box shape are not part of its label.
test('the marks of a box shape stay out of its label, a quoted label keeps its brackets', () => {
  const chart = parseMermaid('flowchart LR\n  A[(Users DB)] --> B[/Input/]\n  C[\\Text\\] --> D[/Trapezoid\\]\n  E["(x)"] --> F[plain]')

  expect(chart?.kind === 'flow' ? chart.nodes.map(node => node.label) : null).toEqual(['Users DB', 'Input', 'Text', 'Trapezoid', '(x)', 'plain'])
})

// A semicolon inside double quotes is part of the text, not a statement end.
test('a semicolon inside double quotes does not split a statement', () => {
  expect(statementsOf(['A["a;b"] --> B; C'])).toEqual(['A["a;b"] --> B', 'C'])
})

// Every chart and diagram kind draws at least once, so a kind that stops drawing shows up here.
const EXAMPLES: Record<string, string> = {
  flow: 'flowchart LR\n  A --> B',
  xy: 'xychart-beta\n  x-axis [jan, feb]\n  bar [10, 20]\n  line [30, 40]',
  pie: 'pie title Pets\n  "Dogs" : 3\n  "Cats" : 2',
  gantt: 'gantt\n  title Plan\n  dateFormat YYYY-MM-DD\n  section Build\n  Code :a1, 2024-01-01, 3d',
  timeline: 'timeline\n  title History\n  2020 : Launch\n  2021 : Growth',
  journey: 'journey\n  title Day\n  section Morning\n    Wake: 5: Me',
  kanban: 'kanban\n  Todo\n    [Task]\n  Done\n    [Ship]',
  mindmap: 'mindmap\n  root((Core))\n    A\n    B',
  quadrant: 'quadrantChart\n  title Reach\n  x-axis Low --> High\n  y-axis Low --> High\n  Campaign A: [0.3, 0.6]',
  radar: 'radar-beta\n  axis a["A"], b["B"], c["C"]\n  curve x["X"]{1, 2, 3}',
  sankey: 'sankey-beta\n  A,B,10\n  B,C,5',
  git: 'gitGraph\n  commit\n  branch dev\n  commit\n  checkout main\n  merge dev',
  treemap: 'treemap-beta\n  "Root"\n    "A": 10\n    "B": 20',
  packet: 'packet-beta\n  0-15: "Source"\n  16-31: "Dest"',
  block: 'block-beta\n  columns 2\n  a["A"] b["B"]',
  architecture: 'architecture-beta\n  service db(database)[Database]\n  service api(server)[API]\n  api:R --> L:db',
  c4: 'C4Context\n  title Sys\n  Person(u, "User")',
}

test('every chart and diagram kind parses and draws at least once', () => {
  const drawn = Object.fromEntries(Object.entries(EXAMPLES).map(([kind, source]) => [kind, chartSvg(parseMermaid(source) ?? ({ kind: 'missing' } as never), palette, 640) !== null]))

  expect(drawn).toEqual(Object.fromEntries(Object.keys(EXAMPLES).map(kind => [kind, true])))
})

// Nested formulas: each item is drawn once, so deep nesting stays quick and never throws.
test('2,000 nested fractions and roots with neighbours draw in under a second', () => {
  let frac = 'x'
  let root = 'x'

  for (let i = 0; i < 2000; i++) {
    frac = `\\frac{${frac}}{a}b`
    root = `\\sqrt{${root}}y`
  }

  for (const tex of [frac, root]) {
    const started = performance.now()
    const text = linear(parseTex(tex))

    // Past the nesting limit a formula is shown as its source, as an unreadable one is.
    expect(text).toBe(tex)
    expect(performance.now() - started).toBeLessThan(1000)
  }
})

// A long run of zero-width marks is bounded: the card keeps a few times its cell limit.
test('a line of 100,000 combining marks is cut, not drawn whole', () => {
  const card = codeSvg(`a${'\u0301'.repeat(100_000)}`, 'text', palette, 480)
  const marks = (card.source.match(/\u0301/g) ?? []).length

  expect(marks).toBeLessThanOrEqual(4 * 60)
})

// Terminal output: every control character goes, and no escape survives, even when removing one
// sequence leaves another behind.
test('terminal output keeps no control character but tab and newline, and no sequence survives', () => {
  expect(streamLines('a\u001b\u001b[31m[0mb', false)[0]?.text).toBe('a[0mb')
  expect(streamLines('a\u0007\u0008\u007fb\tc', false)[0]?.text).toBe('ab  c')
  expect(streamLines('a\u009b\u009db', false)[0]?.text).toBe('ab')
  expect(streamLines('x\u001by', false)[0]?.text).toBe('xy')
})

// Unbraced nesting, with no braces to count: each form recurses in the parser, and each is
// shown as its source at 5,000 levels, without a throw.
test('5,000 levels of unbraced nesting are shown as source, quickly, and never throw', () => {
  const N = 5000
  const forms = [`\\sqrt`.repeat(N) + 'x', `\\hat`.repeat(N) + 'x', `\\left(`.repeat(N) + 'x', `\\frac`.repeat(N) + 'x']

  for (const tex of forms) {
    const started = performance.now()

    expect(linear(parseTex(tex))).toBe(tex)
    expect(performance.now() - started).toBeLessThan(1000)
  }
})

// Superscripts in a chain read the second `^` as an ordinary item: no recursion, so the
// formula is drawn, and it must still come back quickly without a throw.
test('a 5,000-long superscript chain returns quickly and never throws', () => {
  const started = performance.now()

  expect(typeof linear(parseTex('x^'.repeat(5000) + 'x'))).toBe('string')
  expect(performance.now() - started).toBeLessThan(1000)
})

// Escapes: one pass takes the known sequences off, the control strip takes what is left.
test('200,000 characters of escapes and nested pieces clean up in under a second, with no control character left', () => {
  const piece = '\u001b\u001b[31m\u001b]0;t\u0007\u001b(B\u001b[0m'
  const text = piece.repeat(Math.ceil(200_000 / piece.length))
  const started = performance.now()
  const out = streamLines(text, false).map(line => line.text).join('\n')

  expect(performance.now() - started).toBeLessThan(1000)
  expect(/[\u0000-\u0008\u000b-\u001f\u007f]/.test(out)).toBe(false)
})

test('an unclosed title sequence repeated 200,000 times is linear', () => {
  const text = '\u001b]'.repeat(100_000)
  const started = performance.now()

  expect(streamLines(text, false).length).toBeGreaterThanOrEqual(0)
  expect(performance.now() - started).toBeLessThan(1000)
})

// A bar after a root or a slash fraction is a closing bar, not an item the fraction must be kept from.
test('a root or a slash fraction before a bar gets no brackets', () => {
  expect(linear(parseTex('|\\sqrt{x}|'))).toBe('|√x|')
  expect(linear(parseTex('|\\frac{a}{b}|'))).toBe('|a/b|')
  expect(linear(parseTex('‖\\sqrt{x}‖'))).toBe('‖√x‖')
})

// With an odd number of quotes, the quotes are not paired, so every `;` ends a statement.
test('a line with an odd number of quotes splits at every semicolon', () => {
  expect(statementsOf(['A[5" pipe] --> B; B --> C'])).toEqual(['A[5" pipe] --> B', 'B --> C'])
  expect(statementsOf(['A["x;y"] --> B; C'])).toEqual(['A["x;y"] --> B', 'C'])
})

// A round shape mark takes only its own brackets: text with brackets of its own stays.
test('a box label with brackets of its own keeps them', () => {
  const chart = parseMermaid('flowchart LR\n  A[(a) and (b)] --> B[(Users DB)]')

  expect(chart?.kind === 'flow' ? chart.nodes.map(node => node.label) : null).toEqual(['(a) and (b)', 'Users DB'])
})
