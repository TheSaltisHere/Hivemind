import { expect, test } from 'claude-code/testing'

import { isOnText } from '../parts/pet/hooks/bring'
import { crewPixels } from '../parts/pet/hooks/crew'
import type { Mate } from '../parts/pet/hooks/crew'
import { outlined } from '../parts/pet/hooks/figure'
import { go, scene, setOut } from '../parts/pet/hooks/moves'
import { OUTFITS } from '../parts/pet/hooks/outfits'
import { FACE } from '../parts/pet/hooks/outfits/face'
import type { Outfit, Part } from '../parts/pet/hooks/outfits/outfit'
import { asking } from '../parts/pet/hooks/portrait'
import { placeOf } from '../parts/pet/hooks/pixels'
import type { Pixel, Pose } from '../parts/pet/hooks/pixels'
import { POSES } from '../parts/pet/hooks/poses'
import { sprite } from '../parts/pet/hooks/sprite'
import { THEME_NAMES } from '../parts/themes'
import type { PetProps } from '../types'

type Ui = { findAll: (query: object) => Promise<unknown[]>; unmount: () => Promise<void> }
const POSE_NAMES = Object.keys(POSES) as Pose[]
// The themes whose pet is dressed in an outfit; Retro has none, so it is drawn as it was before the themes.
const DRESSED = THEME_NAMES.filter(theme => OUTFITS[theme] !== undefined)
const WIDTH = 520
const PLACE = { plugin: 'hivemind', surface: 'desktop', component: 'BesidePrompt', props: { maxColumns: 10, floatRows: 10, floatColumns: 120, view: {}, isWorking: true } } as never
const mates = (['searching', 'building', 'browsing', 'thinking'] as const).map((work, seat): Mate =>
  ({ id: `${seat}`, seat, x: WIDTH - 79 - seat * 56, work, since: 9, phase: 'at', tick: 0, seen: 1, held: 0 }))
const isHalf = (value: number) => Math.abs(value * 2 - Math.round(value * 2)) < 1e-6
// As the app counts it: the drawing written out as text.
const sizeOf = (pixels: Pixel[]) => JSON.stringify(pixels.map(p => ({
  type: 'Box', props: { position: 'absolute', ...placeOf(p), backgroundColor: p.color }, children: [],
}))).length

test('every prepared part is made of whole rectangles in known colors', () => {
  const lists: [string, Part, readonly string[]][] = Object.entries(FACE).flatMap(([name, part]) => (name === 'inks' ? [] : [[name, part as Part, FACE.inks] as [string, Part, readonly string[]]]))
  for (const theme of DRESSED) {
    const { inks, behind, armLeft, armRight, leg, front, hold } = OUTFITS[theme] as Outfit
    lists.push(...Object.entries({ behind, armLeft, armRight, leg, front, hold }).map(([name, part]) => [`${theme} ${name}`, part, inks] as [string, Part, readonly string[]]))
  }

  for (const [name, part, inks] of lists) {
    const isRight = part.length % 5 === 0 && part.every((value, i) => Number.isInteger(value) && (i % 5 < 2 || value > 0 || i % 5 === 4) && (i % 5 !== 4 || inks[value] !== undefined))
    expect(`${name} ${isRight}`).toBe(`${name} true`)
  }
})

for (const theme of THEME_NAMES) {
  test(`${theme}: every scene stays small enough to be drawn, with four helpers, everything earned and the pet on its way`, () => {
    const outfit = OUTFITS[theme]
    let most = { boxes: 0, size: 0, where: '' }
    for (const pose of POSE_NAMES) {
      let going = setOut(WIDTH)
      for (let i = 0; i < 288; i += 1) {
        going = go(going, { pose, props: { isWorking: true, helpers: [], won: { count: 1, win: 'trophy' } } as unknown as PetProps, width: WIDTH, beneath: [], isStill: false })
        if (i % 41 !== 0) continue
        const drawn = scene(going, { pose, tick: i >> 1, helpers: 0, gaze: 0, level: 9, sign: ['5-hour limit', '90% used'], outfit }, crewPixels({ mates, more: 1 }, i >> 1, false, outfit))
        if (drawn.length > most.boxes) most = { boxes: drawn.length, size: sizeOf(drawn), where: `${pose} ${i}` }
      }
    }
    // The app refuses a drawing of more than 100,000 characters, and then the pet is gone.
    expect(`${most.where}: ${most.boxes} boxes, ${most.size}, fits ${most.boxes <= 700 && most.size < 95_000}`).toBe(`${most.where}: ${most.boxes} boxes, ${most.size}, fits true`)
  })
}

for (const theme of DRESSED) {
  test(`${theme}: a dressed pet keeps its shape on half pixels, wherever a scene puts it`, () => {
    const inks = new Set((OUTFITS[theme] as Outfit).inks)
    for (const pose of POSE_NAMES) {
      for (const tick of [0, 7, 13, 35, 50]) {
        const off = sprite({ pose, tick, helpers: 0, gaze: 0, outfit: OUTFITS[theme] as Outfit }).filter(p => inks.has(p.color) && p.color !== '#33161f' && ![p.x, p.y, p.w, p.h].every(isHalf))
        // What the scene itself brings may lie anywhere; it is never as many pieces as the pet.
        expect(`${pose} ${tick} ${off.length < 12}`).toBe(`${pose} ${tick} true`)
      }
    }
  })
}

test('a theme dresses the pet in place of the costume of its scene, and keeps the tool of the job', () => {
  const colors = (pose: Pose, outfit?: (typeof OUTFITS)['dragon']) => new Set(sprite({ pose, tick: 9, helpers: 0, gaze: 0, outfit }).map(p => p.color))
  // The captain's coat, and the wheel it steers.
  expect(colors('deploying').has('#1b2a4a')).toBe(true)
  expect(colors('deploying', OUTFITS.dragon).has('#1b2a4a')).toBe(false)
  const own = POSES.deploying(9, (x, y, w, h, color = '#d97757') => ({ x, y, w, h, color }))
  for (const { color } of [...(own.behind ?? []), ...(own.front ?? [])]) expect(colors('deploying', OUTFITS.dragon).has(color)).toBe(true)
  // The hard hat and the nightcap are clothes too.
  expect(colors('building').has('#f2cc60')).toBe(true)
  expect(colors('building', OUTFITS.dragon).has('#f2cc60')).toBe(false)
})

test('in Classic the pet is dressed and keeps the costumes of its scenes', () => {
  const colors = (pose: Pose) => new Set(sprite({ pose, tick: 9, helpers: 0, gaze: 0, outfit: OUTFITS.classic }).map(p => p.color))
  // The captain's coat, the hard hat and the nightcap's blue.
  expect([colors('deploying').has('#1b2a4a'), colors('building').has('#f2cc60')]).toEqual([true, true])
  expect(colors('idle').has('#1b2a4a')).toBe(false)
})

test('in Retro the pet is drawn as it was before the themes', async ($, on) => {
  // Classic is the only other theme whose outfit is plain: it keeps the costumes of its scenes.
  expect(THEME_NAMES.filter(theme => OUTFITS[theme]?.isPlain === true)).toEqual(['classic'])
  expect(OUTFITS.retro).toBeUndefined()
  on('state.get', async (_$, e, next) => (e.key === 'theme' ? ({ value: { value: 'retro', version: 1 } } as never) : next(e)))
  const ui = (await $.ui.mount(PLACE)) as unknown as Ui
  const drawn = JSON.stringify(await ui.findAll({ type: 'Box', in: 'pet' }))
  await ui.unmount()
  expect([drawn.includes('#d97757'), drawn.includes('#e27d58')]).toEqual([true, false])
})

test('what was earned is worn over the outfit', () => {
  const count = (level: number) => sprite({ pose: 'idle', tick: 0, helpers: 0, gaze: 0, level, outfit: OUTFITS.dragon }).length
  expect([1, 2, 4, 7].map(count).every((n, i, all) => i === 0 || n > (all[i - 1] ?? 0))).toBe(true)
})

test("the window's edge does not cut a dressed pet at work in its corner", () => {
  for (const theme of DRESSED) {
    const outfit = OUTFITS[theme] as Outfit
    for (const pose of ['idle', 'typing', 'building', 'reading', 'debugging', 'testing'] as const) {
      const look = { pose, tick: 20, helpers: 0, gaze: 0, outfit }
      const there = scene(setOut(WIDTH), look).filter(p => outfit.inks.includes(p.color))
      // With nothing cut off, moving the pet far from the edge changes no piece of it.
      const away = scene({ ...setOut(WIDTH), x: 200 }, look).filter(p => outfit.inks.includes(p.color))
      const widths = (pixels: Pixel[]) => pixels.map(p => Math.round(p.w * 100))
      expect([pose, widths(there)]).toEqual([pose, widths(away)])
    }
  }
})

test('only pieces of some size get a line of their own', () => {
  const big = { x: 1, y: 1, w: 4, h: 4, color: '#ffffff' }
  const small = { x: 9, y: 1, w: 1, h: 4, color: '#ffffff' }
  expect(outlined([big, small])).toEqual([{ x: 0.5, y: 0.5, w: 5, h: 5, color: '#33161f' }, big, small])
})

test('the hoard makes way for the text of the chat, and only for that', () => {
  const text = { x: 10, y: 5, columns: 30, rows: 1, kind: 'conversation' as const }
  const at = (left: number, high = 4) => isOnText([text], left, 14, high)
  expect([at(20), at(39), at(42), at(-6), at(20, 1)]).toEqual([true, true, false, false, false])
  expect(isOnText([{ ...text, kind: 'interface' }], 20, 14, 4)).toBe(false)
})

test('the question picture wears the outfit, and is another picture than without a theme', () => {
  expect(asking(false, OUTFITS.dragon)).toContain('#3fc48a')
  expect(asking(false)).not.toContain('#3fc48a')
  for (const theme of THEME_NAMES) expect(`${theme} ${asking(false, OUTFITS[theme]).length < 131_072}`).toBe(`${theme} true`)
})

test('what the pet has brought reaches the drawing beside it', async ($, on) => {
  on('state.get', async (_$, e, next) => (e.key === 'theme' ? ({ value: { value: 'retro', version: 1 } } as never) : next(e)))
  const place = PLACE as { props: object }
  const ui = (await $.ui.mount({ ...place, props: { ...place.props, isWorking: false } } as never)) as unknown as Ui & { advance: (ms: number) => Promise<void> }
  const count = async () => (await ui.findAll({ type: 'Box', in: 'beside-retro' })).length
  await ui.advance(14_000)
  expect(await count()).toBeLessThan(3)
  await ui.advance(26_000)
  await ui.advance(125)
  expect(await count()).toBeGreaterThan(100)
  await ui.unmount()
})

test('the pet draws in a theme, and as it was after the theme is left', async ($, on) => {
  let theme: string | null = 'dragon'
  on('state.get', async (_$, e, next) => (e.key === 'theme' ? ({ value: { value: theme, version: 1 } } as never) : next(e)))
  const colors = async () => {
    const ui = (await $.ui.mount(PLACE)) as unknown as Ui
    const drawn = JSON.stringify(await ui.findAll({ type: 'Box', in: 'pet' }))
    await ui.unmount()

    return drawn
  }
  expect(await colors()).toContain('#3fc48a')
  theme = null
  expect(await colors()).not.toContain('#3fc48a')
})
