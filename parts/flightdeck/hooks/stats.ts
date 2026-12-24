// Pure figures for the panels: when a limit runs out, and the pulse of calls. Nothing here touches `$`.
import type { Beat } from '../../../types'

const MINUTE = 60_000
const WINDOW_MS = 5 * 60 * MINUTE
const MIN_ELAPSED_MS = 30 * MINUTE
const MIN_PCT = 10
/** How far back the pulse can look, in minutes. */
export const PERIODS = [
  { minutes: 30, label: '30 min' },
  { minutes: 60, label: '1 hour' },
  { minutes: 180, label: '3 hours' },
  { minutes: 360, label: '6 hours' },
] as const
/** The longest of them: how long a minute's calls are kept. */
export const LONGEST = 360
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

/** Records one call in `minute` (minutes since the epoch), and keeps the last six hours. */
export function beat(list: Beat[], minute: number, isError: boolean): Beat[] {
  const next = list.filter(b => b.at > minute - LONGEST)
  const errors = isError ? 1 : 0
  const found = next.find(b => b.at === minute)
  if (!found) return [...next, { at: minute, calls: 1, errors }]
  return next.map(b => (b === found ? { ...b, calls: b.calls + 1, errors: b.errors + errors } : b))
}

export type Bar = { glyph: string; isError: boolean; isQuiet: boolean }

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
    if (s.calls === 0) return { glyph: GLYPHS[0]!, isError: false, isQuiet: true }
    const level = Math.min(GLYPHS.length - 1, Math.ceil((s.calls / busiest) * GLYPHS.length) - 1)
    return { glyph: GLYPHS[level]!, isError: s.errors > 0, isQuiet: false }
  })
}
