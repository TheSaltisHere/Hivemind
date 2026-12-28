// Cross-stitch's dashboard: rows of stitches for what is used up, a needle on its way to a button for helpers, stitched columns for the pulse, a zipper for the level.
import { EDGE, FILL_HEIGHT, MID, OUT, ROW, again, at, block, breathe, checksOf, circle, corners, dark, dots, effortOf, held, helperOf, hueOf, inside, lit, marksOf, mix, n, path, placed, pointer, range, rect, sheet, stackOf, stroke, svg, weave } from './draw'
import type { Art, Points } from './draw'
import { GROUND } from './theme'
import type { Mode } from './theme'

const DARK = {
  main: '#f0936c', gold: '#eec77a', red: '#ff6a6e', blue: '#8cc3ec', green: '#93cf9b', deep: '#6bab78', purple: '#d6a2e4',
  hole: '#4a5368', weave: '#ffffff', steel: ['#8d96a3', '#eef1f5'], tape: '#3a4359', tooth: ['#eed08a', '#c9a24a'], still: '#97949f', thread: '#f3eee2', pointer: '#f3eee2', fill: '#1c2230' as `#${string}`, ground: GROUND.dark as string,
}
const LIGHT: typeof DARK = {
  main: '#d0572c', gold: '#cf8f1e', red: '#cc2a36', blue: '#2b78b0', green: '#3d8a54', deep: '#6aa877', purple: '#9555b0',
  hole: '#c3bba9', weave: '#6e5f46', steel: ['#6f7885', '#c3cad3'], tape: '#d8d0bf', tooth: ['#dfb653', '#b88f36'], still: '#94899a', thread: '#fbf8f0', pointer: '#322c38', fill: '#f9f7f1', ground: GROUND.light,
}
export const paints = (mode: Mode) => (mode === 'light' ? LIGHT : DARK)

// A stitch: two threads across each other, from its upper left corner.
const cross = (x: number, y: number, size: number): string => `M${n(x)} ${n(y)}l${n(size)} ${n(size)}M${n(x + size)} ${n(y)}l${n(-size)} ${n(size)}`
const button = (r: number, hue: string, thread: string): string =>
  circle(0, 0, r, hue, ` stroke="${dark(hue, 0.25)}" stroke-width="1"`) + circle(0, 0, r * 0.68, 'none', ` stroke="${lit(hue, 0.45)}" stroke-width=".9"`) + stroke(`M${n(-r * 0.24)} ${n(-r * 0.24)}h0M${n(r * 0.24)} ${n(-r * 0.24)}h0M${n(-r * 0.24)} ${n(r * 0.24)}h0M${n(r * 0.24)} ${n(r * 0.24)}h0`, thread, r * 0.28)
const needle = (ink: typeof DARK): string => path('M-10 -1.5H4L12 0L4 1.5H-10A1.500 1.5 0 0 1 -10 -1.500Z', ink.steel[0]!) + stroke('M-3 -0.5H6', ink.steel[1]!, 0.8) + stroke('M-8.5 0h2.600', ink.fill, 1)

export const crossStitchArt = (ink: typeof DARK): Art => ({
  // Woven cloth, with a seam down its two sides.
  fill: (width, hue) => sheet(width, ink.fill, weave(width, 5, 5, path('M0 0h5v1.300h-3.7v3.700h-1.300Z', ink.weave), 0.06) + stroke(`M3.500 16V${FILL_HEIGHT}M${n(width - 3.5)} 16V${FILL_HEIGHT}`, hue, 1.8, ' stroke-dasharray="6 5" opacity=".8"')),

  edge: (width, hue, isTop) => {
    const y = isTop ? OUT + 3.5 : EDGE - OUT - 3.5

    return svg(width + OUT * 2, EDGE, corners(width, ink.ground, isTop) + `<g fill="none" stroke="${hue}" stroke-width="1.8"><path d="M${OUT + 16} ${y}H${n(width + OUT - 14)}" stroke-dasharray="6 5"/><path d="${cross(OUT + 4, isTop ? y - 0.5 : y - 5.5, 5)}${cross(width + OUT - 9, isTop ? y - 0.5 : y - 5.5, 5)}"/></g>`)
  },

  bar: (width, share, { isHot, isMoving, pace }) => {
    const count = Math.max(8, Math.floor((width - 6) / 6.2))
    const each = (width - 6) / count
    const full = Math.round(held(share) * count)
    const hue = isHot ? ink.red : ink.main
    // Seven stitches in two rows, the last of them in a second color, again and again.
    const row = (from: number, to: number) => range(to - from).flatMap(i => [0.6, 6.8].map(y => cross((from + i) * each + 0.9, y, 4.2))).join('')

    return svg(
      width,
      ROW,
      breathe(isMoving, 0.7) + `<pattern id="x" width="${(each * 7).toFixed(3)}" height="13" y="6.5" patternUnits="userSpaceOnUse">${stroke(row(0, 6), hue, 1.8)}${stroke(row(6, 7), isHot ? lit(ink.red, 0.35) : ink.gold, 1.8)}</pattern>` + stroke(range(count - full).flatMap(i => [9.2, 15.4].map(y => `M${n((full + i + 0.5) * each)} ${y}h0`)).join(''), ink.hole, 1.7) +
        (full ? `<g class="b">${rect(0, 6.5, full * each, 13, 'url(#x)')}</g><g transform="translate(${n(full * each + 1)} 11.5) rotate(-68) scale(.72)">${needle(ink)}</g>` : '') +
        (pace === undefined ? '' : pointer(inside(held(pace) * width, width, 3.5), ink.pointer)),
    )
  },

  helper: (width, from, to, state) => {
    const hue = hueOf(state, ink)
    const thread = (x0: number, x1: number) => `M${range((x1 - x0) / 6 + 1).map(i => x0 + i * 6).map(x => `${n(x)} ${n(MID + Math.sin((x - x0) * 0.13) * 3.6)}`).join('L')}`

    return helperOf(width, from, to, state, {
      hue,
      paper: ink.fill,
      way: (start, stop) => (stop - start < 8 ? '' : stroke(thread(start - 14, stop - 9), hue, 2, ' stroke-dasharray="5 4"')),
      one: needle(ink) + stroke('M-14 1.5Q-11 2 -7.5 0', hue, 1.8),
      goal: isDone => (isDone ? button(8, hue, ink.thread) : circle(0, 0, 7, 'none', ` stroke="${ink.still}" stroke-width="1.4" stroke-dasharray="3 2.5"`)),
    })
  },

  checks: list => checksOf(list, { x: 9, y: MID, size: 1, one: hue => button(7.8, hue, ink.thread), over: check => (check.isDenied ? stroke(cross(-4.5, -4.5, 9), ink.fill, 3.6) + stroke(cross(-4.5, -4.5, 9), dark(check.hue, 0.45), 1.8) : '') }),

  pulse: (width, list) =>
    stackOf(width, list, {
      most: 12, empty: ink.hole, red: ink.red,
      piece: (x, wide, top, tall): Points => {
        const [l, r, t, b, y] = [x - wide / 2, x + wide / 2, top + 1, top + tall, top + 0.5 + tall / 2]
        const [a, c] = [wide * 0.3, tall * 0.3]

        return [[l, t + c * 0.5], [l + a * 0.7, t], [x, y - c / 2], [r - a * 0.7, t], [r, t + c * 0.5], [x + a * 0.7, y], [r, b - c * 0.5], [r - a * 0.7, b], [x, y + c / 2], [l + a * 0.7, b], [l, b - c * 0.5], [x - a * 0.7, y]]
      },
      hue: (k, i) => ((k + i) % 5 === 4 ? ink.deep : ink.green),
    }),

  // A zipper: closed as far as the level has come.
  level: (width, share) => {
    const x = 7 + held(share) * (width - 18)
    const count = Math.floor((width - 6) / 5)
    const teeth = (rest: number) => range(count).filter(i => i % 2 === rest && 3 + i * 5 < x - 6).map(i => block(3 + i * 5, 6, 3.6, 8)).join('')

    return svg(
      width,
      ROW,
      rect(0, 1, width, 7, ink.tape, ' rx="1"') + rect(0, 12, width, 7, ink.tape, ' rx="1"') + path(teeth(0), ink.tooth[0]!) + path(teeth(1), ink.tooth[1]!) + path(range(count).filter(i => 3 + i * 5 > x + 6).map(i => block(3 + i * 5, 6, 2.6, 2.6) + block(3 + i * 5, 11.4, 2.6, 2.6)).join(''), ink.tooth[1]!) +
        rect(x - 6, 4, 12, 12, ink.purple, ` rx="3" stroke="${dark(ink.purple, 0.35)}" stroke-width="1"`) + rect(x - 2, 8, Math.min(12, width - x + 1.5), 4, 'none', ` rx="2" stroke="${lit(ink.purple, 0.55)}" stroke-width="1.4"`),
    )
  },

  // A border up and down; a button is sewn on where the architect was asked.
  consults: (width, line, isMoving) => {
    const { asked, thinking } = placed(line, width - 14)
    const count = Math.floor(width / 6)
    const up = (i: number) => 7.8 + [0, 2.8, 5, 2.8, 0, -2.8, -5, -2.8][i % 8]!
    const stitches = (isTurn: boolean, hue: string) => stroke(range(8).filter(i => (i % 4 === 2) === isTurn).map(i => cross(i * 6 + 0.9, up(i), 4)).join(''), hue, 1.6)
    const yAt = (x: number) => up(Math.max(0, Math.min(count - 1, Math.round((x - 2.5) / 6)))) + 2.2

    return svg(
      width,
      ROW,
      breathe(isMoving) + `<pattern id="x" width="48" height="${ROW}" patternUnits="userSpaceOnUse">${stitches(false, mix(ink.purple, ink.fill, 0.15))}${stitches(true, ink.main)}</pattern>${rect(0, 0, count * 6, ROW, 'url(#x)')}` +
        dots(thinking.map(x => [x + 7, yAt(x + 7)]), ink.pointer, 3) +
        again('q', button(6.4, ink.gold, ink.thread), asked.map(x => [x + 7, MID])),
    )
  },

  effort: (steps, of) => effortOf(steps, of, ink.main, ink.hole),

  // One row of stitches, with its needle: the sooner the answer began, the longer.
  speed: (width, ttftMs) => {
    const long = Math.max(26, held(500 / Math.max(1, ttftMs)) * (width - 2))

    return svg(width, ROW, stroke(`M2 ${MID}H${n(long - 24)}`, ink.main, 2.2, ' stroke-dasharray="6 5"') + at(long - 12, MID, 1, needle(ink)))
  },

  marks: list => marksOf(list, (hue, isHollow) => (isHollow ? circle(0, 0, 3.8, 'none', ` stroke="${hue}" stroke-width="1.4" stroke-dasharray="2.5 1.8"`) : stroke(cross(-3.6, -3.6, 7.2), hue, 2.2))),
})

/** A tool's row: a button, that comes and goes while the tool runs. */
export const buttonIcon = (hue: string, isMoving: boolean): string => svg(16, ROW, `${breathe(isMoving, 0.4)}<g class="b">${at(8, MID, 1, button(6.8, hue, '#fbf8f0'))}</g>`)
