// Night hero's dashboard: a belt of pouches for what is used up, the hero on a rope for helpers, a city's towers for the pulse, a bat on its way for the first answer.
import { CROSS, EDGE, MID, OUT, PULSE, ROW, TICK, again, at, blend, block, breathe, chance, checksOf, circle, corners, dark, dots, effortOf, held, helperOf, hueOf, inside, lit, marksOf, mix, n, path, placed, pointer, pulseOf, range, rect, sheet, stroke, svg, wash } from './draw'
import type { Art } from './draw'
import { GROUND } from './theme'
import type { Mode } from './theme'

const DARK = {
  main: '#ffc24a', gold: '#ffe08a', red: '#ff5f63', blue: '#6fd0ff', green: '#7fdca4', steel: '#9aa3b8', tower: '#6a7182', lamp: '#ffe08a',
  strap: '#22252d', rim: '#4b505e', sky: '#1b1d24', still: '#8d93a2', eye: '#0b0c10', pointer: '#f3f4f7', fill: '#101116' as `#${string}`, ground: GROUND.dark as string,
}
const LIGHT: typeof DARK = {
  main: '#e0941a', gold: '#f2bc3a', red: '#d23a40', blue: '#2f86c9', green: '#2f9a5e', steel: '#6c7488', tower: '#3f4451', lamp: '#ffe9a8',
  strap: '#dfe1e7', rim: '#a9aeba', sky: '#d6d9e1', still: '#8a8f9c', eye: '#17181d', pointer: '#23252d', fill: '#f8f8fa', ground: GROUND.light,
}
export const paints = (mode: Mode) => (mode === 'light' ? LIGHT : DARK)

/** A flying bat around 0, 0, as wide to each side as `r`. */
const bat = (r: number): string => {
  const line = (side: number): [number, number][] => [[17, -20], [34, -14], [42, -50], [86, -40], [100, 22], [76, -2], [58, 24], [42, 4], [26, 32], [12, 16]].map(([x, y]) => [x! * side, y!])
  const spot = ([x, y]: [number, number]) => `${n((x * r) / 100)} ${n((y * r) / 100)}`
  const [right, left] = [line(1).map(spot), line(-1).map(spot).reverse()]
  const curves = (list: string[]) => range(list.length / 2).map(i => `Q${list[i * 2]} ${list[i * 2 + 1]}`).join('')

  return `M${spot([0, -26])}L${spot([10, -46])}L${right[0]}${curves([...right.slice(1), spot([0, 50])])}${curves(left)}L${spot([-10, -46])}Z`
}
/** The same bat with fewer corners, for where there is little room. */
const SMALL = 'M0 -1.600L1 -4L2 -1.400L3.200 -4.600Q5.600 -3 5.800 2.800L4 1.400L2.600 3.800L1.300 2.400L0 5L-1.300 2.400L-2.600 3.800L-4 1.400L-5.800 2.800Q-5.600 -3 -3.200 -4.600L-2 -1.400L-1 -4Z'
const MASK = 'M-6.500 4V-3L-5.800 -9L-1.800 -4.800H1.800L5.800 -9L6.500 -3V4Q0 9 -6.500 4Z'
const EYES = 'M-4.800 -1.500L-1 0.200V2.200H-3.600ZM4.800 -1.500L1 0.200V2.200H3.600Z'

export const nightHeroArt = (ink: typeof DARK): Art => ({
  fill: (width, hue) => sheet(width, ink.fill, wash(width, 60, hue, 0.15)),

  // The hem of a cape below.
  edge: (width, hue, isTop) => {
    const [from, long] = [OUT + 12, width - 24]
    const count = Math.max(2, Math.round(long / 18))
    const each = long / count

    return svg(
      width + OUT * 2,
      EDGE,
      corners(width, ink.ground, isTop) +
        (isTop ? stroke(`M${from} ${OUT}H${n(from + long)}`, hue, 1.8) : stroke(`M${from} ${EDGE - OUT}${`q${n(each / 2)} -6 ${n(each)} 0`.repeat(count)}`, mix(hue, ink.fill, 0.25), 1.6)),
    )
  },

  bar: (width, share, { isHot, isMoving, pace }) => {
    const x = held(share) * (width - 11)
    const hue = isHot ? ink.red : ink.main
    const pouches = range((x - 4) / 15).map(i => 5 + i * 15)

    return svg(
      width,
      ROW,
      breathe(isMoving, 0.6) + rect(0.5, 6, width - 1, 9, ink.strap, ` rx="3" stroke="${ink.rim}" stroke-width="1"`) +
        (x > 0 ? rect(0.5, 6, x + 5, 9, dark(hue, 0.28), ' rx="3"') + path(pouches.map(at => block(at, 4.6, 10, 11.4)).join(''), hue) + path(pouches.map(at => block(at, 4.6, 10, 3.6)).join(''), lit(hue, 0.4)) + `<g class="b">${rect(x + 0.5, 3.6, 10, 13.8, lit(hue, 0.55), ` rx="2" stroke="${dark(hue, 0.35)}" stroke-width="1"`)}${rect(x + 3.5, 7.4, 4, 6.2, dark(hue, 0.28), ' rx="1"')}</g>` : '') +
        (pace === undefined ? '' : pointer(inside(held(pace) * width, width, 3.5), ink.pointer)),
    )
  },

  helper: (width, from, to, state) => {
    const hue = hueOf(state, ink)

    return helperOf(width, from, to, state, {
      hue,
      paper: ink.fill,
      // The rope is drawn through from where it swung off.
      way: (start, stop, end) => stroke(`M${n(start - 16)} ${MID}H${n(end - 11)}`, ink.rim, 1.2, ' stroke-dasharray="2 5"') + stroke(`M${n(start - 16)} ${MID}H${n(Math.max(start - 16, stop - 10))}`, hue, 1.8),
      one: path(MASK, hue) + path(EYES, ink.eye),
      goal: isDone => (isDone ? circle(0, 0, 9, hue) + stroke(TICK, ink.eye, 2.2) : circle(0, 0, 8.2, ink.sky, ` stroke="${ink.rim}" stroke-width="1.2"`) + path(bat(6.8), ink.still)),
    })
  },

  // A window with its light on; one that was refused is nailed shut.
  checks: list =>
    checksOf(list, {
      x: 9, y: MID, size: 1,
      one: hue => rect(-7.5, -8, 15, 16, dark(hue, 0.5), ' rx="2"') + rect(-5.500, -6, 11, 12, hue),
      over: check => (check.isDenied ? stroke(CROSS, ink.eye, 3) : stroke('M0 -6V6M-5.500 0H5.500', dark(check.hue, 0.5), 1.6)),
    }),

  pulse: (width, list) =>
    pulseOf(width, list, {
      most: 14,
      empty: ink.rim,
      whole: (add, x, wide, tall, i, isRed, onTop) => {
        const hue = isRed ? ink.red : i % 3 === 1 ? mix(ink.tower, ink.fill, 0.22) : ink.tower
        const [left, top] = [x - wide / 2, PULSE - tall]
        add(hue, block(left, top + 4, wide, tall - 4) + block(x - wide * 0.27, top, wide * 0.54, 4))
        // Some of its windows are lit.
        const across = wide > 9 ? 2 : 1
        const lamps = range(((tall - 8) / 7) * across).filter(k => chance(i * 31 + k) > 0.3)
        if (wide > 3) onTop(isRed ? lit(ink.red, 0.6) : ink.lamp, lamps.map(k => block(across === 1 ? x - 1.2 : x + ((k % 2) - 0.5) * wide * 0.44 - 1.2, top + 7 + Math.floor(k / across) * 7, 2.4, 3)).join('') || block(x - 1.2, top + 7, 2.4, 3))
      },
      failed: (add, x, wide, _tall, red) => add(ink.red, block(x - wide / 2 - 0.3, PULSE - red, wide + 0.6, red)),
    }),

  level: (width, share) => {
    const x = 9 + held(share) * (width - 18)
    const stars = range(width / 17).map(i => `M${n(8 + i * 17 + chance(i) * 6)} ${n(6.5 + chance(i + 9) * 7)}h0`).join('')

    return svg(
      width,
      ROW,
      `<defs>${blend('l', [mix(ink.steel, ink.sky, 0.55), ink.steel])}</defs>` + rect(0.5, 3.5, width - 1, 13, ink.sky, ` rx="6.5" stroke="${ink.rim}" stroke-width="1"`) + rect(0.5, 3.5, x, 13, 'url(#l)', ' rx="6.5"') +
        stroke(stars, ink.gold, 1.4, ' opacity=".8"') + circle(x, MID, 8.4, ink.gold) + [[-2.6, -2.4, 1.8], [2.6, 1.6, 2.2], [-1.6, 3.8, 1.2]].map(([dx, dy, r]) => circle(x + dx!, MID + dy!, r!, dark(ink.gold, 0.16))).join(''),
    )
  },

  // A rope from roof to roof, with the signal lit where the architect was asked.
  consults: (width, line, isMoving) => {
    const { asked, thinking } = placed(line, width - 18)
    const count = Math.max(2, Math.round(width / 44))
    const each = (width - 4) / count

    return svg(
      width,
      ROW,
      breathe(isMoving) + stroke(`M2 5${`q${n(each / 2)} 17 ${n(each)} 0`.repeat(count)}`, ink.steel, 1.8) + stroke(range(count + 1).map(i => `M${n(2 + i * each)} 5V18.500`).join(''), mix(ink.steel, ink.fill, 0.45), 2.6) +
        dots(thinking.map(x => [x + 9, MID]), ink.gold, 3.4) + again('q', circle(0, 0, 8.4, ink.gold) + path(bat(7), ink.eye), asked.map(x => [x + 9, MID])),
    )
  },

  effort: (steps, of) => effortOf(steps, of, ink.main, ink.rim),

  // A bat thrown the farther, the sooner the answer began.
  speed: (width, share) => {
    const long = Math.max(24, held(share) * (width - 2))

    return svg(width, ROW, stroke(`M2 ${MID}H${n(long - 16)}M${n(long * 0.25)} 5H${n(long - 15)}M${n(long * 0.4)} 15H${n(long - 15)}`, ink.main, 1.6, ' opacity=".7"') + at(long - 6, MID, 1, path(bat(9), ink.main)))
  },

  marks: list => marksOf(list, (hue, isHollow) => at(1, 0, isHollow ? 0.86 : 1, isHollow ? path(SMALL, 'none', ` stroke="${hue}" stroke-width="1.4"`) : path(SMALL, hue))),
})

/** A tool's row: a bat, that comes and goes while the tool runs. */
export const batIcon = (hue: string, isMoving: boolean): string => svg(16, ROW, `${breathe(isMoving, 0.35)}<g class="b">${at(8.500, MID, 1, path(bat(7.8), hue, ` stroke="${lit(hue, 0.4)}" stroke-width=".6"`))}</g>`)
