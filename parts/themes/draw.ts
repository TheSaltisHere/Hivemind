// What a theme's drawings are made with. All sizes are CSS pixels; nothing here touches `$`.
import type { AgentCard } from '../../types'
import type { Bar } from '../flightdeck/hooks/stats'

/** A column and a row of the dashboard. */
export const CELL = 8
export const ROW = 20
export const MID = ROW / 2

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
  /** How soon the last answer began, from 0 to 1: the sooner, the more flies there. A look may leave it to the words. */
  speed?: (width: number, share: number) => string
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
export type Points = readonly (readonly [number, number])[]
/** A shape as part of a path. Each point is told from the one before it, which is shorter. */
export const shape = (points: Points): string => {
  const at = points.map(([x, y]) => [Math.round(x * 10), Math.round(y * 10)] as const)
  const step = (i: number, side: 0 | 1) => String((at[i]![side] - at[i - 1]![side]) / 10)

  return at.length ? `M${n(points[0]![0])} ${n(points[0]![1])}l${range(at.length - 1).map(i => `${step(i + 1, 0)} ${step(i + 1, 1)}`).join(' ')}Z` : ''
}
export const poly = (points: Points, fill: string): string => path(shape(points), fill)
export const at = (x: number, y: number, scale: number, body: string, more = ''): string => `<g transform="translate(${n(x)} ${n(y)}) scale(${scale})"${more}>${body}</g>`
/** One drawing around 0, 0, shown again in every place: far shorter than drawing it each time. */
export const again = (id: string, one: string, places: Points): string =>
  places.length ? `<defs><g id="${id}">${one}</g></defs>${places.map(([x, y]) => `<use href="#${id}" x="${n(x)}" y="${n(y)}"/>`).join('')}` : ''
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

/** A rectangle with round corners as part of a path. */
export const round = (x: number, y: number, w: number, h: number, r: number): string => {
  const turn = (dx: number, dy: number) => `a${n(r)} ${n(r)} 0 0 1 ${n(dx)} ${n(dy)}`

  return `M${n(x + r)} ${n(y)}h${n(w - r * 2)}${turn(r, r)}v${n(h - r * 2)}${turn(-r, r)}h${n(r * 2 - w)}${turn(-r, -r)}v${n(r * 2 - h)}${turn(r, -r)}Z`
}

/** What of a shape lies below a line across. */
export const below = (points: Points, y: number): Points =>
  points.flatMap((a, i) => {
    const b = points[(i + 1) % points.length]!
    const crossing = (a[1] - y) * (b[1] - y) < 0 ? [[a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]), y] as const] : []

    return a[1] >= y ? [a, ...crossing] : crossing
  })

/** Signs around 0, 0, to be drawn as a line. */
export const TICK = 'M-3.5 0.3L-1 2.9L3.700 -2.7'
export const CROSS = 'M-2.8 -2.8L2.800 2.8M2.800 -2.8L-2.8 2.8'
export const DASH = 'M-2.8 0H2.800'

/** While something runs, what has the class `b` comes and goes. */
export const breathe = (isMoving: boolean, low = 0.5): string => (isMoving ? `<style>.b{animation:b 2s ease-in-out infinite}@keyframes b{50%{opacity:${low}}}</style>` : '')

/** Dots that come and go so: where the architect was thinking. */
export const dots = (places: Points, color: string, wide: number): string =>
  places.length ? `<g class="b">${stroke(places.map(([x, y]) => `M${n(x)} ${n(y)}h0`).join(''), color, wide)}</g>` : ''

/** `x`, moved so far that a mark reaching `half` to each side is whole. */
export const inside = (x: number, width: number, half: number): number => Math.max(half, Math.min(width - half, x))

/** A panel's ground with `body` on it, cut off at its round corners. */
export const sheet = (width: number, ground: string, body: string, r = 12): string =>
  svg(width, FILL_HEIGHT, `<defs><clipPath id="c">${rect(0, 0, width, FILL_HEIGHT, '#fff', ` rx="${r}"`)}</clipPath></defs><g clip-path="url(#c)">${rect(0, 0, width, FILL_HEIGHT, ground)}${body}</g>`)
/** A panel's color, coming down from its upper edge, or as a light from its upper left corner. Words stand on it, so it stays faint. */
export const wash = (width: number, height: number, hue: string, strength: number, isLight = false): string => {
  const [name, where] = isLight ? ['radialGradient', 'cx="0" cy="0" r="1"'] : ['linearGradient', 'x2="0" y2="1"']

  return `<${name} id="t" ${where}><stop stop-color="${hue}"/><stop offset="1" stop-color="${hue}" stop-opacity="0"/></${name}>${rect(0, 0, width, height, 'url(#t)', ` opacity="${strength}"`)}`
}
/** One small drawing, `w` by `h`, all over a panel. */
export const weave = (width: number, w: number, h: number, one: string, strength: number): string =>
  `<pattern id="k" width="${w}" height="${h}" patternUnits="userSpaceOnUse">${one}</pattern>${rect(0, 0, width, FILL_HEIGHT, 'url(#k)', ` opacity="${strength}"`)}`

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

/**
 * A helper in its lane: its `way`, its `goal`, and `one`, the helper itself, around 0, 0. It moves while it runs, and wears a sign
 * where it failed or was stopped. One that is done has reached its goal. A short lane has room for one of the two.
 */
export function helperOf(
  width: number,
  from: number,
  to: number,
  state: AgentCard['status'],
  o: { hue: string; paper: string; way: (start: number, stop: number, end: number) => string; one: string; goal: (isReached: boolean) => string },
): string {
  const { isShort, start, stop, end } = lane(width, from, to)
  const isDone = state === 'done'
  const lies = (isShort ? '' : o.way(start, isDone ? end - 10 : stop, end)) + (isShort && !isDone ? '' : at(end, MID, 1, o.goal(isDone)))
  if (isDone) return svg(width, ROW, lies)
  if (state === 'running') return svg(width, ROW, `<style>.a{animation:a 2s ease-in-out infinite}@keyframes a{50%{transform:translateY(-1px)}}</style>${lies}<g class="a">${at(stop, MID, 1, o.one)}</g>`)

  return svg(width, ROW, lies + at(stop, MID, 1, o.one) + at(stop + 9, 5.4, 1, circle(0, 0, 4.6, o.hue, ` stroke="${o.paper}" stroke-width="1"`) + at(0, 0, 0.75, stroke(state === 'failed' ? CROSS : DASH, o.paper, 2.2))))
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
 * The permissions, each drawn by `one` around 0, 0 and `over` on it: one drawing per kind, used again for all of it.
 * `x`, `y` and `size` place the first; `under` lies below them all.
 */
export function checksOf(
  list: readonly Checked[],
  o: { x: number; y: number; size: number; one: (hue: string) => string; over: (check: Checked) => string; under?: string },
): string {
  const kindOf = (check: Checked) => `${check.hue}${check.isDenied}`
  const kinds = [...new Map(list.map(check => [kindOf(check), check]))]

  return svg(
    Math.max(1, list.length) * CHECK,
    ROW,
    `<defs>${kinds.map(([, check], i) => `<g id="c${i}">${o.one(check.hue)}${o.over(check)}</g>`).join('')}</defs>${o.under ?? ''}` +
      at(o.x, o.y, o.size, list.map((check, i) => `<use href="#c${kinds.findIndex(([kind]) => kind === kindOf(check))}" x="${n((i * CHECK) / o.size)}"${check.isDim ? ' opacity=".5"' : ''}/>`).join('')),
  )
}

/** A helper's color, by how it is doing. */
export const hueOf = (state: AgentCard['status'], ink: Record<'red' | 'green' | 'still' | 'blue', string>): string =>
  state === 'failed' ? ink.red : state === 'done' ? ink.green : state === 'stopped' ? ink.still : ink.blue

export const effortOf = (steps: number, of: number, on: string, off: string): string =>
  svg(EFFORT, ROW, range(of).map(i => rect(i * 6.5, 13 - i * 2.5, 4.5, 4 + i * 2.5, i < steps ? on : off, ' rx="1.4"')).join(''))

/** How high a stretch of the pulse is at a level, and the level of one that high. */
export const heightOf = (level: number): number => 6 + level * 8.6
export const levelOf = (tall: number): number => Math.round((tall - 6) / 8.6)

/** Puts a shape into the drawing in a color. */
export type Add = (color: string, d: string) => void

/**
 * The pulse. `whole` draws one stretch around `x`, with `onTop` for what stands on it, `failed` what failed of it, `share` of its height from its foot up.
 * Where everything failed it is `whole` in red. `under` lies below them all. The shapes of one color are one path, for a short drawing: it is sent again at every redraw.
 */
export function pulseOf(
  width: number,
  list: readonly Bar[],
  o: { most: number; empty: string; under?: string; whole: (add: Add, x: number, wide: number, tall: number, i: number, isRed: boolean, onTop: Add) => void; failed: (add: Add, x: number, wide: number, tall: number, red: number) => void },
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

    const tall = heightOf(bar.level)
    const share = bar.errors / bar.calls
    o.whole(under, x, wide, tall, i, share >= 1, onTop)
    // Never so little that it is not seen, nor so much that it covers the top.
    if (share > 0 && share < 1) o.failed(over, x, wide, tall, Math.max(4, Math.min(share * tall, tall - Math.min(9, tall * 0.6))))
  })

  return svg(width, PULSE, (o.under ?? '') + stroke(empty, o.empty, 2) + layers.flatMap(map => [...map]).map(([color, d]) => path(d, color)).join(''))
}

/**
 * The pulse as things on top of each other, one for each level or as many as `count` says. What failed is red from the lowest one up.
 * A `piece` is given its middle, its width, its top and its height; each reaches `over` of its height into the next.
 */
export function stackOf(
  width: number,
  list: readonly Bar[],
  o: { most: number; empty: string; red: string; piece: (x: number, wide: number, top: number, tall: number) => Points; hue: (k: number, i: number) => string; count?: (level: number) => number; over?: number },
): string {
  const { over = 0, count = level => level } = o
  const pieces = (x: number, wide: number, tall: number, more = 0) => {
    const all = count(levelOf(tall))
    const each = tall / (all + over)

    return range(all).map(k => o.piece(x, wide + more * 2, PULSE - (k + 1 + over) * each - more, each * (1 + over) + more))
  }

  return pulseOf(width, list, {
    most: o.most,
    empty: o.empty,
    whole: (add, x, wide, tall, i, isRed) => pieces(x, wide, tall).forEach((piece, k) => add(isRed ? o.red : o.hue(k, i), shape(piece))),
    // A little larger than what is below, whose color would show around it.
    failed: (add, x, wide, tall, red) => add(o.red, pieces(x, wide, tall, 0.4).map(piece => shape(below(piece, PULSE - red))).join('')),
  })
}

/** The pulse as a grid of eight lamps to a stretch, most of them out. What failed is red from the lowest one up. */
export function gridOf(width: number, list: readonly Bar[], ink: { empty: string; cell: string; red: string; lamps: readonly string[] }): string {
  const [column, each] = [width / Math.max(1, list.length), PULSE / 8]
  const cell = (x: number, wide: number, k: number) => block(x - wide / 2, PULSE - (k + 1) * each + 2, wide, each - 2)

  return pulseOf(width, list, {
    most: 16,
    empty: ink.empty,
    under: path(list.map((_, i) => range(8).map(k => cell(column * (i + 0.5), Math.min(16, column * 0.84), k)).join('')).join(''), ink.cell),
    whole: (add, x, wide, tall, _i, isRed) => range(levelOf(tall)).forEach(k => add(isRed ? ink.red : mix(ink.lamps[0]!, ink.lamps[1]!, k / 7), cell(x, wide, k))),
    // A little larger than the lamps below, whose color would show around it.
    failed: (add, x, wide, _tall, red) =>
      range(red / each + 1).forEach(k => {
        const top = Math.min(red, (k + 1) * each - 2)
        if (top > k * each) add(ink.red, block(x - wide / 2 - 0.4, PULSE - top - 0.4, wide + 0.8, top - k * each + 0.4))
      }),
  })
}
