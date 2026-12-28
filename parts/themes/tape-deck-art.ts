// Tape deck's dashboard: sliders for what is used up, tape between two reels for helpers, piano keys for permissions, a level meter for the pulse.
import { EDGE, FILL_HEIGHT, OUT, PULSE, ROW, at, blend, block, checksOf, circle, corners, dark, effortOf, held, hueOf, lane, lit, marksOf, mix, n, path, placed, pointer, pulseOf, range, rect, stroke, svg } from './draw'
import type { Art } from './draw'
import { GROUND } from './theme'
import type { Mode } from './theme'

const DARK = {
  main: '#ff9550', gold: '#ffd074', red: '#ff6757', blue: '#5fcfc6', green: '#aed672', purple: '#eb9cbd',
  groove: '#100c0a', tick: '#8a7763', knob: ['#c9b79e', '#f8edde', '#b5a490'], key: ['#f8edde', '#c9b79e'], empty: '#54442f', still: '#94836f', hole: '#f6ead9', dial: '#f2d59b', print: '#5b4024', wood: ['#35291f', '#231a14'], screw: '#8a7763',
  pointer: '#f8edde', fill: '#261d17' as `#${string}`, ground: GROUND.dark as string,
}
const LIGHT: typeof DARK = {
  main: '#e0712a', gold: '#d9950f', red: '#d43a2e', blue: '#1f968d', green: '#6c9a2c', purple: '#c4578b',
  groove: '#cdb893', tick: '#a08a66', knob: ['#6b5644', '#8f7862', '#59463a'], key: ['#fffdf7', '#e2d1b2'], empty: '#dcc9a6', still: '#94836f', hole: '#fffaf0', dial: '#f3dca4', print: '#5b4024', wood: ['#fdf8ee', '#f6ecd9'], screw: '#b9a27c',
  pointer: '#4a3a2c', fill: '#fbf4e7', ground: GROUND.light,
}
export const paints = (mode: Mode) => (mode === 'light' ? LIGHT : DARK)

const MID = ROW / 2

// A reel around 0, 0, wound to `r`.
const reel = (r: number, hue: string, ink: typeof DARK): string =>
  circle(0, 0, r, mix(ink.fill, hue, 0.4), ` stroke="${hue}" stroke-width="1.3"`) + path(range(3).map(i => { const a = (i * 2 * Math.PI) / 3; return `M${n(Math.cos(a) * r * 0.55 - 1.2)} ${n(Math.sin(a) * r * 0.55)}a1.200 1.200 0 1 0 2.400 0a1.200 1.200 0 1 0 -2.400 0Z` }).join(''), ink.hole)

export const tapeDeckArt = (ink: typeof DARK): Art => ({
  fill: (width, hue) =>
    svg(
      width,
      FILL_HEIGHT,
      `<defs><linearGradient id="w" x2="0" y2=".15"><stop stop-color="${ink.wood[0]}"/><stop offset="1" stop-color="${ink.wood[1]}"/></linearGradient><clipPath id="c">${rect(0, 0, width, FILL_HEIGHT, '#fff', ' rx="12"')}</clipPath></defs>` +
        `<g clip-path="url(#c)">${rect(0, 0, width, FILL_HEIGHT, 'url(#w)')}${rect(0, 0, 4.5, FILL_HEIGHT, hue)}</g>`,
    ),

  edge: (width, _hue, isTop) => {
    const [x, y] = [width + OUT - 9, isTop ? OUT + 9 : EDGE - OUT - 9]

    return svg(width + OUT * 2, EDGE, corners(width, ink.ground, isTop) + circle(x, y, 2.2, ink.screw) + stroke(`M${n(x - 1.3)} ${n(y - 0.9)}l2.600 1.800`, ink.fill, 0.8))
  },

  bar: (width, share, { isHot, isMoving, pace }) => {
    const hue = isHot ? ink.red : ink.main
    const xOf = (value: number) => 6 + held(value) * (width - 12)
    const x = xOf(share)
    const ticks = Math.max(4, Math.round(width / 18))

    return svg(
      width,
      ROW,
      `${isMoving ? '<style>.l{animation:l 2s ease-in-out infinite}@keyframes l{50%{opacity:.7}}</style>' : ''}<defs>${blend('s', [mix(hue, dark(hue, 0.5), 0.6), hue])}${blend('k', ink.knob)}</defs>` +
        rect(0, MID - 2.5, width, 5, ink.groove, ' rx="2.5"') + (x > 7 ? `<g class="l">${rect(0, MID - 2.5, x, 5, 'url(#s)', ' rx="2.5"')}</g>` : '') +
        stroke(range(ticks + 1).map(i => `M${n(6 + (i * (width - 12)) / ticks)} 16v${i % 2 ? 1.6 : 3}`).join(''), ink.tick, 1) +
        rect(x - 5.5, 3, 11, 13.6, 'url(#k)', ' rx="2.4"') + stroke(`M${n(x)} 5V14.500`, hue, 1.8) +
        (pace === undefined ? '' : pointer(Math.max(3.5, Math.min(width - 3.5, xOf(pace))), ink.pointer)),
    )
  },

  helper: (width, from, to, state) => {
    const hue = hueOf(state, ink)
    const { isShort } = lane(width, from, to)
    const [left, right] = [10, width - 10]
    const share = state === 'done' ? 1 : held(to)
    const spin = state === 'running' ? '<style>.t{animation:t 3s linear infinite}@keyframes t{to{transform:rotate(360deg)}}</style>' : ''
    const stop = left + 12 + share * (right - left - 24)
    const bars = isShort ? [] : range((right - left - 24) / 8 + 1).map(i => left + 12 + i * 8)
    const sound = (list: number[]) => list.map(x => { const tall = 1.5 + Math.abs(Math.sin(x * 0.17)) * 4.4; return `M${n(x)} ${n(MID - tall)}V${n(MID + tall)}` }).join('')
    const turn = (x: number, r: number) => at(x, MID, 1, `<g class="t">${reel(r, hue, ink)}</g>`)

    // Two reels do not fit beside each other.
    if (width < 44) return svg(width, ROW, spin + turn(width / 2, 6 + share * 3))

    return svg(
      width,
      ROW,
      spin +
        stroke(`M${left} 18H${n(right)}`, mix(hue, ink.fill, 0.3), 1.4) +
        stroke(sound(bars.filter(x => x > stop)), ink.empty, 2.2) + stroke(sound(bars.filter(x => x <= stop)), hue, 2.2) +
        turn(left, 9 - share * 3) + turn(right, 6 + share * 3) +
        // The tape of one that failed is torn, and one that was stopped is paused.
        (isShort ? '' : state === 'failed' ? at(stop, MID, 1, stroke('M-3 -6L1 -1L-2 1L3 6', ink.fill, 5) + stroke('M-3 -6L1 -1L-2 1L3 6', hue, 1.8)) : state === 'stopped' ? at(stop, MID, 1, rect(-5, -6, 10, 12, ink.fill) + path('M-3.200 -5h2.200v10h-2.200ZM1 -5h2.200v10h-2.200Z', hue)) : ''),
    )
  },

  checks: list =>
    checksOf(list, {
      x: 9,
      y: MID,
      size: 1,
      one: hue =>
        rect(-7.6, -8, 15.2, 17, ink.groove, ' rx="2.4"') + rect(-7.6, -9, 15.2, 16, 'url(#y)', ' rx="2.4"') + circle(0, -3, 3.8, hue) + circle(-1.2, -4.2, 1.1, lit(hue, 0.65)) + rect(-4.6, 3, 9.2, 1.8, hue, ' rx=".9"'),
      over: check => (check.isDenied ? stroke('M-4 -6.500L4 2M4 -6.500L-4 2', dark(check.hue, 0.45), 1.8) : ''),
      under: `<defs>${blend('y', ink.key, true)}</defs>`,
    }),

  pulse: (width, list) =>
    pulseOf(width, list, {
      most: 13,
      empty: ink.empty,
      // A column of lamps; the two highest are gold.
      whole: (add, x, wide, tall, _i, isRed) => {
        const count = Math.round((tall - 6) / 8.6)
        const each = tall / count
        for (const k of range(count)) add(isRed ? ink.red : k > 5 ? ink.gold : mix(dark(ink.green, 0.25), ink.green, k / 5), block(x - wide / 2, PULSE - (k + 1) * each, wide, each - 2))
      },
      // A little larger than the lamps below, whose color would show around it.
      failed: (add, x, wide, tall, red) => {
        const each = tall / Math.round((tall - 6) / 8.6)
        for (const k of range(red / each + 1)) {
          const top = Math.min(red, (k + 1) * each - 2)
          if (top > k * each) add(ink.red, block(x - wide / 2 - 0.4, PULSE - top - 0.4, wide + 0.8, top - k * each + 0.4))
        }
      },
    }),

  // A radio's dial, with its needle where the way to the next level stands.
  level: (width, share) => {
    const xOf = (value: number) => 7 + value * (width - 14)
    const x = xOf(held(share))

    return svg(
      width,
      ROW,
      rect(0.7, 1.5, width - 1.4, 17, ink.dial, ` rx="3" stroke="${ink.groove}" stroke-width="1.2"`) + rect(2, 13.6, x - 2, 3.4, dark(ink.purple, 0.25), ' rx="1.5"') +
        stroke(range(41).map(i => `M${n(xOf(i / 40))} 3.500v${i % 5 ? 3 : 6}`).join(''), ink.print, 0.9) + rect(x - 1.3, 0.5, 2.6, 19, dark(ink.purple, 0.55), ' rx="1.3"'),
    )
  },

  // A cable between two plugs.
  consults: (width, line, isMoving) => {
    const { asked, thinking } = placed(line, width - 12)
    const yOf = (x: number) => MID + Math.sin(x * 0.2) * 4 * Math.min(1, Math.max(0, x - 14) / 10) * Math.min(1, Math.max(0, width - 14 - x) / 10)
    const cable = `M${range((width - 28) / 4 + 1).map(i => 14 + i * 4).map(x => `${n(x)} ${n(yOf(x))}`).join('L')}L${n(width - 14)} ${MID}`
    const plug = (x: number, side: number) => stroke(`M${n(x)} ${MID}h${side * 4}`, ink.tick, 2.6) + rect(side > 0 ? x + 4 : x - 14, MID - 4, 10, 8, ink.purple, ' rx="2"')

    return svg(
      width,
      ROW,
      (isMoving ? '<style>.h{animation:h 1.6s ease-in-out infinite}@keyframes h{50%{opacity:.4}}</style>' : '') +
        stroke(cable, mix(ink.purple, ink.fill, 0.15), 2) + plug(1.5, 1) + plug(width - 1.5, -1) +
        `<g class="h">${stroke(thinking.map(x => `M${n(x + 6)} ${n(yOf(x + 6))}h0`).join(''), ink.pointer, 3)}</g>` +
        asked.map(x => at(x + 6, yOf(x + 6), 1, circle(0, 0, 5.4, ink.gold) + circle(0, 0, 2.2, dark(ink.gold, 0.5)))).join(''),
    )
  },

  effort: (steps, of) => effortOf(steps, of, ink.main, ink.empty),

  // The last answer's sound: the sooner it began, the louder.
  speed: (width, ttftMs) => {
    const loud = Math.max(0.2, held(500 / Math.max(1, ttftMs)))

    return svg(width, ROW, stroke(range(width / 5).map(i => { const tall = 1 + Math.abs(Math.sin(i * 0.55) * Math.cos(i * 0.21 + 0.6)) * 8 * loud; return `M${n(2.5 + i * 5)} ${n(MID - tall)}V${n(MID + tall)}` }).join(''), ink.main, 2.2))
  },

  marks: list => marksOf(list, (hue, isHollow) => (isHollow ? circle(0, 0, 3.8, 'none', ` stroke="${hue}" stroke-width="1.4"`) : circle(0, 0, 4.6, hue) + circle(-1.3, -1.4, 1.3, lit(hue, 0.65)))),
})

/** A tool's row: the play key, whose light comes and goes while the tool runs. */
export const playIcon = (hue: string, isMoving: boolean): string =>
  svg(16, ROW, `${isMoving ? '<style>.b{animation:b 1.2s ease-in-out infinite}@keyframes b{50%{opacity:.4}}</style>' : ''}${rect(0.6, 2.6, 14.8, 14.8, 'none', ` rx="3.4" stroke="${mix(hue, '#8a7763', 0.45)}" stroke-width="1.2"`)}<g class="b">${path('M5.400 5.800L12 10L5.400 14.200Z', hue)}</g>`)
