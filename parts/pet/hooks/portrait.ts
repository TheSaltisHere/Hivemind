// The pet asking, drawn as one SVG picture that animates on its own, for a mod to place above a question.
import { onLight } from './daylight'
import type { Outfit } from './outfits/outfit'
import type { Pixel } from './pixels'
import { TICK_MS } from './pixels'
import { sprite } from './sprite'

const TICKS = 72 // the scene repeats: 8 ticks of the wave, 36 of the blink
const pictures = new Map<boolean | Outfit, string>()

// Hundredths keep the numbers exact; a frame keeps only the rectangles that have some size.
const hund = (v: number) => Math.round(v * 100)
const num = (h: number) => String(h / 100)
const rects = (tick: number, isLight: boolean, outfit: Outfit | undefined) => {
  const drawn = sprite({ pose: 'asking', tick, helpers: 0, gaze: 0, outfit })

  return (isLight && outfit === undefined ? onLight(drawn) : drawn)
    .map((p: Pixel) => ({ x: hund(p.x), y: hund(p.y), r: hund(p.x + p.w), b: hund(p.y + p.h), color: p.color }))
    .filter(p => p.r > p.x && p.b > p.y)
}

const build = (isLight: boolean, outfit: Outfit | undefined): string => {
  const scene = Array.from({ length: TICKS }, (_, tick) => rects(tick, isLight, outfit))
  const frames = scene.map(list => list.map(p => `<rect x="${num(p.x)}" y="${num(p.y)}" width="${num(p.r - p.x)}" height="${num(p.b - p.y)}" fill="${p.color}"/>`).join(''))
  const shapes = [...new Set(frames)]
  const seen = frames.map(frame => shapes.indexOf(frame))
  // The ticks each shape is on screen, as runs of ticks: a run ends where the next one starts.
  const runsOf = (shape: number) => {
    const runs: [number, number][] = []
    seen.forEach((s, tick) => {
      if (s !== shape) return
      const last = runs.at(-1)
      if (last !== undefined && last[1] === tick - 1) last[1] = tick
      else runs.push([tick, tick])
    })
    return runs
  }
  const at = (tick: number) => `${Math.round((tick * 10000) / TICKS) / 100}%`
  const groups = shapes.map((shape, u) => {
    const runs = runsOf(u)
    const steps = runs.flatMap(([a, b]) => [`${at(a)}{opacity:1}`, `${at(b + 1)}{opacity:0}`])
    const start = runs[0]?.[0] === 0 ? '' : '0%{opacity:0}'
    const style = `.k${u}{animation:k${u} ${TICKS * TICK_MS}ms step-end infinite}@keyframes k${u}{${start}${steps.join('')}}`
    return { style, markup: `<g class="k${u}"${u === 0 ? '' : ' opacity="0"'}>${shape}</g>` }
  })
  const all = scene.flat()
  const x0 = Math.min(...all.map(p => p.x))
  const y0 = Math.min(...all.map(p => p.y))
  const x1 = Math.max(...all.map(p => p.r))
  const y1 = Math.max(...all.map(p => p.b))
  const css = `@media (prefers-reduced-motion: no-preference){${groups.map(g => g.style).join('')}}`

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${num(x0)} ${num(y0)} ${num(x1 - x0)} ${num(y1 - y0)}" width="${Math.round(((x1 - x0) * 1.6) / 100)}" height="${Math.round(((y1 - y0) * 1.6) / 100)}" shape-rendering="crispEdges"><style>${css}</style>${groups.map(g => g.markup).join('')}</svg>`
}

/** The pet asking, as an SVG document, for a dark or a light window or in a theme's outfit; each is made once. */
export function asking(isLight: boolean, outfit?: Outfit): string {
  const which = outfit ?? isLight
  const picture = pictures.get(which) ?? build(isLight, outfit)
  pictures.set(which, picture)

  return picture
}
