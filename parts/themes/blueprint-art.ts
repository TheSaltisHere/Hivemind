// Blueprint's dashboard: rulers for what is used up, bridges being built for helpers, hatched columns for the pulse, a scale bar for the level.
import { CROSS, EDGE, MID, OUT, PULSE, ROW, TICK, again, block, breathe, checksOf, circle, corners, effortOf, held, helperOf, hueOf, inside, marksOf, mix, n, path, placed, poly, pulseOf, range, rect, sheet, stroke, svg, weave } from './draw'
import type { Art } from './draw'
import { GROUND } from './theme'
import type { Mode } from './theme'

const DARK = {
  main: '#ffb884', gold: '#ffe694', red: '#ff7f7f', blue: '#93d6ff', green: '#aeeabc', purple: '#cdb6ff',
  line: '#d5e6ff', thin: '#7ba3dc', grid: '#5f8bc6', empty: '#4b78b4', still: '#8fb0dd', fill: '#10305e' as `#${string}`, ground: GROUND.dark as string,
}
const LIGHT: typeof DARK = {
  main: '#d9702a', gold: '#d39a10', red: '#d43a3a', blue: '#2f86c8', green: '#2c9058', purple: '#7d57d0',
  line: '#24559a', thin: '#7f9fce', grid: '#a9c4e8', empty: '#b4c8e6', still: '#8296b5', fill: '#f3f8ff', ground: GROUND.light,
}
export const paints = (mode: Mode) => (mode === 'light' ? LIGHT : DARK)

// Two lines through a point.
const plus = (x: number, y: number, r: number): string => `M${n(x - r)} ${n(y)}h${n(r * 2)}M${n(x)} ${n(y - r)}v${n(r * 2)}`

export const blueprintArt = (ink: typeof DARK): Art => ({
  // Squared paper.
  fill: (width, hue) => sheet(width, mix(ink.fill, hue, 0.04), weave(width, 14, 14, path('M0 0h14v1h-13v13h-1Z', ink.grid), 0.18)),

  edge: (width, hue, isTop) => {
    const y = isTop ? OUT : EDGE - OUT

    return svg(width + OUT * 2, EDGE, corners(width, ink.ground, isTop) + stroke(`M${OUT + 14} ${y - 2.5}v5M${n(width + OUT - 14)} ${y - 2.5}v5`, hue, 1.4))
  },

  bar: (width, share, { isHot, isMoving, pace }) => {
    const hue = isHot ? ink.red : ink.main
    const x = held(share) * (width - 2) + 1
    const ticks = Math.max(4, Math.round(width / 5))
    // The flag turns round where there is no room for it.
    const side = x > width - 9 ? -1 : 1

    return svg(
      width,
      ROW,
      breathe(isMoving, 0.7) + rect(0.6, 6, width - 1.2, 11, 'none', ` stroke="${ink.thin}" stroke-width="1"`) + (x > 1.5 ? rect(1, 6.5, x - 1, 10, hue, ' class="b" opacity=".85"') : '') +
        stroke(range(ticks - 1).map(i => `M${n(((i + 1) * width) / ticks)} 17v${i % 5 === 4 ? -6 : -3}`).join(''), ink.line, 0.8, ' opacity=".75"') +
        stroke(`M${n(x)} 2V19`, ink.line, 1.5) + poly([[x, 1.5], [x + side * 7, 3.6], [x, 5.8]], ink.line) +
        (pace === undefined ? '' : circle(inside(held(pace) * width, width, 3.4), 6, 2.6, ink.fill, ` stroke="${ink.line}" stroke-width="1.2"`)),
    )
  },

  helper: (width, from, to, state) => {
    const hue = hueOf(state, ink)
    // A bridge from its first pier to its last.
    const truss = (x0: number, spans: number, wide: number) =>
      stroke(`M${n(x0)} 16${range(spans).map(i => `L${n(x0 + (i + 0.5) * wide)} 4L${n(x0 + (i + 1) * wide)} 16`).join('')}H${n(x0)}M${n(x0 + wide / 2)} 4H${n(x0 + (spans - 0.5) * wide)}`, hue, 1.5)

    return helperOf(width, from, to, state, {
      hue,
      paper: ink.fill,
      way: (start, stop, end) => {
        const x0 = start - 12
        const spans = Math.max(1, Math.round((end - 10 - x0) / 15))
        const wide = (end - 10 - x0) / spans
        const built = state === 'done' ? spans : Math.floor((stop - x0) / wide)

        return stroke(`M${n(x0)} 16H${n(end - 10)}`, ink.empty, 1.2, ' stroke-dasharray="2 3"') + (built > 0 ? truss(x0, built, wide) : '')
      },
      // The crane that puts the next piece in its place.
      one: stroke('M0 9V-7H7M-4 -7H0M6 -7V-3', state === 'running' ? ink.line : hue, 1.6) + rect(3.4, -3, 5.2, 5, hue),
      goal: isDone => (isDone ? circle(0, 0, 7, 'none', ` stroke="${hue}" stroke-width="1.4"`) + stroke(TICK, hue, 1.9) : stroke('M-5 6H5M-3 6V-4H3V6', ink.still, 1.3)),
    })
  },

  checks: list =>
    checksOf(list, {
      x: 9, y: MID, size: 1,
      one: hue => circle(0, 0, 7.4, 'none', ` stroke="${hue}" stroke-width="1.4"`),
      over: check => (check.isDenied ? stroke(CROSS, check.hue, 1.9) : path('M0 0V-7.4A7.400 7.4 0 0 1 7.4 0ZM0 0V7.400A7.400 7.4 0 0 1 -7.4 0Z', check.hue)),
    }),

  pulse: (width, list) =>
    pulseOf(width, list, {
      most: 13,
      empty: ink.empty,
      whole: (add, x, wide, tall, _i, isRed) => {
        const hue = isRed ? ink.red : ink.green
        const [left, top] = [x - wide / 2, PULSE - tall]
        add(isRed ? ink.red : mix(hue, ink.fill, 0.68), block(left, top, wide, tall))
        // Hatched, and drawn round.
        add(hue, block(left, top, wide, 1.2) + block(left, top, 1.2, tall) + block(left + wide - 1.2, top, 1.2, tall) + range((tall - wide) / 6).map(k => `M${n(left)} ${n(PULSE - k * 6 - 1)}l${n(wide)} ${n(-wide)}v-1.2l${n(-wide)} ${n(wide)}Z`).join(''))
      },
      failed: (add, x, wide, _tall, red) => add(ink.red, block(x - wide / 2, PULSE - red, wide, red)),
    }),

  level: (width, share) => {
    const count = Math.max(4, Math.round(width / 20))
    const each = (width - 8) / count
    const x = 4 + held(share) * (width - 8)

    return svg(
      width,
      ROW,
      rect(4, 9, width - 8, 7, mix(ink.purple, ink.fill, 0.8)) + (x > 4.5 ? rect(4, 9, x - 4, 7, ink.purple) : '') + path(range(count / 2).map(i => block(4 + (i * 2 + 1) * each, 9, each, 3.5)).join(''), ink.fill, ' opacity=".45"') +
        rect(4, 9, width - 8, 7, 'none', ` stroke="${ink.thin}" stroke-width="1"`) + poly([[x - 4, 1], [x + 4, 1], [x, 8]], ink.line) + stroke(`M${n(x)} 7V18.500`, ink.line, 1.3),
    )
  },

  // A measured length; what was asked is marked on it.
  consults: (width, line, isMoving) => {
    const { asked, thinking } = placed(line, width - 14)
    const hue = mix(ink.purple, ink.fill, 0.15)

    return svg(
      width,
      ROW,
      breathe(isMoving) + stroke(`M1 ${MID}H${n(width - 1)}M1 4v12M${n(width - 1)} 4v12${range(width / 38 - 1).map(i => `M${n((i + 1) * 38)} 7v6`).join('')}`, hue, 1.3) + poly([[1, MID], [8, 7.5], [8, 12.5]], hue) + poly([[width - 1, MID], [width - 8, 7.5], [width - 8, 12.5]], hue) +
        (thinking.length ? `<g class="b">${path(thinking.map(x => block(x + 5, 8.4, 4, 3.2)).join(''), ink.line)}</g>` : '') +
        again('q', circle(0, 0, 5, ink.fill, ` stroke="${ink.gold}" stroke-width="1.5"`) + stroke(plus(0, 0, 7), ink.gold, 1.2) + circle(0, 0, 2, ink.gold), asked.map(x => [x + 7, MID])),
    )
  },

  effort: (steps, of) => effortOf(steps, of, ink.main, ink.empty),

  // A measured distance: the sooner the answer began, the longer.
  speed: (width, ttftMs) => {
    const long = Math.max(16, held(500 / Math.max(1, ttftMs)) * (width - 2))

    return svg(width, ROW, stroke(`M1 5v10M1 ${MID}H${n(long - 5)}${range(long / 9 - 1).map(i => `M${n((i + 1) * 9)} 7.5v5`).join('')}`, ink.main, 1.5) + poly([[long - 8, 6], [long, MID], [long - 8, 14]], ink.main))
  },

  marks: list => marksOf(list, (hue, isHollow) => circle(0, 0, 3.8, 'none', ` stroke="${hue}" stroke-width="1.3"`) + (isHollow ? '' : circle(0, 0, 1.9, hue) + stroke(plus(0, 0, 5), hue, 1.1))),
})

/** A tool's row: the cross hairs, that come and go while the tool runs. */
export const crossIcon = (hue: string, isMoving: boolean): string =>
  svg(16, ROW, breathe(isMoving, 0.35) + circle(8, MID, 5.4, 'none', ` stroke="${hue}" stroke-width="1.4"`) + `<g class="b">${stroke(plus(8, MID, 7.2), hue, 1.2)}${circle(8, MID, 2, hue)}</g>`)
