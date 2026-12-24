import { expect, test } from 'claude-code/testing'
import { onLight } from '../parts/pet/hooks/daylight'
import { asking } from '../parts/pet/hooks/portrait'
import { sprite } from '../parts/pet/hooks/sprite'

const ALT = 'The pet asks you a question'
const TICKS = 72
const ONE = { question: 'Which?', header: 'Color', multiSelect: false, options: [{ label: 'a', description: 'a' }, { label: 'b', description: 'b' }] }
type Node = { type: string; props?: Record<string, unknown>; text?: string }
type Ui = { findAll: (query: object) => Promise<Node[]>; unmount: () => Promise<void> }
type Kit = { ui: { mount: (props: never) => Promise<unknown> } }

// The question as the app mounts it, on the given surface.
const mountAt = async ($: Kit, surface: string, questions: unknown[]) =>
  (await $.ui.mount({ plugin: 'hivemind', surface, component: 'AskUserQuestion', requestId: 'q', props: { tool: 'AskUserQuestion', questions } } as never)) as unknown as Ui

// The pet's own picture in the drawn tree, and the engine's dialog, which is drawn once.
const petOf = (nodes: Node[]) => nodes.filter(node => node.type === 'Svg' && node.props?.alt === ALT)
const dialogOf = (nodes: Node[]) => nodes.filter(node => node.type === 'engine')

test('on desktop the pet stands above the question: its picture, then the dialog once, and no band between them', async ($) => {
  const ui = await mountAt($, 'desktop', [ONE])
  const nodes = await ui.findAll({})
  expect(petOf(nodes)).toHaveLength(1)
  expect(petOf(nodes)[0]?.props?.source).toBe(asking(false))
  expect(dialogOf(nodes)).toHaveLength(1)

  const at = (test: (node: Node) => boolean) => nodes.findIndex(test)
  const pet = at(node => node.type === 'Svg' && node.props?.alt === ALT)
  const dialog = at(node => node.type === 'engine')
  expect(pet < dialog).toBe(true)
  expect(nodes.filter(node => node.type === 'Text')).toHaveLength(0)
  await ui.unmount()
})

for (const surface of ['terminal', 'vscode']) {
  test(`on the ${surface} the pet draws nothing, and the dialog is still there`, async ($) => {
    const ui = await mountAt($, surface, [ONE])
    const nodes = await ui.findAll({})
    expect(petOf(nodes)).toHaveLength(0)
    expect(dialogOf(nodes)).toHaveLength(1)
    expect(nodes.some(node => node.type === 'Text' && (node.text ?? '').includes('Color'))).toBe(true) // the skin's band
    await ui.unmount()
  })
}

test('in a light window the pet wears its light colors, so that the white bubble shows', async ($, on) => {
  on('state.get', async (_$, e, next) => {
    const real = await next(e)

    return JSON.stringify(e).includes('windowMode') ? { value: { ...(real as { value?: object }).value, value: 'light' } } as never : real
  })
  const ui = await mountAt($, 'desktop', [ONE])
  expect(petOf(await ui.findAll({}))[0]?.props?.source).toBe(asking(true))
  await ui.unmount()
  // The bubble is the first thing drawn 20 wide and 17 high.
  const bubble = (svg: string) => /width="20" height="17" fill="(#\w+)"/.exec(svg)?.[1]
  expect(bubble(asking(false))).toBe('#e6edf3')
  expect(bubble(asking(true)) ?? '#e6edf3').not.toBe('#e6edf3')
})

for (const isLight of [false, true]) test(`the ${isLight ? 'light' : 'dark'} picture is one well-formed SVG that animates by frame and holds the still first frame`, () => {
  const svg = asking(isLight)
  expect(svg.startsWith('<svg')).toBe(true)
  expect(svg.split('<g').length).toBe(svg.split('</g>').length)
  const groups = svg.match(/<g [^>]*>/g) ?? []
  expect(groups.length).toBeGreaterThan(1)
  expect(groups.filter(group => !group.includes('opacity="0"'))).toHaveLength(1)
  expect(groups[0]).not.toContain('opacity="0"')
  expect(svg).toContain('#1f6feb') // the bubble's question mark
  expect(svg).toContain('@media (prefers-reduced-motion: no-preference){.k0') // moves only for those who allow it
  expect(svg.length).toBeLessThan(16000)

  const [vx, vy, vw, vh] = (svg.match(/viewBox="([-\d.]+) ([-\d.]+) ([\d.]+) ([\d.]+)"/) ?? []).slice(1, 5).map(Number)
  const rects = [...svg.matchAll(/<rect x="([-\d.]+)" y="([-\d.]+)" width="([\d.]+)" height="([\d.]+)"/g)].map(m => m.slice(1, 5).map(Number) as [number, number, number, number])
  const eps = 1e-6
  expect(rects.filter(([x, y, w, h]) => x < vx! - eps || y < vy! - eps || x + w > vx! + vw! + eps || y + h > vy! + vh! + eps)).toEqual([])
  expect(Math.abs(Math.max(...rects.map(([, y, , h]) => y + h)) - (vy! + vh!)) < eps).toBe(true) // the feet touch the bottom edge

  // Every tick, the one frame the animation shows is the sprite's own drawing at that tick. Bad ticks are collected, then checked once.
  const hund = (v: number) => Math.round(v * 100)
  const num = (h: number) => String(h / 100)
  const look = (tick: number) => sprite({ pose: 'asking', tick, helpers: 0, gaze: 0 })
  const drawn = (tick: number) =>
    (isLight ? onLight(look(tick)) : look(tick))
      .map(p => ({ x: hund(p.x), y: hund(p.y), r: hund(p.x + p.w), b: hund(p.y + p.h), color: p.color }))
      .filter(p => p.r > p.x && p.b > p.y)
      .map(p => `<rect x="${num(p.x)}" y="${num(p.y)}" width="${num(p.r - p.x)}" height="${num(p.b - p.y)}" fill="${p.color}"/>`)
      .join('')
  const bodies = new Map([...svg.matchAll(/<g class="(k\d+)"[^>]*>(.*?)<\/g>/g)].map(m => [m[1]!, m[2]!]))
  expect(bodies.get('k0')).toBe(drawn(0))
  const steps = new Map([...svg.matchAll(/@keyframes (k\d+)\{((?:[\d.]+%\{opacity:\d\})*)\}/g)].map(m => [m[1]!, [...m[2]!.matchAll(/([\d.]+)%\{opacity:(\d)\}/g)].map(s => [Number(s[1]), Number(s[2])] as const)]))
  const bad: number[] = []
  for (let tick = 0; tick < TICKS; tick += 1) {
    const at = ((tick + 0.5) * 100) / TICKS
    const shown = [...bodies.keys()].filter(key => {
      const seen = (steps.get(key) ?? []).filter(([offset]) => offset <= at).at(-1)
      return seen === undefined ? !svg.includes(`<g class="${key}" opacity="0"`) : seen[1] === 1
    })
    if (shown.length !== 1 || bodies.get(shown[0]!) !== drawn(tick)) {
      bad.push(tick)
    }
  }
  expect(bad).toEqual([])
})

test('four questions, the most there are, still draw the pet and the dialog; so do none', async ($) => {
  const four = ['Color', 'Size', 'Shape', 'Mood'].map(header => ({ ...ONE, header, question: `${header}?` }))
  for (const questions of [four, []]) {
    const ui = await mountAt($, 'desktop', questions)
    const nodes = await ui.findAll({})
    expect(petOf(nodes)).toHaveLength(1)
    expect(dialogOf(nodes)).toHaveLength(1)
    await ui.unmount()
  }
})
