// Points for real work, and the level they add up to. Pure: nothing here touches `$`.
import type { Score, Win } from '../../types'

export const NO_SCORE: Score = { xp: 0, tests: 0, commits: 0, merges: 0 }

const POINTS: Record<Win, number> = { trophy: 10, commit: 15, rocket: 5, merged: 50, refused: 0 }

/** What the pet wears from a level on, lowest first. */
export const EXTRAS = [
  { level: 2, name: 'scarf' },
  { level: 4, name: 'medal' },
  { level: 7, name: 'crown' },
] as const

/** A stored score, whatever shape it was saved in. */
export function scoreFrom(stored: unknown): Score {
  const saved = typeof stored === 'object' && stored !== null ? (stored as Record<string, unknown>) : {}
  const count = (key: keyof Score) => {
    const value = saved[key]

    return typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0
  }

  return { xp: count('xp'), tests: count('tests'), commits: count('commits'), merges: count('merges') }
}

/** The score after a win. */
export const scored = (score: Score, win: Win): Score => ({
  xp: score.xp + POINTS[win],
  tests: score.tests + (win === 'trophy' ? 1 : 0),
  commits: score.commits + (win === 'commit' ? 1 : 0),
  merges: score.merges + (win === 'merged' ? 1 : 0),
})

/** The level, the points earned within it, and how many it takes: level 1 takes 100, level 2 takes 200, and so on. */
export function levelOf(xp: number): { level: number; into: number; needs: number } {
  let level = 1
  let into = xp

  while (into >= level * 100) {
    into -= level * 100
    level += 1
  }

  return { level, into, needs: level * 100 }
}
