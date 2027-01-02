import { expect, test } from 'claude-code/testing'

import { NOTHING, kept, planned } from '../parts/pet/hooks/bring'
import Beside, { next } from '../parts/pet/hooks/beside'
import { DONE_AT, DOWN_AT, HEAD, HOP, drawn, heldAt } from '../parts/pet/hooks/errand'
import type { Errand } from '../parts/pet/hooks/errand'
import { STAGE_H, STAGE_ROWS } from '../parts/pet/hooks/moves'
import { OUTFITS } from '../parts/pet/hooks/outfits'
import Pet from '../parts/pet/hooks/pet'
import { placeOf } from '../parts/pet/hooks/pixels'
import { sprite } from '../parts/pet/hooks/sprite'
import { THINGS } from '../parts/pet/hooks/things'
import type { Things } from '../parts/pet/hooks/outfits/outfit'
import type { Brought, PetProps, ThemeName } from '../types'

const FRAME = 62.5
const COLUMNS = 130
const WIDTH = COLUMNS * 4
const RESTING: PetProps = {
  isWorking: false, ended: { count: 0, isGood: true }, doing: { count: 0, work: 'thinking', isOver: true }, won: { count: 0, win: 'trophy' },
  helpers: [], columns: COLUMNS, isLight: false, theme: 'retro',
}
const themes = Object.entries(THINGS) as [ThemeName, Things][]
const MOST_DRAWN = 95_000 // characters: a drawing of 100,000 is taken away by the app
const line = (x: number, columns: number, y = 5, kind = 'conversation') => ({ kind, x, y, columns, rows: 1 })
const free = { beneath: [], width: WIDTH }

type Node = { props: { left: number; top: number; width: number; height: number; backgroundColor: string } }
/** The pet and the drawing beside it, as the app runs them: what the one posts reaches the other. */
function open(first: Partial<PetProps> = {}, more: object = {}) {
  let props: PetProps = { ...RESTING, ...first }
  let brought: Brought | null = null
  let isNews = false
  const posts: Brought[] = []
  const surfaceOf = () => {
    const surface = {
      elements: { Box: 'Box' }, state: undefined as never, columns: COLUMNS, rows: STAGE_ROWS, beneath: [] as object[], isWindowFocused: true, isMotionReduced: false,
      setState: (state: never) => { surface.state = state }, every: (_: number, fn: () => void) => { surface.tick = fn; return () => undefined }, tick: () => undefined as void,
      onPointer: (fn: (event: object) => void) => { surface.point = fn; return () => undefined }, point: (_: object) => undefined as void, onKey: () => () => undefined,
      post: (data: { brought?: Brought }) => { if (data.brought !== undefined) { brought = data.brought; posts.push(data.brought); isNews = true } },
      ...more,
    }

    return surface
  }
  const [pet, beside] = [surfaceOf(), surfaceOf()]
  const draw = () => {
    Pet(props, pet as never)
    Beside({ theme: props.theme ?? 'retro', columns: COLUMNS, brought }, beside as never)
  }
  draw()

  return {
    pet, beside, posts,
    going: () => (pet.state as unknown as { going: { x: number; y: number; end: number; way?: string; errand?: { since: number; thing: number } } }).going,
    pose: () => (pet.state as unknown as { pose: string }).pose,
    down: () => (beside.state as unknown as { things: { thing: number; right: number; w: number }[] }).things,
    leaving: () => (beside.state as unknown as { leaving: object[] }).leaving,
    set: (change: Partial<PetProps>) => { props = { ...props, ...change }; draw() },
    beneath: (shapes: object[]) => { pet.beneath = shapes; beside.beneath = shapes; draw() },
    run: (seconds: number, each: () => void = () => undefined) => {
      for (let i = 0; i < (seconds * 1000) / FRAME; i += 1) {
        pet.tick()
        beside.tick()
        // Drawn anew each frame in the app; here only for what changes its course, as drawing takes long.
        if (isNews) draw()
        isNews = false
        each()
      }
    },
  }
}

test('nothing is there until it has rested for 15 seconds; then it brings up to three, the farthest first', () => {
  const at = open()
  at.run(14.8)
  expect([at.down().length, at.going().errand === undefined]).toEqual([0, true])
  const seen: number[] = []
  at.run(25, () => { if (at.down().length > seen.length) seen.push(at.down().at(-1)?.right ?? 0) })
  expect(seen.length).toBe(3)
  expect([...seen].sort((a, b) => b - a)).toEqual(seen)
  expect([at.going().x === at.going().end, at.going().y, at.going().errand === undefined]).toEqual([true, 0, true])
  // They stay, and it goes on with its breaks.
  at.run(40)
  expect(at.down().length).toBe(3)
})

test('it is back in its corner before it takes a break', () => {
  for (let i = 0; i < 6; i += 1) {
    const at = open()
    const away = new Set<string>()
    at.run(50, () => { if (at.going().x < at.going().end) away.add(at.pose()) })
    expect([...away]).toEqual(['idle'])
  }
})

test('it never jumps: each frame it and what it carries are near where they were, but for behind the message box', () => {
  const at = open()
  let was = at.going()
  let most = 0
  at.run(45, () => {
    const now = at.going()
    if (now.y > -30 && was.y > -30) most = Math.max(most, Math.abs(now.x - was.x), Math.abs(now.y - was.y))
    was = now
  })
  expect(most < 16).toBe(true)
  for (let since = 0; since < DONE_AT; since += 1) {
    const [a, b] = [since, since + 1].map(s => heldAt({ thing: 0, right: 72, w: 31, h: 37.5, head: 21, since: s }))
    if (a !== undefined && b !== undefined) expect(`${since} ${Math.abs(a.up - b.up) < 13 && Math.abs(a.right - b.right) < 8}`).toBe(`${since} true`)
  }
  expect(heldAt({ thing: 0, right: 72, w: 31, h: 37.5, head: 21, since: DOWN_AT })).toEqual({ right: 72, up: 0 })
})

test('work sends all of it away within half a second, and the next rest brings others', () => {
  const at = open()
  at.run(40)
  const first = at.down().map(({ thing }) => thing)
  at.set({ isWorking: true, doing: { count: 1, work: 'typing', isOver: false } })
  at.run(0.1)
  expect([at.down().length, at.leaving().length]).toEqual([0, 3])
  at.run(0.4)
  expect(at.leaving().length).toBe(0)
  at.run(20)
  expect(at.down().length).toBe(0)
  at.set({ isWorking: false, ended: { count: 1, isGood: true }, doing: { count: 1, work: 'typing', isOver: true } })
  at.run(45)
  expect(at.down().length).toBe(3)
  expect(at.down().some(({ thing }) => first.includes(thing))).toBe(false)
})

for (const [name, change] of [
  ['work', { isWorking: true }], ['a helper', { helpers: [{ id: 'a', work: 'reading', since: 1 }] }], ['background work', { background: 'building' }], ['a question', { doing: { count: 1, work: 'asking', isOver: false } }],
] as [string, Partial<PetProps>][]) {
  test(`${name} that begins while it carries something: it lets go at once, and what it held leaves too`, () => {
    const at = open()
    at.run(30, () => undefined)
    const other = open()
    for (let i = 0; i < 800 && !((other.going().errand?.since ?? 0) > 28); i += 1) other.run(FRAME / 1000)
    expect(other.going().errand !== undefined).toBe(true)
    other.set(change)
    other.run(0.13)
    expect([other.going().errand === undefined, other.posts.at(-1)?.drop !== undefined, other.posts.at(-1)?.things.length]).toEqual([true, true, 0])
    other.run(2)
    expect([other.leaving().length, other.down().length, other.going().y >= 0]).toEqual([0, 0, true])
  })
}

test('text that comes takes away what it reaches, and only that; it is brought again after 15 clear seconds', () => {
  const at = open()
  at.run(45)
  const all = [...at.down()].sort((a, b) => b.right - a.right)
  const far = COLUMNS - ((all[0]?.right ?? 0) + (all[0]?.w ?? 0)) / 4
  at.beneath([line(0, Math.ceil(far) + 3)])
  at.run(1)
  expect(at.down().map(({ right }) => right).sort((a, b) => b - a)).toEqual(all.slice(1).map(({ right }) => right))
  at.beneath([line(0, COLUMNS)])
  at.run(1)
  expect(at.down().length).toBe(0)
  at.beneath([])
  at.run(14)
  expect(at.down().length).toBe(0)
  at.run(45)
  expect(at.down().length).toBe(3)
})

test('nothing it brings or carries ever lies over text, on any width', () => {
  for (const reach of [0, 30, 60, 85, 100, 112, 125]) {
    for (const y of [0, 2, 5]) {
      const at = open()
      const text = line(0, reach, y)
      at.beneath(reach === 0 ? [] : [text])
      let over = 0
      at.run(40, () => {
        const { errand } = at.going()
        const held = errand === undefined ? undefined : heldAt(errand as never)
        const spots = [...at.down().map(spot => ({ ...spot, up: 0 })), ...(held === undefined ? [] : [{ ...(errand as unknown as { w: number; h: number }), ...held }])] as { right: number; w: number; h: number; up: number }[]
        for (const { right, w, h, up } of spots) {
          const [left, top] = [(WIDTH - right - w) / 4, STAGE_ROWS - (up + h) / 10]
          if (reach > 0 && left < reach && top < y + 1 && STAGE_ROWS - up / 10 > y) over += 1
        }
      })
      expect(`${reach} ${y} ${over}`).toBe(`${reach} ${y} 0`)
    }
  }
})

test('without room it stays where it is, and takes its breaks', () => {
  const at = open()
  at.beneath([line(0, COLUMNS)])
  const poses = new Set<string>()
  at.run(30, () => poses.add(at.pose()))
  expect([at.down().length, at.posts.length, poses.size > 2]).toEqual([0, 0, true])
  for (const width of [WIDTH, 300, 224, 160, 120, 80]) {
    const { todo } = planned({ ...NOTHING, theme: 'retro' }, THINGS.retro as Things, { beneath: [], width })
    expect(`${width} ${todo.every(({ right, w }) => width - right - w >= 0)}`).toBe(`${width} true`)
  }
  expect(planned(NOTHING, THINGS.retro as Things, { beneath: [], width: 80 }).todo.length).toBe(0)
})

test('a click lets it drop what it carries, and it tries again', () => {
  const at = open()
  for (let i = 0; i < 800 && !((at.going().errand?.since ?? 0) > 28); i += 1) at.run(FRAME / 1000)
  const { x } = at.going()
  const point = { x: (x + 16) / 4, y: 6, fine: { x: (x + 16) / 4, y: 6.4 } }
  at.pet.point({ type: 'down', ...point })
  at.pet.point({ type: 'up', ...point })
  at.run(0.2)
  expect([at.pose(), at.going().errand === undefined, at.posts.at(-1)?.drop !== undefined]).toEqual(['hop', true, true])
  at.run(60)
  expect(at.down().length).toBe(3)
})

test('in another window it begins nothing; one it is out for it sees through', () => {
  const at = open()
  at.pet.isWindowFocused = false
  at.run(60)
  expect(at.posts.length).toBe(0)
  at.pet.isWindowFocused = true
  at.run(17)
  at.pet.isWindowFocused = false
  at.run(20)
  expect([at.down().length, at.going().errand === undefined, at.going().y]).toEqual([1, true, 0])
  at.pet.isWindowFocused = true
  at.run(20)
  expect(at.down().length).toBe(3)
})

test('with less motion they are simply there after the wait, and gone at once', () => {
  const at = open({}, { isMotionReduced: true })
  at.run(14.8)
  expect(at.down().length).toBe(0)
  let moved = false
  at.run(1, () => { moved ||= at.going().x !== at.going().end || at.going().errand !== undefined })
  expect([at.down().length, moved]).toEqual([3, false])
  at.set({ isWorking: true })
  at.run(0.13)
  expect([at.down().length, at.leaving().length]).toEqual([0, 0])
})

test('asleep for a used up limit, and without a theme, it brings nothing', () => {
  for (const change of [{ isSpent: true }, { theme: undefined }] as Partial<PetProps>[]) {
    const at = open(change)
    at.run(40)
    expect(at.posts.length).toBe(0)
  }
})

test('another theme takes what is down away', () => {
  const at = open()
  at.run(40)
  at.set({ theme: 'campfire' })
  at.run(1)
  expect(at.down().length).toBe(0)
  at.run(45)
  expect(at.down().length).toBe(3)
})

test('what was brought before a chat was opened is not there when it opens', () => {
  const old: Brought = { id: 7, things: [{ thing: 0, right: 72, w: 31, h: 31, head: 21 }] }
  const state = { id: 7, things: [], leaving: [] }
  expect(next(state, old, false)).toBe(state)
  expect(next(state, { ...old, id: 8 }, false).things.length).toBe(1)
})

test('there are never more than three to draw, standing or leaving, whatever happens', () => {
  let most = 0
  for (let i = 0; i < 8; i += 1) {
    const at = open({ theme: themes[i * 2]?.[0] ?? 'retro' })
    const see = () => { most = Math.max(most, at.down().length + at.leaving().length) }
    at.run(16 + i * 2, see)
    if (i % 2 === 0) at.set({ isWorking: true })
    else at.beneath([line(0, i % 4 === 1 ? COLUMNS : 90)])
    at.run(2, see)
    at.set({ isWorking: false })
    at.beneath([])
    at.run(45, see)
  }
  expect(most).toBe(3)
})

test('what did not change is the same object, so nothing is drawn anew', () => {
  const show = { ...NOTHING, theme: 'retro' as const }
  expect(kept(show, 'retro', false, free)).toBe(show)
  expect(kept(show, 'retro', true, free)).toBe(show)
})

test('each theme has 10 to 15 things of whole rectangles in known colors, and the pet can carry any of them', () => {
  const sizeOf = (pixels: ReturnType<typeof drawn>) => JSON.stringify(pixels.map(p => ({ type: 'Box', props: { position: 'absolute', ...placeOf(p), backgroundColor: p.color }, children: [] }))).length
  for (const [theme, things] of themes) {
    const tallest = HEAD + (OUTFITS[theme]?.crown ?? 0) + Math.max(...things.list.map(({ h }) => h)) / 2 + HOP
    expect(`${theme} ${tallest <= STAGE_H}`).toBe(`${theme} true`)
    expect(`${theme} ${things.list.length >= 10 && things.list.length <= 15}`).toBe(`${theme} true`)
    const pet = sprite({ pose: 'idle', tick: 1, helpers: 0, gaze: 0, level: 9, outfit: OUTFITS[theme], body: { arms: [6, 6] } })
    const all = things.list.map(({ w, h }, thing) => {
      const pixels = drawn(things, { thing, right: 72, w: w / 2, h: h / 2, head: 21 }, 72, 0, WIDTH, STAGE_H)
      const isRight = pixels.every(p => p.w > 0 && p.h > 0 && p.x >= WIDTH - 72 - w / 2 && p.x + p.w <= WIDTH - 72 && p.y >= STAGE_H - h / 2 && p.y + p.h <= STAGE_H + 0.5) && things.list[thing]?.part.every((value, i) => i % 5 !== 4 || things.inks[value] !== undefined)
      const both = [...pet, ...pixels]
      expect(`${theme} ${thing} ${isRight} ${both.length <= 700 && sizeOf(both) < MOST_DRAWN}`).toBe(`${theme} ${thing} true true`)

      return sizeOf(pixels)
    })
    const heaviest = all.sort((a, b) => b - a).slice(0, 3).reduce((sum, size) => sum + size, 0)
    // Never more than three at once, standing or leaving.
    expect(`${theme} ${heaviest < MOST_DRAWN}`).toBe(`${theme} true`)
  }
})

test('at work in its corner the pet is drawn as often in a theme as without one', () => {
  const drawnIn = (theme: ThemeName | undefined) => {
    let count = 0
    const it = open({ isWorking: true, theme }, { isWindowFocused: true, columns: 24 })
    const set = it.pet.setState
    it.run(10)
    it.pet.setState = state => { count += 1; set(state) }
    it.run(10)

    return count
  }

  expect(drawnIn('classic')).toBe(drawnIn(undefined))
})

test('in Retro what the pet carries keeps its colors on a light window', () => {
  const at = open({ isLight: true })
  for (let i = 0; i < 800 && !((at.going().errand?.since ?? 0) > 28); i += 1) at.run(FRAME / 1000)
  const errand = at.going().errand as unknown as Errand
  const hand = heldAt(errand)
  expect(hand !== undefined).toBe(true)
  const carried = drawn(THINGS.retro, errand, hand?.right ?? 0, hand?.up ?? 0, WIDTH, STAGE_H).map(({ color }) => color)
  const shown = JSON.stringify(Pet({ ...RESTING, isLight: true }, at.pet as never))
  expect(carried.length > 0 && carried.every(color => shown.includes(`"backgroundColor":"${color}"`))).toBe(true)
})

test('in Retro the little ones stand where they stand without a theme: closer to the pet than beside an outfit', () => {
  const helpers = ['a', 'b'].map(id => ({ id, work: 'reading' as const, count: 1, isOver: false }))
  const standing = (theme: ThemeName | undefined) => {
    const at = open({ isWorking: true, helpers, theme })
    at.run(8)

    return (at.pet.state as unknown as { crew: { mates: { x: number }[] } }).crew.mates.map(({ x }) => x)
  }

  expect(standing('retro')).toEqual(standing(undefined))
  expect(standing('retro')).not.toEqual(standing('classic'))
})
