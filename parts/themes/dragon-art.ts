// Dragon's dashboard: fire for what is used up, eggs for permissions, crystals for the pulse, gold for the level.
import { CHECK, EDGE, EFFORT, FILL_HEIGHT, MARK, OUT, PULSE, ROW, at, blend, chance, circle, dark, held, lit, mix, n, path, poly, rect, stroke, svg } from './draw'
import type { Art } from './draw'
import type { Mode } from './theme'

const EYE = '#16110a'

/** Dragon's paints: bright ones in its cave, and deep ones on paper by day. */
const DARK = {
  green: '#6fe0a8', orange: '#ff9d45', gold: '#ffd968', red: '#ff6257', blue: '#74c7f5', purple: '#c39bff',
  stone: '#5b554a', empty: '#39332a', studs: '#4b4335', edging: '#6d5a34', claw: '#ffe9b0', pointer: '#f7f0e4', fill: '#13120f' as `#${string}`, greens: ['#6fe0a8', '#4fc9b4', '#8fe88f'],
}
const LIGHT: typeof DARK = {
  green: '#1f9d68', orange: '#e2761b', gold: '#d99a12', red: '#cf3a30', blue: '#2f87c4', purple: '#8553d8',
  stone: '#b3a489', empty: '#e2d5bb', studs: '#cdbc98', edging: '#c2a566', claw: '#8a6212', pointer: '#4a4033', fill: '#fbf5e8', greens: ['#1f9d68', '#15897c', '#4d9c3a'],
}
export const paints = (mode: Mode) => (mode === 'light' ? LIGHT : DARK)

const MID = ROW / 2
const range = (count: number) => Array.from({ length: Math.max(0, Math.floor(count)) }, (_, i) => i)

const EGG = 'M0 -9C5 -9 7.6 -1 7.6 2.6C7.6 7 4.4 9 0 9C-4.4 9 -7.6 7 -7.6 2.6C-7.6 -1 -5 -9 0 -9Z'
const EGG_SCALES = [[-3, 3], [0, 3], [3, 3], [-1.5, 0.2], [1.5, 0.2], [0, -2.8], [-1.5, 5.8], [1.5, 5.8]].map(([x, y]) => `M${x! - 1.7} ${y! - 0.8}q1.7 2.6 3.4 0`).join('')

const egg = (id: string, hue: string): string =>
  `<radialGradient id="${id}s" cx=".34" cy=".33" r=".7"><stop stop-color="${lit(hue, 0.6)}"/><stop offset=".55" stop-color="${hue}"/><stop offset="1" stop-color="${dark(hue, 0.4)}"/></radialGradient>` +
  `<g id="${id}">${path(EGG, `url(#${id}s)`)}${stroke(EGG_SCALES, dark(hue, 0.45), 0.9)}</g>`

// Gold: `<use href="#c">` is a coin 11 across.
const COIN =
  '<linearGradient id="m" x2="1" y2="1"><stop stop-color="#fff0a8"/><stop offset=".5" stop-color="#f3bc3c"/><stop offset="1" stop-color="#c98a1e"/></linearGradient>' +
  `<g id="c">${circle(0, 0, 5.4, '#a86f14')}${circle(0, 0, 4.7, 'url(#m)')}${circle(0, 0, 2.7, 'none', ' stroke="#a5690f" stroke-width=".8"')}</g>`
const coin = (x: number, y: number): string => `<use href="#c" x="${n(x)}" y="${n(y)}"/>`

// A small dragon in flight, about 56 by 36, its middle at 0, 0.
const drake = (hue: string): string =>
  `<g class="wing">${path('M8 0L9 -22Q2 -21 -5 -17Q-1 -14 -1 -9Q3 -10 3 -4Z', dark(hue, 0.45))}</g>` +
  path('M-25 4L-32 1L-28 9Z', dark(hue, 0.45)) +
  path('M-27 4Q-20 8 -12 5Q-8 -1 0 -2Q7 -2 9 -7Q10 -14 17 -15L24 -12Q25.5 -10 23 -8.600L17 -8Q16 -2 12 4Q7 10 -2 10Q-9 10 -13 9Q-21 12 -27 4Z', hue) +
  path('M15.6 -7.400Q14 -1 10 4Q5 9 -3 9.400Q4 7 7 2Q11 -3 12.4 -8Z', lit(hue, 0.5)) +
  `<g class="wing">${path('M2 1L-3 -20Q-13 -19 -21 -12Q-16 -11 -15 -5Q-10 -8 -7 -1.600Q-3 -4 2 1Z', dark(hue, 0.22))}${stroke('M-3 -20L-15 -5M-3 -20L-7 -1.6', dark(hue, 0.45), 1.1)}</g>` +
  path('M14.6 -14L8 -19L17.4 -15.400Z', '#ffe9b0') +
  circle(18.4, -11.8, 1.5, EYE)

const tower = (x: number, hue: string, door: string): string =>
  rect(x, 5, 13, 14, hue) + [0, 5, 10].map(i => rect(x - 1 + i, 1.5, 4, 4.5, hue)).join('') + path(`M${x + 4} 19v-4.500a2.5 2.5 0 0 1 5 0v4.500Z`, door)

// Fire from `x0` to `x1`: its edge is uneven, and it is thickest after a third of its way.
function flame(x0: number, x1: number, thick: number, seed: number): string {
  const steps = 13
  const thickAt = (share: number) => thick * (0.16 + 0.84 * Math.min(1, share * 2.4)) * (1 - (Math.max(0, share - 0.82) / 0.18) * 0.9)
  const edge = (side: number) => range(steps + 1).map(i => [x0 + ((x1 - x0) * i) / steps, MID + side * thickAt(i / steps) * (0.8 + chance(i + seed + side * 40) * 0.45)] as const)

  return poly([...edge(-1), ...edge(1).reverse()], `url(#f${seed})`)
}

// A crystal's left side, right side and top, `tall` high.
const crystal = (x: number, wide: number, tall: number): readonly [string, string, string] => {
  const [left, middle, right] = [x - wide / 2, x, x + wide / 2].map(n)
  const top = PULSE - tall
  const slant = Math.min(6, tall * 0.4)
  const [tip, side, low] = [top, top + slant, top + slant * 1.5].map(n)

  return [`M${left} ${PULSE}V${side}L${middle} ${tip}V${PULSE}Z`, `M${middle} ${PULSE}V${tip}L${right} ${side}V${PULSE}Z`, `M${left} ${side}L${middle} ${tip}L${right} ${side}L${middle} ${low}Z`]
}

// What failed of a crystal, red from its foot up: never so little that it is not seen, nor so much that it covers the top.
const failed = (x: number, wide: number, tall: number, share: number): readonly [string, string, string] => {
  const [left, middle, right] = [x - wide / 2, x, x + wide / 2].map(n)
  const top = n(PULSE - Math.max(4, Math.min(share * tall, tall - Math.min(9, tall * 0.6))))

  return [`M${left} ${PULSE}V${top}H${middle}V${PULSE}Z`, `M${middle} ${PULSE}V${top}H${right}V${PULSE}Z`, '']
}

const CLAW = '<path d="M-3 14Q-4 -4 14 -3Q5 1 3 4Q1 8 -3 14Z"/>'

export const dragonArt = (ink: typeof DARK): Art => ({
  fill: (width, hue) =>
    svg(
      width,
      FILL_HEIGHT,
      `<defs><pattern id="s" width="18" height="16.2" patternUnits="userSpaceOnUse">${stroke('M0 0a9 9 0 0 0 18 0M-9 8.100a9 9 0 0 0 18 0a9 9 0 0 0 18 0', hue, 1, ' opacity=".09"')}</pattern>` +
        `<linearGradient id="t" x2="0" y2="1"><stop stop-color="${hue}" stop-opacity=".17"/><stop offset="1" stop-color="${hue}" stop-opacity="0"/></linearGradient></defs>` +
        rect(0, 0, width, FILL_HEIGHT, ink.fill, ' rx="7"') + rect(0, 0, width, FILL_HEIGHT, 'url(#s)', ' rx="7"') + rect(0, 0, width, 46, 'url(#t)', ' rx="7"'),
    ),

  edge: (width, hue, isTop) => {
    const down = isTop ? 1 : -1
    const y = isTop ? OUT : EDGE - OUT
    const claw = (x: number, side: number) => `<g transform="translate(${x} ${y}) scale(${side} ${down})">${CLAW}</g>`

    return svg(width + OUT * 2, EDGE, `<g fill="${mix(hue, ink.claw, 0.45)}">${claw(OUT, 1)}${claw(width + OUT, -1)}</g>`)
  },

  bar: (width, share, { isHot, isMoving, pace }) => {
    const start = 17
    const xOf = (value: number) => start + held(value) * (width - start - 2)
    const end = xOf(share)
    const head = isHot ? ink.red : ink.green
    const fire = end - start < 3 ? '' : flame(start, end, 6.4 * Math.min(1, (end - start) / 24), 1) + (end - start > 20 ? flame(start, end - 8, 3.6, 2) : '')
    const sparks = end - start < 20 ? '' : range(5).map(i => circle(Math.min(width - 1, end - 8 + chance(i + 3) * 16), 4 + chance(i + 20) * 12, 0.9, ink.gold)).join('')

    return svg(
      width,
      ROW,
      (isMoving ? '<style>.f{transform-origin:17px 10px;animation:f 1s ease-in-out infinite}@keyframes f{50%{transform:scaleY(.84)}}</style>' : '') +
        `<defs>${blend('f1', isHot ? ['#ffb36b', ink.red, '#c9302b'] : ['#ffe07a', ink.orange, '#f0512a'])}${blend('f2', ['#fffbe0', '#ffe07a', ink.orange])}</defs>` +
        rect(start, MID - 1.5, width - start, 3, ink.empty, ' rx="1.5"') +
        stroke(`M${start + 9} ${MID}H${width - 6}`, ink.studs, 3.6, ' stroke-dasharray="0 18"') +
        `<g class="f">${fire}${sparks}</g>` +
        at(0, MID, 0.92, path('M-2 7Q-3 -3 2 -6L-1 -10L6 -7.400Q10 -7 13 -4.400L19 -3.400Q21 -1.6 19 -.600L12 .200L19 2.400Q18 4.6 15 4.400L9 4Q6 7 5 8Z', head) + circle(8, -3, 1.4, EYE)) +
        (pace === undefined ? '' : poly([[xOf(pace) - 3.5, 0], [xOf(pace) + 3.5, 0], [xOf(pace), 4]], ink.pointer)),
    )
  },

  helper: (width, from, to, state) => {
    const hue = state === 'failed' ? ink.red : state === 'done' ? ink.green : ink.blue
    const isShort = width < 72
    const first = isShort ? 20 : 4
    const last = isShort ? width - 20 : width - 40
    const xOf = (share: number) => first + held(share) * Math.max(0, last - first)
    const isFlying = state === 'running'
    const stop = xOf(to)
    const way = Math.max(0, stop - (isFlying ? 22 : 4) - xOf(from))
    const trail = isShort || way < 2 ? '' : stroke(`M${Math.round(xOf(from))} 13h${Math.round(way)}`, hue, 2, ` stroke-dasharray="0 6" opacity="${isFlying ? 0.45 : 0.8}"`)
    const flying =
      '<style>.fly{animation:fly 2s ease-in-out infinite}.wing{animation:wing 1s ease-in-out infinite}@keyframes fly{50%{transform:translateY(-1.5px)}}@keyframes wing{50%{transform:scaleY(.7)}}</style>' +
      `<g class="fly">${at(stop, 12, 0.62, drake(hue))}</g>`
    const gold = state === 'done' && !isShort ? at(width - 29, 15, 0.66, coin(0, 0) + coin(10.6, 0) + coin(5.3, -8.3)) : ''

    return svg(
      width,
      ROW,
      (gold ? `<defs>${COIN}</defs>` : '') + trail + (isFlying ? flying : '') + gold + (isShort && isFlying ? '' : tower(width - 15, state === 'done' || state === 'failed' ? hue : ink.stone, ink.fill)),
    )
  },

  checks: list => {
    const hues = [...new Set(list.map(check => check.hue))]

    return svg(
      Math.max(1, list.length) * CHECK,
      ROW,
      `<defs>${hues.map((hue, i) => egg(`e${i}`, hue)).join('')}</defs>` +
        list
          .map((check, i) =>
            at(8 + i * CHECK, MID, 0.92, `<use href="#e${hues.indexOf(check.hue)}"/>${check.isDenied ? stroke('M-7 0L-3 -2.500L0 1.500L3 -2.500L7 0', ink.fill, 2) : ''}`, check.isDim ? ' opacity=".5"' : ''),
          )
          .join(''),
    )
  },

  pulse: (width, list) => {
    const column = width / Math.max(1, list.length)
    const wide = Math.min(11, column * 0.84)
    // The crystals of one color are one path a side, for a short drawing: it is sent again at every redraw.
    // Red comes last, over the rest.
    const sides = new Map([...ink.greens, ink.red].map(hue => [hue, ['', '', '']]))
    const empty: string[] = []

    list.forEach((bar, i) => {
      const x = column * (i + 0.5)

      if (bar.level === 0) {
        empty.push(`M${n(x - wide / 2)} ${PULSE - 1}h${n(wide)}`)
        return
      }

      const tall = 6 + bar.level * 8.6
      const share = bar.errors / bar.calls
      const add = (hue: string, drawn: readonly string[]) => drawn.forEach((d, side) => (sides.get(hue)![side] += d))
      add(share >= 1 ? ink.red : ink.greens[i % 3]!, crystal(x, wide, tall))
      if (share > 0 && share < 1) add(ink.red, failed(x, wide, tall, share))
    })

    return svg(
      width,
      PULSE,
      stroke(empty.join(''), ink.empty, 2) + [...sides].filter(([, [left]]) => left !== '').map(([hue, [left = '', right = '', top = '']]) => path(left, lit(hue, 0.42)) + path(right, dark(hue, 0.22)) + path(top, lit(hue, 0.72))).join(''),
    )
  },

  level: (width, share) => {
    const chest = 28
    const count = Math.floor((width - chest - 6) / 8.6)
    const full = Math.round(held(share) * count)
    const coins = range(count).map(i => (i < full ? coin(6 + i * 8.6, 12 - (i % 2) * 4) : circle(6 + i * 8.6, 12 - (i % 2) * 4, 4.8, 'none')))
    const x = width - chest

    return svg(
      width,
      ROW,
      `<defs>${COIN}</defs><g stroke="${ink.edging}">${coins.slice(full).join('')}</g>${coins.slice(0, full).join('')}` +
        rect(x + 1, 8, 26, 11, '#7a4a22', ` rx="2" stroke="${ink.gold}" stroke-width="1.3"`) +
        path(`M${x + 1} 9Q${x + 1} 1 ${x + 14} 1Q${x + 27} 1 ${x + 27} 9Z`, '#96602e', ` stroke="${ink.gold}" stroke-width="1.3"`) +
        rect(x + 11, 6.5, 6, 6, ink.gold, ' rx="1"'),
    )
  },

  consults: (width, line, isMoving) => {
    const cells = [...line]
    const end = width - 20
    const yOf = (x: number) => 12 + Math.sin(x * 0.06) * 2.4
    const thick = (x: number) => 1 + (2.4 * x) / Math.max(1, end)
    const xs = range(end / 8 + 2).map(i => Math.min(end, i * 8))
    const body = poly([...xs.map(x => [x + 2, yOf(x) - thick(x)] as const), ...[...xs].reverse().map(x => [x + 2, yOf(x) + thick(x)] as const)], ink.purple)
    const spikes = range((end - 12) / 11).map(i => 8 + i * 11).map(x => `M${x - 4} ${n(yOf(x))}L${x + 1} ${n(yOf(x) - 4 - (5 * x) / end)}L${x + 5} ${n(yOf(x))}`).join('')
    const placed = cells.map((cell, i) => ({ cell, x: 2 + (i / Math.max(1, cells.length - 1)) * end }))
    const thinking = stroke(placed.filter(p => p.cell === '━').map(p => `M${n(p.x)} ${n(yOf(p.x))}h0`).join(''), '#ffffff', 2.8)
    const asked = placed.filter(p => p.cell === '◆').map(p => poly([[p.x, yOf(p.x) - 7], [p.x + 5, yOf(p.x)], [p.x, yOf(p.x) + 7], [p.x - 5, yOf(p.x)]].map(([x, y]) => [Math.max(0, x!), y!] as const), ink.gold)).join('')
    const head = at(end + 4, yOf(end), 1, path('M-6 4Q-6 -5 0 -5L-3 -10L5 -6Q12 -5 16 -1Q17 2 14 3L4 5Z', ink.purple) + circle(5, -2, 1.4, EYE))

    return svg(
      width,
      ROW,
      `<style>${isMoving ? '.swim{animation:swim 2s ease-in-out infinite}@keyframes swim{50%{transform:translateY(-2px)}}' : ''}</style><g class="swim">${path(spikes, lit(ink.purple, 0.35))}${body}${head}${thinking}${asked}</g>`,
    )
  },

  effort: (steps, of) => svg(EFFORT, ROW, range(of).map(i => rect(i * 6.5, 13 - i * 2.5, 4.5, 4 + i * 2.5, i < steps ? ink.orange : ink.empty, ' rx="1.4"')).join('')),

  speed: (width, ttftMs) => {
    const count = Math.round(held(500 / Math.max(1, ttftMs)) * (width / 5))

    return svg(width, ROW, range(count).map(i => circle(4 + (i / count) * (width - 8), MID + Math.sin(i * 1.7) * (2 + (i / count) * 3), 0.9 + (i / count) * 1.4, i % 3 ? ink.orange : ink.gold, ` opacity="${(0.35 + (i / count) * 0.65).toFixed(2)}"`)).join(''))
  },

  marks: list => {
    const hues = [...new Set(list.map(mark => mark.hue))]
    const gem = 'M5 4L9.6 10L5 16L.4 10Z'

    return svg(
      Math.max(1, list.length) * MARK,
      ROW,
      `${list.some(mark => mark.kind === 'lit') ? '<style>.lit{animation:lit 2s ease-in-out infinite}@keyframes lit{50%{opacity:.1}}</style>' : ''}<defs>${hues.map((hue, i) => blend(`g${i}`, [lit(hue, 0.55), hue])).join('')}</defs>` +
        list
          .map(({ hue, kind }, i) =>
            at(i * MARK, 0, 1, kind === 'hollow' ? stroke('M5 5L8.6 10L5 15L1.4 10Z', hue, 1.2) : (kind === 'lit' ? circle(5, 10, 6, hue, ' class="lit" opacity=".4"') : '') + path(gem, `url(#g${hues.indexOf(hue)})`)),
          )
          .join(''),
    )
  },
})

/** A tool's row: an egg, that rocks while the tool runs. */
export const eggIcon = (hue: string, isMoving: boolean): string =>
  svg(
    16,
    ROW,
    `${isMoving ? '<style>.egg{transform-origin:8px 19px;animation:egg 1s ease-in-out infinite}@keyframes egg{25%{transform:rotate(-9deg)}75%{transform:rotate(9deg)}}</style>' : ''}<defs>${egg('e', hue)}</defs><g class="egg">${at(8, MID, 1, '<use href="#e"/>')}</g>`,
  )
