// Street art's dashboard: sprayed lines for what is used up, skateboards on their way to the ramp for helpers, strokes of paint for the pulse, a painted train for the level.
import { CROSS, EDGE, MID, OUT, PULSE, ROW, again, at, blend, block, breathe, chance, checksOf, circle, corners, dark, dots, effortOf, held, helperOf, hueOf, inside, lit, marksOf, mix, n, path, placed, pointer, poly, pulseOf, range, rect, round, sheet, stroke, svg, wash, weave } from './draw'
import type { Art } from './draw'
import { GROUND } from './theme'
import type { Mode } from './theme'

const DARK = {
  main: '#ff9240', gold: '#ffe14a', red: '#ff5a4f', blue: '#4cc3ff', green: '#a6e84a', mint: '#7fd65a', pink: '#ff8fd6', violet: '#8f74ff',
  steel: '#c6cad0', wall: '#ffffff', dash: '#565a62', metal: '#3a3e46', rim: '#f5f5f2', print: '#17120a', still: '#95989e', pointer: '#f5f5f2', fill: '#15171b' as `#${string}`, ground: GROUND.dark as string,
}
const LIGHT: typeof DARK = {
  main: '#f07a1e', gold: '#f2bc14', red: '#dc3a2c', blue: '#1f94d8', green: '#74b81c', mint: '#4ea838', pink: '#e055ae', violet: '#7a5cf0',
  steel: '#8d939c', wall: '#5b5750', dash: '#bfbeb8', metal: '#d6d6d2', rim: '#ffffff', print: '#17120a', still: '#96989c', pointer: '#2b2c30', fill: '#fbfaf7', ground: GROUND.light,
}
export const paints = (mode: Mode) => (mode === 'light' ? LIGHT : DARK)

const CROWN = 'M-7 4.5L-8 -4L-3.5 -0.5L0 -6L3.500 -0.5L8 -4L7 4.500Z'
// Paint that hit the wall.
const splat = (r: number, hue: string): string =>
  circle(0, 0, r * 0.62, hue) + stroke(range(7).map(i => { const [a, far] = [(i / 7) * Math.PI * 2 + chance(i) * 0.6, r * (0.55 + chance(i + 4) * 0.2)]; return `M${n(Math.cos(a) * far)} ${n(Math.sin(a) * far)}h0` }).join(''), hue, r * 0.5)
const drip = (x: number, y: number, long: number): string => `M${n(x)} ${n(y)}v${n(long)}`
const board = (hue: string, ink: typeof DARK): string => stroke('M-12.5 -2.5Q-10 0.5 -7 0.5H7Q10 0.5 12.5 -2.5', hue, 2.8) + [-6.5, 6.5].map(x => circle(x, 4.4, 2.5, ink.rim, ` stroke="${ink.dash}" stroke-width=".8"`) + circle(x, 4.4, 0.9, ink.print)).join('')
// A can on its side, its nozzle at the left end.
const can = (hue: string, ink: typeof DARK): string => rect(3, -4, 11, 8, hue, ' rx="1.4"') + rect(6.5, -4, 3.4, 8, ink.rim) + path('M3 -4L0.500 -2.2V2.200L3 4Z', ink.steel) + rect(-1.6, -1.5, 2.4, 3, ink.steel, ' rx=".7"')

export const streetArtArt = (ink: typeof DARK): Art => ({
  // A brick wall in the light of a lamp.
  fill: (width, hue) => sheet(width, ink.fill, weave(width, 28, 26, path('M0 0h28v1h-27v12h27v1h-13v12h-1v-12h-14Z', ink.wall), 0.05) + wash(200, 70, hue, 0.14, true)),

  // Painted by hand: never quite straight, and not yet dry.
  edge: (width, hue, isTop) => {
    const y = isTop ? OUT : EDGE - OUT
    const [left, right] = [OUT + 11, width + OUT - 11]
    const line = (seed: number, up: number) => `M${n(left)} ${n(y + chance(seed) * 1.4 - 0.7 + up)}Q${n((left + right) / 2)} ${n(y + chance(seed + 1) * 2.4 - 1.2 + up)} ${n(right)} ${n(y + chance(seed + 2) * 1.4 - 0.7 + up)}`

    return svg(width + OUT * 2, EDGE, corners(width, ink.ground, isTop) + stroke(line(width, 0), hue, 2.6) + stroke(line(width + 7, isTop ? 1.6 : -1.6), hue, 1.1, ' opacity=".6"') + (isTop ? stroke(drip(right - 16, y, 7) + drip(right - 8, y, 3.5), hue, 2.8) : ''))
  },

  bar: (width, share, { isHot, isMoving, pace }) => {
    const hue = isHot ? ink.red : ink.main
    const x = 5 + held(share) * (width - 22)
    const isOn = held(share) > 0

    return svg(
      width,
      ROW,
      `${breathe(isMoving, 0.3)}<defs>${blend('p', isHot ? [lit(ink.red, 0.3), ink.red] : [hue, ink.gold])}</defs>` + stroke(`M4 11H${n(width - 3)}`, ink.dash, 2, ' stroke-dasharray="5 5"') +
        (isOn
          ? rect(0, 6, x, 10, 'url(#p)', ' rx="5"') + stroke(`M6 9H${n(Math.max(6, x - 10))}M9 12.500H${n(Math.max(9, x - 6))}`, '#ffffff', 1, ' opacity=".35"') + (x > 40 ? stroke(drip(x * 0.35, 14, 4.2), isHot ? ink.red : mix(hue, ink.gold, 0.35), 2.4) + stroke(drip(x * 0.35 + 9, 14, 2.4), isHot ? ink.red : mix(hue, ink.gold, 0.45), 2) : '') +
            `<g class="b">${range(7).map(i => circle(x - 2 + chance(i) * 5, 5.5 + chance(i + 3) * 11, 0.5 + chance(i + 6) * 0.6, isHot ? ink.red : ink.gold)).join('')}</g>${at(x + 2, 11, 1, can(isHot ? ink.red : ink.pink, ink))}`
          : '') +
        (pace === undefined ? '' : pointer(inside(held(pace) * width, width, 3.5), ink.pointer)),
    )
  },

  helper: (width, from, to, state) => {
    const hue = hueOf(state, ink)

    return helperOf(width, from, to, state, {
      hue,
      paper: ink.fill,
      way: (start, stop, end) => {
        const long = Math.min(24, stop - start)

        return stroke(`M${n(start - 16)} 17.800H${n(end - 10)}`, ink.dash, 1.4) + (state === 'done' ? stroke(`M${n(start - 10)} 12H${n(stop - 6)}`, hue, 2, ' opacity=".7"') : long < 4 ? '' : stroke([0, 1, 2].map(i => `M${n(stop - 17 - long + i * 5)} ${6 + i * 4}H${n(stop - 17)}`).join(''), hue, 1.7, ' opacity=".75"'))
      },
      one: at(0, 0.6, 1, board(hue, ink)),
      goal: isDone => path('M-11 8.5Q1 8 5 -8.5H9V8.500Z', isDone ? mix(hue, ink.fill, 0.45) : ink.metal, ` stroke="${isDone ? hue : ink.still}" stroke-width="1.1"`) + (isDone ? at(-3, -3, 0.72, path(CROWN, ink.gold)) : ''),
    })
  },

  // Stickers with a face on them.
  checks: list =>
    checksOf(list, {
      x: 9, y: MID, size: 1,
      one: hue => circle(0, 0, 8.6, ink.rim, ` stroke="${ink.dash}" stroke-width=".6"`) + circle(0, 0, 7, hue),
      over: check => (check.isDenied ? stroke(CROSS, ink.print, 2) : stroke('M-3.3 1.2Q0 5 3.3 1.2M-2.3 -2.6V-1.6M2.300 -2.6V-1.6', ink.print, 1.6)),
    }),

  pulse: (width, list) =>
    pulseOf(width, list, {
      most: 11,
      empty: ink.dash,
      whole: (add, x, wide, tall, i, isRed, onTop) => {
        const hue = isRed ? ink.red : [ink.green, ink.mint, mix(ink.green, ink.gold, 0.4)][i % 3]!
        const r = Math.min(wide / 2, 4.5)
        add(hue, `M${n(x - wide / 2)} ${PULSE}v${n(r - tall)}a${n(r)} ${n(r)} 0 0 1 ${n(r)} ${n(-r)}h${n(wide - r * 2)}a${n(r)} ${n(r)} 0 0 1 ${n(r)} ${n(r)}V${PULSE}Z`)
        onTop(lit(hue, 0.4), block(x - wide * 0.28, PULSE - tall + 3.5, Math.max(1, wide * 0.16), Math.max(2, tall - 9)))
      },
      failed: (add, x, wide, _tall, red) => add(ink.red, block(x - wide / 2 - 0.2, PULSE - red, wide + 0.4, red)),
    }),

  // A train of three cars, painted from its end to its front.
  level: (width, share) => {
    const car = (width - 6) / 3
    const x = held(share) * (width - 2) + 1
    const cars = range(3).map(i => round(1 + i * (car + 2), 1.5, car, 14.5, 2.4)).join('')
    const wave = (y: number, up: number) => `M0 ${y}q5 ${up} 10 0${'t10 0'.repeat(width / 10)}`

    return svg(
      width,
      ROW,
      `<defs>${blend('p', [ink.violet, ink.pink])}<path id="v" d="${cars}"/><clipPath id="u"><use href="#v"/></clipPath><clipPath id="s">${rect(0, 0, x, ROW, '#fff')}</clipPath></defs>` + stroke(`M0 19.200H${n(width)}`, ink.dash, 1) + `<use href="#v" fill="${ink.metal}"/>` +
        (held(share) > 0 ? `<g clip-path="url(#u)"><g clip-path="url(#s)">${rect(0, 0, width, ROW, 'url(#p)')}${stroke(wave(12, -5), ink.gold, 1.6)}${stroke(wave(14, 5), ink.blue, 1.4)}</g></g>` : '') +
        path(range(3).flatMap(i => range((car - 8) / 13).map(k => block(i * (car + 2) + 6 + k * 13, 4, 8, 4.6))).join(''), ink.print, ' opacity=".8"') + `<use href="#v" fill="none" stroke="${ink.still}" stroke-width=".9"/>` + stroke(range(3).flatMap(i => [8, car - 8].map(at => `M${n(1 + i * (car + 2) + at)} 16.8h0`)).join(''), ink.steel, 4),
    )
  },

  // A tag in one stroke, with a crown where the architect was asked.
  consults: (width, line, isMoving) => {
    const { asked, thinking } = placed(line, width - 18)
    const yOf = (x: number) => MID + Math.sin(x * 0.33) * 5 * (0.75 + 0.25 * Math.sin(x * 0.06))

    return svg(
      width,
      ROW,
      `${breathe(isMoving)}` + stroke(`M${range((width - 14) / 4 + 1).map(i => 3 + i * 4).map(x => `${n(x)} ${n(yOf(x))}`).join('L')}`, ink.pink, 2.8) + stroke(`M${n(width - 11)} 5L${n(width - 3)} ${MID}L${n(width - 11)} 15`, ink.gold, 2.6) +
        dots(thinking.map(x => [x + 9, yOf(x + 9)]), ink.pointer, 3.2) +
        again('q', path(CROWN, ink.gold, ` stroke="${ink.fill}" stroke-width="2" paint-order="stroke"`), asked.map(x => [x + 9, MID])),
    )
  },

  effort: (steps, of) => effortOf(steps, of, ink.main, ink.dash),

  // One quick line: the sooner the answer began, the longer.
  speed: (width, ttftMs) => {
    const long = Math.max(18, held(500 / Math.max(1, ttftMs)) * (width - 6))

    return svg(width, ROW, stroke(`M3 ${MID}${range(long / 8).map(i => `L${n(3 + (i + 1) * 8)} ${n(MID + (i % 2 ? -1 : 1) * (2.4 + chance(i) * 3.4))}`).join('')}`, ink.main, 2.5))
  },

  marks: list => marksOf(list, (hue, isHollow) => (isHollow ? circle(0, 0, 3.8, 'none', ` stroke="${hue}" stroke-width="1.5"`) : splat(5.8, hue))),
})

/** A tool's row: a splash of paint that runs down, and comes and goes while the tool runs. */
export const splatIcon = (hue: string, isMoving: boolean): string =>
  svg(16, ROW, `${breathe(isMoving, 0.4)}<g class="b">${at(8, 8.6, 1, splat(7.4, hue))}${stroke(drip(10, 11, 6.4), hue, 2.2)}${poly([[5.4, 6.4], [7.2, 5.4], [7, 6.8]], dark(hue, 0.3))}</g>`)
