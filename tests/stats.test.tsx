import { beat, bars, emptyAt, fmtHour } from '../parts/flightdeck/hooks/stats'
import { expect, test } from 'claude-code/testing'

const MIN = 60_000
const HOUR = 60 * MIN
const at = (h: number, m: number) => new Date(2026, 11, 24, h, m).getTime()

test('an empty window is answered when the limit is unknown, past, or too early or too late to read', () => {
  const now = at(12, 0)
  expect(emptyAt({ pct: 50, resetsAt: null }, now)).toBe(null)
  expect(emptyAt({ pct: 50 }, now)).toBe(null)
  expect(emptyAt({ pct: 50, resetsAt: now - MIN }, now)).toBe(null)
  // 10 minutes into the window: too early to say.
  expect(emptyAt({ pct: 50, resetsAt: now + 5 * HOUR - 10 * MIN }, now)).toBe(null)
  // Under 10 percent: too little to extrapolate from.
  expect(emptyAt({ pct: 9, resetsAt: now + 4 * HOUR }, now)).toBe(null)
})

test('the empty time extrapolates the window at the pace so far', () => {
  const now = at(12, 0)
  // One hour in, half spent: the window would be empty two hours after its start, one hour from now.
  expect(emptyAt({ pct: 50, resetsAt: now + 4 * HOUR }, now)).toBe(now + HOUR)
})

test('a limit at or past 100 percent is empty now', () => {
  const now = at(12, 0)
  expect(emptyAt({ pct: 100, resetsAt: now + 4 * HOUR }, now)).toBe(now)
  expect(emptyAt({ pct: 140, resetsAt: now + 4 * HOUR }, now)).toBe(now)
})

test('a limit that would last until its reset says so', () => {
  const now = at(12, 0)
  // Three hours in, 60 percent spent: the pace reaches 100 percent at the reset itself.
  expect(emptyAt({ pct: 60, resetsAt: now + 2 * HOUR }, now)).toBe('lasts')
  // Slower than that: it lasts too.
  expect(emptyAt({ pct: 20, resetsAt: now + 2 * HOUR }, now)).toBe('lasts')
})

test('fmtHour is local time to the nearest ten minutes, as the clock reads it', () => {
  expect(fmtHour(at(16, 42))).toBe('4:40 PM')
  expect(fmtHour(at(16, 45))).toBe('4:50 PM')
  expect(fmtHour(at(0, 3))).toBe('12:00 AM')
  expect(fmtHour(at(23, 58))).toBe('12:00 AM')
  expect(fmtHour(at(12, 0))).toBe('12:00 PM')
  expect(fmtHour(at(9, 7))).toBe('9:10 AM')
})

test('beat counts a call in its minute and keeps the last six hours only', () => {
  let list = beat([], 100, false)
  list = beat(list, 100, true)
  expect(list).toEqual([{ at: 100, calls: 2, errors: 1 }])
  list = beat(list, 101, false)
  expect(list.map(b => b.at)).toEqual([100, 101])
  // A minute 360 or more before the newest is dropped; 359 before is kept.
  const old = beat([{ at: 640, calls: 1, errors: 0 }, { at: 641, calls: 1, errors: 0 }], 1000, false)
  expect(old.map(b => b.at)).toEqual([641, 1000])
})

test('bars shows the last minutes, oldest first, scaled to the busiest one', () => {
  const list = [
    { at: 10, calls: 3, errors: 1 },
    { at: 12, calls: 6, errors: 0 },
  ]
  expect(bars(list, 12, 4, 1)).toEqual([
    { glyph: '▁', isError: false, isQuiet: true },
    { glyph: '▄', isError: true, isQuiet: false },
    { glyph: '▁', isError: false, isQuiet: true },
    { glyph: '█', isError: false, isQuiet: false },
  ])
})

test('bars with no calls is all quiet', () => {
  expect(bars([], 5, 3, 1).map(b => [b.glyph, b.isQuiet])).toEqual([['▁', true], ['▁', true], ['▁', true]])
  expect(bars([], 5, 0, 1)).toEqual([])
})

test('bars over a longer period gather several minutes in one bar', () => {
  const list = [
    { at: 12, calls: 1, errors: 0 },
    { at: 17, calls: 3, errors: 1 },
    { at: 18, calls: 2, errors: 0 },
  ]
  // Stretches of six minutes: 6-11, 12-17 and 18-23.
  expect(bars(list, 20, 3, 6)).toEqual([
    { glyph: '▁', isError: false, isQuiet: true },
    { glyph: '█', isError: true, isQuiet: false },
    { glyph: '▄', isError: false, isQuiet: false },
  ])
})
