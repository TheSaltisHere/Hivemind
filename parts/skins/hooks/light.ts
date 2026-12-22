import type { ProcessRunResult } from 'claude-code'
import type { Palette, Skin } from './skin'

// Every skin works on a light background too. A skin may carry its own light palette;
// the rest are derived: body text goes near-black, bands go near-white, and each colour
// is deepened until it reads on white. A band is a step off white, never white itself, so
// inline code and a table's header still show on a white background.

const channels = (hex: string): [number, number, number] => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
]

const toHex = (rgb: readonly number[]): string =>
  `#${rgb.map(value => Math.round(Math.max(0, Math.min(255, value))).toString(16).padStart(2, '0')).join('')}`

// Whether `hex` is a colour for text on a light background: a palette's `fg` tells light from dark.
export function isDarkText(hex: string): boolean {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) {
    return false
  }

  const [r, g, b] = channels(hex)

  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 128
}

// `amount` of the way from `hex` to black.
export const deepen = (hex: string, amount: number): string =>
  toHex(channels(hex).map(value => value * (1 - amount)))

export function toLight(palette: Palette): Palette {
  const deep = (hex: string) => deepen(hex, 0.45)

  return {
    read: deep(palette.read),
    write: deep(palette.write),
    run: deep(palette.run),
    search: deep(palette.search),
    web: deep(palette.web),
    mcp: deep(palette.mcp),
    other: deep(palette.other),
    user: deep(palette.user),
    fg: '#1f1f1f',
    muted: '#6b6b6b',
    surface: '#ededed',
    zebra: '#f2f2f2',
    ...(palette.border === undefined ? {} : { border: deep(palette.border) }),
    ok: deepen(palette.ok, 0.5),
    err: deepen(palette.err, 0.25),
    warn: deepen(palette.warn, 0.5),
  }
}

// The bands on the mod's paper window.
export const PAPER = { surface: '#e9dfcc', zebra: '#eee5d4' } as const

// WCAG relative luminance of a #rrggbb colour.
const luminance = (hex: string): number => {
  const [r, g, b] = channels(hex).map(value => {
    const c = value / 255

    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]

  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

const contrast = (a: string, b: string): number => {
  const [x, y] = [luminance(a), luminance(b)]

  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}

// Every drawn row asks for the same colours again, so each answer is remembered.
const onPaperCache = new Map<string, string>()

// `hex` deepened, a step at a time, until it reads at 4.5:1 on the paper's band. A colour that
// already reads is returned as it was.
const readOnPaper = (hex: string): string => {
  const cached = onPaperCache.get(hex)

  if (cached !== undefined) {
    return cached
  }

  let rgb: number[] = channels(hex)
  let out = hex

  while (contrast(out, PAPER.surface) < 4.5) {
    rgb = rgb.map(value => value * 0.97)
    out = toHex(rgb)
  }

  onPaperCache.set(hex, out)

  return out
}

// A light palette for the paper window: its bands are PAPER's, and each text colour reads on them.
export function onPaper(palette: Palette): Palette {
  const deep = (value: string) => (/^#[0-9a-f]{6}$/i.test(value) ? readOnPaper(value) : value)

  return {
    read: deep(palette.read),
    write: deep(palette.write),
    run: deep(palette.run),
    search: deep(palette.search),
    web: deep(palette.web),
    mcp: deep(palette.mcp),
    other: deep(palette.other),
    user: deep(palette.user),
    fg: deep(palette.fg),
    muted: deep(palette.muted),
    surface: PAPER.surface,
    zebra: PAPER.zebra,
    ...(palette.border === undefined ? {} : { border: palette.border }),
    ok: deep(palette.ok),
    err: deep(palette.err),
    warn: deep(palette.warn),
  }
}

const lightAnsi = (ansi: Palette, light: Palette): Palette =>
  Object.fromEntries(
    Object.entries(ansi).map(([slot, value]) => [slot, value.startsWith('#') ? light[slot as keyof Palette] : value]),
  ) as Palette

export function forTheme(skin: Skin, isLight: boolean, isPaper = false): Skin {
  if (!isLight) {
    return skin
  }

  const chosen = skin.light ?? toLight(skin.palette)
  const palette = isPaper ? onPaper(chosen) : chosen

  return { ...skin, palette, ...(skin.ansi === undefined ? {} : { ansi: lightAnsi(skin.ansi, palette) }) }
}

// Claude Code's theme names say light or dark in them: `light`, `light-daltonized`, ...
export const isLightTheme = (value: unknown): boolean => typeof value === 'string' && value.includes('light')

// Light, dark, or undefined when the name says neither (`auto`).
const named = (value: unknown): boolean | undefined => {
  const name = typeof value === 'string' ? value.trim().toLowerCase() : ''

  return name.includes('light') ? true : name.includes('dark') ? false : undefined
}

// `COLORFGBG` is `<fg>;<bg>` (sometimes `<fg>;<default>;<bg>`); background 7 or 15 is a light one.
const terminalLight = (colorfgbg: string | undefined): boolean | undefined => {
  const bg = Number(colorfgbg?.split(';').at(-1))

  return colorfgbg === undefined || Number.isNaN(bg) ? undefined : bg === 7 || bg === 15
}

export type ThemeHints = {
  // `SKINS_THEME`, for a session whose theme comes from somewhere skins cannot read (`--settings`).
  override?: string
  // Claude Code's `theme` setting.
  theme?: unknown
  colorfgbg?: string
  // The system's appearance, when it could be read.
  systemDark?: boolean
}

// `SKINS_THEME` wins, then a theme that names light or dark, then, for `auto`, the
// terminal's background and the system's appearance. Dark when nothing says.
export const resolveLight = (hints: ThemeHints): boolean =>
  named(hints.override) ??
  named(hints.theme) ??
  terminalLight(hints.colorfgbg) ??
  (hints.systemDark === undefined ? false : !hints.systemDark)

// What a system-appearance probe printed: a reader answers dark, light, or undefined
// when its output says neither (the setting is missing, the tool failed).
type ProbeOutput = Pick<ProcessRunResult, 'exitCode' | 'stdout' | 'stderr'>

// `defaults read -g AppleInterfaceStyle`: "Dark", or unset when light: "does not exist"
// before macOS 27, "Could not find key" from 27 on.
export const macDark = (out: ProbeOutput): boolean | undefined =>
  out.exitCode === 0 ? out.stdout.trim() === 'Dark' : /does not exist|Could not find key/.test(out.stderr) ? false : undefined

// `reg query ...\Personalize /v AppsUseLightTheme`: 0x0 is dark, 0x1 light.
export const windowsDark = (out: ProbeOutput): boolean | undefined => {
  const value = /AppsUseLightTheme\s+REG_DWORD\s+0x([0-9a-f]+)/i.exec(out.stdout)?.[1]

  return out.exitCode !== 0 || value === undefined ? undefined : parseInt(value, 16) === 0
}

// `gsettings get org.gnome.desktop.interface color-scheme`: 'prefer-dark', 'default', ...
export const gnomeDark = (out: ProbeOutput): boolean | undefined =>
  out.exitCode === 0 ? out.stdout.includes('dark') : undefined
