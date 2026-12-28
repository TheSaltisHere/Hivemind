// Potion lab's dashboard: test tubes for what is used up, a drop on its way through the glass for helpers, a rack of tubes for the pulse, a thermometer for the level.
import { CROSS, EDGE, MID, OUT, PULSE, ROW, TICK, again, at, blend, block, breathe, chance, checksOf, circle, corners, dark, dots, effortOf, held, helperOf, hueOf, inside, lit, marksOf, mix, n, path, placed, pointer, pulseOf, range, rect, round, sheet, stroke, svg, wash } from './draw'
import type { Art } from './draw'
import { GROUND } from './theme'
import type { Mode } from './theme'

const DARK = {
  main: '#ffa04d', gold: '#ffe07a', red: '#ff6272', blue: '#62d0ff', green: '#7df0a4', teal: '#5fe0c4', purple: '#d29bff',
  glass: '#9aa3c0', inside: '#1f2333', cork: '#c79257', gleam: '#ffffff', empty: '#454a66', still: '#8890aa', pointer: '#f1f0fa', fill: '#10121a' as `#${string}`, ground: GROUND.dark as string,
}
const LIGHT: typeof DARK = {
  main: '#f0852a', gold: '#e8b01e', red: '#dc3a50', blue: '#2a9ad4', green: '#2fb866', teal: '#22a68c', purple: '#9b5fe0',
  glass: '#8f8bb0', inside: '#eceaf7', cork: '#b27a40', gleam: '#ffffff', empty: '#cfcbe4', still: '#9692ae', pointer: '#3b3654', fill: '#fbfaff', ground: GROUND.light,
}
export const paints = (mode: Mode) => (mode === 'light' ? LIGHT : DARK)

const flask = (hue: string, ink: typeof DARK, isFull: boolean): string =>
  path(isFull ? 'M-4.8 0.5Q-2.4 -0.8 0 0.5T4.800 0.5L7.400 5.3Q8.200 7.8 5.8 7.8H-5.8Q-8.2 7.8 -7.4 5.300Z' : 'M-6.4 4.2H6.400L7.400 5.6Q8 7.8 5.8 7.8H-5.8Q-8 7.8 -7.4 5.600Z', hue) + stroke('M-2.4 -8V-3.5L-7.9 5.4Q-9 8.3 -6 8.3H6Q9 8.3 7.9 5.4L2.400 -3.5V-8M-3.8 -8.2H3.800', ink.glass, 1.2)
const bottle = (hue: string, ink: typeof DARK): string =>
  circle(0, 2, 6.8, ink.inside) + path('M-6.6 0.4Q-3.3 -1.6 0 0.4T6.600 0.4A6.800 6.8 0 1 1 -6.6 0.400Z', hue) + circle(0, 2, 6.8, 'none', ` stroke="${ink.glass}" stroke-width="1.1"`) + rect(-2.4, -9.3, 4.8, 4.8, ink.cork, ' rx="1.2"') + circle(-2.8, -0.4, 1.2, ink.gleam, ' opacity=".8"')
const bubble = (x: number, y: number, r: number, hue: string): string => circle(x, y, r, 'none', ` stroke="${hue}" stroke-width="1"`)

export const potionLabArt = (ink: typeof DARK): Art => ({
  // Soft glass, lit from below, with a gleam along its top.
  fill: (width, hue) => sheet(width, ink.fill, wash(width, 90, hue, 0.15)),

  edge: (width, hue, isTop) => svg(width + OUT * 2, EDGE, corners(width, ink.ground, isTop) + (isTop ? stroke(`M${OUT + 16} ${OUT + 3.5}h64m8 0h7`, mix(hue, ink.gleam, 0.35), 1.7, ' opacity=".7"') : '')),

  bar: (width, share, { isHot, isMoving, pace }) => {
    const hue = isHot ? ink.red : ink.main
    const x = 2 + held(share) * (width - 5)
    const isOn = held(share) > 0
    const [y, tall] = [6, 12]

    return svg(
      width,
      ROW,
      `${breathe(isMoving, 0.3)}<defs>${blend('l', isHot ? [lit(ink.red, 0.25), ink.red] : [mix(hue, ink.gold, 0.7), hue])}<clipPath id="g">${path(round(2, y, width - 3, tall, 6), '#fff')}</clipPath></defs>` +
        path(round(2, y, width - 3, tall, 6), ink.inside) + rect(2, y, 8, tall, ink.inside) +
        `<g clip-path="url(#g)">${isOn ? path(`M2 ${y}H${n(x - 1)}Q${n(x + 2.5)} ${y + tall / 2} ${n(x - 1)} ${y + tall}H2Z`, 'url(#l)') : ''}<g class="b">${range((x - 10) / 13).map(i => bubble(8 + i * 13 + chance(i) * 5, y + 3.5 + chance(i + 9) * 5, 1.1 + chance(i + 5) * 1.1, ink.gleam)).join('')}</g></g>` +
        path(round(2, y, width - 3, tall, 6), 'none', ` stroke="${ink.glass}" stroke-width="1.1"`) + stroke(`M8 ${y + 2.6}H${n(width - 10)}`, ink.gleam, 1.2, ' opacity=".4"') + stroke(`M1.500 ${y - 1.2}V${y + tall + 1.2}`, ink.glass, 2.4) +
        (pace === undefined ? '' : pointer(inside(held(pace) * width, width, 3.5), ink.pointer)),
    )
  },

  helper: (width, from, to, state) => {
    const hue = hueOf(state, ink)
    const tube = (x0: number, x1: number) => `M${range((x1 - x0) / 6 + 1).map(i => x0 + i * 6).map(x => `${n(x)} ${n(11 + Math.sin((x - x0) * 0.14) * 3.6)}`).join('L')}`

    return helperOf(width, from, to, state, {
      hue,
      paper: ink.fill,
      way: (start, stop, end) => stroke(tube(start - 14, end - 12), ink.glass, 6.4) + stroke(tube(start - 14, end - 12), ink.inside, 4.6) + stroke(tube(start - 14, Math.min(end - 12, stop)), hue, 3.4),
      one: circle(0, 0, 7.5, hue, ' opacity=".35"') + path('M0 -6.5Q5 -0.5 5 2A5 5 0 0 1 -5 2Q-5 -0.5 0 -6.500Z', hue, ` stroke="${ink.fill}" stroke-width=".8"`) + circle(-1.6, 1.6, 1.3, ink.gleam, ' opacity=".85"'),
      goal: isDone => flask(isDone ? hue : ink.still, ink, isDone) + (isDone ? at(0, 3.6, 0.7, stroke(TICK, ink.fill, 2.6)) : ''),
    })
  },

  checks: list => checksOf(list, { x: 9, y: MID, size: 1, one: hue => bottle(hue, ink), over: check => (check.isDenied ? at(0, 2.4, 1, stroke(CROSS, dark(check.hue, 0.6), 2)) : '') }),

  pulse: (width, list) =>
    pulseOf(width, list, {
      most: 11,
      empty: ink.empty,
      // A tube, filled to its brim, with a round foot.
      whole: (add, x, wide, tall, i, isRed, onTop) => {
        const [left, top, r] = [x - wide / 2, PULSE - tall, Math.min(wide / 2, 5)]
        const hue = isRed ? ink.red : [ink.green, ink.teal, mix(ink.green, ink.gold, 0.35)][i % 3]!
        add(hue, `M${n(left)} ${n(top)}h${n(wide)}V${n(PULSE - r)}a${n(r)} ${n(r)} 0 0 1 ${n(-r)} ${n(r)}h${n(r * 2 - wide)}a${n(r)} ${n(r)} 0 0 1 ${n(-r)} ${n(-r)}Z`)
        add(mix(ink.glass, hue, 0.2), block(left - 0.5, top - 1, wide + 1, 1.6))
        onTop(lit(hue, 0.6), round(left + wide * 0.18, top + 3, Math.max(1, wide * 0.16), Math.max(2.5, tall - 10), 0.5))
      },
      failed: (add, x, wide, _tall, red) => { const [left, r] = [x - wide / 2 - 0.2, Math.min(wide / 2, 5, red)]; add(ink.red, `M${n(left)} ${n(PULSE - red)}h${n(wide + 0.4)}V${n(PULSE - r)}a${n(r)} ${n(r)} 0 0 1 ${n(-r)} ${n(r)}h${n(r * 2 - wide - 0.4)}a${n(r)} ${n(r)} 0 0 1 ${n(-r)} ${n(-r)}Z`) },
    }),

  level: (width, share) => {
    const x = 20 + held(share) * (width - 24)

    return svg(
      width,
      ROW,
      `<defs>${blend('l', [ink.purple, mix(ink.purple, ink.blue, 0.55)])}</defs>` + rect(9, 6.5, width - 10, 9, ink.inside, ` rx="4.5" stroke="${ink.glass}" stroke-width="1.1"`) + (held(share) > 0 ? rect(10, 8.6, x - 10, 4.8, 'url(#l)', ' rx="2.4"') : '') +
        circle(9.5, 11, 7.8, ink.purple, ` stroke="${ink.glass}" stroke-width="1.1"`) + circle(6.8, 8.2, 1.7, ink.gleam, ' opacity=".8"') + stroke(range((width - 32) / 12).map(i => `M${n(26 + i * 12)} ${i % 3 ? 3 : 1}V4.500`).join(''), ink.glass, 1),
    )
  },

  // A chain of rings; those of gold were for the architect.
  consults: (width, line, isMoving) => {
    const { asked, thinking } = placed(line, width - 14)
    const count = Math.max(3, Math.round(width / 11.5))
    const each = (width - 16) / (count - 1)
    const rings = (rest: number) => range(count).filter(i => i % 2 === rest).map(i => `M${n(1 + i * each)} ${MID}a7 5.5 0 1 0 14 0a7 5.5 0 1 0 -14 0`).join('')

    return svg(
      width,
      ROW,
      breathe(isMoving) + stroke(rings(0), mix(ink.purple, ink.fill, 0.2), 1.8) + stroke(rings(1), mix(ink.purple, ink.fill, 0.5), 1.8) + dots(thinking.map(x => [x + 7, MID]), ink.pointer, 3) +
        again('q', circle(0, 0, 6.4, ink.gold, ' opacity=".3"') + circle(0, 0, 4.6, ink.gold) + circle(-1.4, -1.5, 1.3, ink.gleam), asked.map(x => [x + 7, MID])),
    )
  },

  effort: (steps, of) => effortOf(steps, of, ink.main, ink.empty),

  // Bubbles: the sooner the answer began, the more of them.
  speed: (width, ttftMs) => {
    const count = Math.max(2, Math.round((held(500 / Math.max(1, ttftMs)) * (width - 8)) / 13))

    return svg(width, ROW, range(count).map(i => { const r = 1.6 + ((i + 1) / count) * 3; return circle(6 + i * 13, MID + Math.sin(i * 1.3) * 3.4, r, ink.main, ` opacity="${(0.5 + ((i + 1) / count) * 0.5).toFixed(2)}"`) + circle(6 + i * 13 - r * 0.3, MID + Math.sin(i * 1.3) * 3.4 - r * 0.3, r * 0.26, ink.gleam) }).join(''))
  },

  marks: list => marksOf(list, (hue, isHollow) => (isHollow ? bubble(0, 0, 3.8, hue) : path('M0 -6Q4.400 -0.8 4.4 1.2A4.400 4.4 0 0 1 -4.4 1.2Q-4.4 -0.8 0 -6Z', hue) + circle(-1.4, 1, 1.1, lit(hue, 0.65)))),
})

/** A tool's row: a test tube, whose content comes and goes while the tool runs. */
export const tubeIcon = (hue: string, isMoving: boolean): string =>
  svg(16, ROW, breathe(isMoving, 0.35) + path('M4.400 9.5Q6.200 8.3 8 9.5T11.600 9.5V13.400A3.600 3.6 0 0 1 4.4 13.400Z', hue, ' class="b"') + stroke('M3.800 3V13.400a4.200 4.2 0 0 0 8.4 0V3M2.600 2.8H13.400', mix(hue, '#9aa3c0', 0.35), 1.3) + (isMoving ? bubble(8, 6, 1.3, hue) : ''))
