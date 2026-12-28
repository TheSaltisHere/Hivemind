import { buttonIcon, crossStitchArt, paints } from './cross-stitch-art'
import { round } from './draw'
import type { Look } from './make'

// A sampler on linen, or on dark blue cloth in the evening.
export const crossStitch: Look = {
  name: 'cross-stitch',
  label: 'Cross-stitch',
  inks: {
    dark: {
      main: '#f0936c', agent: '#8cc3ec', gate: '#93cf9b', cleared: '#8cc3ec', amber: '#eec77a', warn: '#ff7074', arch: '#d6a2e4',
      text: '#f3eee2', dim: '#b8b5be', faint: '#9d9aa6', line: '#4f5a72', fill: paints('dark').fill,
    },
    light: {
      main: '#9c3a16', agent: '#1c5b8c', gate: '#2a6840', cleared: '#1c5b8c', amber: '#7a5000', warn: '#b41c2a', arch: '#75408c',
      text: '#322c38', dim: '#5a5460', faint: '#67616c', line: '#c3bba9', fill: paints('light').fill,
    },
  },
  radius: 6,
  style: {
    Heading: {},
    // A patch of blue cloth, sewn on.
    UserMessage: {
      color: '#ffffff',
      backgroundColor: '#2c6a89',
      paddingX: 20,
      paddingY: 14,
      fill: {
        vector: {
          viewBox: [69, 58],
          slice: [18, 18, 18, 18],
          repeat: true,
          paths: [
            { d: round(0, 0, 69, 58, 12), color: '#1d4c64' },
            { d: round(1.2, 1.2, 66.6, 55, 11), color: '#2c6a89' },
            // The stitches: along the edges they are laid again and again, each round of them 11 long.
            { d: [12, 23, 34, 45].flatMap(x => [round(x, 4.6, 7, 1.8, 0.8), round(x, 51.2, 7, 1.8, 0.8)]).join('') + [12, 23, 34].flatMap(y => [round(4.6, y, 1.8, 7, 0.8), round(62.6, y, 1.8, 7, 0.8)]).join(''), color: '#d9ecf2' },
          ],
        },
      },
    },
  },
  spinner: ['Threading', 'Stitching', 'Counting stitches', 'Picking a color', 'Sewing', 'Untangling'],
  done: ['Stitched', 'Sewn', 'Knotted off', 'Hemmed'],
  icon: buttonIcon,
  art: mode => crossStitchArt(paints(mode)),
}
