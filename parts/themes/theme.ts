import type { ThemeColor, ThemeColors, ThemeStyle } from 'claude-code'

import type { Skin } from '../skins/hooks/skin'
import type { Art } from './draw'

/** The colors the dashboard writes and draws in. `fill` is what lies behind a panel's words. */
export type Ink = Record<'main' | 'agent' | 'gate' | 'cleared' | 'amber' | 'warn' | 'arch' | 'dim' | 'faint' | 'line' | 'text' | 'fill', string>

export type Mode = 'light' | 'dark'

/** One theme on a light or a dark window: everything that is drawn differently in it, across the whole app. */
export type Theme = {
  /** The one color behind the whole window. */
  ground: ThemeColor
  colors: ThemeColors
  problems: readonly string[]
  /** The chat's own rows, in the app's hands. */
  style: ThemeStyle
  /** What the chat's own rows, code and tables are drawn in, for a person who picked no style in `/skin`. */
  skin: Skin
  ink: Ink
  art: Art
}
