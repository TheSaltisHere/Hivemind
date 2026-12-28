// Star map's dashboard: moons fill up as things are used, helpers go round a planet, the pulse is a constellation and the level a flight.
import { EDGE, FILL_HEIGHT, OUT, PULSE, ROW, at, blend, chance, checksOf, circle, corners, dark, effortOf, held, hueOf, lane, lit, marksOf, mix, n, path, placed, poly, pulseOf, range, rect, star, stroke, svg } from './draw'
import type { Art } from './draw'
import { GROUND } from './theme'
import type { Mode } from './theme'

const DARK = {
  main: '#ffb985', gold: '#ffe39f', red: '#ff7282', blue: '#8bbcff', green: '#83e2c6', purple: '#c9adff', orange: '#e79a72',
  moon: '#22274c', ring: '#6f6a94', way: '#5a62a0', empty: '#3a4078', white: '#eff1ff', still: '#8b92c0', shade: '#0b0d1e', fill: '#101330' as `#${string}`, ground: GROUND.dark as string,
}
const LIGHT: typeof DARK = {
  main: '#e07b3a', gold: '#d99a12', red: '#d43a52', blue: '#3f7ad0', green: '#1f9c80', purple: '#8a5fdc', orange: '#d9773f',
  moon: '#dfe3f6', ring: '#a9aed6', way: '#a3a9d3', empty: '#c9cdea', white: '#3a417c', still: '#8a90b8', shade: '#2b2f5c', fill: '#f8f9ff', ground: GROUND.light,
}
export const paints = (mode: Mode) => (mode === 'light' ? LIGHT : DARK)

const MID = ROW / 2
const SPARK = 0.28

const ring = (r: number, hue: string, isFront: boolean): string =>
  `<g transform="rotate(-18)">${stroke(isFront ? `M${n(-r * 1.6)} 0A${n(r * 1.6)} ${n(r * 0.5)} 0 0 0 ${n(r * 1.6)} 0` : `M${n(-r * 1.6)} 0A${n(r * 1.6)} ${n(r * 0.5)} 0 0 1 ${n(r * 1.6)} 0`, hue, 1.2)}</g>`
const planet = (r: number, hue: string, shade: string, isRinged = false): string =>
  (isRinged ? ring(r, hue, false) : '') + circle(0, 0, r, hue) + path(`M${n(r * 0.5)} ${n(-r * 0.87)}A${n(r)} ${n(r)} 0 1 1 ${n(-r * 0.87)} ${n(r * 0.5)}A${n(r * 1.25)} ${n(r * 1.25)} 0 0 0 ${n(r * 0.5)} ${n(-r * 0.87)}Z`, mix(hue, shade, 0.4)) + circle(-r * 0.35, -r * 0.4, r * 0.22, lit(hue, 0.6)) + (isRinged ? ring(r, lit(hue, 0.3), true) : '')
const rocket = (body: string): string =>
  path('M-7 -2.400L-13 0L-7 2.400Z', '#ffb27a') + path('M-5 -4L-9.500 -7L-1 -4.200ZM-5 4L-9.500 7L-1 4.200Z', '#a583ee') + path('M9 0Q4 -4.600 -6 -4L-6 4Q4 4.600 9 0Z', body) + circle(1.6, 0, 1.8, '#5b78d8')

// A moon of which `share` is lit, from its left side.
function phase(r: number, share: number, hue: string): string {
  if (share <= 0) return ''
  if (share >= 1) return circle(0, 0, r, hue)
  const wide = Math.max(0.1, Math.abs(share * 2 - 1) * r)

  return path(`M0 ${-r}A${r} ${r} 0 0 0 0 ${r}A${n(wide)} ${r} 0 0 ${share < 0.5 ? 1 : 0} 0 ${-r}Z`, hue)
}

export const starMapArt = (ink: typeof DARK): Art => ({
  fill: (width, hue) =>
    svg(
      width,
      FILL_HEIGHT,
      `<defs><linearGradient id="t" x2="1"><stop stop-color="${hue}" stop-opacity=".12"/><stop offset="1" stop-color="${hue}" stop-opacity=".02"/></linearGradient></defs>` +
        rect(0, 0, width, FILL_HEIGHT, ink.fill, ' rx="12"') + rect(0, 0, width, FILL_HEIGHT, 'url(#t)', ' rx="12"'),
    ),

  edge: (width, hue, isTop) =>
    svg(
      width + OUT * 2,
      EDGE,
      corners(width, ink.ground, isTop) +
        // A ruler along the top, as at the edge of a chart, and a star where it ends.
        (isTop
          ? stroke(range((width - 44) / 9).map(i => `M${OUT + 16 + i * 9} ${OUT + 1}v${i % 5 ? 2 : 4}`).join(''), mix(hue, ink.fill, 0.35), 1) + at(width + OUT - 14, OUT + 0.5, 1, path(star(4, SPARK), hue))
          : ''),
    ),

  bar: (width, share, { isHot, isMoving, pace }) => {
    const count = Math.max(3, Math.floor(width / 20))
    const each = width / count
    const r = Math.min(7, Math.floor(each * 4.2) / 10)
    const hue = isHot ? ink.red : ink.main
    const value = held(share) * count

    return svg(
      width,
      ROW,
      (isMoving ? '<style>.m{animation:m 2s ease-in-out infinite}@keyframes m{50%{opacity:.7}}</style>' : '') +
        `<defs>${blend('l', [lit(hue, 0.45), hue])}</defs>` +
        range(count).map(i => at((i + 0.5) * each, MID + 1.5, 1, circle(0, 0, r, ink.moon, ` stroke="${ink.ring}" stroke-width=".8"`) + phase(r, value - i, 'url(#l)'), i === Math.floor(value) ? ' class="m"' : '')).join('') +
        (pace === undefined ? '' : at(Math.max(3, Math.min(width - 3, held(pace) * width)), 3, 1, path(star(3.4, 0.36), ink.white))),
    )
  },

  helper: (width, from, to, state) => {
    const hue = hueOf(state, ink)
    const { isShort, start, stop, end } = lane(width, from, to)

    if (state !== 'running') {
      const way = isShort ? 0 : Math.min(stop, end - 16) - start
      const flag = state === 'done' ? stroke('M0 -4V-9', ink.white, 1.2) + path('M0.500 -9.500L7 -7.200L0.500 -5Z', hue) : ''

      return svg(width, ROW, (way < 2 ? '' : stroke(`M${n(start)} 12h${n(way)}`, hue, 1.6, ' stroke-dasharray="0 5"')) + at(end - 2, 12.5, 1, planet(6.6, hue, ink.shade) + flag + (state === 'failed' ? stroke('M-2.500 -2.500L2.500 2.500M2.500 -2.500L-2.500 2.500', ink.fill, 1.6) : '')))
    }

    const traveler = (x: number, y: number) => at(x, y, 1, circle(0, 0, 4, hue, ' class="o" opacity=".6"') + path(star(6, SPARK), ink.white))
    const glow = '<style>.o{animation:o 2s ease-in-out infinite}@keyframes o{50%{opacity:.35}}</style>'
    // No room to go round something.
    if (width < 44) return svg(width, ROW, glow + traveler(stop, MID))

    // It goes round the planet, from the left end of its path to the right one.
    const [left, right] = isShort ? [6, width - 6] : [10, width - 10]
    const [middle, half] = [(left + right) / 2, (right - left) / 2]
    const share = held(to)
    const x = left + share * (right - left)
    const y = MID + Math.sqrt(Math.max(0, 1 - ((x - middle) / half) ** 2)) * 6.5
    const path0 = (sweep: number) => `M${left} ${MID}A${n(half)} 6.500 0 0 ${sweep} ${n(right)} ${MID}`

    return svg(
      width,
      ROW,
      `${glow}${stroke(path0(1), mix(hue, ink.fill, 0.6), 1.2)}${at(middle, MID, 1, planet(6.2, ink.orange, ink.shade, true))}${stroke(path0(0), mix(hue, ink.fill, 0.2), 1.2)}` +
        traveler(x, y - 1),
    )
  },

  checks: list =>
    checksOf(list, { x: 9, y: MID, size: 1, one: hue => planet(6.4, hue, ink.shade), over: check => (check.isDenied ? stroke('M-2.500 -2.500L2.500 2.500M2.500 -2.500L-2.500 2.500', ink.fill, 1.8) : '') }),

  pulse: (width, list) => {
    const column = width / Math.max(1, list.length)
    // The stars that follow each other are joined, as a constellation is.
    const points = list.map((bar, i) => (bar.level === 0 ? '' : `${list[i - 1]?.level ? 'L' : 'M'}${n(column * (i + 0.5))} ${n(PULSE - 2 - bar.level * 8.6)}`)).join('')
    const lines = list.length < 2 ? '' : stroke(points, mix(ink.green, ink.fill, 0.45), 1)

    return pulseOf(width, list, {
      most: 10,
      empty: ink.empty,
      whole: (add, x, wide, tall, i, isRed) => {
        const hue = isRed ? ink.red : i % 3 ? ink.green : mix(ink.green, ink.blue, 0.45)
        const top = PULSE - tall + 4
        const r = Math.min(4 + tall / 26, wide * 0.7)
        // A beam up to its star.
        add(mix(hue, ink.fill, isRed ? 0.1 : 0.5), `M${n(x - wide * 0.3)} ${PULSE}L${n(x - wide * 0.14)} ${n(top)}H${n(x + wide * 0.14)}L${n(x + wide * 0.3)} ${PULSE}Z`)
        add(isRed ? ink.red : lit(hue, 0.25), star(r, SPARK).replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, a, b) => `${n(x + Number(a))} ${n(Math.max(r, top) + Number(b))}`))
      },
      failed: (add, x, wide, tall, red) => {
        const half = (at: number) => wide * (0.3 - (0.16 * at) / tall)
        add(ink.red, `M${n(x - half(0))} ${PULSE}L${n(x - half(red))} ${n(PULSE - red)}H${n(x + half(red))}L${n(x + half(0))} ${PULSE}Z`)
      },
    }).replace(/(<svg[^>]*>)/, `$1${lines}`)
  },

  level: (width, share) => {
    const end = width - 26
    const yOf = (x: number) => MID + Math.sin(x * 0.06) * 3
    const x = 12 + held(share) * (end - 24)
    const dots = (from: number, to: number) => range((to - from) / 6 + 1).map(i => from + i * 6).filter(at => at <= to).map(at => `M${n(at)} ${n(yOf(at))}h0`).join('')

    return svg(width, ROW, stroke(dots(3, end), ink.way, 2) + stroke(dots(3, x - 10), ink.purple, 3) + at(width - 12, MID, 1, planet(6.4, ink.main, ink.shade, true)) + at(x, yOf(x), 1, rocket(ink.white === '#eff1ff' ? '#eef0ff' : '#5b62a8')))
  },

  consults: (width, line, isMoving) => {
    const { asked, thinking } = placed(line, width - 12)
    const count = Math.max(2, Math.round(width / 28))
    const points = range(count + 1).map(i => [3 + (i * (width - 6)) / count, MID + (chance(i + 2) - 0.5) * 9] as const)
    const yAt = (x: number) => {
      const i = Math.min(count - 1, Math.floor(((x - 3) / (width - 6)) * count))
      const [a, b] = [points[Math.max(0, i)]!, points[Math.max(0, i) + 1]!]

      return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0])
    }

    return svg(
      width,
      ROW,
      `${isMoving ? '<style>.k{animation:k 2s ease-in-out infinite}@keyframes k{50%{opacity:.5}}</style>' : ''}${stroke(`M${points.map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}`, mix(ink.purple, ink.fill, 0.4), 1.2)}` +
        points.map(([x, y]) => circle(x, y, 1.9, lit(ink.purple, 0.25))).join('') +
        `<g class="k">${stroke(thinking.map(x => `M${n(x + 6)} ${n(yAt(x + 6))}h0`).join(''), ink.white, 2.6)}</g>` +
        asked.map(x => at(x + 6, Math.max(7, Math.min(13, yAt(x + 6))), 1, circle(0, 0, 5, ink.gold, ' opacity=".35"') + path(star(6.6, SPARK), ink.gold))).join(''),
    )
  },

  effort: (steps, of) => effortOf(steps, of, ink.main, ink.empty),

  // A shooting star: the sooner the answer began, the longer its tail.
  speed: (width, ttftMs) => {
    const long = Math.max(16, held(500 / Math.max(1, ttftMs)) * (width - 8))

    return svg(width, ROW, `<defs>${blend('v', [mix(ink.main, ink.fill, 0.75), ink.main])}</defs>${poly([[2, MID + 1], [long, MID - 2], [long, MID + 2]], 'url(#v)')}${at(long, MID, 1, path(star(6.5, SPARK), ink.gold))}`)
  },

  marks: list => marksOf(list, (hue, isHollow) => (isHollow ? stroke(star(4.6, 0.36), hue, 1) : path(star(5.8, 0.36), hue))),
})

/** A tool's row: a ringed planet, whose light comes and goes while the tool runs. */
export const planetIcon = (hue: string, isMoving: boolean): string =>
  svg(16, ROW, `${isMoving ? '<style>.p{animation:p 1.4s ease-in-out infinite}@keyframes p{50%{opacity:.45}}</style>' : ''}<g class="p">${at(8, MID, 1, planet(4.6, hue, dark(hue, 0.7), true))}</g>`)
