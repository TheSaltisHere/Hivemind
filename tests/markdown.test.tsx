import { expect, test } from 'claude-code/testing'

import { splitBlocks } from '../parts/skins/hooks/blocks'
import { ticksOf } from '../parts/skins/hooks/svg-chart-plan'
import { inputFields } from '../parts/skins/hooks/detail'
import { cellsOf, fenceEnd, hardBreaks, plainText, splitReply } from '../parts/skins/hooks/markdown'
import type { Code, Table } from '../parts/skins/hooks/markdown'
import { highlight, outputTokens } from '../parts/skins/hooks/highlight'
import { parseMermaid } from '../parts/skins/hooks/mermaid'
import type { Chart } from '../parts/skins/hooks/mermaid'
import { tableMarkdown } from '../parts/skins/hooks/rows'
import { codeSvg } from '../parts/skins/hooks/svg-code'
import { chartSvg } from '../parts/skins/hooks/svg-chart'
import { diffSvg } from '../parts/skins/hooks/svg-diff'
import { mathSvg } from '../parts/skins/hooks/svg-math'
import { terminalSvg } from '../parts/skins/hooks/svg-terminal'
import { escape } from '../parts/skins/hooks/svg-kit'
import { tableSvg } from '../parts/skins/hooks/svg-table'
import { usageSvg } from '../parts/skins/hooks/svg-usage'
import github from '../parts/skins/hooks/themes/github'

const palette = github.palette
const CONTROL = /[\x00-\x08\x0b\x0c\x0e-\x1f]/
const DAY = 86_400_000

const codesOf = (text: string): Code[] => splitReply(text).filter((segment): segment is Code => segment.kind === 'code')

// Table cells: code spans keep their text, paired bold loses its stars, `\|` is a bar.

test('a code span keeps its text exactly, underscores and globs included', () => {
  expect(plainText('`__init__.py`')).toBe('__init__.py')
  expect(plainText('`src/**/*.ts`')).toBe('src/**/*.ts')
  expect(plainText('`a` **b** `c`')).toBe('a b c')
  // Bold around a code span loses its stars too; stars inside the span stay.
  expect(plainText('**`npm ci`**')).toBe('npm ci')
  expect(plainText('**Use `npm ci` here**')).toBe('Use npm ci here')
  expect(plainText('**The `render` hook**')).toBe('The render hook')
  expect(plainText('`src/**/*.ts` in a span')).toBe('src/**/*.ts in a span')
  expect(plainText('**a** `**b**` c')).toBe('a **b** c')
  expect(plainText('2 ** 8')).toBe('2 ** 8')
})

test('outside code spans only paired bold loses its stars', () => {
  expect(plainText('**bold** and __x__')).toBe('bold and __x__')
  expect(plainText('src/**/*.ts')).toBe('src/**/*.ts')
  expect(plainText('**open')).toBe('**open')
})

test('an escaped bar in a cell is a bar, and a table keeps it in its cells', () => {
  expect(plainText('a \\| b')).toBe('a | b')
  expect(cellsOf('| x \\| y | z |')).toEqual(['x | y', 'z'])
})

test('a table cell with code, globs and an escaped bar survives the split', () => {
  const [table] = splitReply('| file | note |\n|---|---|\n| `__init__.py` | `src/**/*.ts` a \\| b |')

  expect(table).toEqual({
    kind: 'table',
    header: ['file', 'note'],
    align: ['left', 'left'],
    rows: [['__init__.py', 'src/**/*.ts a | b']],
    source: [['file', 'note'], ['`__init__.py`', '`src/**/*.ts` a | b']],
  })
})

test('the clipboard copy of a table keeps an escaped bar escaped', () => {
  const table: Table = { kind: 'table', header: ['a'], align: ['left'], rows: [['x | y']] }

  expect(tableMarkdown(table)).toBe('| a |\n| --- |\n| x \\| y |')
})

test('a heading keeps its code span, and the terminal shows it as written', () => {
  const [heading] = splitBlocks('## Use `__init__`', { prose: true })

  expect(heading).toEqual({ kind: 'heading', level: 2, text: 'Use __init__' })
})

// Control characters: a card's alt and source never hold one, so the reply still draws.

test('escape drops control characters and keeps the rest of the text', () => {
  expect(escape('a\u0001<b\u0007>')).toBe('a&lt;b&gt;')
})

test('a code card has no control characters in its source or its alt text', () => {
  const card = codeSvg('const a = 1\u0007\u001b[31m\n\tlet b', 'ts', palette, 480)

  expect(CONTROL.test(card.source)).toBe(false)
  expect(CONTROL.test(card.alt)).toBe(false)
})

test('ruby, dart and terraform each get a keyword, a string and their own comment', () => {
  const tokensOf = (code: string, lang: string) => highlight(code, lang)[0]

  expect(tokensOf('def f "s" # c', 'ruby')).toEqual(expect.arrayContaining([{ text: 'def', role: 'keyword' }, { text: '"s"', role: 'string' }, { text: '# c', role: 'comment' }]))
  expect(tokensOf('class A "s" // c', 'dart')).toEqual(expect.arrayContaining([{ text: 'class', role: 'keyword' }, { text: '"s"', role: 'string' }, { text: '// c', role: 'comment' }]))
  expect(tokensOf('resource "a" # c', 'terraform')).toEqual(expect.arrayContaining([{ text: 'resource', role: 'keyword' }, { text: '"a"', role: 'string' }, { text: '# c', role: 'comment' }]))
  expect(highlight('x', 'text')[0]).toEqual([{ text: 'x', role: 'plain' }])
  expect(highlight('x', '')[0]).toEqual([{ text: 'x', role: 'plain' }])
})

test('a diff, terminal, math and chart card have no control characters in their alt text', () => {
  const chart = parseMermaid('pie\n  "a\u0007b" : 3') as Chart
  const alts = [
    diffSvg({ path: 'a', hunks: [], isNewFile: false }, 'a\u0007', palette, 480).alt,
    terminalSvg({ stdout: 'x\u0007', stderr: '', interrupted: false }, false, palette, 480).alt,
    mathSvg('x^2\u0007', palette, 480)?.alt ?? '',
    chartSvg(chart, palette, 480)?.alt ?? '',
  ]

  expect(alts.map(alt => CONTROL.test(alt))).toEqual([false, false, false, false])
})

test('a table card and a usage card have no control characters in their alt text', () => {
  const table: Table = { kind: 'table', header: ['a'], align: ['left'], rows: [['x\u0007y']] }
  const usage = usageSvg({ label: '5h', percent: 50, resets: '1h\u001b' }, palette)

  expect(CONTROL.test(tableSvg(table, palette, 600).alt)).toBe(false)
  expect(CONTROL.test(usage.alt)).toBe(false)
  expect(CONTROL.test(usage.source)).toBe(false)
})

test('a tool input with ESC or BEL keeps its row, with the characters gone', () => {
  const [field] = inputFields('Bash', { command: 'ls\u001b[0m\u0007' }, '/work')

  expect(field).toEqual({ label: 'command', value: 'ls' })
})

// Highlighting: the card reads the terminal's highlighter, which scans each line by its
// language and carries block comments and strings from line to line.

test('a decrement in a condition is not a comment', () => {
  const lines = highlight('let n = 3\nwhile (n-- > 0) { go() }', 'ts')

  expect(lines[1]?.some(token => token.role === 'comment')).toBe(false)
})

test('a Rust lifetime is not a string', () => {
  const [line] = highlight("fn f<'a>(x: &'a str) -> &'a str { x }", 'rust')

  expect(line?.some(token => token.role === 'string')).toBe(false)
})

test('the lines of a block comment are comments, and the code after it is code', () => {
  const [open, close, code] = highlight('/* open\nstill comment */\nlet x = 1', 'ts')

  expect(open?.every(token => token.role === 'comment')).toBe(true)
  expect(close?.every(token => token.role === 'comment')).toBe(true)
  expect(code?.some(token => token.role === 'keyword' && token.text === 'let')).toBe(true)
})

test('a language nobody knows, or an empty one, is plain lines', () => {
  expect(highlight('a\nb', '')).toEqual([[{ text: 'a', role: 'plain' }], [{ text: 'b', role: 'plain' }]])
  expect(highlight('x', 'nope')).toEqual([[{ text: 'x', role: 'plain' }]])
})

test('a long shell output line is one plain token, and quick', () => {
  const line = 'a-'.repeat(20_000)
  const started = Date.now()
  const tokens = outputTokens(line)

  expect(tokens).toEqual([{ text: line, role: 'plain' }])
  expect(Date.now() - started).toBeLessThan(500)
})

// Gantt: dates past JavaScript's range and tasks past a thousand years are not drawn.

test('a normal gantt still parses', () => {
  const chart = parseMermaid('gantt\n  dateFormat YYYY-MM-DD\n  section A\n  Task :a1, 2024-01-01, 10d')

  expect(chart?.kind).toBe('gantt')
  expect(chart?.kind === 'gantt' ? chart.tasks.length : 0).toBe(1)
})

test('a gantt of old history is drawn, back to the year 0', () => {
  expect(parseMermaid('gantt\n  section A\n  Rome :a1, 0080-01-01, 10y\n  Rail :a2, 1850-01-01, 5y')?.kind).toBe('gantt')
})

test('a duration that runs past the date range is not a gantt, and does not run away', () => {
  const started = Date.now()
  const chart = parseMermaid('gantt\n  section A\n  Task :a1, 2024-01-01, 9999999999d')

  expect(chart).toBe(null)
  expect(Date.now() - started).toBeLessThan(2000)
})

test('a task of two hundred thousand years is not a gantt', () => {
  expect(parseMermaid('gantt\n  section A\n  Task :a1, 2024-01-01, 200000y')).toBe(null)
})

test('ticks over the longest span a task may take are few and quick', () => {
  const started = Date.now()
  const ticks = ticksOf(Date.UTC(2000, 0, 1), Date.UTC(2000, 0, 1) + 1000 * 365 * DAY, 800)

  expect(ticks.length).toBeLessThan(200)
  expect(Date.now() - started).toBeLessThan(500)
})

test('ticks end at the edge of time and at an invalid date', () => {
  const start = Date.UTC(2000, 0, 1)

  expect(ticksOf(start, 8.64e15, 800).length).toBeLessThan(200)
  expect(ticksOf(start, Number.NaN, 800)).toEqual([])
})

// Fences: a fence closes on a line of the same character, at least as long, and nothing else.

test('a four-backtick block holding a three-backtick block is one code block', () => {
  const [code] = codesOf('````md\n```ts\nx\n```\n````')

  expect(code).toEqual({ kind: 'code', lang: 'md', code: '```ts\nx\n```', raw: '````md\n```ts\nx\n```\n````' })
})

test('a tilde block holding a backtick block is one code block', () => {
  const [code] = codesOf('~~~\n```\nx\n```\n~~~')

  expect(code?.code).toBe('```\nx\n```')
  expect(codesOf('~~~\n```\nx\n```\n~~~').length).toBe(1)
})

test('a fence with text after it does not close', () => {
  const [code] = codesOf('```ts\na\n```ts\nb\n```')

  expect(code?.code).toBe('a\n```ts\nb')
})

test('the closing line is the one a fence ends on, so the blocks after it stay', () => {
  const lines = ['```', 'a', '```', 'b']

  expect(fenceEnd(lines, 0)).toBe(2)
  expect(fenceEnd(['````', '```', '````'], 0)).toBe(2)
  expect(fenceEnd(['```', '````'], 0)).toBe(1)
  expect(fenceEnd(['~~~', '```'], 0)).toBe(-1)
})

test('a fence indented in a list loses its indent from the code, and keeps it in raw', () => {
  const [code] = codesOf('- item\n\n   ```ts\n   const a = 1\n   ```')

  expect(code?.code).toBe('const a = 1')
  expect(code?.raw).toBe('   ```ts\n   const a = 1\n   ```')
})

test('a fence with no end stays text, as a streaming reply shows it', () => {
  const segments = splitReply('Here\n```ts\nconst a = 1')

  expect(segments).toEqual([{ kind: 'text', text: 'Here\n```ts\nconst a = 1' }])
})

test('a block after a four-backtick block with a three-backtick block inside keeps its heading', () => {
  const blocks = splitBlocks('````md\n```\nx\n```\n````\n\n# After', { prose: true })

  expect(blocks.at(-1)).toEqual({ kind: 'heading', level: 1, text: 'After' })
})

test('hard breaks leave a fence alone, even a line that looks like a fence', () => {
  expect(hardBreaks('````\n```\na\nb\n````\nc\nd')).toBe('````\n```\na\nb\n````\nc  \nd')
})

// Long inputs of the marker characters: each must finish quickly, so none may be quadratic.

const BIG = 100_000

const timed = (run: () => unknown): number => {
  const started = Date.now()

  run()

  return Date.now() - started
}

test('a cell of a hundred thousand paired-bold openers is read in time', () => {
  expect(timed(() => plainText('**a'.repeat(BIG / 3)))).toBeLessThan(200)
  expect(plainText('**a'.repeat(3))).toBe('aa**a')
})

test('a cell of backtick runs of growing length is read in time', () => {
  const cell: string[] = []

  for (let n = 1, size = 0; size < BIG; n++, size += n) {
    cell.push('`'.repeat(n), 'x')
  }

  expect(timed(() => plainText(cell.join('')))).toBeLessThan(200)
  expect(plainText('``a`b``c')).toBe('a`b c'.replace(' ', ''))
})

test('a long separator-like row is judged in time, and is not a table', () => {
  const rows = [`a | b`, `|-`.repeat(BIG / 2), `- `.repeat(BIG / 2), `-${' '.repeat(BIG)}|`]

  for (const row of rows) {
    expect(timed(() => splitReply(`a | b\n${row}`))).toBeLessThan(200)
  }

  expect(splitReply(`a | b\n${rows[0]}`).some(segment => segment.kind === 'table')).toBe(false)
})

test('a hundred thousand characters on one code line are highlighted in time', () => {
  const code = 'const a = "x" // '.repeat(BIG / 17)

  expect(timed(() => codeSvg(code, 'ts', palette, 480))).toBeLessThan(200)
})

// The gantt's dates stop at the years 0 to 9999: the end of time itself is not one.

test('a gantt task ending at the last representable time is not drawn', () => {
  expect(parseMermaid('gantt\n  dateFormat x\n  section A\n  Task :a1, 0, 8640000000000000')).toBe(null)
  expect(parseMermaid('gantt\n  dateFormat x\n  section A\n  Task :a1, 8640000000000000, 8640000000000001')).toBe(null)
})


test('a link shows its label, and a strike mark goes when it hugs a word', () => {
  expect(plainText('[docs](https://x.dev)')).toBe('docs')
  expect(plainText('~~old~~ and *new*')).toBe('old and *new*')
  expect(plainText('2 * 3 * 4')).toBe('2 * 3 * 4')
  expect(plainText('`[x](y) *z*`')).toBe('[x](y) *z*')
})

test('the copy of a table keeps its markdown, links and marks as written', () => {
  const [table] = splitReply('| a | b |\n|---|---|\n| [docs](https://x.dev) | ~~old~~ |')

  expect(tableMarkdown(table as Table)).toContain('| [docs](https://x.dev) | ~~old~~ |')
})

test('a single star that does not hug a word stays, in a cell and in a heading', () => {
  for (const text of ['src/*.ts, lib/*.ts', '5*x + y*2', 'foo*, bar*']) {
    expect(plainText(text)).toBe(text)
    expect(splitBlocks(`# ${text}`, { prose: true })).toEqual([{ kind: 'heading', level: 1, text }])
  }
})

test('a link shows its label, a code span keeps its link text, and an image shows its alt', () => {
  expect(plainText('[`c`](u)')).toBe('c')
  expect(plainText('`[label](url)`')).toBe('[label](url)')
  expect(plainText('[docs](https://en.wikipedia.org/wiki/A_(b))')).toBe('docs')
  expect(plainText('![img](u.png)')).toBe('img')
})

test('a long CSS line keeps its colors and is quick', () => {
  const lines = [
    '.a:hover{color:red;margin:0 0 4px}',
    'a:hover {',
    '@media (min-width: 600px) {',
    '  --main: #fff; /* x */ b { c: d }',
  ]

  for (const line of lines) {
    const [tokens] = highlight(line, 'css')

    expect(tokens?.map(token => token.text).join('')).toBe(line)
  }

  expect(highlight('.a{color:red}', 'css')[0]).toEqual([{ text: '.a{color:red}', role: 'plain' }])
  expect(highlight('.b{x:1}', 'css')[0]).toEqual([
    { text: '.b{x:', role: 'tag' },
    { text: '1', role: 'number' },
    { text: '}', role: 'plain' },
  ])

  const long = '.a{' + 'margin:0 1px 2px 3px;'.repeat(2000) + '}'
  const started = Date.now()
  highlight(long, 'css')

  expect(Date.now() - started).toBeLessThan(1500)
})
