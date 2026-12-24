import { beat, bars, costAdded, dayKey, emptyAt, fmtHour, lastDays, spendFrom, spent } from '../parts/flightdeck/hooks/stats'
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

test('beat counts a call in its minute and keeps the last 30 minutes only', () => {
  let list = beat([], 100, false)
  list = beat(list, 100, true)
  expect(list).toEqual([{ at: 100, calls: 2, errors: 1 }])
  list = beat(list, 101, false)
  expect(list.map(b => b.at)).toEqual([100, 101])
  // A minute 30 or more before the newest is dropped; 29 before is kept.
  const old = beat([{ at: 70, calls: 1, errors: 0 }, { at: 71, calls: 1, errors: 0 }], 100, false)
  expect(old.map(b => b.at)).toEqual([71, 100])
})

test('bars shows the last minutes, oldest first, scaled to the busiest one', () => {
  const list = [
    { at: 10, calls: 3, errors: 1 },
    { at: 12, calls: 6, errors: 0 },
  ]
  expect(bars(list, 12, 4)).toEqual([
    { glyph: '▁', isError: false, isQuiet: true },
    { glyph: '▄', isError: true, isQuiet: false },
    { glyph: '▁', isError: false, isQuiet: true },
    { glyph: '█', isError: false, isQuiet: false },
  ])
})

test('bars with no calls is all quiet', () => {
  expect(bars([], 5, 3).map(b => [b.glyph, b.isQuiet])).toEqual([['▁', true], ['▁', true], ['▁', true]])
  expect(bars([], 5, 0)).toEqual([])
})

test('dayKey is the local calendar day', () => {
  expect(dayKey(at(9, 0))).toBe('2026-12-24')
  expect(dayKey(new Date(2026, 0, 3, 23, 59).getTime())).toBe('2026-01-03')
})

test('spendFrom keeps only well-formed days with a number of at least zero', () => {
  expect(spendFrom(null)).toEqual({})
  expect(spendFrom('nope')).toEqual({})
  expect(
    spendFrom({ '2026-12-24': 1.5, '2026-12-21': 0, bad: 2, '2026-12-23': -1, '2026-12-22': 'x', '2026-12-20': Infinity }),
  ).toEqual({ '2026-12-24': 1.5, '2026-12-21': 0 })
})

test('spent adds to a day and drops days older than the last seven, today included', () => {
  const now = at(12, 0)
  const before = { '2026-12-17': 1, '2026-12-18': 2 }
  expect(spent(before, '2026-12-24', 3, now)).toEqual({ '2026-12-18': 2, '2026-12-24': 3 })
  expect(spent({ '2026-12-24': 1 }, '2026-12-24', 0.5, now)).toEqual({ '2026-12-24': 1.5 })
})

test('costAdded is the cost since the last reading, and the whole cost when the count started over', () => {
  expect(costAdded(null, 2)).toBe(0)
  expect(costAdded(1, 1.5)).toBe(0.5)
  expect(costAdded(1, 0.2)).toBe(0.2)
  expect(costAdded(0.5, 0.5)).toBe(0)
})

test('lastDays is seven days, oldest first, labelled by weekday', () => {
  const now = at(12, 0)
  // 24 December 2026 is a Thursday.
  const days = lastDays({ '2026-12-24': 4.8, '2026-12-18': 1.25 }, now)
  expect(days.map(d => d.label)).toEqual(['Fr', 'Sa', 'Su', 'Mo', 'Tu', 'We', 'Th'])
  expect(days.map(d => d.usd)).toEqual([1.25, 0, 0, 0, 0, 0, 4.8])
})
