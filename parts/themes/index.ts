import type { ThemeName } from '../../types'
import { dragon } from './dragon'
import type { Mode, Theme } from './theme'

/** What a person can choose: a theme, today's look as Retro, or the first theme that goes with the window. */
export type Choice = ThemeName | 'auto' | 'retro'

// A theme's hundred colors are worked out once, when it is first shown.
const once = (make: (mode: Mode) => Theme): ((mode: Mode) => Theme) => {
  const made: Partial<Record<Mode, Theme>> = {}

  return mode => (made[mode] ??= make(mode))
}

export const THEMES: Record<ThemeName, (mode: Mode) => Theme> = { dragon: once(dragon) }
export const THEME_NAMES = Object.keys(THEMES) as ThemeName[]

const LABELS: Record<Choice, string> = { auto: 'Auto', retro: 'Retro', dragon: 'Dragon' }
const DEFAULT: Choice = 'retro'

/** Everything to choose from, in the order it is offered. */
export const CHOICES = Object.keys(LABELS) as Choice[]

export const isChoice = (value: unknown): value is Choice => typeof value === 'string' && Object.hasOwn(LABELS, value)
export const labelOf = (choice: Choice): string => LABELS[choice]

/** The saved choice; one that is damaged or no longer there counts as none. */
export const choiceOf = (saved: unknown): Choice => (isChoice(saved) ? saved : DEFAULT)

/** The theme a choice stands for on a window of this kind; null for Retro. */
export const inForce = (choice: Choice, isDark: boolean): ThemeName | null =>
  choice === 'retro' ? null : choice === 'auto' ? (isDark ? 'dragon' : null) : choice
