import { PERIODS, beat, bars, emptyAt, fmtHour, paceOf } from '../parts/flightdeck/hooks/stats'
import type { Beat } from '../types'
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

test('beat counts a call in its minute, then by the hour, then by the day, for a month', () => {
  let list = beat([], 100, false)
  list = beat(list, 100, true)
  expect(list).toEqual([{ at: 100, calls: 2, errors: 1 }])
  list = beat(list, 101, false)
  expect(list.map(b => b.at)).toEqual([100, 101])

  const now = 100 * 1440 + 725   // day 100, 12:05
  const one = (at: number) => ({ at, calls: 1, errors: 1 })
  const input = [one(now - 59), one(now - 60), one(now - 180), one(now - 179), one(now - 7 * 1440), one(now - 30 * 1440), one(now - 30 * 1440 + 1)]
  const copy = structuredClone(input) as Beat[]
  const kept = beat(input, now, true)
  expect(input).toEqual(copy)
  expect(kept).toEqual([
    one(now - 59),
    { at: Math.floor((now - 60) / 60) * 60, calls: 1, errors: 1 },
    { at: Math.floor((now - 180) / 60) * 60, calls: 2, errors: 2 },
    { at: Math.floor((now - 7 * 1440) / 1440) * 1440, calls: 1, errors: 1 },
    { at: Math.floor((now - 30 * 1440 + 1) / 1440) * 1440, calls: 1, errors: 1 },
    one(now),
  ])
})

test('every period counts each of its calls once, whatever grouping they are kept in', () => {
  let seed = 7
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647
  const start = 1000 * 1440
  let minute = start
  let list: Beat[] = []
  const all: number[] = []
  for (let i = 0; i < 4000; i++) {
    minute += Math.floor(random() ** 6 * 400)
    list = beat(list, minute, false)
    all.push(minute)
    if (i % 200 === 199 || i === 3999) {
      for (const p of PERIODS) {
        const count = p.minutes / p.per
        const newest = Math.floor(minute / p.per)
        const fromAll = Array.from({ length: count }, (_, i) => all.filter(m => Math.floor(m / p.per) === newest - (count - 1 - i)).length)
        const fromList = Array.from({ length: count }, (_, i) =>
          list.filter(b => Math.floor(b.at / p.per) === newest - (count - 1 - i)).reduce((n, b) => n + b.calls, 0))
        expect([p.label, fromList]).toEqual([p.label, fromAll])
        expect(list.length).toBeLessThanOrEqual(260)
      }
    }
  }
})

test('bars shows the last minutes, oldest first, scaled to the busiest one', () => {
  const list = [
    { at: 10, calls: 3, errors: 1 },
    { at: 12, calls: 6, errors: 0 },
  ]
  expect(bars(list, 12, 4, 1)).toEqual([
    { level: 0, glyph: '▁', calls: 0, errors: 0 },
    { level: 4, glyph: '▄', calls: 3, errors: 1 },
    { level: 0, glyph: '▁', calls: 0, errors: 0 },
    { level: 8, glyph: '█', calls: 6, errors: 0 },
  ])
})

test('bars with no calls is all quiet', () => {
  expect(bars([], 5, 3, 1).map(b => [b.glyph, b.level])).toEqual([['▁', 0], ['▁', 0], ['▁', 0]])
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
    { level: 0, glyph: '▁', calls: 0, errors: 0 },
    { level: 8, glyph: '█', calls: 4, errors: 1 },
    { level: 4, glyph: '▄', calls: 2, errors: 0 },
  ])
})

test('an even pace stands where the time gone does, and nowhere when the length or the reset is unknown', () => {
  const now = at(12, 0)
  expect(Math.round(paceOf({ kind: 'five_hour', resetsAt: now + 4 * HOUR }, now)! * 100)).toBe(20)
  expect(Math.round(paceOf({ kind: 'seven_day', resetsAt: now + 84 * HOUR }, now)! * 100)).toBe(50)
  // A reset further off than the limit is long, as clocks may differ: at its start.
  expect(paceOf({ kind: 'five_hour', resetsAt: now + 6 * HOUR }, now)).toBe(0)
  for (const limit of [{ kind: 'five_hour' }, { kind: 'five_hour', resetsAt: null }, { kind: 'five_hour', resetsAt: now }, { kind: 'other', resetsAt: now + HOUR }]) {
    expect(paceOf(limit, now)).toBe(undefined)
  }
})
