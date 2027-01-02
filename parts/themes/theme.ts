import type { ThemeStyle } from 'claude-code'

import type { Skin } from '../skins/hooks/skin'
import type { Art } from './draw'

/** The colors the dashboard writes and draws in. `fill` is what lies behind a panel's words. */
export type Ink = Record<'main' | 'agent' | 'gate' | 'cleared' | 'amber' | 'warn' | 'arch' | 'dim' | 'faint' | 'line' | 'text' | 'fill', string>

export type Mode = 'light' | 'dark'

/** The one color behind the whole window, the same in every theme: the chat and the sidebar stay plain. */
export const GROUND = { light: '#f4ecdd', dark: '#0a0c10' } as const satisfies Record<Mode, string>

/** One theme on a light or a dark window: everything that is drawn differently in it. */
export type Theme = {
  /** The chat's own rows, in the app's hands. Without it they stay as the app has them. */
  style?: ThemeStyle
  /** What the chat's own rows, code and tables are drawn in, for a person who picked no style in `/skin`. Without it `/skin` decides. */
  skin?: Skin
  ink: Ink
  art: Art
}
