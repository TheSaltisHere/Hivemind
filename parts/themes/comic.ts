import { boltIcon, comicArt, paints } from './comic-art'
import { round } from './draw'
import type { Look } from './make'

// A page of a comic: bold outlines and printed dots, on white or at night.
export const comic: Look = {
  name: 'comic',
  label: 'Comic',
  inks: {
    dark: {
      main: '#ffae4d', agent: '#6cc3ff', gate: '#6fe08f', cleared: '#6cc3ff', amber: '#ffe45c', warn: '#ff6464', arch: '#cba3ff',
      text: '#f6f6fb', dim: '#b7bad0', faint: '#9a9eb9', line: '#565b80', fill: paints('dark').fill,
    },
    light: {
      main: '#a8360a', agent: '#0f5aa8', gate: '#0c6a39', cleared: '#0f5aa8', amber: '#7a4c00', warn: '#bf101b', arch: '#722abb',
      text: '#15151b', dim: '#4b4f5c', faint: '#595d6b', line: '#8b90a0', fill: paints('light').fill,
    },
  },
  radius: 2,
  style: {
    Heading: {},
    // A caption's box, with its hard shadow inside its own bounds.
    UserMessage: {
      color: '#15151b',
      backgroundColor: '#ffe45c',
      paddingTop: 12,
      paddingBottom: 16,
      paddingLeft: 20,
      paddingRight: 24,
      fill: {
        vector: {
          viewBox: [72, 52],
          slice: [18, 22, 22, 18],
          paths: [
            { d: round(4, 4, 68, 48, 14), color: '#3a3d4a' },
            { d: round(0, 0, 68.6, 48.6, 14), color: '#15151b' },
            { d: round(2, 2, 64.6, 44.6, 12), color: '#ffe45c' },
          ],
        },
      },
    },
  },
  spinner: ['Taking off', 'Saving the day', 'Kapow', 'Inking', 'To the rescue', 'Turning the page'],
  done: ['Bang', 'Saved the day', 'Inked', 'The end'],
  icon: boltIcon,
  art: mode => comicArt(paints(mode)),
}
