import type { ThemeName } from '../../types'
import { blueprint } from './blueprint'
import { campfire } from './campfire'
import { comic } from './comic'
import { crossStitch } from './cross-stitch'
import { departures } from './departures'
import { dragon } from './dragon'
import { honeycomb } from './honeycomb'
import { makeTheme } from './make'
import type { Look } from './make'
import { nightRace } from './night-race'
import { ninja } from './ninja'
import { noodleBar } from './noodle-bar'
import { potionLab } from './potion-lab'
import { retro } from './retro'
import { starMap } from './star-map'
import { streetArt } from './street-art'
import { tapeDeck } from './tape-deck'
import type { Mode, Theme } from './theme'
import { woodblock } from './woodblock'

/** What a person can choose: a theme, the first look as Classic, or the theme that goes with the window. */
export type Choice = ThemeName | 'auto' | 'classic'

// In the order they are offered.
const LOOKS: Record<ThemeName, Look> = {
  retro,
  dragon,
  ninja,
  'star-map': starMap,
  departures,
  'tape-deck': tapeDeck,
  honeycomb,
  blueprint,
  campfire,
  woodblock,
  'cross-stitch': crossStitch,
  comic,
  'noodle-bar': noodleBar,
  'night-race': nightRace,
  'potion-lab': potionLab,
  'street-art': streetArt,
}

// A theme's hundred colors are worked out once, when it is first shown.
const once = (look: Look): ((mode: Mode) => Theme) => {
  const made: Partial<Record<Mode, Theme>> = {}

  return mode => (made[mode] ??= makeTheme(look, mode))
}

export const THEMES = Object.fromEntries(Object.entries(LOOKS).map(([name, look]) => [name, once(look)])) as Record<ThemeName, (mode: Mode) => Theme>
export const THEME_NAMES = Object.keys(LOOKS) as ThemeName[]

const DEFAULT: Choice = 'auto'

/** Everything to choose from, in the order it is offered. */
export const CHOICES: readonly Choice[] = ['auto', ...THEME_NAMES, 'classic']

export const isChoice = (value: unknown): value is Choice => CHOICES.includes(value as Choice)
export const labelOf = (choice: Choice): string => (choice === 'auto' ? 'Auto' : choice === 'classic' ? 'Classic' : LOOKS[choice].label)

/** The saved choice; one that is damaged or no longer there counts as none. */
export const choiceOf = (saved: unknown): Choice => (isChoice(saved) ? saved : DEFAULT)

/** The theme a choice stands for on a window of this kind; null for Classic. */
export const inForce = (choice: Choice, isDark: boolean): ThemeName | null =>
  choice === 'classic' ? null : choice === 'auto' ? (isDark ? 'dragon' : 'woodblock') : choice
