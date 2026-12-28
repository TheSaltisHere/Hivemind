import { makeColors } from '../window/make-colors.js'
import { FILL, dragonArt, eggIcon } from './dragon-art'
import type { Theme } from './theme'

// A dragon and its hoard: fire, gold, green scales and purple wings on a night-dark cave.
const GROUND = '#0a0c10'

export function dragon(): Theme {
  const { theme, problems } = makeColors({
    label: 'Dragon',
    only: 'dark',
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
          'surface-0': GROUND,
          'surface-1': GROUND,
          'surface-2': FILL,
          'surface-3': '#1c1a15',
          'text-primary': '#f7f0e4',
          'text-secondary': '#d5ccbd',
          'text-muted': '#a69d8f',
        },
      },
    },
  })

  return {
    name: 'dragon',
    label: 'Dragon',
    mode: 'dark',
    ground: GROUND,
    colors: theme,
    problems,
    style: {
      Heading: { color: '#ffd968', fontFamily: ['serif'] },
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
      ToolUse: { backgroundColor: FILL, borderColor: '#3a3428', borderWidth: 1, radius: 7, paddingX: 10, paddingY: 4 },
    },
    skin: {
      name: 'dragon',
      label: 'Dragon',
      palette: {
        read: '#ffd968',
        write: '#f7c795',
        run: '#6fe0a8',
        search: '#ff9d45',
        web: '#c39bff',
        mcp: '#74c7f5',
        other: '#d5ccbd',
        user: '#ffd968',
        fg: '#f7f0e4',
        muted: '#b9b0a3',
        border: '#6d5a34',
        surface: FILL,
        zebra: '#1c1a15',
        ok: '#6fe0a8',
        err: '#ff6257',
        warn: '#ffd968',
      },
      spinner: ['Breathing fire', 'Hatching', 'Circling', 'Counting gold', 'Taking wing', 'Guarding'],
      done: ['Hoarded', 'Hatched', 'Landed', 'Forged'],
      mark: { hue: '#ff9d45', draw: eggIcon },
    },
    ink: {
      main: '#ff9d45',
      agent: '#74c7f5',
      gate: '#6fe0a8',
      cleared: '#74c7f5',
      amber: '#ffd968',
      warn: '#ff6257',
      arch: '#c39bff',
      dim: '#b9b0a3',
      faint: '#94897a',
      line: '#6d5a34',
      text: '#f7f0e4',
      fill: FILL,
    },
    art: dragonArt,
  }
}
