import { COSTUMES } from '../parts/pet/hooks/costumes'
import { BLUE, FLOOR, GOLD, RED } from '../parts/pet/hooks/pixels'
import type { Pose } from '../parts/pet/hooks/pixels'
import { POSES } from '../parts/pet/hooks/poses'
import { sprite } from '../parts/pet/hooks/sprite'
import { expect, test } from 'claude-code/testing'

const WEARS: Pose[] = ['idle', 'thinking', 'planning', 'searching', 'reading', 'delegating', 'wave', 'finished', 'stuck', 'limit', 'commit']
const POSE_NAMES = Object.keys(POSES) as Pose[]
const look = (pose: Pose, tick: number, level?: number) => ({ pose, tick, helpers: 0, gaze: 0, ...(level === undefined ? {} : { level }) })

for (const pose of POSE_NAMES) {
  test(`${pose} draws the same at level 1 as with no level at all, ticks 0 to 40`, () => {
    for (let tick = 0; tick <= 40; tick += 1) {
      expect(sprite(look(pose, tick, 1))).toEqual(sprite(look(pose, tick)))
    }
  })
}

test('a pose with a costume of its own, or asleep under its nightcap, wears the same at level 7 as at level 1', () => {
  const costumed = POSE_NAMES.filter(pose => COSTUMES[pose] !== undefined && !WEARS.includes(pose))
  expect(costumed).toContain('testing')
  for (const pose of POSE_NAMES.filter(pose => !WEARS.includes(pose))) {
    expect(sprite(look(pose, 5, 7))).toEqual(sprite(look(pose, 5, 1)))
  }
})

test('idle wears more with each level: scarf at 2, medal at 4, crown at 7', () => {
  const at = (level: number) => sprite(look('idle', 5, level))
  const base = at(1).length
  expect(at(2).length).toBeGreaterThan(base)
  expect(at(4).length).toBeGreaterThan(at(2).length)
  expect(at(7).length).toBeGreaterThan(at(4).length)

  expect(at(2).some(pixel => pixel.color === RED)).toBe(true)
  expect(at(4).some(pixel => pixel.color === BLUE)).toBe(true)
  expect(at(4).some(pixel => pixel.color === GOLD && pixel.y < FLOOR)).toBe(false)
  expect(at(7).some(pixel => pixel.color === GOLD && pixel.y < FLOOR)).toBe(true)
})
