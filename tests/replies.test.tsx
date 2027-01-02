import { expect, test } from 'claude-code/testing'

import { splitBlocks } from '../parts/skins/hooks/blocks'
import type { Block } from '../parts/skins/hooks/blocks'
import { DEFAULT_PREFS } from '../parts/skins/hooks/command'
import { fenceDiff, newOnly } from '../parts/skins/hooks/diff-fence'
import { FENCE, splitReply } from '../parts/skins/hooks/markdown'
import type { Code, Table } from '../parts/skins/hooks/markdown'
import { inlineMath, linear, parseTex } from '../parts/skins/hooks/math'
import { replySegments } from '../parts/skins/hooks/reply'
import { tableMarkdown } from '../parts/skins/hooks/rows'
import { foldLines, outputLines } from '../parts/skins/hooks/svg-terminal'
import { usageSvg } from '../parts/skins/hooks/svg-usage'
import github from '../parts/skins/hooks/themes/github'

const palette = github.palette

// The text of each drawn line of a paragraph block.
const linesOf = (block: Block | undefined) =>
  block?.kind === 'paragraph' ? block.lines.map(line => line.runs.map(run => run.text).join('')) : []

// A backtick fence needs no backtick after it on its line; a tilde fence may have one.
test('a line of code in backticks inside a sentence is not a fence', () => {
  const segments = splitReply('```ls``` lists files.\n\nThen run:\n\n```js\nfoo()\n```')

  expect(segments).toHaveLength(2)
  expect(segments[0]?.kind).toBe('text')
  expect(segments[0]?.kind === 'text' && segments[0].text).toContain('lists files.')
  expect(segments[0]?.kind === 'text' && segments[0].text).toContain('Then run:')
  expect(segments[1]?.kind).toBe('code')
  expect((segments[1] as Code).lang).toBe('js')
  expect((segments[1] as Code).code).toBe('foo()')
})

test('the first two paragraphs of such a reply are both drawn, with no text lost', () => {
  const blocks = splitBlocks('```ls``` lists files.\n\nThen run:', { prose: true })

  expect(blocks.map(block => block.kind)).toEqual(['paragraph', 'paragraph'])
  expect(linesOf(blocks[0])).toEqual(['ls lists files.'])
  expect(linesOf(blocks[1])).toEqual(['Then run:'])
})

test('a four-backtick fence, a tilde fence with a backtick in its info, and an open fence still open', () => {
  expect(FENCE.test('````')).toBe(true)
  expect(FENCE.test('~~~js `x`')).toBe(true)
  expect(FENCE.test('```js title=x')).toBe(true)

  const four = splitReply('````\nx\n````')
  expect(four.map(segment => segment.kind)).toEqual(['code'])

  const tilde = splitReply('~~~js `x`\nfoo\n~~~')
  expect((tilde[0] as Code).lang).toBe('js')

  const open = splitReply('```js title=x\nfoo()')
  expect(open.map(segment => segment.kind)).toEqual(['text'])
})

// Lines of a paragraph stay as written, as Claude Code keeps them in the terminal.
test('a terminal paragraph keeps each of its lines', () => {
  const blocks = splitBlocks('Branch: main\nStatus: clean\nAhead: 2', { prose: true })

  expect(blocks).toHaveLength(1)
  expect(linesOf(blocks[0])).toEqual(['Branch: main', 'Status: clean', 'Ahead: 2'])
})

test('bold that runs over a line break is bold on both lines', () => {
  const blocks = splitBlocks('**one\ntwo** three', { prose: true })
  const block = blocks[0]

  expect(block?.kind === 'paragraph' && block.lines).toHaveLength(2)
  expect(block?.kind === 'paragraph' && block.lines[0]?.runs).toEqual([{ style: 'bold', text: 'one' }])
  expect(block?.kind === 'paragraph' && block.lines[1]?.runs[0]).toEqual({ style: 'bold', text: 'two' })
  expect(linesOf(block)).toEqual(['one', 'two three'])
})

test('a wrapped bullet still continues its item', () => {
  const blocks = splitBlocks('- first item\n  continues here', { prose: true })
  const block = blocks[0]

  expect(block?.kind === 'paragraph' && block.lines).toHaveLength(1)
  expect(linesOf(block)).toEqual(['first item continues here'])
})

test('a paragraph of 2,000 lines is read in under 500 ms', () => {
  const text = Array.from({ length: 2000 }, (_, i) => `line ${i} with **bold** and \`code\``).join('\n')
  const started = performance.now()
  const blocks = splitBlocks(text, { prose: true })

  expect(performance.now() - started).toBeLessThan(500)
  expect(blocks[0]?.kind === 'paragraph' && blocks[0].lines).toHaveLength(2000)
})

// Several files in one fence: one name would be wrong, so the fence stays a code block.
test('two files with diff lines are left a code block', () => {
  const diff = fenceDiff(['diff --git a/a.txt b/a.txt', 'index 111..222 100644', '--- a/a.txt', '+++ b/a.txt', '@@ -1 +1 @@', '-a', '+b', 'diff --git a/c.txt b/c.txt', 'index 333..444 100644', '--- a/c.txt', '+++ b/c.txt', '@@ -1 +1 @@', '-c', '+d'].join('\n'))

  expect(diff).toBeNull()
})

test('two files without diff lines are left a code block too', () => {
  const diff = fenceDiff(['--- a', '+++ b', '@@ -1 +1 @@', '-a', '+b', '--- c', '+++ d', '@@ -1 +1 @@', '-c', '+d'].join('\n'))

  expect(diff).toBeNull()
})

test('one file keeps its path', () => {
  const diff = fenceDiff(['diff --git a/x.ts b/x.ts', '--- a/x.ts', '+++ b/x.ts', '@@ -1 +1 @@', '-a', '+b'].join('\n'))

  expect(diff?.hunks.map(hunk => hunk.lines)).toEqual([['-a', '+b']])
  expect(diff?.path).toBe('x.ts')
})

test('a removed line written as "--- old" inside a hunk is still a removed line', () => {
  const diff = fenceDiff(['@@ -1,2 +1,2 @@', '--- old', '+new', ' same'].join('\n'))

  expect(diff?.hunks[0]?.lines).toEqual(['--- old', '+new', ' same'])
  expect(diff && newOnly(diff)).toBe('new\nsame')
})

// A table's separator keeps each column's alignment.
test('the table copy keeps left, centre and right alignment in its separator row', () => {
  const table: Table = { kind: 'table', header: ['a', 'b', 'c'], align: ['left', 'center', 'right'], rows: [['1', '2', '3']] }

  expect(tableMarkdown(table)).toBe('| a | b | c |\n| --- | :-: | --: |\n| 1 | 2 | 3 |')
})

test('a column with no alignment entry copies as left', () => {
  const table: Table = { kind: 'table', header: ['a', 'b'], align: ['right'], rows: [['1', '2']] }

  expect(tableMarkdown(table)).toBe('| a | b |\n| --: | --- |\n| 1 | 2 |')
})

// Terminal output: the head and tail show, and a single hidden line is shown rather than folded.
test('terminal output folds past 13 lines to its head and tail', () => {
  const lines = (count: number) => Array.from({ length: count }, (_, i) => `l${i}`).join('\n')
  const output = (count: number) => ({ stdout: lines(count), stderr: '', interrupted: false })

  expect(outputLines(output(13))).toHaveLength(13)

  const folded = outputLines(output(14))
  expect(folded).toHaveLength(13)
  expect(folded[6]).toEqual({ fold: 2 })
  expect(folded[0]).toEqual({ text: 'l0', isErr: false })
  expect(folded[12]).toEqual({ text: 'l13', isErr: false })
})

test('foldLines keeps a head of 6 and tail of 6, with the count between', () => {
  const lines = Array.from({ length: 14 }, (_, i) => i)

  expect(foldLines(lines, 6, 6)).toEqual([0, 1, 2, 3, 4, 5, { fold: 2 }, 8, 9, 10, 11, 12, 13])
})

// The usage ring is animated by its own stroke, not by a custom property.
test('a usage ring has no custom property left', () => {
  const svg = usageSvg({ label: '5h', percent: 50 }, palette)

  expect(svg.source).not.toContain('--len')
})

test('a very long run of backticks is read in time', () => {
  const text = '`'.repeat(100_000) + 'a`'
  let took = Infinity

  for (let i = 0; i < 3 && took >= 300; i += 1) {
    const started = performance.now()
    splitReply(text)
    took = Math.min(took, performance.now() - started)
  }

  expect(took < 300).toBe(true)
})

test('shell variables in braces are not read as a formula', () => {
  expect(inlineMath('Set ${HOME_DIR}/${USER} first')).toBe('Set ${HOME_DIR}/${USER} first')
  expect(inlineMath('cd ${BUILD_DIR}/${TARGET}')).toBe('cd ${BUILD_DIR}/${TARGET}')
  expect(inlineMath('so $x_1$ here')).not.toBe('so $x_1$ here')
})

test('TeX names that an object inherits read as plain text, without a throw', () => {
  expect(() => inlineMath('so $\\constructor$ here')).not.toThrow()
  expect(() => inlineMath('$\\toString x$')).not.toThrow()
  expect(() => parseTex('\\begin{constructor} a \\end{constructor}')).not.toThrow()
  expect(() => parseTex('\\mathbb{x}\\valueOf')).not.toThrow()
  expect(inlineMath('so $\\constructor$ here')).toContain('constructor')
})

test('a terminal reply past the markdown cap is left to Claude Code, in under 500 ms', () => {
  // Long lines of words with bold that is never closed are what took seconds to read.
  const text = `${'word 1 2 3 file.ts **x '.repeat(400)}\n`.repeat(8)
  const started = performance.now()
  const segments = replySegments(text, DEFAULT_PREFS, 'terminal')

  expect(performance.now() - started).toBeLessThan(500)
  expect(segments).toBeNull()
})
