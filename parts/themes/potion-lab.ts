import { round } from './draw'
import type { Look } from './make'
import { paints, potionLabArt, tubeIcon } from './potion-lab-art'

// A shelf of glowing glass at night, or in a clean white room by day.
export const potionLab: Look = {
  name: 'potion-lab',
  label: 'Potion lab',
  inks: {
    dark: {
      main: '#ffa04d', agent: '#62d0ff', gate: '#7df0a4', cleared: '#62d0ff', amber: '#ffe07a', warn: '#ff6878', arch: '#d29bff',
      text: '#f1f0fa', dim: '#aba9bf', faint: '#9290a9', line: '#4c4e66', fill: paints('dark').fill,
    },
    light: {
      main: '#9a4100', agent: '#0a5c88', gate: '#136638', cleared: '#0a5c88', amber: '#745300', warn: '#b61f35', arch: '#7033b0',
      text: '#211d33', dim: '#545066', faint: '#625e75', line: '#bdb9d4', fill: paints('light').fill,
    },
  },
  radius: 11,
  style: {
    Heading: {},
    // A potion, whose bubbles rise at its right side.
    UserMessage: {
      color: '#ffffff',
      backgroundColor: '#6d3a9c',
      paddingY: 12,
      paddingLeft: 20,
      paddingRight: 30,
      fill: {
        vector: {
          viewBox: [84, 48],
          slice: [20, 30, 20, 20],
          paths: [
            { d: round(0, 0, 84, 48, 19), color: '#c89af0' },
            { d: round(1.4, 1.4, 81.2, 45.2, 17.6), color: '#6d3a9c' },
            { d: round(18, 4, 34, 2.4, 1.2), color: '#a878d6' },
            { d: round(66, 33, 8, 8, 4) + round(76, 29, 4.4, 4.4, 2.2) + round(68, 9, 5, 5, 2.5) + round(75, 14, 3.4, 3.4, 1.7), color: '#9a63cc' },
          ],
        },
      },
    },
  },
  spinner: ['Brewing', 'Bubbling', 'Stirring', 'Mixing', 'Heating gently', 'Adding a drop'],
  done: ['Brewed', 'Bottled', 'It glows', 'Distilled'],
  icon: tubeIcon,
  art: mode => potionLabArt(paints(mode)),
}
