// Classic's dashboard: ten slanted blocks for what is used up, a line for a helper's way, plain squares for the pulse and the permissions.
import { EDGE, EFFORT, MID, OUT, ROW, again, blend, breathe, checksOf, circle, corners, dots, gridOf, held, helperOf, hueOf, lit, marksOf, mix, path, placed, range, rect, round, sheet, shape, stroke, svg, CROSS } from './draw'
import type { Art } from './draw'
import { GROUND } from './theme'
import type { Mode } from './theme'

const DARK = {
  main: '#d97757', blue: '#58a6ff', green: '#3fb950', red: '#f85149', purple: '#b18aff', still: '#8d96a0',
  lamps: ['#1f6b34', '#5fd674'], empty: '#3b424d', cell: '#171c22', fill: '#0f1318' as `#${string}`, ground: GROUND.dark as string,
}
const LIGHT: typeof DARK = {
  main: '#b85531', blue: '#0550ae', green: '#187231', red: '#bf1f2a', purple: '#7343c8', still: '#5b636b',
  lamps: ['#93cfa0', '#23863c'], empty: '#cbbd9d', cell: '#efe6d3', fill: '#faf5ea', ground: GROUND.light,
}
export const paints = (mode: Mode) => (mode === 'light' ? LIGHT : DARK)

const [BLOCKS, SLANT, TOP, TALL] = [10, 4, 5, 10]
/** Ten slanted blocks along `width`, lit as far as the share goes, to the nearest half of one. */
function blocks(width: number, share: number, hue: string, ink: typeof DARK): string {
  const each = width / BLOCKS
  const slab = (from: number, to: number) => shape([[from + SLANT, TOP], [to + SLANT, TOP], [to, TOP + TALL], [from, TOP + TALL]])
  // One path for them all, each narrower than its place by the gap and the slant.
  const all = range(BLOCKS).map(i => slab(i * each, (i + 1) * each - SLANT - 2)).join('')
  // Whatever there is of it shows, and it is full only when it is.
  const halves = share <= 0 ? 0 : share >= 1 ? BLOCKS * 2 : Math.max(1, Math.min(BLOCKS * 2 - 1, Math.round(share * BLOCKS * 2)))
  const to = (halves / 2) * each - (halves % 2 ? (SLANT + 2) / 2 : 0)

  return (
    `<defs>${blend('s', [lit(hue, 0.22), hue], true)}<clipPath id="c">${path(slab(-SLANT, to), '#fff')}</clipPath></defs>` +
    path(all, ink.empty) +
    (to > 0 ? `<g clip-path="url(#c)">${path(all, 'url(#s)')}</g>` : '')
  )
}

export const classicArt = (ink: typeof DARK): Art => ({
  fill: width => sheet(width, ink.fill, ''),
  edge: (width, _hue, isTop) => svg(width + OUT * 2, EDGE, corners(width, ink.ground, isTop)),
  bar: (width, share, { isHot }) => svg(width, ROW, blocks(width, held(share), isHot ? ink.red : ink.main, ink)),

  helper: (width, from, to, state) => {
    const hue = hueOf(state, ink)

    return helperOf(width, from, to, state, {
      hue,
      paper: ink.fill,
      way: (start, stop, end) => stroke(`M21 ${MID}H${end - 8}`, ink.empty, 2.6, ' stroke-dasharray="0 7"') + (stop > start ? stroke(`M${start} ${MID}H${stop}`, hue, 3) : ''),
      one: circle(0, 0, 7, hue, ' opacity=".25"') + circle(0, 0, 4, hue),
      goal: isReached => circle(0, 0, isReached ? 4.4 : 3.4, isReached ? hue : 'none', isReached ? '' : ` stroke="${ink.empty}" stroke-width="2"`),
    })
  },

  checks: list =>
    checksOf(list, {
      x: 7,
      y: MID,
      size: 1,
      one: hue => rect(-6.5, -6.5, 13, 13, hue, ' rx="3"'),
      over: check => (check.isDenied ? stroke(CROSS, ink.fill, 2.2) : ''),
    }),

  pulse: (width, list) => gridOf(width, list, ink),
  level: (width, share) => svg(width, ROW, blocks(width, held(share), ink.purple, ink)),

  consults: (width, line, isMoving) => {
    const { asked, thinking } = placed(line, width - 14)

    return svg(
      width,
      ROW,
      breathe(isMoving, 0.4) +
        stroke(`M2 ${MID}H${width - 2}`, mix(ink.purple, ink.fill, 0.65), 2) +
        dots(thinking.map(x => [x + 7, MID]), ink.purple, 4) +
        again('q', path('M0 -5.500L5.500 0L0 5.500L-5.500 0Z', ink.purple), asked.map(x => [x + 7, MID])),
    )
  },

  effort: (steps, of) => svg(EFFORT, ROW, range(of).map(i => rect(i * 6.5, 4.5, 4.5, 11, i < steps ? ink.main : ink.empty, ' rx="1.4"')).join('')),
  marks: list => marksOf(list, (hue, isHollow) => (isHollow ? circle(0, 0, 3.2, 'none', ` stroke="${hue}" stroke-width="1.6"`) : path(round(-4, -4, 8, 8, 2.4), hue))),
})
