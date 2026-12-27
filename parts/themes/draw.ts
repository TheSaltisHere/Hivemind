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
  /** Before a chat row. */
  icon: (hue: string, isMoving: boolean) => string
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
export function mix(a: string, b: string, share: number): string {
  const part = (color: string, i: number) => parseInt(color.slice(i, i + 2), 16)

  return `#${[1, 3, 5].map(i => Math.round(part(a, i) * (1 - share) + part(b, i) * share).toString(16).padStart(2, '0')).join('')}`
}

export const lit = (color: string, share: number): string => mix(color, '#ffffff', share)
export const dark = (color: string, share: number): string => mix(color, '#000000', share)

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
