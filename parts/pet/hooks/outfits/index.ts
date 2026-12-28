import type { ThemeName } from '../../../../types'
import { blueprint } from './blueprint'
import { blueprintBeside } from './blueprint-beside'
import { campfire } from './campfire'
import { campfireBeside } from './campfire-beside'
import { comic } from './comic'
import { comicBeside } from './comic-beside'
import { crossStitch } from './cross-stitch'
import { crossStitchBeside } from './cross-stitch-beside'
import { departures } from './departures'
import { departuresBeside } from './departures-beside'
import { dragon } from './dragon'
import { dragonBeside } from './dragon-beside'
import { honeycomb } from './honeycomb'
import { honeycombBeside } from './honeycomb-beside'
import { nightRace } from './night-race'
import { nightRaceBeside } from './night-race-beside'
import { ninja } from './ninja'
import { ninjaBeside } from './ninja-beside'
import { noodleBar } from './noodle-bar'
import { noodleBarBeside } from './noodle-bar-beside'
import { potionLab } from './potion-lab'
import { potionLabBeside } from './potion-lab-beside'
import { retro } from './retro'
import { retroBeside } from './retro-beside'
import { starMap } from './star-map'
import { starMapBeside } from './star-map-beside'
import { streetArt } from './street-art'
import { streetArtBeside } from './street-art-beside'
import { tapeDeck } from './tape-deck'
import { tapeDeckBeside } from './tape-deck-beside'
import { woodblock } from './woodblock'
import { woodblockBeside } from './woodblock-beside'
import type { Beside, Outfit } from './outfit'

export const OUTFITS: Record<ThemeName, Outfit> = {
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
export const BESIDES: Record<ThemeName, Beside> = {
  retro: retroBeside,
  dragon: dragonBeside,
  ninja: ninjaBeside,
  'star-map': starMapBeside,
  departures: departuresBeside,
  'tape-deck': tapeDeckBeside,
  honeycomb: honeycombBeside,
  blueprint: blueprintBeside,
  campfire: campfireBeside,
  woodblock: woodblockBeside,
  'cross-stitch': crossStitchBeside,
  comic: comicBeside,
  'noodle-bar': noodleBarBeside,
  'night-race': nightRaceBeside,
  'potion-lab': potionLabBeside,
  'street-art': streetArtBeside,
}
