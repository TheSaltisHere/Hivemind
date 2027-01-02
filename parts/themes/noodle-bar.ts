import { round } from './draw'
import type { Look } from './make'
import { bowlIcon, noodleBarArt, paints } from './noodle-bar-art'

// A small bar with warm lanterns in the evening, or the same one at lunch.
export const noodleBar: Look = {
  name: 'noodle-bar',
  label: 'Noodle bar',
  inks: {
    dark: {
      main: '#ff9d63', agent: '#6fd6cb', gate: '#b0da7e', cleared: '#6fd6cb', amber: '#ffdb86', warn: '#ff6a62', arch: '#f5a5cb',
      text: '#fff4e4', dim: '#c0b1a4', faint: '#a8998c', line: '#6a503c', fill: paints('dark').fill,
    },
    light: {
      main: '#963a0c', agent: '#0b645e', gate: '#446318', cleared: '#0b645e', amber: '#775300', warn: '#b2201f', arch: '#96306b',
      text: '#2b2320', dim: '#5c4f47', faint: '#695b51', line: '#cdb08e', fill: paints('light').fill,
    },
  },
  radius: 5,
  style: {
    Heading: {},
    // The bill, held by a red clip.
    UserMessage: {
      color: '#2b2320',
      backgroundColor: '#f8ecd2',
      fontFamily: ['mono'],
      paddingX: 18,
      paddingTop: 17,
      paddingBottom: 15,
      fill: {
        vector: {
          viewBox: [72, 50],
          slice: [14, 18, 12, 36],
          repeat: true,
          paths: [
            { d: 'M0 3H72V44.500L69 50L63 44.5L60 50L54 44.5L51 50L45 44.5L42 50L36 44.5L33 50L27 44.5L24 50L18 44.5L15 50L9 44.5L6 50L0 44.500Z', color: '#d9c49a' },
            { d: 'M1 4H71V43.600L69 47.6L63 42.6L60 47.6L54 42.6L51 47.6L45 42.6L42 47.6L36 42.6L33 47.6L27 42.6L24 47.6L18 42.6L15 47.6L9 42.6L6 47.6L1 43.600Z', color: '#f8ecd2' },
            { d: round(8, 0, 24, 9, 2), color: '#c65334' },
            { d: round(12, 2, 16, 1.6, 0.8), color: '#f0a07c' },
          ],
        },
      },
    },
  },
  spinner: ['Simmering', 'Slurping', 'Pulling noodles', 'Seasoning', 'Taking orders', 'Folding dumplings'],
  done: ['Served', 'Order up', 'Slurped', 'Plated'],
  icon: bowlIcon,
  art: mode => noodleBarArt(paints(mode)),
}
