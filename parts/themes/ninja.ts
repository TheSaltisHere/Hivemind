import type { Look } from './make'
import { ninjaArt, paints, starIcon } from './ninja-art'

// A quiet night at the dojo: ink, orange cord, steel and bamboo, or brush and rice paper by day.
export const ninja: Look = {
  name: 'ninja',
  label: 'Ninja',
  inks: {
    dark: {
      main: '#ff9b6a', agent: '#8fb8ff', gate: '#8fd6a0', cleared: '#8fb8ff', amber: '#ffd98a', warn: '#ff5c5c', arch: '#c7a6ff',
      text: '#f0ede6', dim: '#a9abb5', faint: '#8c8e99', line: '#4b5060', fill: paints('dark').fill, ground: paints('dark').ground,
    },
    light: {
      main: '#a63f12', agent: '#2b5a9e', gate: '#23703c', cleared: '#2b5a9e', amber: '#7a5a00', warn: '#b8201c', arch: '#6a3fb5',
      text: '#26221b', dim: '#575349', faint: '#676255', line: '#b9ad92', fill: paints('light').fill, ground: paints('light').ground,
    },
  },
  radius: 3,
  style: {
    // A paper scroll between two rollers.
    UserMessage: {
      color: '#2a2119',
      backgroundColor: '#ecdcb8',
      paddingX: 30,
      paddingY: 14,
      fill: {
        vector: {
          viewBox: [80, 60],
          slice: [14, 20, 14, 20],
          paths: [
            { d: 'M9 4H71V56H9Z', color: '#ecdcb8' },
            { d: 'M6 0H13V60H6ZM67 0H74V60H67Z', color: '#e2653f' },
            { d: 'M5 3H14A3 3 0 0 1 17 6V54A3 3 0 0 1 14 57H5A3 3 0 0 1 2 54V6A3 3 0 0 1 5 3ZM66 3H75A3 3 0 0 1 78 6V54A3 3 0 0 1 75 57H66A3 3 0 0 1 63 54V6A3 3 0 0 1 66 3Z', color: '#b99e68' },
            { d: 'M5 5H9V55H5ZM66 5H70V55H66Z', color: '#f6ead0' },
          ],
        },
      },
    },
  },
  spinner: ['Sneaking', 'Sharpening', 'Taking aim', 'Balancing', 'Vanishing', 'Listening'],
  done: ['Struck', 'Vanished', 'Landed', 'Sheathed'],
  icon: starIcon,
  art: mode => ninjaArt(paints(mode)),
}
