import type { Look } from './make'
import { paints, sealIcon, woodblockArt } from './woodblock-art'

// A print of the sea: ink on paper by day, or deep blue at night.
export const woodblock: Look = {
  name: 'woodblock',
  label: 'Woodblock',
  inks: {
    dark: {
      main: '#f0a070', agent: '#8fc0e0', gate: '#9fcf95', cleared: '#8fc0e0', amber: '#f0cf88', warn: '#ff6f5e', arch: '#d3a6dc',
      text: '#f3ecdc', dim: '#b8b6a9', faint: '#9c9b92', line: '#4a5a70', fill: paints('dark').fill,
    },
    light: {
      main: '#984010', agent: '#1a5589', gate: '#285f34', cleared: '#1a5589', amber: '#744e00', warn: '#b01a18', arch: '#6f3b84',
      text: '#1f2b38', dim: '#4d565c', faint: '#5c6569', line: '#a39e8b', fill: paints('light').fill,
    },
  },
  radius: 2,
  style: {
    Heading: { fontFamily: ['serif'] },
    // Deep blue, with the waves of the sea along its foot.
    UserMessage: {
      color: '#fbf7ec',
      backgroundColor: '#1f4d79',
      fontFamily: ['serif'],
      paddingX: 18,
      paddingTop: 12,
      paddingBottom: 21,
      fill: {
        vector: {
          viewBox: [84, 48],
          slice: [10, 12, 18, 12],
          repeat: true,
          paths: [
            { d: 'M0 0H84V48H0Z', color: '#16263a' },
            { d: 'M1.400 1.4H82.600V46.600H1.400Z', color: '#1f4d79' },
            // Each wave is 20 wide, so that they go on without a seam.
            { d: [2, 22, 42, 62].map(x => `M${x} 46.6A10 10 0 0 1 ${x + 20} 46.600H${x + 18.6}A8.600 8.6 0 0 0 ${x + 1.4} 46.600ZM${x + 4} 46.6A6 6 0 0 1 ${x + 16} 46.600H${x + 14.6}A4.600 4.6 0 0 0 ${x + 5.4} 46.600Z`).join(''), color: '#8db6cf' },
          ],
        },
      },
    },
  },
  spinner: ['Carving', 'Inking', 'Setting sail', 'Climbing', 'Brushing', 'Following the coast'],
  done: ['Printed', 'Carved', 'Sealed', 'Ashore'],
  icon: sealIcon,
  art: mode => woodblockArt(paints(mode)),
}
