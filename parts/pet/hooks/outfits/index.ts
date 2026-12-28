import type { ThemeName } from '../../../../types'
import { blueprint } from './blueprint'
import { campfire } from './campfire'
import { comic } from './comic'
import { crossStitch } from './cross-stitch'
import { departures } from './departures'
import { dragon } from './dragon'
import { honeycomb } from './honeycomb'
import { nightRace } from './night-race'
import { ninja } from './ninja'
import { noodleBar } from './noodle-bar'
import { potionLab } from './potion-lab'
import { retro } from './retro'
import { starMap } from './star-map'
import { streetArt } from './street-art'
import { tapeDeck } from './tape-deck'
import { woodblock } from './woodblock'
import type { Outfit } from './outfit'

export const OUTFITS: Record<ThemeName, Outfit> = {
  classic: retro,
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
