import type { ThemeName } from '../../../../types'
import { dragon } from './dragon'
import { dragonBeside } from './dragon-beside'
import type { Beside, Outfit } from './outfit'

export const OUTFITS: Record<ThemeName, Outfit> = { dragon }
export const BESIDES: Record<ThemeName, Beside> = { dragon: dragonBeside }
