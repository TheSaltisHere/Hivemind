// A theme out of what is its own: two sets of inks, a bubble, a few words and its drawings. All the rest follows from the inks.
import type { ThemeColor, ThemeStyle } from 'claude-code'

import type { ThemeName } from '../../types'
import { makeColors } from '../window/make-colors.js'
import type { Art } from './draw'
import { lit, mix } from './draw'
import type { Ink, Mode, Theme } from './theme'

export type Look = {
  name: ThemeName
  label: string
  /** What the dashboard writes in, and the one color behind the window. The light ones also fill buttons. */
  inks: Record<Mode, Ink & { ground: ThemeColor; fill: ThemeColor }>
  /** The chat's bubble, and the headings' letters. */
  style: Pick<ThemeStyle, 'UserMessage' | 'Heading'>
  radius: number
  spinner: string[]
  done: string[]
  /** What begins a tool's row. */
  icon: (hue: string, isMoving: boolean) => string
  art: (mode: Mode) => Art
}

function windowColors({ label, inks: { dark, light } }: Look) {
  // On a dark window a button is filled with a color between the two inks, which white can be read on.
  const deep = (key: 'main' | 'warn' | 'gate' | 'arch') => mix(light[key], dark[key], 0.2)
  const written = (key: 'main' | 'warn' | 'gate' | 'arch' | 'amber') => ({ seed: light[key], stops: { 600: light[key] }, fillShade: 600 })

  return makeColors({
    label,
    roles: {
      accent: { seed: dark.main, stops: { 300: dark.main, 450: deep('main') } },
      danger: { seed: dark.warn, stops: { 250: lit(dark.warn, 0.28), 300: lit(dark.warn, 0.15), 400: dark.warn, 450: deep('warn') } },
      success: { seed: dark.gate, stops: { 250: lit(dark.gate, 0.22), 400: dark.gate, 450: deep('gate') } },
      warning: { seed: dark.amber, stops: { 300: dark.amber } },
      pro: { seed: dark.arch, stops: { 250: lit(dark.arch, 0.38), 300: dark.arch, 400: mix(dark.arch, light.arch, 0.35), 450: deep('arch') } },
    },
    dark: {
      gray: {
        anchors: {
          'surface-0': dark.ground, 'surface-1': dark.ground, 'surface-2': dark.fill, 'surface-3': mix(dark.fill, dark.line, 0.1),
          'text-primary': dark.text, 'text-secondary': mix(dark.text, dark.dim, 0.55), 'text-muted': mix(dark.dim, dark.faint, 0.5),
        },
      },
    },
    light: {
      roles: { accent: written('main'), danger: written('warn'), success: written('gate'), warning: written('amber'), pro: written('arch') },
      gray: {
        anchors: {
          'surface-0': light.ground, 'surface-1': light.ground, 'surface-2': light.fill, 'surface-3': light.fill,
          'text-primary': light.text, 'text-secondary': mix(light.text, light.dim, 0.55), 'text-muted': light.dim,
        },
      },
    },
  })
}

export function makeTheme(look: Look, mode: Mode): Theme {
  const { ground, ...ink } = look.inks[mode]
  const { theme: colors, problems } = windowColors(look)

  return {
    ground,
    colors,
    problems,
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
