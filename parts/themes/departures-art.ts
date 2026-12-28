// Departures' dashboard: a board of flaps for what is used up, planes for helpers, suitcases for permissions and a city at night for the pulse.
import { CHECK, EDGE, FILL_HEIGHT, OUT, PULSE, ROW, at, block, chance, checksOf, circle, corners, dark, effortOf, held, hueOf, lane, lit, marksOf, mix, n, path, placed, pulseOf, range, rect, stroke, svg } from './draw'
import type { Art } from './draw'
import { GROUND } from './theme'
import type { Mode } from './theme'

const DARK = {
  main: '#e8ba2a', gold: '#ffd23f', red: '#ff625a', blue: '#7fcfff', green: '#63d897', purple: '#cfaaff',
  flap: '#474e59', seam: '#14161a', rail: '#5a606a', way: '#4a515c', still: '#8b919b', plane: '#f5f4ee', house: '#26543f', window: ['#ffe59a', '#7ff0ae'], fill: '#16181c' as `#${string}`, ground: GROUND.dark as string,
}
const LIGHT: typeof DARK = {
  main: '#e0a80c', gold: '#c98a00', red: '#d43a30', blue: '#2d86c4', green: '#25965c', purple: '#8a5bd6',
  flap: '#bcc3cd', seam: '#ffffff', rail: '#9aa1ab', way: '#b7bdc6', still: '#8b919b', plane: '#3a4450', house: '#3d9468', window: ['#ffeaa0', '#d9ffe8'], fill: '#f9fafb', ground: GROUND.light,
}
export const paints = (mode: Mode) => (mode === 'light' ? LIGHT : DARK)

const MID = ROW / 2
// A plane from above, flying to the right, about 22 by 16, around 0, 0.
const PLANE = 'M11 0Q10 -1.700 7 -1.700L3 -1.700L-2 -8L-4.400 -8L-1.600 -1.700L-6 -1.500L-8.400 -4L-10 -4L-8.800 0L-10 4L-8.400 4L-6 1.500L-1.600 1.700L-4.400 8L-2 8L3 1.700L7 1.700Q10 1.700 11 0Z'
const PIN = 'M0 7Q-5.500 1 -5.500 -2.500A5.500 5.500 0 0 1 5.500 -2.500Q5.500 1 0 7Z'

export const departuresArt = (ink: typeof DARK): Art => ({
  fill: (width, hue) =>
    svg(
      width,
      FILL_HEIGHT,
      `<defs><clipPath id="c">${rect(0, 0, width, FILL_HEIGHT, '#fff', ' rx="12"')}</clipPath></defs><g clip-path="url(#c)">${rect(0, 0, width, FILL_HEIGHT, ink.fill)}${rect(0, 0, 4.5, FILL_HEIGHT, hue)}</g>`,
    ),

  edge: (width, _hue, isTop) => svg(width + OUT * 2, EDGE, corners(width, ink.ground, isTop) + circle(width + OUT - 9, isTop ? OUT + 9 : EDGE - OUT - 9, 1.5, ink.rail)),

  bar: (width, share, { isHot, isMoving, pace }) => {
    const count = Math.max(6, Math.floor(width / 8.5))
    const each = width / count
    const on = held(share) === 0 ? 0 : Math.max(1, Math.round(held(share) * count))
    const flaps = (from: number, to: number) => range(to - from).map(i => block((from + i) * each, 5, each - 1.3, 13)).join('')

    return svg(
      width,
      ROW,
      (isMoving && on > 0 ? '<style>.n{animation:n 2s steps(2) infinite}@keyframes n{50%{opacity:.4}}</style>' : '') +
        path(flaps(on, count), ink.flap) + path(flaps(0, on - 1), isHot ? ink.red : ink.main) + `<g class="n">${path(flaps(Math.max(0, on - 1), on), isHot ? ink.red : ink.main)}</g>` +
        rect(0, 11, width, 1, ink.seam) +
        (pace === undefined ? '' : at(Math.max(5, Math.min(width - 5, held(pace) * width)), 3, 0.42, path(PLANE, ink.plane))),
    )
  },

  helper: (width, from, to, state) => {
    const hue = hueOf(state, ink)
    const { isShort, start, stop, end } = lane(width, from, to)
    const isFlying = state === 'running'
    const way = (isFlying ? stop - 12 : Math.min(stop, end - 12)) - start
    const route = isShort ? '' : stroke(`M${n(start)} ${MID}H${n(end - 10)}`, ink.way, 1.4) + (way < 2 ? '' : stroke(`M${n(start)} ${MID}h${n(way)}`, hue, 1.8, state === 'done' ? '' : ' stroke-dasharray="4 4"')) + circle(start, MID, 2.4, hue)
    const sign = state === 'done' ? 'M-3.500 0.300L-1 2.900L3.700 -2.700' : state === 'failed' ? 'M-2.800 -2.800L2.800 2.800M2.800 -2.800L-2.800 2.800' : 'M-2.800 0H2.800'
    const goal = isFlying ? (isShort ? '' : at(end, MID, 1, path(PIN, hue) + circle(0, -2.5, 1.9, ink.fill))) : at(end, MID, 1, circle(0, 0, 7.5, hue) + stroke(sign, ink.fill, 2))
    const plane = isFlying ? `<style>.a{animation:a 2s ease-in-out infinite}@keyframes a{50%{transform:translateY(-1px)}}</style><g class="a">${at(stop, MID, 0.95, path(PLANE, ink.plane))}</g>` : ''

    return svg(width, ROW, route + goal + plane)
  },

  checks: list =>
    checksOf(list, {
      x: 9,
      y: 11,
      size: 1,
      one: hue => stroke('M-3 -5V-8H3V-5', lit(hue, 0.3), 1.6) + rect(-7, -5.4, 14, 11.6, hue, ' rx="2.4"') + path('M-4.200 -5.400h1.400v11.600h-1.400ZM2.800 -5.400h1.400v11.600h-1.400Z', dark(hue, 0.35)),
      over: check => (check.isDenied ? stroke('M-3 -2.500L3 3.500M3 -2.500L-3 3.500', ink.fill, 2) : ''),
      under: rect(0, 17.6, Math.max(1, list.length) * CHECK, 2, ink.rail, ' rx="1"'),
    }),

  pulse: (width, list) =>
    pulseOf(width, list, {
      most: 14,
      empty: ink.rail,
      whole: (add, x, wide, tall, i, isRed, onTop) => {
        const left = x - wide / 2
        add(isRed ? ink.red : mix(ink.house, ink.fill, (i % 3) * 0.14), block(left, PULSE - tall, wide, tall))
        // Lights are on in most of its windows.
        const across = Math.max(1, Math.floor((wide - 1) / 4))
        const each = (wide - 1) / across
        for (const floor of range((tall - 3) / 7)) {
          for (const k of range(across)) {
            if (chance(i * 9 + floor * 3 + k) > 0.2) onTop(isRed ? lit(ink.red, 0.55) : ink.window[chance(i + floor * 7 + k) > 0.45 ? 0 : 1]!, block(left + 1 + k * each, PULSE - tall + 3 + floor * 7, Math.max(1, each - 1.2), 3.4))
          }
        }
      },
      failed: (add, x, wide, _tall, red) => add(ink.red, block(x - wide / 2, PULSE - red, wide, red)),
    }),

  level: (width, share) => {
    const end = width - 14
    const yOf = (x: number) => 13.4 - 6.6 * (Math.max(0, x - 2) / end) ** 1.7
    const x = 10 + held(share) * (end - 10)
    const line = (to: number) => `M${range(13).map(i => 2 + ((to - 2) * i) / 12).map(at => `${n(at)} ${n(yOf(at))}`).join('L')}`
    const tilt = (-Math.atan2(yOf(x - 6) - yOf(x), 6) * 180) / Math.PI

    return svg(width, ROW, stroke(line(end), ink.way, 1.8, ' stroke-dasharray="4 4"') + stroke(line(x - 8), ink.purple, 2.4) + `<g transform="translate(${n(x)} ${n(yOf(x))}) rotate(${n(tilt)}) scale(.8)">${path(PLANE, ink.plane)}</g>`)
  },

  // A runway, with a lamp where the architect was asked.
  consults: (width, line, isMoving) => {
    const { asked, thinking } = placed(line, width - 12)
    const stripes = (x: number) => range(4).map(i => block(x, 3.4 + i * 3.8, 10, 1.9)).join('')

    return svg(
      width,
      ROW,
      (isMoving ? '<style>.r{animation:r 1.4s steps(2) infinite}@keyframes r{50%{opacity:.4}}</style>' : '') +
        path(stripes(0) + stripes(width - 10), mix(ink.purple, ink.fill, 0.15)) + stroke(`M17 ${MID}H${n(width - 17)}`, mix(ink.purple, ink.fill, 0.35), 2.2, ' stroke-dasharray="8 8"') +
        `<g class="r">${stroke(thinking.map(x => `M${n(x + 6)} ${MID}h0`).join(''), ink.plane, 3)}</g>` +
        asked.map(x => at(x + 6, MID, 1, circle(0, 0, 6, ink.gold, ' opacity=".35"') + circle(0, 0, 4, ink.gold))).join(''),
    )
  },

  effort: (steps, of) => effortOf(steps, of, ink.main, ink.flap),

  // Arrows to the gate: the sooner the answer began, the more of them.
  speed: (width, ttftMs) => {
    const count = Math.max(1, Math.round(held(500 / Math.max(1, ttftMs)) * (width / 9)))

    return svg(width, ROW, range(count).map(i => stroke(`M${n(2 + i * 9)} 5.500l4.500 4.500l-4.500 4.500`, ink.main, 2, ` opacity="${(0.5 + ((i + 1) / count) * 0.5).toFixed(2)}"`)).join(''))
  },

  marks: list => marksOf(list, (hue, isHollow) => (isHollow ? rect(-3.6, -3.6, 7.2, 7.2, 'none', ` rx="1" stroke="${hue}" stroke-width="1.3"`) : rect(-4.4, -4.4, 8.8, 8.8, hue, ' rx="1.4"') + rect(-4.4, -0.5, 8.8, 1, dark(hue, 0.4)))),
})

/** A tool's row: a plane, that flies up and down while the tool runs. */
export const planeIcon = (hue: string, isMoving: boolean): string =>
  svg(16, ROW, `${isMoving ? '<style>.f{animation:f 1.2s ease-in-out infinite}@keyframes f{25%{transform:translate(1px,-1.500px)}75%{transform:translate(-1px,1.500px)}}</style>' : ''}<g class="f">${at(7.6, MID, 0.72, path(PLANE, hue))}</g>`)
