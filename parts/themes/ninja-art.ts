// Ninja's dashboard: a sword drawn from its sheath for what is used up, throwing stars for helpers, bamboo for the pulse, a scroll for the level.
import { EDGE, FILL_HEIGHT, OUT, PULSE, ROW, at, blend, block, chance, checksOf, circle, corners, dark, effortOf, held, hueOf, lane, lit, marksOf, mix, n, path, placed, pointer, poly, pulseOf, range, rect, star, stroke, svg } from './draw'
import type { Art } from './draw'
import { GROUND } from './theme'
import type { Mode } from './theme'

const DARK = {
  main: '#ff9b6a', gold: '#ffd98a', red: '#ff5c5c', blue: '#8fb8ff', green: '#8fd6a0', deep: '#5aa878', purple: '#c7a6ff',
  blade: ['#7f8794', '#ffffff', '#cfd6df'], sheath: '#262a35', edging: '#4b5060', empty: '#343947', paper: '#efe2c6', roll: '#c3b48f', text: '#3a2b52',
  still: '#8b90a0', face: '#f6dcc0', eye: '#16181d', pointer: '#f0ede6', fill: '#12141a' as `#${string}`, ground: GROUND.dark as string,
}
const LIGHT: typeof DARK = {
  main: '#d9642c', gold: '#c98a12', red: '#cf3a30', blue: '#3d74c4', green: '#3d9a57', deep: '#26774a', purple: '#8257cf',
  blade: ['#5d6674', '#a9b3c2', '#76808f'], sheath: '#ddd2bb', edging: '#a99c7f', empty: '#ddd2bb', paper: '#ead9ac', roll: '#b59a5e', text: '#5a3f8f',
  still: '#8f8875', face: '#fbe6cd', eye: '#26221b', pointer: '#3b352a', fill: '#fbf6ea', ground: GROUND.light,
}
export const paints = (mode: Mode) => (mode === 'light' ? LIGHT : DARK)

const MID = ROW / 2

// A stroke of ink from left to right: it swells at its start and runs dry at its end.
function brush(x0: number, x1: number, y: number, thick: number, hue: string, seed: number): string {
  const steps = 14
  const point = (i: number, side: number) => {
    const share = i / steps
    const half = (thick / 2) * (0.35 + 0.65 * Math.sin((Math.min(1, share * 5) * Math.PI) / 2)) * (1 - share ** 5 * 0.75)

    return [x0 + (x1 - x0) * share, y + side * (half + chance(i + seed + side * 30) * thick * 0.2)] as const
  }

  return poly([...range(steps + 1).map(i => point(i, -1)), ...range(steps + 1).reverse().map(i => point(i, 1))], hue)
}

const shuriken = (r: number, hue: string, hole: string): string => path(star(r), hue) + circle(0, 0, r * 0.17, hole)
const target = (r: number, hue: string, paper: string): string => circle(0, 0, r, paper) + circle(0, 0, r * 0.72, hue) + circle(0, 0, r * 0.46, paper) + circle(0, 0, r * 0.2, hue)

export const ninjaArt = (ink: typeof DARK): Art => ({
  fill: (width, hue) =>
    svg(
      width,
      FILL_HEIGHT,
      `<defs><linearGradient id="t" x2="0" y2="1"><stop stop-color="${hue}" stop-opacity=".15"/><stop offset="1" stop-color="${hue}" stop-opacity="0"/></linearGradient></defs>` +
        rect(0, 0, width, FILL_HEIGHT, ink.fill, ' rx="12"') + rect(0, 0, width, 40, 'url(#t)', ' rx="12"'),
    ),

  edge: (width, hue, isTop) =>
    svg(width + OUT * 2, EDGE, corners(width, ink.ground, isTop) + (isTop ? brush(OUT + 5, width + OUT - 3, OUT + 0.5, 4.4, hue, 3) : brush(OUT + 6, width + OUT - 8, EDGE - OUT, 3, mix(hue, ink.fill, 0.3), 9))),

  bar: (width, share, { isHot, isMoving, pace }) => {
    const hue = isHot ? ink.red : ink.main
    const grip = Math.min(22, width * 0.24)
    const start = grip + 4
    const xOf = (value: number) => start + held(value) * (width - start - 3)
    const end = xOf(share)
    const tip = Math.min(12, (end - start) * 0.6)
    const blade = end - start < 1 ? '' : poly([[start, MID - 4], [end - tip, MID - 4], [end, MID + 3.2], [start, MID + 4]], 'url(#b)') + stroke(`M${n(start + 1)} ${MID + 1}H${n(Math.max(start + 1, end - tip))}`, hue, 1.2, ' stroke-dasharray="3 3"')
    const wraps = range(grip / 5.5)

    return svg(
      width,
      ROW,
      `${isMoving ? '<style>.g{animation:g 2s ease-in-out infinite}@keyframes g{50%{opacity:.75}}</style>' : ''}<defs>${blend('b', ink.blade, true)}</defs>` +
        rect(start - 1, MID - 4.6, width - start + 1, 9.2, ink.sheath, ` rx="4.6" stroke="${ink.edging}" stroke-width=".8"`) +
        `<g class="g">${blade}</g>` +
        rect(0, MID - 4.6, grip, 9.2, dark(hue, 0.55), ' rx="3"') +
        path(wraps.map(i => { const x = 0.6 + i * 5.5; return `M${n(x)} ${MID}l2.6 -3.6l2.6 3.6l-2.6 3.6Z` }).join(''), hue) +
        rect(grip - 0.4, MID - 7, 3.8, 14, ink.gold, ' rx="1.5"') +
        (pace === undefined ? '' : pointer(xOf(pace), ink.pointer)),
    )
  },

  helper: (width, from, to, state) => {
    const hue = hueOf(state, ink)
    const { isShort, start, stop, end } = lane(width, from, to)
    const isFlying = state === 'running'
    const way = (isFlying ? stop - 12 : isShort ? 0 : Math.min(stop, end - 14)) - start
    const trail = isShort || way < 2 ? '' : isFlying
      ? stroke(range(3).map(i => { const long = Math.min(way, 24 - Math.abs(i - 1) * 5); return `M${n(stop - 12 - long)} ${5 + i * 5}h${n(long)}` }).join(''), hue, 1.4, ' opacity=".6"')
      : stroke(`M${n(start)} ${MID}h${n(way)}`, hue, 1.6, ' stroke-dasharray="1 5" opacity=".8"')
    const flying = isFlying ? `<style>.fly{animation:fly 1.6s linear infinite}@keyframes fly{to{transform:rotate(180deg)}}</style>${at(stop, MID, 1, `<g class="fly">${shuriken(8.6, hue, ink.fill)}</g>`)}` : ''
    // It has hit where it is done; where it failed or was stopped it lies on the way.
    const goal = isShort && isFlying ? '' : at(end, MID, 1, target(8.6, isFlying || state === 'stopped' ? ink.still : hue, ink.paper) + (state === 'done' ? shuriken(6, ink.eye, ink.paper) : ''))
    const lost = state === 'done' || isFlying || isShort ? '' : at(Math.min(stop, end - 20), MID, 1, shuriken(6.5, hue, ink.fill))

    return svg(width, ROW, trail + goal + lost + flying)
  },

  checks: list =>
    checksOf(list, {
      x: 8.2,
      y: MID,
      size: 0.95,
      one: hue => path('M5 -1L10 -5L9 1Z', dark(hue, 0.25)) + circle(0, 0, 8, hue) + rect(-6, -3.2, 12, 5.4, ink.face, ' rx="2.7"'),
      over: check => (check.isDenied ? stroke('M-4.400 -2l3 3m0 -3l-3 3M1.400 -2l3 3m0 -3l-3 3', ink.eye, 1.3) : path('M-3.600 -2.200h1.800v3.200h-1.800ZM1.800 -2.200h1.800v3.200h-1.800Z', ink.eye)),
    }),

  pulse: (width, list) =>
    pulseOf(width, list, {
      most: 7,
      empty: ink.empty,
      whole: (add, x, wide, tall, i, isRed) => {
        const hue = isRed ? ink.red : i % 3 ? ink.green : ink.deep
        // Joints split the stem, and a tall one has a leaf to each side.
        const joints = Math.max(1, Math.round(tall / 9))
        const each = tall / joints
        for (const k of range(joints)) {
          add(hue, block(x - wide / 2, PULSE - (k + 1) * each + 0.6, wide, each - 1.2))
          add(lit(hue, 0.35), block(x - wide / 2, PULSE - (k + 1) * each + 0.6, wide * 0.3, each - 1.2))
        }
        const [leaf, y] = [Math.min(7, x, width - x), Math.max(4, PULSE - tall + 1)]
        if (tall > 20 && wide > 4) add(isRed ? ink.red : lit(ink.green, 0.25), `M${n(x)} ${n(y)}q2 -4 ${n(leaf)} -3q-2 4 ${n(-leaf)} 3ZM${n(x)} ${n(y + 2)}q-2 -4 ${n(-leaf)} -3q2 4 ${n(leaf)} 3Z`)
      },
      failed: (add, x, wide, _tall, red) => add(ink.red, block(x - wide / 2, PULSE - red, wide, red)),
    }),

  level: (width, share) => {
    const x = 9 + held(share) * (width - 18)
    const roller = (middle: number) => rect(middle - 1.6, 0, 3.2, ROW, ink.gold, ' rx="1.4"') + rect(middle - 4, 2, 8, 16, 'url(#r)', ' rx="3"')
    const letters = range((x - 20) / 14).map(i => `M${17 + i * 14} 7h7m-3.5 0v6m-3.500 ${i % 2 ? 0 : -1}h${5 + (i % 3)}`).join('')

    return svg(
      width,
      ROW,
      `<defs>${blend('r', [lit(ink.purple, 0.3), ink.purple, dark(ink.purple, 0.4)])}</defs>` +
        stroke(`M${n(x)} 4H${n(width - 1)}V16H${n(x)}`, ink.edging, 1, ' stroke-dasharray="3 3"') +
        rect(5, 3.4, x - 5, 13.2, ink.paper, ` stroke="${ink.roll}" stroke-width=".8"`) + stroke(letters, ink.text, 1.4) + roller(5) + roller(Math.max(13, x)),
    )
  },

  consults: (width, line, isMoving) => {
    const { asked, thinking } = placed(line, width - 11)
    const count = Math.max(1, Math.round(width / 46))
    const roof = 'M-21 4Q-15 3 -10 -3L10 -3Q15 3 21 4L16 6L-16 6Z'
    const roofs = range(count).map(i => {
      const size = Math.min(1, (width / count / 46) * (i % 2 ? 0.94 : 0.78))

      return at(((i + 0.5) * width) / count, 18 - 10.5 * size, size, path(roof, ink.purple) + rect(-9, 6, 18, 4.5, mix(ink.purple, ink.fill, 0.55)) + rect(-2, 6.4, 4, 4, ink.gold))
    }).join('')

    return svg(
      width,
      ROW,
      `${isMoving ? '<style>.w{animation:w 2s ease-in-out infinite}@keyframes w{50%{opacity:.5}}</style>' : ''}${roofs}` +
        stroke(`M1 18.500H${n(width - 1)}`, mix(ink.purple, ink.fill, 0.35), 1.2) + `<g class="w">${stroke(thinking.map(x => `M${n(x + 5.5)} 18.500h0`).join(''), ink.gold, 2.6)}</g>` +
        // A paper lantern hangs where it was asked.
        asked.map(x => at(x + 5.5, 6, 1, circle(0, 0, 4.6, ink.gold) + rect(-2.4, -5.4, 4.8, 1.6, ink.eye) + rect(-2.4, 3.8, 4.8, 1.6, ink.eye))).join(''),
    )
  },

  effort: (steps, of) => effortOf(steps, of, ink.main, ink.empty),

  speed: (width, ttftMs) => {
    const long = Math.max(14, held(500 / Math.max(1, ttftMs)) * width)

    return svg(width, ROW, brush(2, long - 3, MID, 5, ink.main, 5) + range(5).map(i => circle(long - 4 - i * Math.min(5, long / 6), MID + (i % 2 ? 5 : -5) + chance(i) * 2, 0.8 + chance(i + 4), ink.main)).join(''))
  },

  marks: list => marksOf(list, (hue, isHollow) => (isHollow ? stroke(star(4.8), hue, 1) : shuriken(5.8, hue, ink.fill))),
})

/** A tool's row: a throwing star, that turns while the tool runs. */
export const starIcon = (hue: string, isMoving: boolean): string =>
  svg(16, ROW, `${isMoving ? '<style>.s{transform-origin:8px 10px;animation:s 1.4s linear infinite}@keyframes s{to{transform:rotate(180deg)}}</style>' : ''}<g class="s">${at(8, MID, 1, path(star(8), hue) + path(star(8), 'none', ` stroke="${lit(hue, 0.4)}" stroke-width=".6"`) + circle(0, 0, 1.4, dark(hue, 0.6)))}</g>`)
