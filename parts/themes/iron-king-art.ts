// Iron king's dashboard: a tube of green power for what is used up, gears for helpers, a palace organ for the pulse, set gems for the level.
import { CROSS, EDGE, MID, OUT, PULSE, ROW, again, at, blend, block, breathe, checksOf, circle, corners, dark, dots, effortOf, held, helperOf, hueOf, inside, lit, marksOf, mix, n, path, placed, pointer, pulseOf, range, rect, round, sheet, stroke, svg, wash } from './draw'
import type { Art } from './draw'
import { GROUND } from './theme'
import type { Mode } from './theme'

const DARK = {
  main: '#57d38c', deep: '#2b9159', gold: '#ffd36e', red: '#ff5f57', blue: '#8fc4ff', green: '#b5e07c', purple: '#c9a2ff',
  iron: '#aab6c8', rim: '#56625e', plate: '#222b27', still: '#8b9793', eye: '#0b110e', pointer: '#f0f6f1', fill: '#101713' as `#${string}`, ground: GROUND.dark as string,
}
const LIGHT: typeof DARK = {
  main: '#2f9f63', deep: '#1f7a49', gold: '#d9a02a', red: '#d23a34', blue: '#3f7fc4', green: '#6b9a2c', purple: '#8258d2',
  iron: '#8593a6', rim: '#a6b5aa', plate: '#dde6df', still: '#87938c', eye: '#16241c', pointer: '#22332a', fill: '#f5faf6', ground: GROUND.light,
}
export const paints = (mode: Mode) => (mode === 'light' ? LIGHT : DARK)

/** The iron mask around 0, 0, and what is open in it: two eyes under a frown, a slit above them and the bars of its mouth. */
const FACE = 'M-6-8H6L8-6V5L6 8H-6L-8 5V-6Z'
const EYES = 'M-6-4V1h4V-2ZM2-2V1h4V-4Z'
const HOLES = `${EYES}M-6-6v1H6V-6Z${[-4.5, -2.5, -0.5, 1.5, 3.5].map(x => `M${x} 3.500v3h1v-3Z`).join('')}`
const MASK = FACE + HOLES
/** With fewer openings, for where there is little room and there may be many. */
const SMALL = `${FACE}${EYES}M-4 4v2H4V4Z`
/** A gear around 0, 0, with a hole in its middle. */
const gear = (hue: string, hole: string): string =>
  path(`M${range(32).map(i => { const [angle, r] = [((Math.floor(i / 4) + [-0.31, -0.2, 0.2, 0.31][i % 4]!) * Math.PI) / 4, i % 4 === 1 || i % 4 === 2 ? 8.6 : 6.4]; return `${n(Math.cos(angle) * r)} ${n(Math.sin(angle) * r)}` }).join('L')}Z`, hue) + circle(0, 0, 3.6, dark(hue, 0.3)) + circle(0, 0, 1.8, hole)
const TURN = '<style>.g{animation:g 4s linear infinite}@keyframes g{to{transform:rotate(360deg)}}</style>'
const gem = (hue: string): string => path('M-5 0L-2.500 -5.500H2.500L5 0L2.500 5.500H-2.500Z', hue) + path('M-2.500 -5.500H2.500L0 -1Z', lit(hue, 0.5)) + path('M-5 0L-2.500 -5.500L0 -1L-2.500 5.500Z', lit(hue, 0.18))

export const ironKingArt = (ink: typeof DARK): Art => ({
  fill: (width, hue) => sheet(width, ink.fill, wash(width, 60, hue, 0.13)),

  // The wall of a castle above, rivets below.
  edge: (width, hue, isTop) => {
    const [from, long] = [OUT + 12, width - 24]
    const count = Math.max(2, Math.round(long / 15))
    const each = long / count

    return svg(
      width + OUT * 2,
      EDGE,
      corners(width, ink.ground, isTop) +
        (isTop ? path(block(from, OUT - 0.8, long, 2.2) + range(count).map(i => block(from + (i + 0.2) * each, 0, each * 0.6, OUT)).join(''), hue) : stroke(`M${from} ${EDGE - OUT}H${n(from + long)}`, mix(hue, ink.fill, 0.45), 1.4) + stroke(`M${from} ${EDGE - OUT}H${n(from + long + 1)}`, mix(hue, ink.fill, 0.1), 4, ` stroke-dasharray="0 ${n(each * 2)}"`)),
    )
  },

  bar: (width, share, { isHot, isMoving, pace }) => {
    const x = held(share) * (width - 8)
    const hue = isHot ? ink.red : ink.main
    const bands = range(width / 44).map(i => rect((i + 0.5) * 44, 3.8, 3, 12.4, ink.iron, ' rx="1"')).join('')

    return svg(
      width,
      ROW,
      `${breathe(isMoving, 0.45)}<defs>${blend('e', [mix(hue, ink.fill, 0.4), hue])}</defs>` + rect(0.7, 4.7, width - 1.4, 10.6, ink.plate, ` rx="5.3" stroke="${ink.rim}" stroke-width="1.4"`) +
        (x > 0 ? rect(2, 6.2, x + 4, 7.6, 'url(#e)', ' rx="3.8"') + rect(5, 7.4, x - 4, 1.6, lit(hue, 0.55), ' rx=".8"') : '') + bands + (x > 0 ? circle(x + 3.6, MID, 3.8, lit(hue, 0.6), ' class="b"') : '') +
        (pace === undefined ? '' : pointer(inside(held(pace) * width, width, 3.5), ink.pointer)),
    )
  },

  helper: (width, from, to, state) => {
    const hue = hueOf(state, ink)
    const isRunning = state === 'running'

    return helperOf(width, from, to, state, {
      hue,
      paper: ink.fill,
      // It rolls along a chain, to the mask.
      way: (start, stop, end) => stroke(`M${n(start - 16)} ${MID}H${n(end - 12)}`, ink.rim, 1.4, ' stroke-dasharray="4 5"') + stroke(`M${n(start - 16)} ${MID}H${n(Math.max(start - 16, stop - 11))}`, hue, 2.6, ' stroke-dasharray="4 5"'),
      one: isRunning ? `${TURN}<g class="g">${gear(hue, ink.fill)}</g>` : gear(hue, ink.fill),
      goal: isDone => (isDone ? path(MASK, hue) : path(FACE, 'none', ` stroke="${ink.still}" stroke-width="1.4" stroke-linejoin="round"`) + path(HOLES, ink.still)),
    })
  },

  // A lock: open, or shut where it was refused.
  checks: list =>
    checksOf(list, {
      x: 9, y: MID, size: 1,
      one: hue => rect(-7, -1.500, 14, 10, hue, ' rx="2.2"'),
      over: check => (check.isDenied ? stroke('M-4 -2V-4.500A4 4 0 0 1 4 -4.500V-2', check.hue, 2.2) + at(0, 3.5, 0.9, stroke(CROSS, ink.eye, 2.2)) : stroke('M-4 -2V-5A4 4 0 0 1 4 -5', check.hue, 2.2) + circle(0, 2.4, 1.7, ink.eye) + rect(-0.8, 2.8, 1.6, 3.4, ink.eye)),
    }),

  pulse: (width, list) =>
    pulseOf(width, list, {
      most: 11,
      empty: ink.rim,
      whole: (add, x, wide, tall, i, isRed, onTop) => {
        const hue = isRed ? ink.red : i % 2 ? ink.main : ink.deep
        const [left, top, half] = [x - wide / 2, PULSE - tall, wide / 2]
        // A pipe of the organ: round at its top, lit from the left, with its mouth low down.
        add(hue, `M${n(left)} ${PULSE}V${n(top + half)}A${n(half)} ${n(half)} 0 0 1 ${n(left + wide)} ${n(top + half)}V${PULSE}Z`)
        onTop(lit(hue, 0.45), block(left + wide * 0.16, top + half, wide * 0.16, tall - half))
        onTop(mix(ink.eye, hue, 0.2), block(left + wide * 0.2, PULSE - Math.min(tall * 0.35, 18), wide * 0.6, 2.4))
      },
      failed: (add, x, wide, _tall, red) => add(ink.red, block(x - wide / 2 - 0.3, PULSE - red, wide + 0.6, red)),
    }),

  level: (width, share) => {
    const long = width - 24
    const count = Math.max(4, Math.floor(long / 14))
    const each = long / count
    const row = (id: string, hue: string) => again(id, gem(hue), range(count).map(i => [(i + 0.5) * each, MID] as const))

    return svg(
      width,
      ROW,
      `<defs><clipPath id="u">${rect(0, 0, held(share) * long, ROW, '#fff')}</clipPath></defs>` + rect(0, 8, long + 4, 4, dark(ink.gold, 0.2), ' rx="2"') + row('o', mix(ink.plate, ink.still, 0.25)) + `<g clip-path="url(#u)">${row('p', ink.purple)}</g>` +
        at(width - 10, MID, 1, path(MASK, ink.iron)),
    )
  },

  // A chain, with a seal on it where the architect was asked.
  consults: (width, line, isMoving) => {
    const { asked, thinking } = placed(line, width - 18)
    const count = Math.max(3, Math.round((width - 4) / 13))
    const each = (width - 4) / count
    const links = range(count).map(i => round(2 + i * each, 6.5, each + 1.5, 7, 3.4)).join('')

    return svg(
      width,
      ROW,
      breathe(isMoving) + path(links, 'none', ` stroke="${mix(ink.purple, ink.fill, 0.15)}" stroke-width="1.8"`) + dots(thinking.map(x => [x + 9, MID]), ink.gold, 3.4) +
        again('q', circle(0, 0, 8.2, ink.gold) + circle(0, 0, 6, dark(ink.gold, 0.22)) + at(0, 0, 0.6, path(MASK, ink.eye)), asked.map(x => [x + 9, MID])),
    )
  },

  effort: (steps, of) => effortOf(steps, of, ink.main, ink.rim),

  marks: list => marksOf(list, (hue, isHollow) => at(0, 0.6, isHollow ? 0.54 : 0.62, path(isHollow ? FACE : SMALL, isHollow ? 'none' : hue, isHollow ? ` stroke="${hue}" stroke-width="1.8" stroke-linejoin="round"` : ''))),
})

/** A tool's row: a gear, that turns while the tool runs. */
export const gearIcon = (hue: string, isMoving: boolean): string => svg(16, ROW, (isMoving ? TURN : '') + at(8, MID, 0.88, `<g class="g">${gear(hue, dark(hue, 0.7))}</g>`))
