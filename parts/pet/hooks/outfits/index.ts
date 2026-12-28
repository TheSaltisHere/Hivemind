import type { ThemeName } from '../../../../types'
import { departures } from './departures'
import { departuresBeside } from './departures-beside'
import { dragon } from './dragon'
import { dragonBeside } from './dragon-beside'
import { ninja } from './ninja'
import { ninjaBeside } from './ninja-beside'
import { starMap } from './star-map'
import { starMapBeside } from './star-map-beside'
import { tapeDeck } from './tape-deck'
import { tapeDeckBeside } from './tape-deck-beside'
import type { Beside, Outfit } from './outfit'

export const OUTFITS: Record<ThemeName, Outfit> = { dragon, ninja, 'star-map': starMap, departures, 'tape-deck': tapeDeck }
export const BESIDES: Record<ThemeName, Beside> = { dragon: dragonBeside, ninja: ninjaBeside, 'star-map': starMapBeside, departures: departuresBeside, 'tape-deck': tapeDeckBeside }
