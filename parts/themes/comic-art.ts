// Comic's dashboard: dotted bars that end in a bang for what is used up, rockets for helpers, bold columns for the pulse, a hero's power for the level.
import { CROSS, EDGE, FILL_HEIGHT, MID, OUT, PULSE, ROW, TICK, again, at, block, breathe, checksOf, circle, corners, dots, effortOf, held, helperOf, hueOf, inside, lit, marksOf, mix, n, path, placed, pointer, pulseOf, range, rect, sheet, star, stroke, svg } from './draw'
import type { Art } from './draw'
import { GROUND } from './theme'
import type { Mode } from './theme'

const DARK = {
  main: '#ffae4d', dot: '#ff7a2a', gold: '#ffe45c', red: '#ff5d5d', blue: '#6cc3ff', green: '#5fd584', pale: '#a2edb4', purple: '#b98aff',
  outline: '#05060c', track: '#343a5c', cloud: '#e9ecfb', still: '#8d91ad', rule: '#5d638a', pointer: '#f6f6fb', fill: '#191c31' as `#${string}`, ground: GROUND.dark as string,
}
const LIGHT: typeof DARK = {
  main: '#ffb03a', dot: '#e2561a', gold: '#ffd92e', red: '#ff5a4d', blue: '#3f9df0', green: '#35c46f', pale: '#8fe0a2', purple: '#a56bf0',
  outline: '#15151b', track: '#ffffff', cloud: '#ffffff', still: '#b4b9c8', rule: '#15151b', pointer: '#15151b', fill: '#ffffff', ground: GROUND.light,
}
export const paints = (mode: Mode) => (mode === 'light' ? LIGHT : DARK)

const ROCKET = 'M12 0Q6.500 -5.5 -3 -4.6L-8.5 -8L-7.5 -2.8V2.800L-8.5 8L-3 4.6Q6.500 5.5 12 0Z'
const SHIELD = 'M0 -8.5L7.400 -5.8Q7.400 4.6 0 8.8Q-7.4 4.6 -7.4 -5.800Z'
const BOLT = 'M3 -8.5L-6 1.5H-0.8L-3 8.5L6 -2.5H0.800Z'
const outlined = (d: string, hue: string, ink: typeof DARK, width = 1.5): string => path(d, hue, ` stroke="${ink.outline}" stroke-width="${width}" stroke-linejoin="round"`)
const bang = (r: number, hue: string, ink: typeof DARK, points = 9): string => outlined(star(r, 0.62, points), hue, ink, 1.4)
const puff = (ink: typeof DARK): string => { const balls = [[-5, 1, 3.4], [0, -1.4, 4.4], [5, 1, 3.4]] as const; return balls.map(([x, y, r]) => circle(x, y, r + 1.1, ink.outline)).join('') + balls.map(([x, y, r]) => circle(x, y, r, ink.cloud)).join('') }
// Printed dots, closer and larger from left to right.
const halftone = (id: string, hue: string): string => `<pattern id="${id}" width="5" height="5" patternUnits="userSpaceOnUse">${circle(1.2, 1.2, 1.25, hue)}${circle(3.7, 3.7, 1.25, hue)}</pattern>`

export const comicArt = (ink: typeof DARK): Art => ({
  fill: (width, hue) =>
    sheet(
      width,
      ink.fill,
      `<pattern id="k" width="8" height="8" patternUnits="userSpaceOnUse">${circle(2, 2, 1.7, hue)}${circle(6, 6, 1.7, hue)}</pattern><linearGradient id="d" x1=".45" y1=".7" x2="1" y2="0"><stop stop-opacity="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity=".34"/></linearGradient><mask id="m">${rect(0, 0, width, 90, 'url(#d)')}</mask>` +
        rect(0, 0, width, 90, 'url(#k)', ' mask="url(#m)"') + rect(0, 0, 5, FILL_HEIGHT, hue),
    ),

  // Its shadow is as hard as its outline.
  edge: (width, _hue, isTop) => svg(width + OUT * 2, EDGE, corners(width, ink.ground, isTop) + stroke(`M${OUT + 12} ${isTop ? OUT : EDGE - OUT + 0.5}H${n(width + OUT - 12)}`, ink.rule, isTop ? 1.6 : 3.4)),

  bar: (width, share, { isHot, isMoving, pace }) => {
    const x = held(share) * (width - 16)
    const [flat, dot] = isHot ? [ink.red, mix(ink.red, '#000000', 0.35)] : [ink.main, ink.dot]

    return svg(
      width,
      ROW,
      `${breathe(isMoving, 0.6)}<defs>${halftone('o', dot)}</defs>` + rect(0.8, 6.5, width - 1.6, 11.5, ink.track, ` stroke="${ink.outline}" stroke-width="1.6"`) +
        (x > 0 ? rect(1.6, 7.3, x + 5, 9.9, flat) + rect(1.6, 7.3, x + 5, 9.9, 'url(#o)') + at(x + 8, 11.8, 1, `<g class="b">${bang(7.8, isHot ? ink.red : ink.gold, ink)}</g>`) : '') +
        (pace === undefined ? '' : pointer(inside(held(pace) * width, width, 3.5), ink.pointer)),
    )
  },

  helper: (width, from, to, state) => {
    const hue = hueOf(state, ink)
    const isRunning = state === 'running'

    return helperOf(width, from, to, state, {
      hue,
      paper: ink.outline,
      way: (start, stop) => {
        const [back, room] = [stop - 17, stop - start]
        const lines = room < 8 ? '' : stroke([0, 1, 2].map(i => `M${n(Math.max(start - 16, back - 40) + (i % 2) * 8)} ${6 + i * 4}H${n(back - (room > 24 ? 8 : 0))}`).join(''), hue, 1.6)

        return lines + (room > 24 && state !== 'done' ? at(back, 11, 0.9, puff(ink)) : '')
      },
      one: outlined(ROCKET, isRunning ? ink.blue : hue, ink) + circle(2.6, 0, 2.2, ink.cloud, ` stroke="${ink.outline}" stroke-width="1.1"`),
      goal: isDone => (isDone ? bang(9.4, hue, ink, 10) + stroke(TICK, ink.outline, 2.2) : outlined(star(8.6, 0.62, 9), ink.track, ink, 1.2)),
    })
  },

  checks: list =>
    checksOf(list, {
      x: 9, y: MID, size: 1,
      one: hue => outlined(SHIELD, hue, ink),
      over: check => (check.isDenied ? stroke(CROSS, ink.outline, 2.4) : at(0, -0.6, 1, path(star(4.6, 0.45, 5), '#ffffff', ` stroke="${ink.outline}" stroke-width=".9"`))),
    }),

  pulse: (width, list) =>
    pulseOf(width, list, {
      most: 13,
      empty: ink.still,
      whole: (add, x, wide, tall, i, isRed, onTop) => {
        const [left, top] = [x - wide / 2, PULSE - tall]
        const hue = isRed ? ink.red : i % 3 === 1 ? ink.pale : ink.green
        add(isRed ? mix(ink.outline, ink.red, 0.25) : ink.outline, block(left, top, wide, tall))
        add(hue, block(left + 1.3, top + 1.3, wide - 2.6, tall - 1.3))
        // The light on its side.
        onTop(lit(hue, 0.55), block(left + 2.2, top + 2.6, Math.max(0.8, wide * 0.14), Math.max(1, tall - 6)))
      },
      failed: (add, x, wide, _tall, red) => add(ink.red, block(x - wide / 2 + 1.1, PULSE - red, wide - 2.2, red)),
    }),

  level: (width, share) => {
    const count = Math.max(4, Math.floor((width - 28) / 15))
    const each = (width - 28) / count
    const x = held(share) * (width - 28)
    const slant = (from: number, wide: number) => `M${n(from + 4)} 3.500h${n(wide)}l-4 13h${n(-wide)}Z`

    return svg(
      width,
      ROW,
      `<defs><clipPath id="u">${rect(0, 0, x + 2, ROW, '#fff')}</clipPath></defs>` + path(range(count).map(i => slant(1 + i * each, each - 1)).join(''), ink.track) +
        (x > 0 ? `<g clip-path="url(#u)">${range(count).map(i => path(slant(1 + i * each, each - 1), mix(lit(ink.purple, 0.35), mix(ink.purple, '#4a1fb0', 0.45), i / count))).join('')}</g>` : '') +
        path(range(count).map(i => slant(1 + i * each, each - 1)).join(''), 'none', ` stroke="${ink.outline}" stroke-width="1.4" stroke-linejoin="round"`) +
        at(width - 10.5, MID, 1, bang(9.6, ink.gold, ink, 10) + path(star(4.6, 0.45, 5), ink.dot, ` stroke="${ink.outline}" stroke-width=".9"`)),
    )
  },

  // Lightning, and a bang where the architect was asked.
  consults: (width, line, isMoving) => {
    const { asked, thinking } = placed(line, width - 18)
    const count = Math.max(4, Math.round((width - 6) / 13))
    const zigzag = `M3 15${range(count).map(i => `L${n(3 + ((i + 1) * (width - 6)) / count)} ${i % 2 ? 15 : 5}`).join('')}`

    return svg(
      width,
      ROW,
      breathe(isMoving) + stroke(zigzag, ink.outline, 5) + stroke(zigzag, ink.purple, 2.6) + dots(thinking.map(x => [x + 9, MID]), ink.outline, 5) + dots(thinking.map(x => [x + 9, MID]), ink.cloud, 3) +
        again('q', bang(8.6, ink.gold, ink), asked.map(x => [x + 9, MID])),
    )
  },

  effort: (steps, of) => effortOf(steps, of, ink.dot, ink.still),

  // Speed lines: the sooner the answer began, the longer.
  speed: (width, ttftMs) => {
    const long = Math.max(24, held(500 / Math.max(1, ttftMs)) * (width - 2))

    return svg(width, ROW, stroke(`M2 5H${n(long * 0.7)}M${n(Math.min(10, long * 0.2))} ${MID}H${n(long - 14)}M4 15H${n(long * 0.6)}`, ink.dot, 2) + at(long - 7, MID, 0.92, outlined(BOLT, ink.gold, ink)))
  },

  marks: list => marksOf(list, (hue, isHollow) => path(star(isHollow ? 4.8 : 5.8, 0.6, 8), isHollow ? 'none' : hue, isHollow ? ` stroke="${hue}" stroke-width="1.2"` : '')),
})

/** A tool's row: a bolt of lightning, that flashes while the tool runs. */
export const boltIcon = (hue: string, isMoving: boolean): string => svg(16, ROW, `${breathe(isMoving, 0.35)}<g class="b">${at(8, MID, 0.95, path(BOLT, hue, ` stroke="${mix(hue, '#000000', 0.45)}" stroke-width="1" stroke-linejoin="round"`))}</g>`)
