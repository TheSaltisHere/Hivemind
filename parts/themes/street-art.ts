import { round } from './draw'
import type { Look } from './make'
import { paints, splatIcon, streetArtArt } from './street-art-art'

// Spray paint on a brick wall, at night or in the sun.
export const streetArt: Look = {
  name: 'street-art',
  label: 'Street art',
  inks: {
    dark: {
      main: '#ff9240', agent: '#4cc3ff', gate: '#a6e84a', cleared: '#4cc3ff', amber: '#ffe14a', warn: '#ff6257', arch: '#ff8fd6',
      text: '#f5f5f2', dim: '#b6b8bc', faint: '#95989e', line: '#565a62', fill: paints('dark').fill,
    },
    light: {
      main: '#9c3f00', agent: '#0a5b90', gate: '#3e630a', cleared: '#0a5b90', amber: '#725600', warn: '#b91e15', arch: '#9c2776',
      text: '#17181b', dim: '#505359', faint: '#5e6167', line: '#b4b5b5', fill: paints('light').fill,
    },
  },
  radius: 4,
  style: {
    Heading: {},
    // A sticker with a white rim, whose corner has come loose.
    UserMessage: {
      color: '#17120a',
      backgroundColor: '#ffc542',
      paddingX: 22,
      paddingTop: 14,
      paddingBottom: 15,
      fill: {
        vector: {
          viewBox: [76, 54],
          slice: [14, 24, 24, 14],
          paths: [
            { d: 'M10 0H66a10 10 0 0 1 10 10V36L58 54H10a10 10 0 0 1 -10 -10V10a10 10 0 0 1 10 -10Z', color: '#cfccc0' },
            { d: 'M10 0H66a10 10 0 0 1 10 10V34.600L56.600 52.6H10a10 10 0 0 1 -10 -10V10a10 10 0 0 1 10 -10Z', color: '#ffffff' },
            { d: `${round(4, 4, 40, 44.6, 6)}M40 4H66a6 6 0 0 1 6 6V32.800L55 48.6H40Z`, color: '#ffc542' },
            { d: 'M76 35L58 54V41a6 6 0 0 1 6 -6Z', color: '#e4e1d6' },
          ],
        },
      },
    },
  },
  spinner: ['Shaking the can', 'Spraying', 'Tagging', 'Rolling', 'Finding a wall', 'Mixing colors'],
  done: ['Painted', 'Tagged', 'Landed it', 'Still wet'],
  icon: splatIcon,
  art: mode => streetArtArt(paints(mode)),
}
