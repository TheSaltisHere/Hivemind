import type { ThemeName } from '../../../../types'
import type { Things } from '../outfits/outfit'
import { campfireThings } from './campfire'
import { retroThings } from './retro'

/** What the pet brings when it has rested for a while; in a theme without any it brings nothing. */
export const THINGS: Partial<Record<ThemeName, Things>> = {
  retro: retroThings,
  campfire: campfireThings,
}
