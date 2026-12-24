import { scene, setOut } from '../parts/pet/hooks/moves'
import { sprite } from '../parts/pet/hooks/sprite'
import { expect, test } from 'claude-code/testing'

test('untangling as a way ends tied: at frame 180 the knot is drawn', () => {
  const going = { ...setOut(380), way: 'untangling' as const, frame: 180 }
  const pixels = scene(going, { pose: 'idle', tick: 0, helpers: 0, gaze: 0 })
  expect(pixels.some(pixel => pixel.color === '#238636')).toBe(true)
})

test('packing: the pile sits lower as the papers are pressed', () => {
  const top = (tick: number) => Math.min(...sprite({ pose: 'packing', tick, helpers: 0, gaze: 0 }).filter(pixel => pixel.w === 18).map(pixel => pixel.y))
  expect(top(26) > top(5)).toBe(true)
})
