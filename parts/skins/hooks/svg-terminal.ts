import type { Palette } from './skin'
import { outputTokens, roleColors } from './highlight'
import { altText, CONTROL_SLOT, escape, HEADER_MID, fitText, MONO, pill, riseDelay, staggerEnd, staggerStep, strokeIcon, svgCard } from './svg-kit'

// A shell command's output as a terminal card: a status pill, the output in mono with
// stderr in the error colour, and long output folded to its head and tail.

const HEADER_H = 56
const LINE_H = 20
const CODE = 12.5
const HEAD = 6
const TAIL = 6
const PROMPT = '<path d="M5 7l5 5-5 5"/><path d="M12 18h7"/>'

// Escape sequences for colour and cursor moves, which a card cannot draw, and the window
// titles and character sets a shell sends.
const ANSI = /\u001b\[[0-9;?]*[A-Za-z]/g
const TITLE = /\u001b\][^\u0007\u001b]*(?:\u0007|\u001b\\)/g
const CHARSET = /\u001b[()][0-9A-Za-z]/g
// Every other control character a card cannot draw. Tab, newline and carriage return stay: the
// lines are split on the last two, and tabs become spaces.
const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/g


export type ShellOutput = { stdout: string; stderr: string; interrupted: boolean; timedOutAfterMs?: number; returnCodeInterpretation?: string }

export function shellOutputOf(output: unknown): ShellOutput | null {
  const record = (typeof output === 'object' && output !== null ? output : {}) as Record<string, unknown>

  if (typeof record.stdout !== 'string' || typeof record.stderr !== 'string') {
    return null
  }

  return {
    stdout: record.stdout,
    stderr: record.stderr,
    interrupted: record.interrupted === true,
    ...(typeof record.timedOutAfterMs === 'number' ? { timedOutAfterMs: record.timedOutAfterMs } : {}),
    ...(typeof record.returnCodeInterpretation === 'string' ? { returnCodeInterpretation: record.returnCodeInterpretation } : {}),
  }
}

export type Folded<T> = T | { fold: number }

// The first `head` and last `tail` lines with a count of the rest between them. A single
// hidden line is shown instead: its fold row would take the same room.
export function foldLines<T>(lines: readonly T[], head: number, tail: number): Folded<T>[] {
  const hidden = lines.length - head - tail

  return hidden <= 1 ? [...lines] : [...lines.slice(0, head), { fold: hidden }, ...lines.slice(lines.length - tail)]
}

// A stream's lines, escape codes stripped and trailing blank lines dropped. A carriage return
// that is not part of a line end starts the line over, so the line keeps what follows the
// last piece of it that has text.
export function streamLines(text: string, isErr: boolean): { text: string; isErr: boolean }[] {
  // One pass over the known sequences; the control strip then takes any escape a pair left behind.
  const lines = text
    .replace(TITLE, '')
    .replace(CHARSET, '')
    .replace(ANSI, '')
    .replace(CONTROL, '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map(line => line.split('\r').filter(piece => piece !== '').at(-1) ?? '')
    .map(line => line.replace(/\t/g, '  '))
  const end = lines.length - [...lines].reverse().findIndex(line => line.trim() !== '')

  return lines.every(line => line.trim() === '') ? [] : lines.slice(0, end).map(line => ({ text: line, isErr }))
}

export function outputLines(output: ShellOutput): Folded<{ text: string; isErr: boolean }>[] {
  return foldLines([...streamLines(output.stdout, false), ...streamLines(output.stderr, true)], HEAD, TAIL)
}

// `hasControl` leaves the header's right corner free for a Copy button laid over it.
// `colour` picks out paths, numbers and verdicts in stdout with the skin's colours.
export function terminalSvg(
  output: ShellOutput,
  isErrored: boolean,
  palette: Palette,
  width: number,
  hasControl = false,
  colour = false,
): { source: string; alt: string; entranceMs: number } {
  const lines = outputLines(output)
  const step = staggerStep(Math.max(1, lines.length), 22)
  const status = output.interrupted
    ? { text: 'interrupted', color: palette.warn }
    : output.timedOutAfterMs !== undefined
      ? { text: 'timed out', color: palette.warn }
      : isErrored
        ? { text: 'failed', color: palette.err }
        : { text: 'ok', color: palette.ok }

  const rows = (lines.length === 0 ? [{ text: 'no output', isErr: false, isNote: true }] : lines).map((line, i) => {
    const top = HEADER_H + 6 + i * LINE_H

    if ('fold' in line) {
      return `<g class="rise" ${riseDelay(i, step)}><text x="20" y="${top + 14}" font-size="11.5" style="fill:${palette.muted}">⋯  ${line.fold} more lines</text></g>`
    }

    const color = 'isNote' in line ? palette.muted : line.isErr ? palette.err : palette.fg
    const text = fitText(line.text, width - 40, true, CODE)
    const body =
      colour && !line.isErr && !('isNote' in line)
        ? outputTokens(text)
            .map(token => `<tspan style="fill:${roleColors(palette)[token.role]}">${escape(token.text)}</tspan>`)
            .join('')
        : escape(text)

    return `<g class="rise" ${riseDelay(i, step)}><text x="20" y="${top + 14}" font-family="${MONO}" font-size="${CODE}" style="fill:${color}" xml:space="preserve">${body}</text></g>`
  })

  const height = HEADER_H + 6 + Math.max(1, lines.length) * LINE_H + 10
  const note = output.returnCodeInterpretation === undefined ? 'Output' : `Output · ${output.returnCodeInterpretation}`
  const header = [
    strokeIcon(PROMPT, 16, HEADER_MID - 9, 18, palette.fg),
    `<text x="42" y="${HEADER_MID + 4}" font-size="12" style="fill:${palette.muted};letter-spacing:.04em">${escape(note)}</text>`,
    pill(width - 16 - (hasControl ? CONTROL_SLOT : 0), HEADER_MID - 10, status.text, status.color),
    `<line x1="0" y1="${HEADER_H - 0.5}" x2="${width}" y2="${HEADER_H - 0.5}" stroke="${palette.muted}" stroke-opacity=".3"/>`,
  ].join('')

  return {
    source: svgCard(width, height, palette, '', header + rows.join('')),
    alt: altText(lines.map(line => ('fold' in line ? `… ${line.fold} more lines` : line.text)).join('\n') || 'no output'),
    entranceMs: staggerEnd(Math.max(1, lines.length), step),
  }
}
