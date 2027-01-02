// A theme out of what is its own: two sets of inks, a bubble, a few words and its drawings. All the rest follows from the inks.
import type { ThemeColor, ThemeStyle } from 'claude-code'

import type { ThemeName } from '../../types'
import type { Art } from './draw'
import { mix } from './draw'
import type { Ink, Mode, Theme } from './theme'

/** A look for the dashboard alone, which leaves the chat as it is. */
export type PlainLook = {
  name: ThemeName
  label: string
  /** What the dashboard and the chat's own rows are written in. */
  inks: Record<Mode, Ink & { fill: ThemeColor }>
  art: (mode: Mode) => Art
}

export type Look = PlainLook & {
  /** The chat's bubble, and the headings' letters. */
  style: Pick<ThemeStyle, 'UserMessage' | 'Heading'>
  radius: number
  spinner: string[]
  done: string[]
  /** What begins a tool's row. */
  icon: (hue: string, isMoving: boolean) => string
}

export function makeTheme(look: PlainLook | Look, mode: Mode): Theme {
  const ink = look.inks[mode]
  if (!('style' in look)) return { ink, art: look.art(mode) }

  return {
    style: { ...look.style, Heading: { color: ink.amber as ThemeColor, ...look.style.Heading }, ToolUse: { backgroundColor: ink.fill, borderColor: mix(ink.line, ink.fill, 0.5), borderWidth: 1, radius: look.radius, paddingX: 10, paddingY: 4 } },
    skin: {
      name: look.name,
      label: look.label,
      palette: {
        read: ink.amber, write: mix(ink.main, ink.text, 0.5), run: ink.gate, search: ink.main, web: ink.arch, mcp: ink.agent, other: ink.dim, user: ink.amber,
        fg: ink.text, muted: ink.dim, border: ink.line, surface: ink.fill, zebra: mix(ink.fill, ink.line, 0.1), ok: ink.gate, err: ink.warn, warn: ink.amber,
      },
      spinner: look.spinner,
      done: look.done,
      mark: { hue: ink.main, draw: look.icon },
    },
    ink,
    art: look.art(mode),
  }
}
