// Pure figures for the panels: when a limit runs out, the pulse of calls, and the week's spend. Nothing here touches `$`.
import type { Beat, Spend } from '../../../types'

const MINUTE = 60_000
const WINDOW_MS = 5 * 60 * MINUTE
const MIN_ELAPSED_MS = 30 * MINUTE
const MIN_PCT = 10
const PULSE_MINUTES = 30
const GLYPHS = '▁▂▃▄▅▆▇█'
const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'] as const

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
  if (elapsed < MIN_ELAPSED_MS || elapsed > WINDOW_MS || limit.pct < MIN_PCT) return null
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

/** Records one call in `minute` (minutes since the epoch), and keeps the last 30 minutes. */
export function beat(list: Beat[], minute: number, isError: boolean): Beat[] {
  const next = list.filter(b => b.at > minute - PULSE_MINUTES)
  const errors = isError ? 1 : 0
  const found = next.find(b => b.at === minute)
  if (!found) return [...next, { at: minute, calls: 1, errors }]
  return next.map(b => (b === found ? { ...b, calls: b.calls + 1, errors: b.errors + errors } : b))
}

export type Bar = { glyph: string; isError: boolean; isQuiet: boolean }

/** The last `count` minutes ending at `minute`, oldest first, each as a bar scaled to the busiest of them. */
export function bars(list: Beat[], minute: number, count: number): Bar[] {
  const shown = Array.from({ length: Math.max(0, count) }, (_, i) => {
    const at = minute - (count - 1 - i)
    const mine = list.filter(b => b.at === at)
    return { calls: mine.reduce((n, b) => n + b.calls, 0), errors: mine.reduce((n, b) => n + b.errors, 0) }
  })
  const busiest = Math.max(0, ...shown.map(s => s.calls))
  return shown.map(s => {
    if (s.calls === 0) return { glyph: GLYPHS[0]!, isError: false, isQuiet: true }
    const level = Math.min(GLYPHS.length - 1, Math.ceil((s.calls / busiest) * GLYPHS.length) - 1)
    return { glyph: GLYPHS[level]!, isError: s.errors > 0, isQuiet: false }
  })
}

const pad = (n: number) => String(n).padStart(2, '0')

/** A local calendar day, `2026-12-24`. */
export function dayKey(ms: number): string {
  const d = new Date(ms)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** A stored spend, whatever it holds: only days of the form `YYYY-MM-DD` with a finite amount of zero or more. */
export function spendFrom(stored: unknown): Spend {
  if (typeof stored !== 'object' || stored === null || Array.isArray(stored)) return {}
  const out: Spend = {}
  for (const [day, usd] of Object.entries(stored as Record<string, unknown>)) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(day) && typeof usd === 'number' && Number.isFinite(usd) && usd >= 0) out[day] = usd
  }
  return out
}

/** Adds `usd` to today's day and keeps only the last seven days, today among them. */
export function spent(spend: Spend, day: string, usd: number, now: number): Spend {
  const first = new Date(now)
  first.setDate(first.getDate() - 6)
  const oldest = dayKey(first.getTime())
  const next: Spend = { ...spend, [day]: (spend[day] ?? 0) + usd }
  return Object.fromEntries(Object.entries(next).filter(([key]) => key >= oldest))
}

/** The cost added since the last reading. A cost below the last reading means the count started over. */
export function costAdded(seen: number | null, usd: number): number {
  if (seen === null) return 0
  return usd < seen ? usd : usd - seen
}

/** The last seven days, oldest first, with their weekday and spend. Steps by calendar day, so DST does not skew it. */
export function lastDays(spend: Spend, now: number): { label: string; usd: number }[] {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now)
    d.setDate(d.getDate() - (6 - i))
    return { label: WEEKDAYS[(d.getDay() + 6) % 7]!, usd: spend[dayKey(d.getTime())] ?? 0 }
  })
}
