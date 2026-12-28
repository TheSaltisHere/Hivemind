// Noodle bar's dashboard: a tray of noodles for what is used up, bowls on a belt for helpers, stacked bowls for the pulse, a stamp card for the level.
import { CROSS, EDGE, MID, OUT, ROW, TICK, again, at, breathe, checksOf, circle, corners, dark, dots, effortOf, held, helperOf, hueOf, inside, lit, marksOf, mix, n, path, placed, range, rect, sheet, stackOf, stroke, svg, wash } from './draw'
import type { Art } from './draw'
import { GROUND } from './theme'
import type { Mode } from './theme'

const DARK = {
  main: '#ff9d63', gold: '#ffdb86', red: '#ff6460', blue: '#6fd6cb', green: '#b0da7e', deep: '#86b45c', purple: '#f5a5cb',
  noodle: ['#ffd98f', '#f3b95c'], tray: '#15100d', wood: '#a66a3f', stick: '#d9b27c', card: '#f4e8cf', ring: '#c9b693', stamp: '#c94f8c', empty: '#5a463a', still: '#a39488', cloth: '#fff4e4',
  fill: '#221b18' as `#${string}`, ground: GROUND.dark as string,
}
const LIGHT: typeof DARK = {
  main: '#df6f2c', gold: '#dd9a1c', red: '#d43a36', blue: '#1f968d', green: '#79a83a', deep: '#5a8426', purple: '#cc5a93',
  noodle: ['#f0b24a', '#dc932a'], tray: '#efdfc4', wood: '#b98256', stick: '#a5703e', card: '#fffaf0', ring: '#d5bf98', stamp: '#c94f8c', empty: '#dcc7a8', still: '#94836f', cloth: '#ffffff',
  fill: '#fdf6ea', ground: GROUND.light,
}
export const paints = (mode: Mode) => (mode === 'light' ? LIGHT : DARK)

const bowl = (hue: string, ink: typeof DARK): string =>
  path('M-9.5 -2H9.500Q8.500 6 4 7.5H-4Q-8.5 6 -9.5 -2Z', hue) + `<ellipse cy="-2" rx="9.5" ry="2.5" fill="${ink.noodle[0]}" stroke="${lit(hue, 0.25)}" stroke-width="1"/>` + circle(-3.4, -2.4, 1.5, '#ffffff') + circle(3, -2, 1.4, ink.deep)
const steam = (hue: string): string => stroke('M-3.5 -5.5q-1.5 -1.5 0 -3M1 -5.5q-1.5 -1.5 0 -3M5.500 -5.5q-1.5 -1.5 0 -3', hue, 1.1)

export const noodleBarArt = (ink: typeof DARK): Art => ({
  fill: (width, hue) => sheet(width, ink.fill, wash(width, 56, hue, 0.13)),

  // An awning along the top, and the counter below.
  edge: (width, hue, isTop) => {
    const each = (width - 20) / Math.max(2, Math.round((width - 20) / 26))
    const flap = (x: number, color: string) => path(`M${n(x)} 0h${n(each / 2)}v4a${n(each / 4)} 3 0 0 1 ${n(-each / 2)} 0Z`, color)
    const cloth = `<pattern id="f" x="${OUT + 10}" y="1.5" width="${each.toFixed(3)}" height="8" patternUnits="userSpaceOnUse">${flap(0, hue)}${flap(each / 2, ink.cloth)}</pattern>`

    return svg(width + OUT * 2, EDGE, corners(width, ink.ground, isTop) + (isTop ? cloth + rect(OUT + 10, 1.5, width - 20, 8, 'url(#f)') : stroke(`M${OUT + 10} ${EDGE - OUT}h${n(width - 20)}`, ink.wood, 2.4)))
  },

  bar: (width, share, { isHot, isMoving, pace }) => {
    const x = held(share) * (width - 8)
    const waves = [0, 1, 2, 3].map(row => `M2 ${n(8 + row * 2.8)}q1.500 ${row % 2 ? -2.4 : 2.4} 3 0${'t3 0'.repeat(Math.max(0, Math.floor((x - 5) / 3)))}`)
    const [light, deep] = isHot ? [lit(ink.red, 0.3), ink.red] : ink.noodle

    return svg(
      width,
      ROW,
      breathe(isMoving, 0.7) + rect(0.5, 5.5, width - 1, 13.5, ink.tray, ` rx="6" stroke="${ink.wood}" stroke-width="1"`) +
        (x < 2 ? '' : `<g class="b">${stroke(waves[0]! + waves[2]!, deep!, 2.2)}${stroke(waves[1]! + waves[3]!, light!, 2.2)}</g>${stroke(`M${n(x - 1)} 1.500L${n(x + 3)} 18M${n(x + 3)} 1.500L${n(x + 6)} 18`, isHot ? dark(ink.red, 0.25) : ink.stick, 1.8)}`) +
        (pace === undefined ? '' : at(inside(held(pace) * width, width, 4), 4, 1, circle(0, 0, 3.4, ink.cloth, ` stroke="${ink.stamp}" stroke-width="1"`) + circle(0, 0, 1.2, ink.stamp))),
    )
  },

  helper: (width, from, to, state) => {
    const hue = hueOf(state, ink)

    return helperOf(width, from, to, state, {
      hue,
      paper: ink.fill,
      // The belt, on its rollers.
      way: (start, _stop, end) => stroke(`M${n(start - 14)} 18.400H${n(end + 9)}`, ink.wood, 1.8) + stroke(range((end - start) / 14 + 1).map(i => `M${n(start - 8 + i * 14)} 18.4h0`).join(''), ink.tray, 1.2),
      one: at(0, 0.6, 0.95, bowl(hue, ink) + (state === 'running' ? steam(ink.cloth === '#ffffff' ? ink.still : ink.cloth) : '')),
      goal: isDone => (isDone ? at(0, 0.6, 0.95, bowl(hue, ink)) + at(0.2, 3.6, 0.72, stroke(TICK, ink.fill, 2.6)) : stroke('M-5 7H5', ink.still, 1.6) + path('M-8 3.5H8Q5 6.5 0 6.5Q-5 6.5 -8 3.500Z', ink.still)),
    })
  },

  // Three dumplings on a stick.
  checks: list =>
    checksOf(list, {
      x: 9, y: MID, size: 0.95,
      one: hue => stroke('M0 -9.5V9.500', ink.stick, 1.6) + [-5.4, 0, 5.4].map(y => circle(0, y, 4.3, hue, ` stroke="${ink.fill}" stroke-width=".8"`) + circle(-1.4, y - 1.3, 1, lit(hue, 0.65))).join(''),
      over: check => (check.isDenied ? at(0, 0, 1.6, stroke(CROSS, dark(check.hue, 0.5), 1.4)) : ''),
    }),

  pulse: (width, list) =>
    stackOf(width, list, {
      most: 13, empty: ink.empty, red: ink.red,
      piece: (x, wide, top, tall) => { const w = wide / 2; return [[x - w, top + 0.8], [x + w, top + 0.8], [x + w * 0.82, top + tall * 0.6], [x + w * 0.45, top + tall], [x - w * 0.45, top + tall], [x - w * 0.82, top + tall * 0.6]] },
      hue: k => (k % 2 ? ink.deep : ink.green),
    }),

  // A card with a stamp for each part of the way.
  level: (width, share) => {
    const count = Math.max(5, Math.floor((width - 34) / 14))
    const each = (width - 34) / count
    const full = Math.round(held(share) * count)
    const xOf = (i: number) => 6 + (i + 0.5) * each

    return svg(
      width,
      ROW,
      rect(0.5, 0.8, width - 1, 18.4, ink.card, ` rx="3" stroke="${ink.ring}" stroke-width="1"`) + path(range(count - full).map(i => `M${n(xOf(i + full) - 5.2)} ${MID}a5.200 5.2 0 1 0 10.4 0a5.200 5.2 0 1 0 -10.4 0`).join(''), 'none', ` stroke="${ink.ring}" stroke-width="1.2"`) +
        again('s', circle(0, 0, 5.8, ink.stamp) + stroke('M0 0.5a1.600 1.6 0 0 1 1.8 -2a3 3 0 0 1 1.2 4.3a3.600 3.6 0 0 1 -6 -1', '#ffffff', 1.3), range(full).map(i => [xOf(i), MID])) + at(width - 15, 11, 0.85, bowl('#c65334', ink)),
    )
  },

  // Orders on a line; the ones for the architect are the colored ones.
  consults: (width, line, isMoving) => {
    const { asked, thinking } = placed(line, width - 16)
    const count = Math.max(2, Math.floor(width / 22))
    const each = width / count

    return svg(
      width,
      ROW,
      breathe(isMoving) + stroke(`M0 3.500H${n(width)}`, ink.wood, 1.4) + range(count).map(i => rect((i + 0.5) * each - 7, 4, 14, 13, mix(ink.purple, ink.fill, 0.55), ' rx="1"')).join('') + stroke(range(count).map(i => `M${n((i + 0.5) * each - 4)} 8.5h8m-8 4h5`).join(''), ink.fill, 1.1) +
        dots(thinking.map(x => [x + 8, 17.8]), ink.gold, 2.8) +
        again('q', rect(-7, 3, 14, 15.5, ink.gold, ` rx="1" stroke="${ink.fill}" stroke-width="1"`) + rect(-2, 0.8, 4, 5, '#c65334', ' rx="1"') + stroke('M-4 9.5h8m-8 4h5', '#5a3a20', 1.3), asked.map(x => [x + 8, 0])),
    )
  },

  effort: (steps, of) => effortOf(steps, of, ink.main, ink.empty),

  // One long noodle: the sooner the answer began, the longer.
  speed: (width, ttftMs) => {
    const long = Math.max(16, held(500 / Math.max(1, ttftMs)) * (width - 14))

    return svg(width, ROW, stroke(`M2 ${MID}${range(long / 3).map(i => `L${n(2 + (i + 1) * 3)} ${n(MID + Math.sin((i + 1) * 0.75) * 4)}`).join('')}`, ink.noodle[1]!, 2.6) + stroke(`M${n(long)} 2L${n(long + 5)} 18M${n(long + 5)} 2L${n(long + 8)} 18`, ink.stick, 1.7))
  },

  // Paper lanterns.
  marks: list =>
    marksOf(list, (hue, isHollow) =>
      isHollow ? `<ellipse rx="3.5" ry="4.4" fill="none" stroke="${hue}" stroke-width="1.3"/>` : `<ellipse rx="4" ry="5" fill="${hue}"/>${path('M-3.8 -1.9h7.600v0.900h-7.600ZM-3.8 1.2h7.600v0.900h-7.600Z', dark(hue, 0.3))}`),
})

/** A tool's row: a bowl, that steams while the tool runs. */
export const bowlIcon = (hue: string, isMoving: boolean): string =>
  svg(16, ROW, `${breathe(isMoving, 0.2)}${at(8, 11.5, 0.8, path('M-9.5 -2H9.500Q8.500 6 4 7.5H-4Q-8.5 6 -9.5 -2Z', hue) + `<ellipse cy="-2" rx="9.5" ry="2.2" fill="${lit(hue, 0.5)}"/>`)}<g class="b">${at(7.2, 11, 0.85, steam(hue))}</g>`)
