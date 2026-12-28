import { makeColors } from '../window/make-colors.js'
import { dragonArt, eggIcon, paints } from './dragon-art'
import type { Mode, Theme } from './theme'

// A dragon and its hoard: fire, gold, green scales and purple wings on a night-dark cave, or on paper by day.
const windowColors = () => makeColors({
  label: 'Dragon',
  roles: {
    accent: { seed: '#ff9d45', stops: { 300: '#ff9d45', 450: '#c2620f' } },
    danger: { seed: '#ff6257', stops: { 250: '#ff8a80', 300: '#ff7b72', 400: '#ff6257', 450: '#d13a30' } },
    success: { seed: '#6fe0a8', stops: { 250: '#8fe8bb', 400: '#6fe0a8', 450: '#1f7d57' } },
    warning: { seed: '#ffd968', stops: { 300: '#ffd968' } },
    pro: { seed: '#c39bff', stops: { 250: '#d8bfff', 300: '#c39bff', 400: '#a878f5', 450: '#8553d8' } },
  },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#0a0c10',
        'surface-1': '#0a0c10',
        'surface-2': paints('dark').fill,
        'surface-3': '#1c1a15',
        'text-primary': '#f7f0e4',
        'text-secondary': '#d5ccbd',
        'text-muted': '#a69d8f',
      },
    },
  },
  // Filled as in Retro's light window: stop 600 writes, and buttons are filled with it too.
  light: {
    roles: {
      accent: { seed: '#a34a00', stops: { 600: '#a34a00' }, fillShade: 600 },
      danger: { seed: '#b8201c', stops: { 600: '#b8201c' }, fillShade: 600 },
      success: { seed: '#0f6b43', stops: { 600: '#0f6b43' }, fillShade: 600 },
      warning: { seed: '#7d5600', stops: { 600: '#7d5600' } },
      pro: { seed: '#6f3bc2', stops: { 600: '#6f3bc2' }, fillShade: 600 },
    },
    gray: {
      anchors: {
        'surface-0': '#f4ecdd',
        'surface-1': '#f4ecdd',
        'surface-2': paints('light').fill,
        'surface-3': paints('light').fill,
        'text-primary': '#2e2820',
        'text-secondary': '#4a4237',
        'text-muted': '#5f574a',
      },
    },
  },
})

// What the chat's own rows are drawn in.
const PALETTE = {
  dark: {
    read: '#ffd968', write: '#f7c795', run: '#6fe0a8', search: '#ff9d45', web: '#c39bff', mcp: '#74c7f5', other: '#d5ccbd', user: '#ffd968',
    fg: '#f7f0e4', muted: '#b9b0a3', border: '#6d5a34', surface: paints('dark').fill, zebra: '#1c1a15', ok: '#6fe0a8', err: '#ff6257', warn: '#ffd968',
  },
  light: {
    read: '#7d5600', write: '#9a4a10', run: '#0f6b43', search: '#a34a00', web: '#6f3bc2', mcp: '#0a5f96', other: '#5f574a', user: '#7d5600',
    fg: '#2e2820', muted: '#5f574a', border: '#c2a566', surface: paints('light').fill, zebra: '#f1e7d2', ok: '#0f6b43', err: '#b8201c', warn: '#7d5600',
  },
} satisfies Record<Mode, Theme['skin']['palette']>

// What the dashboard writes in.
const INK: Record<Mode, Theme['ink']> = {
  dark: {
    main: '#ff9d45', agent: '#74c7f5', gate: '#6fe0a8', cleared: '#74c7f5', amber: '#ffd968', warn: '#ff6257',
    arch: '#c39bff', dim: '#b9b0a3', faint: '#94897a', line: '#6d5a34', text: '#f7f0e4', fill: paints('dark').fill,
  },
  light: {
    main: '#a34a00', agent: '#0a5f96', gate: '#0f6b43', cleared: '#0a5f96', amber: '#7d5600', warn: '#b8201c',
    arch: '#6f3bc2', dim: '#5f574a', faint: '#6b6253', line: '#c2a566', text: '#2e2820', fill: paints('light').fill,
  },
}

export function dragon(mode: Mode): Theme {
  const isLight = mode === 'light'
  const { fill } = paints(mode)
  const { theme: colors, problems } = windowColors()

  return {
    ground: isLight ? '#f4ecdd' : '#0a0c10',
    colors,
    problems,
    style: {
      Heading: { color: isLight ? '#7d5600' : '#ffd968', fontFamily: ['serif'] },
      // Green scales in a gold frame, with a crest of gold spikes along the top.
      UserMessage: {
        color: '#fdf6e4',
        backgroundColor: '#15573f',
        paddingX: 26,
        paddingTop: 20,
        paddingBottom: 14,
        fill: {
          vector: {
            viewBox: [120, 80],
            slice: [16, 48, 16, 14],
            repeat: true,
            paths: [
              { d: 'M12 8H108a12 12 0 0 1 12 12V68a12 12 0 0 1 -12 12H12a12 12 0 0 1 -12 -12V20a12 12 0 0 1 12 -12Z', color: '#ffd968' },
              { d: 'M12 9.6H108a10.4 10.4 0 0 1 10.4 10.4V68a10.4 10.4 0 0 1 -10.4 10.4H12a10.4 10.4 0 0 1 -10.4 -10.4V20a10.4 10.4 0 0 1 10.4 -10.4Z', color: '#15573f' },
              { d: 'M76 8.6L81.5 1L87 8.6ZM87 8.6L92.500 1L98 8.6ZM98 8.6L103.500 1L109 8.6Z', color: '#ffd968' },
            ],
          },
        },
      },
      ToolUse: { backgroundColor: fill, borderColor: isLight ? '#dccba4' : '#3a3428', borderWidth: 1, radius: 7, paddingX: 10, paddingY: 4 },
    },
    skin: {
      name: 'dragon',
      label: 'Dragon',
      palette: isLight ? PALETTE.light : PALETTE.dark,
      spinner: ['Breathing fire', 'Hatching', 'Circling', 'Counting gold', 'Taking wing', 'Guarding'],
      done: ['Hoarded', 'Hatched', 'Landed', 'Forged'],
      mark: { hue: isLight ? '#a34a00' : '#ff9d45', draw: eggIcon },
    },
    ink: isLight ? INK.light : INK.dark,
    art: dragonArt(paints(mode)),
  }
}
