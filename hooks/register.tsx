import { atom, update } from 'claude-code'
import type { Register } from 'claude-code'

import { register as deck } from '../parts/flightdeck/hooks/register'
import { register as pet } from '../parts/pet/hooks/register'
import { register as progress } from '../parts/progress/register'
import { register as skin } from '../parts/skins/hooks/register'
import { register as colors } from '../parts/window/register'
import { register as switchOff } from '../parts/switch/register'

const windowMode = atom({ plugin: 'hivemind', key: 'windowMode' } as const, null)

// Four mods in one, each on unless its switch in the plugin's settings is off: the pet, the GitHub look (the window's
// colors and the chat's style), the dashboard, and the points that the pet and the dashboard show. The on/off command
// (`/hivemind off` and `/hivemind on`) is always there, whatever the settings: it is registered first, so that its
// session start reads the saved switch before the others draw.
export const register: Register = (on, options) => {
  switchOff(on, options)

  const isOn = (key: 'pet' | 'dashboard' | 'look') => options[key] !== false

  if (isOn('pet')) {
    pet(on, options)
  }

  if (isOn('look')) {
    colors(on, options)
    skin(on, options)
  } else {
    // A reload keeps the saved window mode but drops the colors, so the pet and dashboard must not think the window is painted.
    on('session.start', { cwd: /$/ }, async ($, e, next) => {
      await update($, windowMode, () => null).catch(() => undefined)

      return next(e)
    })
  }

  if (isOn('dashboard')) {
    deck(on, options)
  }

  if (isOn('pet') || isOn('dashboard')) {
    progress(on, options)
  }
}
