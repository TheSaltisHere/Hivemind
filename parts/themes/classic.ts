import { WINDOW_COLORS } from '../flightdeck/hooks/core'
import { classicArt, paints } from './classic-art'
import type { PlainLook } from './make'

// The look Hivemind began with: flat cards in the chat's own colors. The chat stays as `/skin` has it.
export const classic: PlainLook = {
  name: 'classic',
  label: 'Classic',
  inks: { dark: { ...WINDOW_COLORS.dark, fill: paints('dark').fill }, light: { ...WINDOW_COLORS.light, fill: paints('light').fill } },
  art: mode => classicArt(paints(mode)),
}
