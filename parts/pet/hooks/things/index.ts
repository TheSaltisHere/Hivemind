import type { ThemeName } from '../../../../types'
import type { Things } from '../outfits/outfit'
import { blueprintThings } from './blueprint'
import { campfireThings } from './campfire'
import { comicThings } from './comic'
import { crossStitchThings } from './cross-stitch'
import { departuresThings } from './departures'
import { dragonThings } from './dragon'
import { honeycombThings } from './honeycomb'
import { ironKingThings } from './iron-king'
import { nightHeroThings } from './night-hero'
import { nightRaceThings } from './night-race'
import { ninjaThings } from './ninja'
import { noodleBarThings } from './noodle-bar'
import { potionLabThings } from './potion-lab'
import { retroThings } from './retro'
import { starMapThings } from './star-map'
import { streetArtThings } from './street-art'
import { tapeDeckThings } from './tape-deck'
import { woodblockThings } from './woodblock'

/** What the pet brings when it has rested for a while. */
export const THINGS: Record<ThemeName, Things> = {
  classic: retroThings,
  blueprint: blueprintThings,
  campfire: campfireThings,
  comic: comicThings,
  'cross-stitch': crossStitchThings,
  departures: departuresThings,
  dragon: dragonThings,
  honeycomb: honeycombThings,
  'iron-king': ironKingThings,
  'night-hero': nightHeroThings,
  'night-race': nightRaceThings,
  ninja: ninjaThings,
  'noodle-bar': noodleBarThings,
  'potion-lab': potionLabThings,
  retro: retroThings,
  'star-map': starMapThings,
  'street-art': streetArtThings,
  'tape-deck': tapeDeckThings,
  woodblock: woodblockThings,
}
