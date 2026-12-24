import { charWidth, widthOf } from './markdown'
import { highlight, roleColors } from './highlight'
import type { Token } from './highlight'
import type { Palette } from './skin'
import { altText, CONTROL_SLOT, escape, HEADER_MID, fitText, MONO, riseDelay, staggerEnd, staggerStep, svgCard, tint } from './svg-kit'

// A fenced code block as a card: the language and line count in a header, line numbers
// in a gutter, and light highlighting of comments, strings, numbers and keywords.

const HEADER_H = 56
const LINE_H = 20
const CODE = 12.5
const MAX_LINES = 80

// The start of `text` that fits `max` cells, and at most four characters for each cell, so a
// run of zero-width marks is cut too.
function prefix(text: string, max: number): string {
  let used = 0
  let count = 0
  let out = ''

  for (const char of text) {
    used += charWidth(char)
    count++

    if (used > max || count > 4 * max) {
      break
    }

    out += char
  }

  return out
}

// Cuts a token list to `max` cells, ending in an ellipsis when it lost text.
function cutTokens(tokens: readonly Token[], max: number): Token[] {
  let room = max
  const kept: Token[] = []

  for (const token of tokens) {
    if (room <= 0) {
      break
    }

    const width = widthOf(token.text)

    if (width <= room) {
      kept.push(token)
      room -= width
    } else {
      kept.push({ text: `${prefix(token.text, room - 1)}…`, role: token.role })
      room = 0
    }
  }

  return kept
}

// `hasControl` leaves the header's right corner free for a Copy button laid over it.
// `maxLines` cuts the card short of its usual 80 lines, for a block folded under it.
export function codeSvg(
  code: string,
  lang: string,
  palette: Palette,
  width: number,
  hasControl = false,
  maxLines = MAX_LINES,
): { source: string; width: number; height: number; alt: string; entranceMs: number } {
  const all = code.replace(/\t/g, '  ').split('\n')
  const lines = all.slice(0, maxLines)
  const step = staggerStep(lines.length, 12)
  const gutter = String(all.length).length * 8 + 24
  const maxChars = Math.floor((width - gutter - 24) / (CODE * 0.6))
  // Only the lines drawn are highlighted, and each only up to the two cells past what fits
  // (a wide character can take two), so the ellipsis still shows. A string or comment that opens past that cut may
  // colour the lines after it wrongly; that is the price of a long line.
  const shown = lines.map(line => prefix(line, Math.max(0, maxChars + 2)))
  const tokens = highlight(shown.join('\n'), lang)
  const color = roleColors(palette)

  const rows = lines.map((_, i) => {
    const top = HEADER_H + 8 + i * LINE_H
    const spans = cutTokens(tokens[i] ?? [], maxChars)
      .map(
        token =>
          `<tspan style="fill:${color[token.role]}${token.role === 'keyword' ? ';font-weight:600' : ''}${token.role === 'comment' ? ';font-style:italic' : ''}">${escape(token.text)}</tspan>`,
      )
      .join('')

    return `<g class="rise" ${riseDelay(i, step, 60)}><text x="${gutter - 12}" y="${top + 14}" text-anchor="end" font-family="${MONO}" font-size="11" style="fill:${palette.muted};fill-opacity:.7">${i + 1}</text><text x="${gutter}" y="${top + 14}" font-family="${MONO}" font-size="${CODE}" xml:space="preserve">${spans}</text></g>`
  })

  const hidden = all.length - lines.length
  const footer =
    hidden > 0
      ? `<text x="${gutter}" y="${HEADER_H + 8 + lines.length * LINE_H + 14}" font-size="11.5" style="fill:${palette.muted}">${hidden} more lines</text>`
      : ''
  const height = HEADER_H + 8 + lines.length * LINE_H + (hidden > 0 ? 28 : 10)
  const header = [
    `<text x="16" y="${HEADER_MID + 4}" font-size="11" style="fill:${palette.muted};letter-spacing:.1em;font-weight:600">${escape((lang || 'code').toUpperCase())}</text>`,
    `<text x="${width - 16 - (hasControl ? CONTROL_SLOT : 0)}" y="${HEADER_MID + 4}" text-anchor="end" font-size="11" style="fill:${palette.muted}">${all.length} line${all.length === 1 ? '' : 's'}</text>`,
    `<line x1="0" y1="${HEADER_H - 0.5}" x2="${width}" y2="${HEADER_H - 0.5}" stroke="${palette.muted}" stroke-opacity=".3"/>`,
    `<g transform="translate(0 ${HEADER_H})">${tint(palette, 0, gutter - 4, height - HEADER_H, 0.04)}</g>`,
  ].join('')

  return {
    source: svgCard(width, height, palette, '', header + rows.join('') + footer),
    width,
    height,
    // The alt keeps about 500 characters, so only the start of the code is measured.
    alt: altText(`${lang || 'code'}:\n${fitText(code.slice(0, 4000), 4000, true, CODE)}`),
    entranceMs: staggerEnd(lines.length, step, 60),
  }
}
