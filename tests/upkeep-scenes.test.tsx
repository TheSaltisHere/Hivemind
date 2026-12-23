import { scene, setOut } from '../parts/pet/hooks/moves'
import { GRID_H, GRID_W } from '../parts/pet/hooks/pixels'
import { sprite } from '../parts/pet/hooks/sprite'
import { expect, test } from 'claude-code/testing'

const UPKEEP = ['tidying', 'deleting', 'untangling', 'packing', 'merged', 'refused'] as const

test('the upkeep and win scenes are drawn, move, and stay on the stage', () => {
  for (const pose of UPKEEP) {
    const drawings = new Set<string>()
    const broken: string[] = []
    for (let tick = 0; tick < 120; tick += 1) {
      const pixels = sprite({ pose, tick, helpers: 0, gaze: 0 })
      if (pixels.length > 160) broken.push(`${tick}: ${pixels.length} pixels`)
      for (const { x, y, w, h, color } of pixels) {
        const onStage = x >= 0 && x <= GRID_W && y >= 0 && y <= GRID_H
        if (![x, y, w, h].every(n => Number.isFinite(n)) || !(w > 0 && h > 0) || !onStage || !/^#[0-9a-f]{6}$/i.test(color)) {
          broken.push(`${tick}: ${JSON.stringify({ x, y, w, h, color })}`)
        }
      }
      drawings.add(JSON.stringify(pixels))
    }
    expect([pose, broken.slice(0, 5)]).toEqual([pose, []])
    expect([pose, drawings.size >= 8]).toEqual([pose, true])
  }
})

test('untangling as a way ends tied: at frame 180 the knot is drawn', () => {
  const going = { ...setOut(380), way: 'untangling' as const, frame: 180 }
  const pixels = scene(going, { pose: 'idle', tick: 0, helpers: 0, gaze: 0 })
  expect(pixels.some(pixel => pixel.color === '#238636')).toBe(true)
})

test('packing: the pile sits lower as the papers are pressed', () => {
  const top = (tick: number) => Math.min(...sprite({ pose: 'packing', tick, helpers: 0, gaze: 0 }).filter(pixel => pixel.w === 18).map(pixel => pixel.y))
  expect(top(26) > top(5)).toBe(true)
})
