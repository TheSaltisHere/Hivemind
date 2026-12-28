// Retro's dashboard: slanted lights for what is used up, a little one running to its flag for helpers, square lamps for the pulse and the permissions.
import { EDGE, MID, OUT, PULSE, ROW, again, at, blend, block, breathe, checksOf, circle, corners, dark, dots, effortOf, held, helperOf, hueOf, inside, lit, marksOf, mix, n, path, placed, pointer, pulseOf, range, rect, round, sheet, stroke, svg, wash, weave } from './draw'
import type { Art } from './draw'
import { GROUND } from './theme'
import type { Mode } from './theme'

// `shine` is the light on a thing, and `tip` what stands out most from the ground.
const DARK = {
  main: '#d97757', blue: '#58a6ff', green: '#3fb950', red: '#f85149', purple: '#a57bf0', gold: '#ffd98a', still: '#8d96a0',
  bar: ['#a34c30', '#ff9d73'], hot: ['#a8261f', '#ff7b72'], xp: ['#7a5cd0', '#f0a4e4'], lamps: ['#23703a', '#86e29d'],
  empty: '#3b424d', cell: '#1b2027', eye: '#0a0c10', shine: '#ffffff', tip: '#ffffff', wash: 0.2, scan: '#ffffff', pointer: '#c9d1d9', fill: '#101318' as `#${string}`, ground: GROUND.dark as string,
}
const LIGHT: typeof DARK = {
  main: '#cf6643', blue: '#2f7fd6', green: '#2f9a4a', red: '#d43a3a', purple: '#8a5bd6', gold: '#c98a12', still: '#857a66',
  bar: ['#e39a7d', '#c4532d'], hot: ['#e58a84', '#c92a2a'], xp: ['#a98be8', '#c354a8'], lamps: ['#8fcf9c', '#23863c'],
  empty: '#cbbd9d', cell: '#efe6d3', eye: '#fffaf0', shine: '#ffffff', tip: '#2b2210', wash: 0.13, scan: '#8a6a3a', pointer: '#4a4033', fill: '#faf5ea', ground: GROUND.light,
}
export const paints = (mode: Mode) => (mode === 'light' ? LIGHT : DARK)

const PITCH = 7
/** Slanted lights along `width`, the lit ones in the colors of `hues`; the last of them shines. */
function lights(width: number, share: number, hues: readonly string[], isMoving: boolean, ink: typeof DARK): string {
  const count = Math.floor((width - 1) / PITCH)
  // Whatever there is of it shows, and it is full only when it is.
  const on = share <= 0 ? 0 : share >= 1 ? count : Math.max(1, Math.min(count - 1, Math.round(share * count)))
  const one = (i: number) => `M${n(i * PITCH + 3)} 4.500h5l-3 11h-5Z`
  const last = one(on - 1)

  return (
    `${breathe(isMoving, 0.35)}<defs>${blend('s', hues)}</defs>` +
    path(range(count - on).map(i => one(on + i)).join(''), ink.empty) +
    path(range(on).map(one).join(''), 'url(#s)') +
    (on ? `<g class="b">${path(last, hues[1]!, ` stroke="${hues[1]}" stroke-width="4" stroke-linejoin="round" opacity=".3"`)}${path(last, mix(hues[1]!, ink.tip, 0.35))}</g>` : '')
  )
}

// One of the little ones around 0, 0, in the color of its helper.
const little = (hue: string, ink: typeof DARK): string =>
  path(block(-6, -5, 12, 8) + block(-8, -2, 16, 3) + block(-4.5, 3, 2, 3) + block(2.5, 3, 2, 3), hue) + rect(-6, -5, 12, 1.2, lit(hue, 0.45)) + path(block(-3.5, -2.6, 1.6, 2.8) + block(2, -2.6, 1.6, 2.8), ink.eye)

// A lamp around 0, 0: a square with its light from the upper left.
const lamp = (hue: string, half: number, ink: typeof DARK): string =>
  path(round(-half, -half, half * 2, half * 2, half * 0.36), hue) + path(block(-half + 1.6, -half + 1.6, half * 0.8, 1.6) + block(-half + 1.6, -half + 1.6, 1.6, half * 0.8), mix(hue, ink.shine, 0.65))

export const retroArt = (ink: typeof DARK): Art => ({
  fill: (width, hue) => sheet(width, ink.fill, weave(width, 4, 4, rect(0, 0, 4, 1, ink.scan), 0.025) + wash(width, 90, hue, ink.wash)),

  // Two lights that run round the corners.
  edge: (width, hue, isTop) => {
    const [y, turn] = isTop ? [OUT + 0.5, 1] : [EDGE - OUT - 0.5, -1]
    const corner = (x: number, side: number) => `M${n(x)} ${y + turn * 13}V${y + turn * 11.5}Q${n(x)} ${y} ${n(x + side * 11.5)} ${y}H${n(x + side * 24)}`

    return svg(width + OUT * 2, EDGE, corners(width, ink.ground, isTop) + stroke(corner(OUT + 0.5, 1) + corner(width + OUT - 0.5, -1), mix(hue, ink.shine, 0.25), 2))
  },

  bar: (width, share, { isHot, isMoving, pace }) =>
    svg(width, ROW, lights(width, held(share), isHot ? ink.hot : ink.bar, isMoving, ink) + (pace === undefined ? '' : pointer(inside(held(pace) * width, width, 3.5), ink.pointer))),

  helper: (width, from, to, state) => {
    const hue = hueOf(state, ink)

    return helperOf(width, from, to, state, {
      hue,
      paper: ink.fill,
      way: (start, stop, end) =>
        stroke(`M${n(start)} 16.500H${n(end)}`, ink.empty, 2.4) +
        (stop > start ? `<defs>${blend('w', [mix(ink.fill, hue, 0.35), hue])}</defs>${rect(start, 15.3, stop - start, 2.4, 'url(#w)', ' rx="1.2"')}` : ''),
      one: little(hue, ink),
      goal: isReached => path(block(-4, -8, 2, 16), isReached ? hue : ink.still) + path('M-2 -8h9v2h-2v2h2v2h-9Z', isReached ? hue : ink.empty) + (isReached ? path('M0 -6.500h3v1.500h-3Z', lit(hue, 0.6)) : ''),
    })
  },

  checks: list =>
    checksOf(list, {
      x: 8,
      y: MID,
      size: 1,
      one: hue => rect(-7, -5.6, 14, 14, dark(hue, 0.45), ' rx="2.6"') + lamp(hue, 7, ink),
      over: check => (check.isDenied ? stroke('M-3 -3L3 3M3 -3L-3 3', ink.eye, 2.2) : ''),
    }),

  pulse: (width, list) => {
    const [column, each] = [width / Math.max(1, list.length), PULSE / 8]
    const cell = (x: number, wide: number, k: number, more = 0) => block(x - wide / 2 - more, PULSE - (k + 1) * each + 2 - more, wide + more * 2, each - 2 + more * 2)
    const levelOf = (tall: number) => Math.round((tall - 6) / 8.6)

    return pulseOf(width, list, {
      most: 16,
      empty: ink.empty,
      // Every lamp there is, most of them out.
      under: path(list.map((_, i) => range(8).map(k => cell(column * (i + 0.5), Math.min(16, column * 0.84), k)).join('')).join(''), ink.cell),
      whole: (add, x, wide, tall, _i, isRed) => range(levelOf(tall)).forEach(k => add(isRed ? ink.red : mix(ink.lamps[0]!, ink.lamps[1]!, k / 7), cell(x, wide, k))),
      // A little larger than the lamps below, whose color would show around it.
      failed: (add, x, wide, _tall, red) =>
        range(red / each + 1).forEach(k => {
          const top = Math.min(red, (k + 1) * each - 2)
          if (top > k * each) add(ink.red, block(x - wide / 2 - 0.4, PULSE - top - 0.4, wide + 0.8, top - k * each + 0.4))
        }),
    })
  },

  level: (width, share) => svg(width, ROW, lights(width, held(share), ink.xp, false, ink)),

  consults: (width, line, isMoving) => {
    const { asked, thinking } = placed(line, width - 14)

    return svg(
      width,
      ROW,
      breathe(isMoving, 0.4) +
        `<defs>${blend('l', [ink.purple, mix(ink.purple, ink.fill, 0.6)])}</defs>${rect(2, MID - 1, width - 4, 2, 'url(#l)')}` +
        path(range(9).map(i => block(2 + (i * (width - 5)) / 8, MID - 4, 1.4, 8)).join(''), mix(ink.purple, ink.fill, 0.55)) +
        dots(thinking.map(x => [x + 7, MID]), mix(ink.purple, ink.tip, 0.5), 4) +
        again('q', path('M0 -7L7 0L0 7L-7 0Z', ink.purple, ' opacity=".3"') + path('M0 -5L5 0L0 5L-5 0Z', mix(ink.purple, ink.tip, 0.25)) + path('M0 -5L5 0H-5Z', mix(ink.purple, ink.tip, 0.6)), asked.map(x => [x + 7, MID])),
    )
  },

  effort: (steps, of) => effortOf(steps, of, ink.bar[1]!, ink.empty),

  // A signal: the sooner the last answer began, the stronger.
  speed: (width, ttftMs) => {
    const loud = Math.max(0.2, held(500 / Math.max(1, ttftMs)))
    const wave = range(width / 5).map(i => {
      const tall = 1.4 + Math.abs(Math.sin(i * 0.55) * Math.sin(i * 0.21 + 0.4)) * 7 * loud

      return block(1 + i * 5, MID - tall, 3, tall * 2)
    })

    return svg(width, ROW, `<defs>${blend('v', [mix(ink.fill, ink.bar[1]!, 0.25), ink.bar[1]!])}</defs>${path(wave.join(''), 'url(#v)')}`)
  },

  marks: list => marksOf(list, (hue, isHollow) => (isHollow ? path(`${round(-4, -4, 8, 8, 1.6)}M-2.500 -2.500v5h5v-5Z`, hue) : lamp(hue, 4.4, ink))),
})

/** A tool's row: a prompt, whose cursor blinks while the tool runs. */
export const promptIcon = (hue: string, isMoving: boolean): string =>
  svg(16, ROW, `${breathe(isMoving, 0.1)}${path('M1 4.500h3v2h2v2h2v3h-2v2h-2v2h-3v-2h2v-2h2v-3h-2v-2h-2Z', hue)}<g class="b">${rect(9.5, 12.5, 6, 3, lit(hue, 0.3))}</g>`)
