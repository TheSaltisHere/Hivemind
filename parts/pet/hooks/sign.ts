// The sign the pet holds up when a usage limit is nearly spent: its two lines in pixels, and when it is due.
import { fmtResetIn, limitLabel } from '../../flightdeck/hooks/core'
import { DARK, EDGE, WHITE, WOOD } from './pixels'
import type { At, Pixel } from './pixels'

export type Limit = { kind: string; pct: number; resetsAt: number | null }
export type DueLimit = Limit & { resetsAt: number }

export const WARN_AT = 80 // percent
const SAME_WINDOW = 60 * 60_000 // a reset this close to a warned one is the same window
const KINDS: ReadonlySet<string> = new Set(['five_hour', 'seven_day'])

/** Whether two resets are one window. */
export const isSameWindow = (a: number, b: number): boolean => Math.abs(a - b) <= SAME_WINDOW

// 3 wide, 5 tall; a space is an empty column between characters.
const GLYPHS: Record<string, string[]> = {
  '0': ['###', '#.#', '#.#', '#.#', '###'],
  '1': ['.#.', '##.', '.#.', '.#.', '###'],
  '2': ['###', '..#', '###', '#..', '###'],
  '3': ['###', '..#', '###', '..#', '###'],
  '4': ['#.#', '#.#', '###', '..#', '..#'],
  '5': ['###', '#..', '###', '..#', '###'],
  '6': ['###', '#..', '###', '#.#', '###'],
  '7': ['###', '..#', '.#.', '.#.', '.#.'],
  '8': ['###', '#.#', '###', '#.#', '###'],
  '9': ['###', '#.#', '###', '..#', '###'],
  h: ['#..', '#..', '###', '#.#', '#.#'],
  m: ['...', '###', '###', '#.#', '#.#'],
  d: ['..#', '..#', '###', '#.#', '###'],
  '%': ['#.#', '..#', '.#.', '#..', '#.#'],
  ' ': ['...', '...', '...', '...', '...'],
}

/** The two lines the sign shows: the window and its percent, and the time left until it resets. */
export function signLines(limit: Limit, now: number): [string, string] {
  return [`${limitLabel(limit.kind)} ${Math.min(100, Math.floor(limit.pct))}%`, fmtResetIn(limit.resetsAt, now)]
}

/** The limit to warn about now, if any: nearly spent, its reset still to come, and not warned of in this window yet. */
export function dueLimit(limits: Limit[], warned: Record<string, number>, now: number): DueLimit | undefined {
  let due: DueLimit | undefined

  for (const limit of limits) {
    if (!KINDS.has(limit.kind) || limit.pct < WARN_AT || limit.resetsAt === null || limit.resetsAt <= now) continue

    const was = warned[limit.kind]

    if (was !== undefined && isSameWindow(was, limit.resetsAt)) continue

    if (due === undefined || limit.pct > due.pct) {
      due = { ...limit, resetsAt: limit.resetsAt }
    }
  }

  return due
}

/** The reset a used-up limit waits for: the fullest limit nearly spent with a reset to come; of two equally full, the later. */
export function spentUntil(limits: Limit[], now: number): number | null {
  let spent: DueLimit | undefined

  for (const limit of limits) {
    if (!KINDS.has(limit.kind) || limit.pct < WARN_AT || limit.resetsAt === null || limit.resetsAt <= now) continue

    if (spent === undefined || limit.pct > spent.pct || (limit.pct === spent.pct && limit.resetsAt > spent.resetsAt)) {
      spent = { ...limit, resetsAt: limit.resetsAt }
    }
  }

  return spent?.resetsAt ?? null
}

/** The board on the pet's own pixel grid: white with an edge, two dark lines, and a wood pole to its raised hand. */
export function signPixels(at: At, lines: [string, string]): Pixel[] {
  const longest = Math.max(...lines.map(line => [...line].length))
  const width = longest * 4 + 5
  const left = 16 - width / 2
  const isOneLine = lines[1] === ''

  return [
    at(left, -23, width, 17, EDGE),
    at(left + 1, -22, width - 2, 15, WHITE),
    ...textPixels(at, lines[0], isOneLine ? -17 : -20.5),
    ...(isOneLine ? [] : textPixels(at, lines[1], -13.5)),
    at(28.2, -6, 1.6, 8, WOOD),
  ]
}

/** One line of text, centred on the board, with the dark pixels of each row merged into runs. */
function textPixels(at: At, text: string, top: number): Pixel[] {
  const glyphs = [...text].map(character => GLYPHS[character] ?? GLYPHS[' '] ?? [])

  if (glyphs.length === 0) return []

  const width = glyphs.length * 4 - 1
  const left = 16 - width / 2

  return Array.from({ length: 5 }).flatMap((_, row) =>
    [...glyphs.map(glyph => glyph[row] ?? '...').join('.').matchAll(/#+/g)].map(run =>
      at(left + (run.index ?? 0), top + row, run[0].length, 1, DARK),
    ),
  )
}
