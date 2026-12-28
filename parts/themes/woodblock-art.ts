// Woodblock's dashboard: a rising wave for what is used up, boats on their way to the mountain for helpers, waves on waves for the pulse, stepping stones for the level.
import { CROSS, EDGE, MID, OUT, ROW, again, at, blend, breathe, checksOf, circle, corners, dots, effortOf, held, helperOf, hueOf, inside, marksOf, mix, n, path, placed, poly, range, rect, round, sheet, stackOf, stroke, svg, wash } from './draw'
import type { Art } from './draw'
import { GROUND } from './theme'
import type { Mode } from './theme'

const DARK = {
  main: '#f0a070', gold: '#f0cf88', red: '#ff6a58', blue: '#8fc0e0', green: '#9fcf95', purple: '#d3a6dc',
  sea: ['#2f6796', '#6fa8d0'], deep: '#5f9ac6', leaf: '#6fae78', foam: '#f3ecdc', sun: '#f08a4a', rock: '#6d93b8', cloud: '#3a4c66', stone: '#3b4a5f', box: '#1f2a3a', outline: '#8fa0b8', still: '#98988f', sail: '#f3ecdc',
  bamboo: '#6fae62', fill: '#141c28' as `#${string}`, ground: GROUND.dark as string,
}
const LIGHT: typeof DARK = {
  main: '#c25a1c', gold: '#c98a12', red: '#cc2f28', blue: '#2b6da3', green: '#3f8a50', purple: '#8a55a2',
  sea: ['#8db6cf', '#1f4e79'], deep: '#2b6391', leaf: '#33703f', foam: '#ffffff', sun: '#dd6a2a', rock: '#3d6690', cloud: '#e2d6bb', stone: '#d8ccb0', box: '#efe6d0', outline: '#22303f', still: '#8b9aa3', sail: '#fffaf0',
  bamboo: '#5f8f4e', fill: '#fbf7ec', ground: GROUND.light,
}
export const paints = (mode: Mode) => (mode === 'light' ? LIGHT : DARK)

// A mountain with snow on it, its foot at 0.
const mountain = (hue: string, ink: typeof DARK): string => path('M-13 0L-3 -11.5H3L13 0Z', hue) + path('M-5.3 -8.8L-3 -11.5H3L5.300 -8.8L2.800 -7L1 -8.8L-1 -6.3L-2.8 -8.600Z', ink.foam)
const boat = (hue: string, ink: typeof DARK): string => path('M-9 1.5H9.500Q8 6 4 6H-5.5Q-8.5 5 -9 1.500Z', hue) + stroke('M0 1.5V-9', ink.outline, 1.2) + path('M1 -9Q8 -5.5 7 0H1Z', ink.sail, ` stroke="${ink.outline}" stroke-width=".7"`)
const waves = (x0: number, x1: number, y: number): string => `M${n(x0)} ${y}q3.500 -3 7 0${'t7 0'.repeat(Math.max(0, Math.floor((x1 - x0) / 7) - 1))}`
const LEAF = 'M0 0Q6 -6.5 12 -5Q8 -1 0 0Z'

export const woodblockArt = (ink: typeof DARK): Art => ({
  // The color of the print runs out from its upper edge.
  fill: (width, hue) => sheet(width, ink.fill, wash(width, 54, hue, 0.18)),

  edge: (width, hue, isTop) =>
    svg(
      width + OUT * 2,
      EDGE,
      corners(width, ink.ground, isTop) +
        // Bands of cloud drift over it.
        (isTop ? path(round(width + OUT - 74, OUT - 1.5, 58, 3, 1.5) + round(width + OUT - 52, OUT + 2.6, 32, 2.6, 1.3), mix(hue, ink.fill, 0.25)) : path(round(OUT + 16, EDGE - OUT - 1.5, 44, 3, 1.5), mix(hue, ink.fill, 0.45))),
    ),

  bar: (width, share, { isHot, isMoving, pace }) => {
    const hue = isHot ? ink.red : ink.sea[1]!
    const x = held(share) * (width - 2) + 1
    const isOn = held(share) > 0
    // The crest breaks where the wave ends; at the end of the box there is no room before it.
    const crest = Math.max(9, x)

    return svg(
      width,
      ROW,
      `${breathe(isMoving, 0.75)}<defs>${blend('s', isHot ? [mix(ink.red, ink.fill, 0.45), ink.red] : ink.sea)}</defs>` + rect(0.7, 6.5, width - 1.4, 12.5, ink.box, ` stroke="${ink.outline}" stroke-width="1"`) +
        (isOn
          ? `<g class="b">${path(`M1 18.5V9.500H${n(crest - 7)}Q${n(crest - 5)} 3 ${n(crest - 2)} 3Q${n(crest + 0.5)} 3.5 ${n(crest - 0.5)} 7Q${n(crest - 3)} 5.5 ${n(crest - 4)} 9Q${n(crest - 4)} 13 ${n(crest)} 18.500Z`, 'url(#s)')}</g>` +
            stroke(range((crest - 14) / 10).map(i => `M${n(4 + i * 10)} 18a4.500 4.5 0 0 1 9 0`).join(''), ink.foam, 1, ' opacity=".6"') + circle(crest - 5.6, 5, 1.7, ink.foam) + circle(crest - 2.6, 3.4, 1.9, ink.foam) + circle(crest - 1.6, 6.4, 1.4, ink.foam) + rect(0.7, 17.8, Math.max(0, x - 1), 1.2, hue)
          : '') +
        (pace === undefined ? '' : circle(inside(held(pace) * width, width, 3), 3.2, 2.8, ink.sun)),
    )
  },

  helper: (width, from, to, state) => {
    const hue = hueOf(state, ink)

    return helperOf(width, from, to, state, {
      hue,
      paper: ink.fill,
      way: (start, stop, end) => stroke(waves(start - 14, end - 14, 17), mix(ink.deep, ink.fill, 0.45), 1.4) + (stop - start < 14 ? '' : stroke(waves(start - 14, stop - 11, 17), hue, 1.7)),
      one: at(0, 1, 1, boat(hue, ink)),
      goal: isDone => at(-1, 8, 1, mountain(isDone ? hue : ink.still, ink)) + (isDone ? circle(6.5, -6, 2.6, ink.sun) : ''),
    })
  },

  // Fans.
  checks: list =>
    checksOf(list, {
      x: 9, y: MID, size: 1,
      one: hue => path('M0 8L-8.6 -2A11.500 11.5 0 0 1 8.6 -2Z', hue) + stroke('M0 8L-4.8 -4.8M0 8V-6M0 8L4.800 -4.8', ink.fill, 0.9) + path('M0 8L-2.6 5A4 4 0 0 1 2.6 5Z', ink.outline),
      over: check => (check.isDenied ? at(0, -0.6, 1, stroke(CROSS, ink.fill, 3.4) + stroke(CROSS, ink.outline, 1.5)) : ''),
    }),

  pulse: (width, list) =>
    stackOf(width, list, {
      most: 13, empty: ink.stone, red: ink.red, over: 0.25,
      piece: (x, wide, top, tall) => [...range(7).map(i => { const a = Math.PI * (1 - i / 6); return [x + (Math.cos(a) * wide) / 2, top + tall * 0.75 - Math.sin(a) * (tall * 0.75 - 0.8)] as const }), [x + wide / 2, top + tall], [x - wide / 2, top + tall]],
      hue: (k, i) => (k % 2 ? mix(ink.deep, ink.foam, 0.45) : (i + k) % 3 ? ink.deep : ink.leaf),
    }),

  level: (width, share) => {
    const count = Math.max(4, Math.floor((width - 34) / 12))
    const each = (width - 34) / count
    const full = Math.round(held(share) * count)

    return svg(
      width,
      ROW,
      circle(width - 9, 6, 4.6, ink.sun) + at(width - 16, 19, 1.05, mountain(ink.rock, ink)) +
        range(count).map(i => `<ellipse cx="${n((i + 0.5) * each + 2)}" cy="${n(13 + Math.sin(i * 0.9) * 2.6)}" rx="4.6" ry="2.7" fill="${i < full ? ink.purple : ink.stone}"/>`).join(''),
    )
  },

  // A stem of bamboo lies across; a red seal was put where the architect was asked.
  consults: (width, line, isMoving) => {
    const { asked, thinking } = placed(line, width - 14)
    const joints = range(width / 40).map(i => 10 + i * 40)

    return svg(
      width,
      ROW,
      breathe(isMoving) + rect(0, 7.4, width, 5.2, ink.bamboo, ' rx="1.5"') + path(joints.map(x => round(x, 6.6, 1.8, 6.8, 0.6)).join(''), ink.fill) + joints.map((x, i) => at(x + 2, i % 2 ? 7.5 : 12.5, 1, `<g transform="scale(1 ${i % 2 ? 1 : -1})">${path(LEAF, ink.leaf)}</g>`)).join('') +
        dots(thinking.map(x => [x + 7, MID]), ink.foam, 3) +
        again('q', rect(-6, -7, 12, 14, ink.purple, ` rx="1.5" stroke="${ink.fill}" stroke-width="1"`) + stroke('M-3 -3H3M0 -4.5V4M-3 1H3', ink.fill, 1.4), asked.map(x => [x + 7, MID])),
    )
  },

  effort: (steps, of) => effortOf(steps, of, ink.main, ink.stone),

  // Wind: the sooner the answer began, the further it blows.
  speed: (width, ttftMs) => {
    const long = Math.max(18, held(500 / Math.max(1, ttftMs)) * (width - 8))

    return svg(width, ROW, stroke(`M2 8H${n(long)}a3 3 0 1 0 -3 -3M${n(long * 0.18)} 12H${n(long * 0.8)}a2.800 2.8 0 1 1 -2.8 2.800M${n(long * 0.05)} 16H${n(long * 0.45)}`, ink.main, 1.7))
  },

  // A family's crest.
  marks: list => marksOf(list, (hue, isHollow) => circle(0, 0, 4.4, 'none', ` stroke="${hue}" stroke-width="1.2"`) + (isHollow ? '' : circle(0, 0, 2.7, hue))),
})

/** A tool's row: a seal with a leaf in it, that comes and goes while the tool runs. */
export const sealIcon = (hue: string, isMoving: boolean): string =>
  svg(16, ROW, breathe(isMoving, 0.4) + rect(1, 3, 14, 14, hue, ' rx="2.5" class="b"') + at(4, 13.6, 0.78, poly([[0, 0], [2, -5.6], [6, -8.6], [10.4, -9], [10, -4.6], [7, -0.8], [2.4, 0.4]], '#fbf7ec') + stroke('M0.500 0L7.500 -6.5', hue, 1.1)))
