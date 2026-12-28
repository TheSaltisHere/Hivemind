// Honeycomb's dashboard: cells of honey for what is used up, bees on their way to a flower for helpers, a jar at the end of the level.
import { CROSS, EDGE, MID, OUT, ROW, TICK, again, at, breathe, checksOf, circle, corners, dark, effortOf, held, helperOf, hueOf, inside, lit, marksOf, mix, n, path, placed, range, rect, shape, sheet, stackOf, stroke, svg, wash } from './draw'
import type { Art, Points } from './draw'
import { GROUND } from './theme'
import type { Mode } from './theme'

const DARK = {
  main: '#ffb84a', gold: '#ffd466', honey: ['#ffd466', '#f39c12'], red: '#ff6b5a', blue: '#8cc8ff', green: '#a5d46f', deep: '#7fa844', purple: '#eba3d3',
  cell: '#2f2110', wall: '#7d5f2c', empty: '#5a431f', still: '#a8926e', wing: '#d8ebff', stripe: '#3a2408', stem: '#7fae55', glass: '#f3e2c0', fill: '#1c140b' as `#${string}`, ground: GROUND.dark as string,
}
const LIGHT: typeof DARK = {
  main: '#d98a10', gold: '#e8a21c', honey: ['#ffcf52', '#e58e0c'], red: '#d43a2e', blue: '#2f86c8', green: '#6c9a2c', deep: '#4f7a1c', purple: '#c4578b',
  cell: '#f7e8c2', wall: '#c99f52', empty: '#e3cb94', still: '#94836f', wing: '#a9cdee', stripe: '#3a2408', stem: '#6a9a3e', glass: '#8a6a35', fill: '#fdf6e3', ground: GROUND.light,
}
export const paints = (mode: Mode) => (mode === 'light' ? LIGHT : DARK)

// A cell between `top` and `top + tall`, standing on its point.
const cell = (x: number, wide: number, top: number, tall: number): Points => {
  const [w, q] = [wide / 2, tall / 4]

  return [[x, top], [x + w, top + q], [x + w, top + q * 3], [x, top + tall], [x - w, top + q * 3], [x - w, top + q]]
}
const hex = (x: number, y: number, r: number): string => shape(cell(x, r * 1.74, y - r, r * 2))

const bee = (hue: string, ink: typeof DARK): string =>
  `<ellipse cx="-1.5" cy="-5" rx="2.8" ry="4.2" fill="${ink.wing}" transform="rotate(-25 -1.5 -5)"/><ellipse cx="2.5" cy="-4.6" rx="2.4" ry="3.8" fill="${ink.wing}" transform="rotate(15 2.5 -4.6)"/>` +
  `<ellipse rx="6.4" ry="4.3" fill="${hue}"/>${path('M-3.8 -3.5h1.900v7h-1.900ZM-0.2 -4.3h1.900v8.600h-1.900Z', ink.stripe)}${circle(5.4, 0, 2.7, ink.stripe)}${circle(6.1, -0.8, 0.7, '#ffffff')}`
const flower = (hue: string, ink: typeof DARK): string =>
  stroke('M0 0V9', ink.stem, 1.6) + range(5).map(i => { const a = (i / 5) * Math.PI * 2 - Math.PI / 2; return circle(Math.cos(a) * 4.2, Math.sin(a) * 4.2 - 1, 3, hue) }).join('') + circle(0, -1, 2.4, ink.gold)
const jar = (hue: string, ink: typeof DARK): string =>
  rect(-5.4, -3, 10.8, 10.4, hue, ' rx="2.4"') + stroke('M-6.5 -7.5H6.500M-5.8 -7V5.400a2.600 2.6 0 0 0 2.6 2.6H3.200a2.600 2.6 0 0 0 2.6 -2.6V-7', ink.glass, 1.4)

export const honeycombArt = (ink: typeof DARK): Art => ({
  fill: (width, hue) => sheet(width, ink.fill, wash(width, 60, hue, 0.16)),

  // Honey runs down from the upper edge.
  edge: (width, hue, isTop) =>
    svg(width + OUT * 2, EDGE, corners(width, ink.ground, isTop) + (isTop ? stroke([[34, 5], [26, 9], [19, 3]].map(([x, long]) => `M${n(width + OUT - x!)} ${OUT + 1}v${long}`).join(''), hue, 4) + stroke(`M${n(width + OUT - 40)} ${OUT}h26`, hue, 2) : '')),

  bar: (width, share, { isHot, isMoving, pace }) => {
    const count = Math.max(4, Math.floor(width / 13.6))
    const each = width / count
    const r = Math.min(7.6, each * 0.56)
    const value = held(share) * count
    const [light, deep] = isHot ? [lit(ink.red, 0.3), ink.red] : [ink.honey[0]!, ink.honey[1]!]
    const cells = (from: number, to: number) => range(to - from).map(i => hex((from + i + 0.5) * each, MID + 1.8, r)).join('')
    const full = Math.floor(value)
    // The last one is filled from its foot up.
    const level = 1 - (value - full)

    return svg(
      width,
      ROW,
      `${breathe(isMoving, 0.65)}<defs><linearGradient id="h" gradientUnits="userSpaceOnUse" x2="0" y1="4" y2="19"><stop stop-color="${light}"/><stop offset="1" stop-color="${deep}"/></linearGradient><linearGradient id="p" x2="0" y2="1"><stop offset="${n(level * 100)}%" stop-color="${ink.cell}"/><stop offset="${n(level * 100)}%" stop-color="${deep}"/></linearGradient></defs>` +
        path(cells(full, count), ink.cell, ` stroke="${ink.wall}" stroke-width="1"`) + (full ? path(cells(0, full), 'url(#h)') : '') +
        (level < 1 ? `<g class="b">${path(hex((full + 0.5) * each, MID + 1.8, r - 0.5), 'url(#p)')}</g>` : '') +
        (pace === undefined ? '' : at(inside(held(pace) * width, width, 5), 4.6, 0.5, bee(lit(ink.gold, 0.2), ink))),
    )
  },

  helper: (width, from, to, state) => {
    const hue = hueOf(state, ink)
    const wave = (x0: number, x1: number) => `M${range((x1 - x0) / 4 + 1).map(i => x0 + i * 4).map(x => `${n(x)} ${n(MID + Math.sin((x - x0) * 0.12) * 4)}`).join('L')}`

    return helperOf(width, from, to, state, {
      hue,
      paper: ink.fill,
      way: (start, stop) => (stop - start < 14 ? '' : stroke(wave(start - 8, stop - 10), mix(hue, ink.fill, 0.25), 1.6, ' stroke-dasharray="0 4.5"')),
      one: bee(state === 'running' ? ink.gold : hue, ink),
      goal: isDone => (isDone ? jar(ink.honey[1]!, ink) + at(0, 2.4, 0.8, stroke(TICK, ink.stripe, 2.2)) : flower(hue === ink.blue ? ink.purple : ink.still, ink)),
    })
  },

  checks: list =>
    checksOf(list, {
      x: 9, y: MID, size: 1,
      one: hue => path(hex(0, 0, 8.6), mix(hue, ink.fill, 0.75), ` stroke="${hue}" stroke-width="1.4"`),
      over: check => stroke(check.isDenied ? CROSS : TICK, check.hue, 1.9),
    }),

  pulse: (width, list) => stackOf(width, list, { most: 12, empty: ink.empty, red: ink.red, piece: (x, wide, top, tall) => cell(x, wide, top + 0.6, tall - 0.6), hue: k => mix(ink.deep, lit(ink.green, 0.3), k / 8) }),

  level: (width, share) => {
    const count = Math.max(4, Math.floor((width - 24) / 11.5))
    const each = (width - 24) / count
    const full = Math.round(held(share) * count)
    const cells = (from: number, to: number) => range(to - from).map(i => hex((from + i + 0.5) * each, MID, 6)).join('')

    return svg(width, ROW, path(cells(full, count), ink.cell, ` stroke="${ink.wall}" stroke-width="1"`) + (full ? path(cells(0, full), ink.purple) : '') + at(width - 9, MID, 1, jar(ink.honey[1]!, ink)))
  },

  // A row of cells; the queen's are of gold.
  consults: (width, line, isMoving) => {
    const { asked, thinking } = placed(line, width - 16)
    const count = Math.max(3, Math.floor(width / 12.2))
    const each = width / count

    return svg(
      width,
      ROW,
      breathe(isMoving) + path(range(count).map(i => hex((i + 0.5) * each, MID, 5.4)).join(''), mix(ink.purple, ink.fill, 0.85), ` stroke="${mix(ink.purple, ink.fill, 0.35)}" stroke-width="1"`) +
        (thinking.length ? `<g class="b">${path(thinking.map(x => hex(x + 8, MID, 3.4)).join(''), ink.purple)}</g>` : '') +
        again('q', path('M-7 5.5V-4L-3.5 0L0 -6.5L3.500 0L7 -4V5.500Z', ink.gold, ` stroke="${ink.fill}" stroke-width="1"`), asked.map(x => [x + 8, MID])),
    )
  },

  effort: (steps, of) => effortOf(steps, of, ink.main, ink.empty),

  // A bee's flight: the sooner the answer began, the further it came.
  speed: (width, ttftMs) => {
    const long = Math.max(20, held(500 / Math.max(1, ttftMs)) * (width - 9))

    return svg(width, ROW, (long < 26 ? '' : stroke(`M2 ${MID}H${n(long - 11)}`, ink.main, 2, ' stroke-dasharray="0 5"')) + at(long, MID + 1, 0.95, bee(ink.gold, ink)))
  },

  marks: list => marksOf(list, (hue, isHollow) => path(hex(0, 0, isHollow ? 4.4 : 5.2), isHollow ? 'none' : hue, isHollow ? ` stroke="${hue}" stroke-width="1.3"` : '')),
})

/** A tool's row: a cell of the comb, whose honey comes and goes while the tool runs. */
export const cellIcon = (hue: string, isMoving: boolean): string =>
  svg(16, ROW, breathe(isMoving, 0.3) + path(hex(8, MID, 7.6), 'none', ` stroke="${hue}" stroke-width="1.4"`) + circle(8, MID, 3, hue, ' class="b"') + (isMoving ? '' : circle(7.1, MID - 1, 0.9, dark(hue, 0.4))))
