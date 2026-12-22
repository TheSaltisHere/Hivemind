import type { Register } from 'claude-code'

import { register as deck } from '../parts/flightdeck/hooks/register'
import { register as pet } from '../parts/pet/hooks/register'
import { register as skin } from '../parts/skins/hooks/register'
import { register as colors } from '../parts/window/register'

// One mod out of four: the window's colors, the chat's style, the agent dashboard and the pet.
export const register: Register = (on, options) => {
  pet(on, options)
  colors(on, options)
  skin(on, options)
  deck(on, options)
}
