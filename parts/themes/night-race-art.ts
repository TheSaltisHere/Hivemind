// Night race's dashboard: lit segments for what is used up, cars on their way to the flag for helpers, stacks of tires for the pulse, a lap of the track for the level.
import { CROSS, EDGE, FILL_HEIGHT, MID, OUT, ROW, again, at, breathe, checksOf, circle, corners, dark, dots, effortOf, held, helperOf, hueOf, inside, lit, marksOf, mix, n, path, placed, pointer, range, rect, sheet, stackOf, stroke, svg, wash, weave } from './draw'
import type { Art } from './draw'
import { GROUND } from './theme'
import type { Mode } from './theme'

const DARK = {
  main: '#ff9a3c', hot: '#ff7a1f', gold: '#ffd84d', red: '#ff5f57', blue: '#5cc8ff', green: '#5fe08a', purple: '#c9a2ff',
  off: '#262b34', rim: '#434b57', road: '#4a525e', tar: '#1d2128', still: '#8b95a1', white: '#f2f5f8', black: '#05070a', housing: '#20252d', weave: '#ffffff', pointer: '#f2f5f8', fill: '#13161c' as `#${string}`, ground: GROUND.dark as string,
}
const LIGHT: typeof DARK = {
  main: '#ea7a18', hot: '#e0600c', gold: '#eab020', red: '#d43a34', blue: '#1f86cc', green: '#1f9e54', purple: '#8258d2',
  off: '#e2e6eb', rim: '#b9c1cb', road: '#9aa3ae', tar: '#d5dae1', still: '#8b95a1', white: '#ffffff', black: '#1b1f26', housing: '#39404b', weave: '#5a6573', pointer: '#2c323b', fill: '#f8fafc', ground: GROUND.light,
}
export const paints = (mode: Mode) => (mode === 'light' ? LIGHT : DARK)

const slant = (x: number, y: number, w: number, h: number, by: number): string => `M${n(x + by)} ${n(y)}h${n(w)}l${n(-by)} ${n(h)}h${n(-w)}Z`
const checkered = (x: number, y: number, size: number, across: number, down: number, rest: number): string =>
  range(across * down).filter(i => ((i % across) + Math.floor(i / across)) % 2 === rest).map(i => `M${n(x + (i % across) * size)} ${n(y + Math.floor(i / across) * size)}h${size}v${size}h${-size}Z`).join('')
const car = (hue: string, ink: typeof DARK): string =>
  path('M-14 2L-13 -1L-5 -2.4L-2 -5H2.500L5 -2L14 1V3.400H-14Z', hue) + path('M-14.5 -6H-9.5L-10.5 -1H-13.500Z', dark(hue, 0.25)) + circle(0.4, -4.4, 2.1, ink.white) +
  [-8, 8.2].map(x => circle(x, 3.2, 3.5, ink.black, ` stroke="${ink.still}" stroke-width="1"`) + circle(x, 3.2, 1.1, ink.white)).join('')
const flag = (hue: string, ink: typeof DARK): string => stroke('M-6 8.5V-8', hue, 1.6) + path(checkered(-5, -8, 3, 4, 3, 0), ink.white) + path(checkered(-5, -8, 3, 4, 3, 1), ink.black)
const lamp = (hue: string, ink: typeof DARK): string => circle(0, 0, 8, ink.housing, ` stroke="${ink.rim}" stroke-width="1"`) + circle(0, 0, 5.8, hue) + circle(-1.8, -2, 1.5, lit(hue, 0.7))

export const nightRaceArt = (ink: typeof DARK): Art => ({
  // Woven carbon with a stripe down its left side.
  fill: (width, hue) => sheet(width, ink.fill, weave(width, 8, 8, path('M0 0h4v4h-4ZM4 4h4v4h-4Z', ink.weave), 0.035) + wash(220, 70, hue, 0.12, true) + rect(0, 0, 4, FILL_HEIGHT, hue)),

  edge: (width, hue, isTop) =>
    svg(width + OUT * 2, EDGE, corners(width, ink.ground, isTop) + path(isTop ? slant(OUT + 12, OUT - 1.4, 66, 2.8, 2) : [0, 1, 2].map(i => slant(width + OUT - 46 + i * 11, EDGE - OUT - 1.4, 7, 2.8, 2)).join(''), hue)),

  bar: (width, share, { isHot, isMoving, pace }) => {
    const count = Math.max(6, Math.floor(width / 10.6))
    const each = (width - 4) / count
    const on = held(share) === 0 ? 0 : Math.max(1, Math.round(held(share) * count))
    const segment = (i: number) => slant(i * each, 5.5, each - 1.8, 13, 4)

    return svg(
      width,
      ROW,
      breathe(isMoving, 0.35) + path(range(count - on).map(i => segment(on + i)).join(''), ink.off, ` stroke="${ink.rim}" stroke-width=".8"`) +
        range(on).map(i => path(segment(i), isHot ? mix(lit(ink.red, 0.35), ink.red, i / on) : mix(ink.gold, ink.hot, i / on), i === on - 1 ? ' class="b"' : '')).join('') +
        (pace === undefined ? '' : pointer(inside(held(pace) * width, width, 3.5), ink.pointer)),
    )
  },

  helper: (width, from, to, state) => {
    const hue = hueOf(state, ink)

    return helperOf(width, from, to, state, {
      hue,
      paper: ink.fill,
      way: (start, stop, end) => {
        const long = Math.min(26, stop - start)

        return stroke(`M${n(start - 16)} 18.200H${n(end + 8)}`, ink.road, 1.4, ' stroke-dasharray="7 6"') +
          (state === 'done' ? stroke(`M${n(start)} ${MID}H${n(stop)}`, hue, 1.8) : long < 4 ? '' : stroke([0, 1, 2].map(i => `M${n(stop - 17 - long + i * 5)} ${6 + i * 4}H${n(stop - 17)}`).join(''), hue, 1.5, ' opacity=".7"'))
      },
      one: car(hue, ink),
      goal: isDone => (isDone ? circle(0, 0, 9, hue, ' opacity=".3"') : '') + flag(isDone ? hue : ink.still, ink),
    })
  },

  checks: list => checksOf(list, { x: 9, y: MID, size: 0.98, one: hue => lamp(hue, ink), over: check => (check.isDenied ? stroke(CROSS, ink.black, 2) : '') }),

  pulse: (width, list) =>
    stackOf(width, list, {
      most: 13, empty: ink.road, red: ink.red,
      // A tire on its side.
      piece: (x, wide, top, tall) => { const [l, r, t, b] = [x - wide / 2, x + wide / 2, top + 1.2, top + tall]; const c = Math.min(2.4, wide * 0.25); return [[l + c, t], [r - c, t], [r, t + c], [r, b - c], [r - c, b], [l + c, b], [l, b - c], [l, t + c]] },
      hue: (k, i) => ((i + k) % 4 === 3 ? mix(ink.green, ink.still, 0.6) : ink.green),
    }),

  level: (width, share) => {
    const end = width - 32
    const yOf = (x: number) => MID + Math.sin(x * 0.055) * 4
    const line = (to: number) => `M${range(Math.max(1, (to - 6) / 4) + 1).map(i => 6 + (i * (to - 6)) / Math.max(1, Math.floor((to - 6) / 4))).map(x => `${n(x)} ${n(yOf(x))}`).join('L')}`
    const x = 6 + held(share) * (end - 6)

    return svg(
      width,
      ROW,
      stroke(line(end), ink.road, 9.6) + stroke(line(end), ink.tar, 7.2) + (x > 7 ? stroke(line(x), ink.purple, 7.2) : circle(6, yOf(6), 3.6, ink.purple)) + stroke(line(end), ink.white, 1, ' stroke-dasharray="4 6" opacity=".7"') +
        at(width - 12, MID, 1, path('M-5.5 -8H5.500L4.600 -1.5Q3.600 2.5 0 2.5Q-3.6 2.5 -4.6 -1.500Z', ink.gold) + stroke('M-5.5 -6Q-9.5 -6 -8 -2Q-7 0 -4.5 0M5.500 -6Q9.500 -6 8 -2Q7 0 4.5 0M0 3V6.500M-3.8 7.8H3.800', ink.gold, 1.6)),
    )
  },

  // The curb of the track, with a lamp where the architect was asked.
  consults: (width, line, isMoving) => {
    const { asked, thinking } = placed(line, width - 16)
    const count = Math.max(4, Math.round(width / 14))
    const each = (width - 4) / count
    const stripes = (rest: number) => range(count).filter(i => i % 2 === rest).map(i => slant(i * each, 6, each, 8, 4)).join('')

    return svg(
      width,
      ROW,
      breathe(isMoving) + path(stripes(0), mix(ink.purple, ink.fill, 0.2)) + path(stripes(1), mix(ink.still, ink.fill, 0.45)) +
        dots(thinking.map(x => [x + 8, MID]), ink.white, 3.4) + again('q', lamp(ink.gold, ink), asked.map(x => [x + 8, MID])),
    )
  },

  effort: (steps, of) => effortOf(steps, of, ink.main, ink.off),

  // The engine's speed: the sooner the answer began, the higher it climbs.
  speed: (width, ttftMs) => {
    const top = Math.max(0.2, held(500 / Math.max(1, ttftMs)))
    const count = Math.floor(width / 5)

    return svg(width, ROW, stroke(range(count).map(i => `M${n(2.5 + i * 5)} 17v${n(-1 - (i / count) ** 0.8 * 13 * top - (i % 2))}`).join(''), ink.main, 2.6))
  },

  marks: list => marksOf(list, (hue, isHollow) => (isHollow ? path(slant(-5, -4, 7, 8, 3), 'none', ` stroke="${hue}" stroke-width="1.2"`) : path(slant(-6, -5, 5.6, 10, 3), hue) + path(slant(1, -5, 3, 10, 3), hue, ' opacity=".6"'))),
})

/** A tool's row: a tire, whose rim comes and goes while the tool runs. */
export const tireIcon = (hue: string, isMoving: boolean): string =>
  svg(16, ROW, breathe(isMoving, 0.35) + circle(8, MID, 6.6, 'none', ` stroke="${mix(hue, '#6a7482', 0.6)}" stroke-width="2.2"`) + circle(8, MID, 3.9, 'none', ` stroke="${hue}" stroke-width="2" class="b"`) + circle(8, MID, 1.2, hue))
