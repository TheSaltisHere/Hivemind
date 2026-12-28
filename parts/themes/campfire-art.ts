// Campfire's dashboard: a log that burns down for what is used up, fireflies for helpers, a forest for the pulse, a trail up a mountain for the level.
import { CROSS, EDGE, MID, OUT, ROW, again, at, blend, breathe, chance, checksOf, circle, corners, dark, effortOf, held, helperOf, hueOf, inside, lit, marksOf, mix, n, path, placed, pointer, poly, range, rect, round, sheet, stackOf, stroke, svg, wash } from './draw'
import type { Art } from './draw'
import { GROUND } from './theme'
import type { Mode } from './theme'

const DARK = {
  main: '#ff9a45', gold: '#ffdc87', red: '#ff6f5c', blue: '#92cbe0', green: '#9dd485', deep: '#5c9a58', purple: '#cfb0ea',
  wood: ['#8a6240', '#5b3f28'], cut: '#d3a877', ember: '#8a3a10', nail: '#a8835a', empty: '#5c4a36', still: '#a39a86', rock: '#5a7682', snow: '#f7efe0', glass: '#fff0c2', inside: '#241a12',
  pointer: '#f7efe0', fill: '#231c15' as `#${string}`, ground: GROUND.dark as string,
}
const LIGHT: typeof DARK = {
  main: '#e0712a', gold: '#e0a020', red: '#d43a2e', blue: '#2f86a8', green: '#5c9a48', deep: '#3a7238', purple: '#8a5fc0',
  wood: ['#d9b98c', '#bd9562'], cut: '#f0dcb8', ember: '#a5521a', nail: '#a8835a', empty: '#d9c6a4', still: '#94866f', rock: '#7d98a6', snow: '#ffffff', glass: '#fff6d8', inside: '#4a3626',
  pointer: '#4a3626', fill: '#fbf5e8', ground: GROUND.light,
}
export const paints = (mode: Mode) => (mode === 'light' ? LIGHT : DARK)

const FLAME = 'M0 0C-8 -2 -8 -10 -3 -15C-3 -11 0 -11 0 -19C7 -14 9 -4 0 0Z'
const HEART = 'M0 -0.5C-4 -1 -4 -6 -1.5 -8.5C-1 -7 0.5 -8 0.5 -11C4 -7.5 4 -2 0 -0.500Z'
const flame = (hue: string, heart: string): string => path(FLAME, hue) + path(HEART, heart)
const lantern = (hue: string, ink: typeof DARK, isLit: boolean): string =>
  (isLit ? circle(0, 0, 9.5, hue, ' opacity=".28"') : '') + rect(-4.4, -4.4, 8.8, 11, isLit ? ink.glass : 'none', ` rx="2" stroke="${hue}" stroke-width="1.4"`) + stroke('M-3.5 -4.8H3.500M-3 -5.5a3 3 0 0 1 6 0', hue, 1.6) + (isLit ? at(0, 5.6, 0.42, path(FLAME, hue)) : '')

export const campfireArt = (ink: typeof DARK): Art => ({
  // The light of the fire falls on the wood from above.
  fill: (width, hue) => sheet(width, ink.fill, wash(width * 0.8, 80, hue, 0.14, true)),

  // Nailed at its corners.
  edge: (width, _hue, isTop) => {
    const y = isTop ? OUT + 8 : EDGE - OUT - 8

    return svg(width + OUT * 2, EDGE, corners(width, ink.ground, isTop) + circle(width + OUT - 8, y, 1.8, ink.nail) + (isTop ? '' : circle(OUT + 8, y, 1.8, ink.nail) + stroke(`M${n(width + OUT - 76)} ${y + 3}h46m-34 -4h22`, ink.nail, 1.2, ' opacity=".35"')))
  },

  bar: (width, share, { isHot, isMoving, pace }) => {
    const hue = isHot ? ink.red : ink.main
    const xOf = (value: number) => held(value) * (width - 12) + 6
    const x = xOf(share)
    const isBurning = held(share) > 0

    return svg(
      width,
      ROW,
      `${breathe(isMoving, 0.7)}<defs>${blend('w', ink.wood, true)}${blend('e', [isHot ? dark(ink.red, 0.55) : ink.ember, hue])}</defs>` +
        rect(0, 8.5, width, 10, 'url(#w)', ' rx="5"') + stroke(range(width / 26).map(i => `M${n(14 + i * 26)} ${n(11.5 + (i % 3) * 2)}h9`).join(''), ink.inside, 1, ' opacity=".35"') +
        `<ellipse cx="${n(width - 3.4)}" cy="13.5" rx="3.2" ry="4.8" fill="${ink.cut}"/><ellipse cx="${n(width - 3.4)}" cy="13.5" rx="1.3" ry="2" fill="${ink.wood[1]}"/>` +
        (isBurning
          ? path(round(0, 8.5, Math.max(10, x), 10, 5), 'url(#e)') + range(x / 11).map(i => circle(3 + chance(i) * Math.max(0, x - 8), 10.5 + chance(i + 40) * 6, 0.9, ink.gold)).join('') + `<g class="b">${at(x, 18.4, 0.92, flame(hue, ink.gold))}</g>`
          : '') +
        (pace === undefined ? '' : pointer(inside(held(pace) * width, width, 3.5), ink.pointer)),
    )
  },

  helper: (width, from, to, state) => {
    const hue = hueOf(state, ink)
    const isRunning = state === 'running'

    return helperOf(width, from, to, state, {
      hue,
      paper: ink.fill,
      way: (start, stop) => (stop - start < 10 ? '' : stroke(range((stop - start) / 7).map(i => start - 6 + i * 7).map(x => `M${n(x)} ${n(MID + Math.sin((x - start) * 0.11) * 4)}h0`).join(''), mix(hue, ink.fill, 0.2), 2.2)),
      // A firefly with its light on, or out.
      one: circle(-2.5, 0, 7.5, isRunning ? ink.gold : hue, ' opacity=".35"') + path('M1 -2Q-2 -8.5 -5 -6.5Q-4 -3 1 -2ZM3 -2Q3 -8.5 0 -8Q0 -4 3 -2Z', mix(hue, ink.snow, 0.4)) + rect(-6.5, -2.4, 7, 4.8, isRunning ? ink.gold : hue, ' rx="2.4"') + rect(-0.5, -2.4, 6, 4.8, isRunning ? dark(ink.blue, 0.35) : dark(hue, 0.35), ' rx="2.4"'),
      goal: isDone => lantern(isDone ? hue : ink.still, ink, isDone),
    })
  },

  checks: list =>
    checksOf(list, {
      x: 9, y: MID + 1, size: 1,
      one: hue => stroke('M-1.5 -9.5L0 -7L1.500 -9.5', hue, 1.3) + path('M-8.5 7L0 -8L8.500 7Z', hue) + path('M0 -8L8.500 7H3.400Z', dark(hue, 0.2)),
      over: check => (check.isDenied ? at(0, 2.4, 1, stroke(CROSS, ink.fill, 2)) : path('M-3 7L0 -2L3 7Z', ink.inside)),
    }),

  pulse: (width, list) =>
    stackOf(width, list, {
      most: 13, empty: ink.empty, red: ink.red, count: level => Math.ceil(level / 1.7), over: 0.4,
      // The branches of a pine, narrower to its top.
      piece: (x, wide, top, tall) => { const half = (wide / 2) * (0.62 + 0.38 * held((top + tall) / 76)); return [[x, top], [x + half, top + tall], [x - half, top + tall]] },
      hue: (k, i) => mix(ink.deep, ink.green, (k % 2) * 0.7 + (i % 3) * 0.15),
    }),

  level: (width, share) => {
    const end = width - 34
    const yOf = (x: number) => 16 - (x / end) * 5
    const x = 6 + held(share) * (end - 8)
    const steps = (to: number) => range((to - 4) / 7 + 1).map(i => 4 + i * 7).map(at => `M${n(at)} ${n(yOf(at))}h0`).join('')

    return svg(
      width,
      ROW,
      poly([[end - 4, 19], [width - 15, 5], [width - 1, 19]], ink.rock) + poly([[width - 20.5, 10], [width - 15, 5], [width - 10, 10], [width - 13, 9], [width - 16, 11]], ink.snow) + stroke(`M${n(width - 15)} 5V0.800`, ink.pointer, 1) + poly([[width - 15, 0.6], [width - 9, 2.2], [width - 15, 3.8]], ink.main) +
        stroke(steps(end), ink.empty, 2.4) + stroke(steps(x), ink.purple, 3) + circle(x, yOf(x) - 9.5, 2.2, ink.pointer) + stroke(`M${n(x)} ${n(yOf(x) - 6)}v3.500`, ink.main, 3.4),
    )
  },

  // Lamps on a string; the ones for a question are the largest.
  consults: (width, line, isMoving) => {
    const { asked, thinking } = placed(line, width - 14)
    const count = Math.max(1, Math.round(width / 60))
    const each = width / count
    const yOf = (x: number) => { const share = (x % each) / each; return 4 + share * (1 - share) * 26 }
    const lamps = range(width / 14).map(i => 7 + i * 14).filter(x => x < width - 4)

    return svg(
      width,
      ROW,
      breathe(isMoving) + stroke(range(count).map(i => `M${n(i * each)} 4Q${n((i + 0.5) * each)} 17 ${n((i + 1) * each)} 4`).join(''), ink.nail, 1.2) + [0, 1].map(rest => stroke(lamps.filter((_, i) => i % 2 === rest).map(x => `M${n(x)} ${n(yOf(x) + 2.6)}h0`).join(''), rest ? ink.purple : mix(ink.purple, ink.fill, 0.4), 4.6)).join('') +
        (thinking.length ? `<g class="b">${thinking.map(x => circle(x + 7, yOf(x + 7) + 2.6, 2.6, ink.glass, ` stroke="${ink.purple}" stroke-width="1"`)).join('')}</g>` : '') +
        again('q', circle(0, 0, 6.6, ink.gold, ' opacity=".35"') + circle(0, 0.5, 4.2, ink.gold) + rect(-1.8, -5.4, 3.6, 2.6, ink.nail), asked.map(x => [x + 7, inside(yOf(x + 7) + 3.4, ROW, 7)])),
    )
  },

  effort: (steps, of) => effortOf(steps, of, ink.main, ink.empty),

  // Sparks in the wind: the sooner the answer began, the further they fly.
  speed: (width, ttftMs) => {
    const count = Math.max(2, Math.round((held(500 / Math.max(1, ttftMs)) * (width - 18)) / 8))

    return svg(width, ROW, at(8, 18.5, 0.85, flame(ink.main, ink.gold)) + range(count).map(i => circle(18 + i * 8, MID + Math.sin(i * 0.9) * 5, 2.2 - (i / count) * 1.1, i % 2 ? ink.gold : ink.main)).join(''))
  },

  marks: list => marksOf(list, (hue, isHollow) => at(0, 5.6, isHollow ? 0.52 : 0.6, isHollow ? path(FLAME, 'none', ` stroke="${hue}" stroke-width="2.4"`) : path(FLAME, hue) + path(HEART, lit(hue, 0.5)))),
})

/** A tool's row: a flame, that flickers while the tool runs. */
export const flameIcon = (hue: string, isMoving: boolean): string => svg(16, ROW, `${breathe(isMoving, 0.45)}<g class="b">${at(8, 17.6, 0.84, flame(hue, lit(hue, 0.55)))}</g>`)
