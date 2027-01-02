import type { ThemeName } from '../../../../types'
import { blueprint } from './blueprint'
import { campfire } from './campfire'
import { classic } from './classic'
import { comic } from './comic'
import { crossStitch } from './cross-stitch'
import { departures } from './departures'
import { dragon } from './dragon'
import { honeycomb } from './honeycomb'
import { ironKing } from './iron-king'
import { nightHero } from './night-hero'
import { nightRace } from './night-race'
import { ninja } from './ninja'
import { noodleBar } from './noodle-bar'
import { potionLab } from './potion-lab'
import { starMap } from './star-map'
import { streetArt } from './street-art'
import { tapeDeck } from './tape-deck'
import { woodblock } from './woodblock'
import type { Outfit } from './outfit'

export const OUTFITS: Record<ThemeName, Outfit | undefined> = {
  classic,
  retro: undefined, // the pet as it was before the themes, flat and square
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
