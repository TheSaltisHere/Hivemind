import { expect, test } from 'claude-code/testing'

import { BLOCKS_HEIGHT, blocksSvg } from '../parts/flightdeck/hooks/blocks'
import { WINDOW_COLORS } from '../parts/flightdeck/hooks/core'
import type { Bar } from '../parts/flightdeck/hooks/stats'

const RECT = /<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="5" rx="1" fill="([^"]+)" opacity="([\d.]+)"\/>/g
const bar = (level: number, errors: number): Bar => ({ level, glyph: '', calls: level, errors })
const LIST = [bar(3, 0), bar(8, 1), bar(0, 0)]

const rectsOf = (list: Bar[], colors = WINDOW_COLORS.dark) =>
  [...blocksSvg(list, colors).matchAll(RECT)].map(m => ({
    x: Number(m[1]),
    y: Number(m[2]),
    width: Number(m[3]),
    fill: m[4] ?? '',
    opacity: Number(m[5]),
  }))

test('three bars draw eight blocks each, and the lit ones are the levels', () => {
  const rects = rectsOf(LIST)
  expect(rects).toHaveLength(24)
  expect(rects.filter(r => r.opacity >= 0.55)).toHaveLength(11)
  // The quiet column, the last third of the width, has nothing lit.
  expect(rects.filter(r => r.x >= 400 && r.opacity >= 0.55)).toHaveLength(0)
})

test('the one failed call is a red block on the top lit row, at full opacity', () => {
  const red = rectsOf(LIST).filter(r => r.fill === WINDOW_COLORS.dark.warn)
  expect(red).toHaveLength(1)
  expect([red[0]?.y, red[0]?.opacity]).toEqual([0, 1])
})

test('no block runs past the width, and two colour sets draw different fills', () => {
  const rects = rectsOf(LIST)
  expect(rects.every(r => r.x + r.width <= 600)).toBe(true)
  expect(blocksSvg(LIST, WINDOW_COLORS.dark)).not.toBe(blocksSvg(LIST, WINDOW_COLORS.light))
})

test('the blocks are as tall in a narrow box as in a wide one', () => {
  const svg = blocksSvg([{ level: 1, glyph: '▁', calls: 1, errors: 0 }], WINDOW_COLORS.dark)
  expect(svg).toContain(`height="${BLOCKS_HEIGHT}" preserveAspectRatio="none"`)
})
