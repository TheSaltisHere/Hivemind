// Pure figures for the panels: when a limit runs out, and the pulse of calls. Nothing here touches `$`.
import type { Beat } from '../../../types'

const MINUTE = 60_000
const WINDOW_MS = 5 * 60 * MINUTE
const MIN_ELAPSED_MS = 30 * MINUTE
const MIN_PCT = 10
const HOUR = 60
const DAY = 24 * HOUR
const WEEK = 7 * DAY
/** How far back the pulse can look, and how much time one bar stands for, in minutes. */
export const PERIODS = [
  { minutes: HOUR, per: 2, label: '1 hour' },
  { minutes: DAY, per: HOUR, label: '24 hours' },
  { minutes: WEEK, per: 6 * HOUR, label: '1 week' },
  { minutes: 30 * DAY, per: DAY, label: '1 month' },
] as const
/** The longest of them: how long calls are kept. */
export const LONGEST = 30 * DAY
const GLYPHS = '▁▂▃▄▅▆▇█'

/**
 * When a five-hour limit runs out at the pace so far: the window started at `resetsAt` minus five hours, and the
 * share spent so far sets the rate. Null when the reset is unknown or past, the window is under half an hour old,
 * or under 10 percent is spent. 'lasts' when the pace would not reach 100 percent before the reset.
 */
export function emptyAt(limit: { pct: number; resetsAt?: number | null }, now: number): number | null | 'lasts' {
  const { resetsAt } = limit
  if (resetsAt === null || resetsAt === undefined || resetsAt <= now) return null
  const start = resetsAt - WINDOW_MS
  const elapsed = now - start
  if (elapsed < MIN_ELAPSED_MS || limit.pct < MIN_PCT) return null
  if (limit.pct >= 100) return now
  const at = start + (elapsed * 100) / limit.pct
  return at >= resetsAt ? 'lasts' : at
}

const LENGTHS: Record<string, number> = { five_hour: WINDOW_MS, seven_day: WEEK * MINUTE }

/** How much of a limit's time is gone, 0 to 1: where an even pace would stand. Undefined where it cannot be told. */
export function paceOf(limit: { kind: string; resetsAt?: number | null }, now: number): number | undefined {
  const length = LENGTHS[limit.kind]
  const { resetsAt } = limit

  return length === undefined || resetsAt === null || resetsAt === undefined || resetsAt <= now ? undefined : Math.max(0, 1 - (resetsAt - now) / length)
}

const TEN_MINUTES = 10

/** Local clock time, `4:40 PM`, to the nearest ten minutes. */
export function fmtHour(ms: number): string {
  const d = new Date(ms)
  const minutes = d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60
  const rounded = (Math.round(minutes / TEN_MINUTES) * TEN_MINUTES) % (24 * 60)
  const hour = Math.floor(rounded / 60)
  const minute = String(rounded % 60).padStart(2, '0')
  return `${hour % 12 || 12}:${minute} ${hour < 12 ? 'AM' : 'PM'}`
}

/** What a call of minute `at` is counted under: its minute for an hour, then its hour for a week, then its day. */
const keptAt = (at: number, minute: number) => {
  const size = at > minute - HOUR ? 1 : at > minute - WEEK ? HOUR : DAY
  return Math.floor(at / size) * size
}

/** Counts calls of the same minute, hour or day together, as seen from `minute`, and keeps the last month: the older, the coarser. */
export function gather(list: readonly Beat[], minute: number): Beat[] {
  const next: Beat[] = []
  for (const b of list) {
    if (b.at <= minute - LONGEST) continue
    const at = keptAt(b.at, minute)
    const same = next.find(n => n.at === at)
    if (same) {
      same.calls += b.calls
      same.errors += b.errors
    } else next.push({ ...b, at })
  }
  return next
}

/** Records one call in `minute` (minutes since the epoch). */
export const beat = (list: Beat[], minute: number, isError: boolean): Beat[] =>
  gather([...list, { at: minute, calls: 1, errors: isError ? 1 : 0 }], minute)

/** One stretch of the pulse: its level, 0 for no calls and 1 to 8 for the busiest of the bars, and its glyph (the lowest for level 0). */
export type Bar = { level: number; glyph: string; calls: number; errors: number }

/** The last `count` stretches of `per` minutes, the newest one holding `minute`, oldest first, each as a bar scaled to the busiest of them. */
export function bars(list: Beat[], minute: number, count: number, per: number): Bar[] {
  const current = Math.floor(minute / per)
  const shown = Array.from({ length: Math.max(0, count) }, (_, i) => {
    const stretch = current - (count - 1 - i)
    const mine = list.filter(b => Math.floor(b.at / per) === stretch)
    return { calls: mine.reduce((n, b) => n + b.calls, 0), errors: mine.reduce((n, b) => n + b.errors, 0) }
  })
  const busiest = Math.max(0, ...shown.map(s => s.calls))
  return shown.map(s => {
    const level = s.calls === 0 ? 0 : Math.min(GLYPHS.length, Math.ceil((s.calls / busiest) * GLYPHS.length))
    return { level, glyph: GLYPHS[Math.max(0, level - 1)]!, calls: s.calls, errors: s.errors }
  })
}
