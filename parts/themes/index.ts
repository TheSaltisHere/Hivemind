import type { ThemeName } from '../../types'
import { blueprint } from './blueprint'
import { campfire } from './campfire'
import { classic } from './classic'
import { comic } from './comic'
import { crossStitch } from './cross-stitch'
import { departures } from './departures'
import { dragon } from './dragon'
import { honeycomb } from './honeycomb'
import { ironKing } from './iron-king'
import { makeTheme } from './make'
import type { Look, PlainLook } from './make'
import { nightHero } from './night-hero'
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

// In the order they are offered.
const LOOKS: Record<ThemeName, PlainLook | Look> = {
  classic,
  retro,
  dragon,
  ninja,
  'night-hero': nightHero,
  'iron-king': ironKing,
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
const once = (look: PlainLook | Look): ((mode: Mode) => Theme) => {
  const made: Partial<Record<Mode, Theme>> = {}

  return mode => (made[mode] ??= makeTheme(look, mode))
}

export const THEMES = Object.fromEntries(Object.entries(LOOKS).map(([name, look]) => [name, once(look)])) as Record<ThemeName, (mode: Mode) => Theme>
export const THEME_NAMES = Object.keys(LOOKS) as ThemeName[]

/** What a person has who never chose. */
export const DEFAULT: ThemeName = 'classic'

export const isTheme = (value: unknown): value is ThemeName => THEME_NAMES.includes(value as ThemeName)
export const labelOf = (name: ThemeName): string => LOOKS[name].label

/** The saved choice; one that is damaged or no longer there counts as none. */
export const choiceOf = (saved: unknown): ThemeName => (isTheme(saved) ? saved : DEFAULT)
