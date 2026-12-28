// What a theme's drawings are made with. All sizes are CSS pixels; nothing here touches `$`.
import type { AgentCard } from '../../types'
import type { Bar } from '../flightdeck/hooks/stats'

/** A column and a row of the dashboard. */
export const CELL = 8
export const ROW = 20

export type Mark = { hue: string; kind: 'full' | 'hollow' | 'lit' }
export type Checked = { hue: string; isDim: boolean; isDenied: boolean }

/** The dashboard's things as a theme draws them, each a whole SVG document, one row high where nothing else is said. A share is 0 to 1, and is held to that. */
export type Art = {
  /** Behind a panel's words. A panel's height is not known while drawing, so it is taller than any and cut off. */
  fill: (width: number, hue: string) => string
  /** A panel's upper or lower edge with its two corners, `EDGE` high and `OUT` wider than the panel on each side. */
  edge: (width: number, hue: string, isTop: boolean) => string
  /** `pace` is where an even pace would stand. */
  bar: (width: number, share: number, o: { isHot: boolean; isMoving: boolean; pace?: number | undefined }) => string
  /** A helper's way, from when it began to where it is. */
  helper: (width: number, from: number, to: number, state: AgentCard['status']) => string
  /** Permission checks, `CHECK` apart. */
  checks: (list: readonly Checked[]) => string
  /** `PULSE` high. */
  pulse: (width: number, list: readonly Bar[]) => string
  level: (width: number, share: number) => string
  /** The architect's line: `◆` where it was asked, `━` while it was thinking. */
  consults: (width: number, line: string, isMoving: boolean) => string
  effort: (steps: number, of: number) => string
  /** How soon the last answer began: the sooner, the more flies there. */
  speed: (width: number, ttftMs: number) => string
  /** Small marks before a word, `MARK` apart. */
  marks: (list: readonly Mark[]) => string
}

export const FILL_HEIGHT = 1200
export const EDGE = 18
export const OUT = 3
export const CHECK = 18
export const PULSE = 76
export const MARK = 12
export const EFFORT = 28

export const held = (share: number): number => (Number.isFinite(share) ? Math.max(0, Math.min(1, share)) : 0)
/** A number as short as a drawing needs it. */
export const n = (value: number): string => String(Math.round(value * 10) / 10)

/** One color of two, `share` of the second. */
export function mix(a: string, b: string, share: number): `#${string}` {
  const part = (color: string, i: number) => parseInt(color.slice(i, i + 2), 16)

  return `#${[1, 3, 5].map(i => Math.round(part(a, i) * (1 - share) + part(b, i) * share).toString(16).padStart(2, '0')).join('')}`
}

export const lit = (color: string, share: number) => mix(color, '#ffffff', share)
export const dark = (color: string, share: number) => mix(color, '#000000', share)

/** A whole picture. It fills the width it is given, whatever a column measures there. */
export const svg = (width: number, height: number, body: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n(width)} ${height}" width="4000" height="${height}" preserveAspectRatio="none">${body}</svg>`

export const path = (d: string, fill: string, more = ''): string => `<path d="${d}" fill="${fill}"${more}/>`
export const stroke = (d: string, color: string, width: number, more = ''): string =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"${more}/>`
export const circle = (x: number, y: number, r: number, fill: string, more = ''): string => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${fill}"${more}/>`
export const rect = (x: number, y: number, w: number, h: number, fill: string, more = ''): string =>
  `<rect x="${n(x)}" y="${n(y)}" width="${n(Math.max(0, w))}" height="${n(Math.max(0, h))}" fill="${fill}"${more}/>`
export const poly = (points: readonly (readonly [number, number])[], fill: string): string => path(`M${points.map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}Z`, fill)
export const at = (x: number, y: number, scale: number, body: string, more = ''): string => `<g transform="translate(${n(x)} ${n(y)}) scale(${scale})"${more}>${body}</g>`
/** Colors from left to right, or from top to bottom. */
export const blend = (id: string, colors: readonly string[], isDown = false): string =>
  `<linearGradient id="${id}"${isDown ? ' x2="0" y2="1"' : ''}>${colors.map((color, i) => `<stop offset="${n(i / (colors.length - 1))}" stop-color="${color}"/>`).join('')}</linearGradient>`

/** The same number between 0 and 1 for the same seed, every time. */
export function chance(seed: number): number {
  const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453

  return value - Math.floor(value)
}

export const range = (count: number): number[] => Array.from({ length: Math.max(0, Math.floor(count)) }, (_, i) => i)

/** A rectangle as part of a path. */
export const block = (x: number, y: number, w: number, h: number): string => `M${n(x)} ${n(y)}h${n(w)}v${n(h)}h${n(-w)}Z`

/** A star around 0, 0 as a path: its points `r` away, and `inner` of that between them. */
export const star = (r: number, inner = 0.34, points = 4): string =>
  `M${range(points * 2).map(i => {
    const angle = (i * Math.PI) / points - Math.PI / 2
    const far = i % 2 ? r * inner : r

    return `${n(Math.cos(angle) * far)} ${n(Math.sin(angle) * far)}`
  }).join('L')}Z`

/** Where an even pace would stand, over a bar. */
export const pointer = (x: number, color: string): string => poly([[x - 3.5, 0], [x + 3.5, 0], [x, 4]], color)

/** A panel's four corners outside its round border, in the color behind it: a drawing behind a panel is cut off square. */
export function corners(width: number, ground: string, isTop: boolean): string {
  const [edge, turn, R] = [isTop ? OUT : EDGE - OUT, isTop ? 1 : -1, 12]
  // A point larger than the corner, so that no hairline of the panel is left beside it.
  const corner = (x: number, side: number) => `M${n(x - side)} ${edge - turn}h${side * (R + 1)}v${turn}A${R} ${R} 0 0 ${side === turn ? 0 : 1} ${n(x)} ${edge + turn * R}h${-side}Z`

  return path(corner(OUT, 1) + corner(width + OUT, -1), ground)
}

/** Where things stand in a helper's lane. One that is short has room for the helper alone. */
export function lane(width: number, from: number, to: number) {
  const isShort = width < 72
  const [first, last] = [21, isShort ? width - 21 : width - 40]
  const xOf = (share: number) => first + held(share) * Math.max(0, last - first)

  return { isShort, start: xOf(from), stop: xOf(to), end: width - 13 }
}

/** Where along `width` the architect was asked, and where it was thinking. */
export function placed(line: string, width: number) {
  const cells = [...line].map((cell, i, all) => ({ cell, x: (i / Math.max(1, all.length - 1)) * width }))

  return { asked: cells.filter(c => c.cell === '◆').map(c => c.x), thinking: cells.filter(c => c.cell === '━').map(c => c.x) }
}

/** Marks, each drawn by `one` around 0, 0. Behind one that is lit a light comes and goes. */
export const marksOf = (list: readonly Mark[], one: (hue: string, isHollow: boolean) => string): string =>
  svg(
    Math.max(1, list.length) * MARK,
    ROW,
    (list.some(mark => mark.kind === 'lit') ? '<style>.lit{animation:lit 2s ease-in-out infinite}@keyframes lit{50%{opacity:.1}}</style>' : '') +
      list.map(({ hue, kind }, i) => at(5 + i * MARK, ROW / 2, 1, (kind === 'lit' ? circle(0, 0, 5, hue, ' class="lit" opacity=".4"') : '') + one(hue, kind === 'hollow'))).join(''),
  )

/**
 * The permissions, each drawn by `one` around 0, 0 and `over` on it: one drawing per color, used again for all of it.
 * `x`, `y` and `size` place the first; `under` lies below them all.
 */
export function checksOf(
  list: readonly Checked[],
  o: { x: number; y: number; size: number; one: (hue: string) => string; over: (check: Checked) => string; under?: string },
): string {
  const hues = [...new Set(list.map(check => check.hue))]

  return svg(
    Math.max(1, list.length) * CHECK,
    ROW,
    `<defs>${hues.map((hue, i) => `<g id="c${i}">${o.one(hue)}</g>`).join('')}</defs>${o.under ?? ''}` +
      list.map((check, i) => at(o.x + i * CHECK, o.y, o.size, `<use href="#c${hues.indexOf(check.hue)}"/>${o.over(check)}`, check.isDim ? ' opacity=".5"' : '')).join(''),
  )
}

/** A helper's color, by how it is doing. */
export const hueOf = (state: AgentCard['status'], ink: Record<'red' | 'green' | 'still' | 'blue', string>): string =>
  state === 'failed' ? ink.red : state === 'done' ? ink.green : state === 'stopped' ? ink.still : ink.blue

export const effortOf = (steps: number, of: number, on: string, off: string): string =>
  svg(EFFORT, ROW, range(of).map(i => rect(i * 6.5, 13 - i * 2.5, 4.5, 4 + i * 2.5, i < steps ? on : off, ' rx="1.4"')).join(''))

/** Puts a shape into the drawing in a color. */
export type Add = (color: string, d: string) => void

/**
 * The pulse. `whole` draws one stretch around `x`, with `onTop` for what stands on it, `failed` what failed of it, `share` of its height from its foot up.
 * Where everything failed it is `whole` in red. The shapes of one color are one path, for a short drawing: it is sent again at every redraw.
 */
export function pulseOf(
  width: number,
  list: readonly Bar[],
  o: { most: number; empty: string; whole: (add: Add, x: number, wide: number, tall: number, i: number, isRed: boolean, onTop: Add) => void; failed: (add: Add, x: number, wide: number, tall: number, red: number) => void },
): string {
  const column = width / Math.max(1, list.length)
  const wide = Math.min(o.most, column * 0.84)
  const layers = [new Map<string, string>(), new Map<string, string>(), new Map<string, string>()] as const
  const [under, onTop, over] = layers.map((map): Add => (color, d) => void map.set(color, (map.get(color) ?? '') + d)) as [Add, Add, Add]
  let empty = ''

  list.forEach((bar, i) => {
    const x = column * (i + 0.5)

    if (bar.level === 0) {
      empty += `M${n(x - wide / 2)} ${PULSE - 1}h${n(wide)}`
      return
    }

    const tall = 6 + bar.level * 8.6
    const share = bar.errors / bar.calls
    o.whole(under, x, wide, tall, i, share >= 1, onTop)
    // Never so little that it is not seen, nor so much that it covers the top.
    if (share > 0 && share < 1) o.failed(over, x, wide, tall, Math.max(4, Math.min(share * tall, tall - Math.min(9, tall * 0.6))))
  })

  return svg(width, PULSE, stroke(empty, o.empty, 2) + layers.flatMap(map => [...map]).map(([color, d]) => path(d, color)).join(''))
}
