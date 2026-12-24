// Finds the tables and fenced code in a reply so they can be drawn as cards; the rest
// stays markdown.

export type Align = 'left' | 'right' | 'center'

export type Table = { kind: 'table'; header: string[]; align: Align[]; rows: string[][] }

// `raw` is the fence as written, for the surfaces that keep Claude Code's own drawing.
export type Code = { kind: 'code'; lang: string; code: string; raw: string }

// `tex` is the formula alone; `raw` the block as written, kept for the copy button.
export type Math = { kind: 'math'; tex: string; raw: string }

export type Segment = { kind: 'text'; text: string } | Table | Code | Math

// Fences the desktop marks runnable with a Run button of its own. A card is an image and
// cannot carry it, so these keep Claude Code's drawing there.
const SHELLS = new Set(['bash', 'sh', 'shell', 'zsh', 'fish', 'console', 'powershell', 'pwsh', 'ps1', 'cmd', 'bat'])

export const isShell = (segment: Segment): boolean => segment.kind === 'code' && SHELLS.has(segment.lang)

// A table's separator row: dashes with optional colons, bars between the cells and at the
// ends. It is read piece by piece, so a long line costs no more than its length.
function isSeparator(line: string): boolean {
  let inner = line.trim()

  if (inner.startsWith('|')) {
    inner = inner.slice(1)
  }

  if (inner.endsWith('|')) {
    inner = inner.slice(0, -1)
  }

  return inner.split('|').every(cell => /^\s*:?-+:?\s*$/.test(cell))
}

// An opening fence: its indent, the run of backticks or tildes, and the info string.
const FENCE = /^(\s*)(`{3,}|~{3,})\s*([\w+#.-]*)/

// The line that closes the fence opened on line `i`: the same character, at least as many
// as the opener, and nothing else on the line. -1 while it is still open, which leaves the
// rest of the text as text, as a streaming reply needs.
export function fenceEnd(lines: readonly string[], i: number): number {
  const open = FENCE.exec(lines[i] ?? '')

  if (open === null) {
    return -1
  }

  const mark = open[2] ?? ''
  const close = new RegExp(`^\\s*${mark[0]}{${mark.length},}\\s*$`)

  for (let j = i + 1; j < lines.length; j++) {
    if (close.test(lines[j] ?? '')) {
      return j
    }
  }

  return -1
}

// Claude Code's own drawing keeps a line break the model wrote; the engine's Markdown
// reads a lone newline as a soft break and runs the two lines together. The two spaces
// that make it a hard break go on every line a paragraph carries on, so markdown the skin
// hands back keeps the shape it was written in. A line in a fence is left alone, where the
// spaces would be part of the code, and a line that already ends in a break keeps it.
export function hardBreaks(markdown: string): string {
  const lines = markdown.split('\n')
  // The last line of the fence being read; past it, lines are text again.
  let fenceAt = -1

  return lines
    .map((line, i) => {
      if (i <= fenceAt) {
        return line
      }

      if (FENCE.test(line)) {
        const end = fenceEnd(lines, i)

        fenceAt = end === -1 ? lines.length : end

        return line
      }

      // A blank line on either side already parts the two, and so does the end of the text.
      const parted = line.trim() === '' || (lines[i + 1] ?? '').trim() === ''

      return parted || / {2}$/.test(line) || line.endsWith('\\') ? line : `${line}  `
    })
    .join('\n')
}

// Every run of backticks in `text`, as its start and length.
function tickRuns(text: string): [number, number][] {
  const runs: [number, number][] = []
  let at = 0

  for (let next = text.indexOf('`', at); next !== -1; next = text.indexOf('`', at)) {
    let end = next

    while (text[end] === '`') {
      end++
    }

    runs.push([next, end - next])
    at = end
  }

  return runs
}

// The code spans of `text` as CommonMark closes them: a run of backticks opens a span, and
// the next run of the same length closes it. Each length keeps its place in its own list, so
// a run is passed once per length and a length with no closer left costs nothing more.
function codeSpans(text: string): { start: number; inner: [number, number]; end: number }[] {
  const runs = tickRuns(text)
  const byLength = new Map<number, number[]>()

  runs.forEach(([, length], k) => {
    const list = byLength.get(length) ?? []

    list.push(k)
    byLength.set(length, list)
  })

  const place = new Map<number, number>()
  const spans: { start: number; inner: [number, number]; end: number }[] = []
  let k = 0

  while (k < runs.length) {
    const [start, length] = runs[k] ?? [0, 0]
    const list = byLength.get(length) ?? []
    let at = place.get(length) ?? 0

    while (at < list.length && (list[at] ?? 0) <= k) {
      at++
    }

    place.set(length, at)

    if (at === list.length) {
      k++
      continue
    }

    const closer = list[at] ?? 0
    const [closeAt] = runs[closer] ?? [0, 0]

    spans.push({ start, inner: [start + length, closeAt], end: closeAt + length })
    k = closer + 1
  }

  return spans
}

// `part` with each paired `**text**` reduced to its text. An opener needs text straight after
// it and a closer needs text straight before it. When an opener finds no closer, no later one
// does either, so the scan stops there.
function bold(part: string): string {
  let out = ''
  let last = 0
  let from = 0

  for (let open = part.indexOf('**', from); open !== -1; open = part.indexOf('**', from)) {
    if (open + 2 >= part.length || /\s/.test(part[open + 2] ?? '')) {
      from = open + 1
      continue
    }

    let close = part.indexOf('**', open + 3)

    while (close !== -1 && /\s/.test(part[close - 1] ?? '')) {
      close = part.indexOf('**', close + 1)
    }

    if (close === -1) {
      break
    }

    out += part.slice(last, open) + part.slice(open + 2, close)
    last = close + 2
    from = last
  }

  return out + part.slice(last)
}

// A cell as the reader sees it. Text in a code span keeps every character as written, the
// ticks gone; a paired `**bold**` loses its stars, and a lone `**` or any `__` stays. `\|`
// is a bar, as the table's own escape means. Linear in the length of the cell.
export function plainText(cell: string): string {
  const text = cell.replace(/\\\|/g, '|')
  let out = ''
  let last = 0

  for (const span of codeSpans(text)) {
    out += bold(text.slice(last, span.start)) + text.slice(span.inner[0], span.inner[1])
    last = span.end
  }

  return (out + bold(text.slice(last))).trim()
}

// The raw cells of a table row, before they are read.
const rawCells = (line: string): string[] => {
  const inner = line.trim().replace(/^\|/, '').replace(/(?<!\\)\|$/, '')

  return inner.split(/(?<!\\)\|/)
}

export function cellsOf(line: string): string[] {
  return rawCells(line).map(plainText)
}

const alignOf = (cell: string): Align => {
  const spec = cell.trim()

  if (spec.startsWith(':') && spec.endsWith(':')) {
    return 'center'
  }

  return spec.endsWith(':') ? 'right' : 'left'
}

const fit = (cells: string[], width: number): string[] =>
  Array.from({ length: width }, (_, i) => cells[i] ?? '')

// `tables` off leaves tables as text; a fence `fence` turns down stays text too, so a
// reply can be split for its charts alone. `math` takes display formulas out as their own
// segments: ````math`` fences, `$$…$$` and `\[…\]`.
export type SplitOptions = { tables: boolean; fence: (lang: string, code: string) => boolean; math?: boolean }

const SPLIT_ALL: SplitOptions = { tables: true, fence: () => true }

export function splitReply(markdown: string, options: SplitOptions = SPLIT_ALL): Segment[] {
  const lines = markdown.split('\n')
  const segments: Segment[] = []
  let text: string[] = []
  let inFence = false

  const flush = () => {
    if (text.join('\n').trim() !== '') {
      segments.push({ kind: 'text', text: text.join('\n') })
    }

    text = []
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? ''
    const next = lines[i + 1] ?? ''

    const fence = FENCE.exec(line)

    if (options.math === true && !inFence) {
      const formula = displayMath(lines, i, fence)

      if (formula !== null) {
        flush()
        segments.push({ kind: 'math', tex: formula.tex, raw: lines.slice(i, formula.end + 1).join('\n') })
        i = formula.end
        continue
      }
    }

    // A closed fence becomes a code segment; one still streaming stays text.
    if (fence !== null && !inFence) {
      const close = fenceEnd(lines, i)

      if (close !== -1) {
        const lang = (fence[3] ?? '').toLowerCase()
        const code = unindent(lines.slice(i + 1, close), fence[1] ?? '')

        if (!options.fence(lang, code)) {
          text.push(...lines.slice(i, close + 1))
          i = close
          continue
        }

        flush()
        segments.push({ kind: 'code', lang, code, raw: lines.slice(i, close + 1).join('\n') })
        i = close
        continue
      }

      // Nothing closes it: the rest of the reply is its text, as a streaming reply shows.
      inFence = true
    }

    // The cells are split only where a table might start, which is rare in a long reply.
    const candidate = options.tables && !inFence && line.includes('|') && isSeparator(next)
    const header = candidate ? cellsOf(line) : []
    const isTable = candidate && header.length > 1 && rawCells(next).length === header.length

    if (!isTable) {
      text.push(line)
      continue
    }

    flush()

    const rows: string[][] = []
    i += 2

    while (i < lines.length && (lines[i] ?? '').includes('|') && (lines[i] ?? '').trim() !== '') {
      rows.push(fit(cellsOf(lines[i] ?? ''), header.length))
      i++
    }

    i--
    segments.push({ kind: 'table', header, align: cellsOf(next).map(alignOf), rows })
  }

  flush()

  return segments
}

const DISPLAY_OPEN = /^\s*(\$\$|\\\[)(.*)$/

// A fenced block's body with its opener's indent taken off each line, as a list's fence is
// indented with its item.
const unindent = (body: readonly string[], indent: string): string =>
  body.map(line => line.slice(Math.min(indent.length, /^[ \t]*/.exec(line)?.[0].length ?? 0))).join('\n')

// A display formula starting on line `i`: where it ends and the TeX inside. One still
// streaming (no closing delimiter yet) is not one, so it stays text until it closes.
function displayMath(lines: readonly string[], i: number, fence: RegExpExecArray | null): { tex: string; end: number } | null {
  const line = lines[i] ?? ''

  if (fence !== null) {
    if ((fence[3] ?? '').toLowerCase() !== 'math') {
      return null
    }

    const close = fenceEnd(lines, i)

    return close === -1 ? null : { tex: unindent(lines.slice(i + 1, close), fence[1] ?? ''), end: close }
  }

  const open = DISPLAY_OPEN.exec(line)

  if (open === null) {
    return null
  }

  const closer = open[1] === '$$' ? '$$' : '\\]'
  const rest = open[2] ?? ''
  const sameLine = rest.indexOf(closer)

  // Whole on one line, ` x `, with nothing but space after it.
  if (sameLine !== -1) {
    const tex = rest.slice(0, sameLine)

    return rest.slice(sameLine + closer.length).trim() === '' && tex.trim() !== '' ? { tex, end: i } : null
  }

  for (let j = i + 1; j < lines.length; j++) {
    const other = lines[j] ?? ''
    const at = other.indexOf(closer)

    if (at !== -1) {
      if (other.slice(at + closer.length).trim() !== '') {
        return null
      }

      const tex = [rest, ...lines.slice(i + 1, j), other.slice(0, at)].join('\n')

      return tex.trim() === '' ? null : { tex, end: j }
    }

    // A blank line ends a paragraph, and a formula with it.
    if (other.trim() === '') {
      return null
    }
  }

  return null
}

// Terminal cells a character takes: wide East Asian characters and emoji take two,
// combining marks, zero-width joiners and skin-tone modifiers none.
const WIDE: readonly (readonly [number, number])[] = [
  [0x1100, 0x115f],
  [0x2e80, 0x303e],
  [0x3041, 0x33ff],
  [0x3400, 0x4dbf],
  [0x4e00, 0x9fff],
  [0xa000, 0xa4cf],
  [0xa960, 0xa97f],
  [0xac00, 0xd7a3],
  [0xf900, 0xfaff],
  [0xfe10, 0xfe19],
  [0xfe30, 0xfe6f],
  [0xff00, 0xff60],
  [0xffe0, 0xffe6],
  [0x1f300, 0x1f64f],
  [0x1f680, 0x1f6ff],
  [0x1f900, 0x1f9ff],
  [0x1fa70, 0x1faff],
  [0x20000, 0x3fffd],
]

export const charWidth = (char: string): number => {
  const code = char.codePointAt(0) ?? 0

  if (/\p{Mn}|\p{Me}|\u200d|[\ufe00-\ufe0f]|\p{Emoji_Modifier}/u.test(char)) {
    return 0
  }

  return WIDE.some(([from, to]) => code >= from && code <= to) ? 2 : 1
}

export const widthOf = (text: string): number => [...text].reduce((sum, char) => sum + charWidth(char), 0)

// `text` cut to `width` cells, marked with an ellipsis where it lost text.
export function cutCell(text: string, width: number): string {
  if (widthOf(text) <= width) {
    return text
  }

  let kept = ''
  let used = 0

  for (const char of text) {
    const next = charWidth(char)

    if (used + next > width - 1) {
      break
    }

    kept += char
    used += next
  }

  return `${kept}…`
}

// Natural column widths, narrowed from the widest down until the table fits.
export function columnWidths(table: Table, maxWidth: number, gap: number): number[] {
  const widths = table.header.map((cell, col) =>
    Math.max(widthOf(cell), ...table.rows.map(row => widthOf(row[col] ?? ''))),
  )
  const budget = maxWidth - gap * (widths.length - 1)

  while (widths.reduce((sum, width) => sum + width, 0) > budget) {
    const widest = widths.indexOf(Math.max(...widths))

    if ((widths[widest] ?? 0) <= 3) {
      break
    }

    widths[widest] = (widths[widest] ?? 0) - 1
  }

  return widths
}

// Splits a word too long for its column into pieces that each fit.
function breakWord(word: string, width: number, measure: (text: string) => number): string[] {
  const pieces: string[] = []
  let piece = ''

  for (const char of word) {
    if (piece !== '' && measure(piece + char) > width) {
      pieces.push(piece)
      piece = char
    } else {
      piece += char
    }
  }

  return piece === '' ? pieces : [...pieces, piece]
}

// `text` as lines that fit `width`; past `maxLines`, the last line ends in `…`. `measure`
// is terminal cells by default; the desktop card passes its pixel measure.
export function wrapLines(text: string, width: number, maxLines: number, measure: (text: string) => number = widthOf): string[] {
  const lines: string[] = []
  let line = ''

  for (const word of text.split(/\s+/).filter(Boolean)) {
    const candidate = line === '' ? word : `${line} ${word}`

    if (measure(candidate) <= width) {
      line = candidate
      continue
    }

    if (line !== '') {
      lines.push(line)
    }

    const pieces = measure(word) <= width ? [word] : breakWord(word, width, measure)
    lines.push(...pieces.slice(0, -1))
    line = pieces.at(-1) ?? ''
  }

  const all = line === '' ? lines : [...lines, line]

  if (all.length <= maxLines) {
    return all.length === 0 ? [''] : all
  }

  const kept = all.slice(0, maxLines)
  const chars = [...(kept[maxLines - 1] ?? '')]

  while (chars.length > 0 && measure(`${chars.join('')}…`) > width) {
    chars.pop()
  }

  return [...kept.slice(0, -1), `${chars.join('')}…`]
}

export function padCell(text: string, width: number, align: Align): string {
  const cut = cutCell(text, width)
  const room = width - widthOf(cut)

  if (align === 'right') {
    return ' '.repeat(room) + cut
  }

  if (align === 'center') {
    const left = Math.floor(room / 2)

    return ' '.repeat(left) + cut + ' '.repeat(room - left)
  }

  return cut + ' '.repeat(room)
}

// What `/skin copy` puts on the clipboard: the whole reply, or with `code` its last code
// block; a message instead when there is nothing to copy.
export function copyOf(reply: string, code: boolean): { text: string } | { message: string } {
  if (reply.trim() === '') {
    return { message: 'Nothing to copy yet' }
  }

  if (!code) {
    return { text: reply }
  }

  const last = splitReply(reply).findLast((segment): segment is Code => segment.kind === 'code')

  return last === undefined ? { message: 'No code block in the last reply' } : { text: last.code }
}

// A table as it is drawn, boxed in monospace, for pasting where markdown does not render.
export function tableArt(table: Table): string {
  const widths = table.header.map((cell, col) => Math.max(widthOf(cell), ...table.rows.map(row => widthOf(row[col] ?? ''))))
  const rule = (left: string, mid: string, right: string) => `${left}${widths.map(width => '─'.repeat(width + 2)).join(mid)}${right}`
  const row = (cells: readonly string[]) => `│${widths.map((width, col) => ` ${padCell(cells[col] ?? '', width, table.align[col] ?? 'left')} `).join('│')}│`

  return [rule('╭', '┬', '╮'), row(table.header), rule('├', '┼', '┤'), ...table.rows.map(row), rule('╰', '┴', '╯')].join('\n')
}
