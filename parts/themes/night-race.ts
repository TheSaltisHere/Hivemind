import type { Look } from './make'
import { nightRaceArt, paints, tireIcon } from './night-race-art'

// A race under floodlights, or in the bright pit lane by day.
export const nightRace: Look = {
  name: 'night-race',
  label: 'Night race',
  inks: {
    dark: {
      main: '#ff9a3c', agent: '#5cc8ff', gate: '#5fe08a', cleared: '#5cc8ff', amber: '#ffd84d', warn: '#ff635b', arch: '#c9a2ff',
      text: '#f2f5f8', dim: '#a9b2bd', faint: '#8e98a5', line: '#4a525e', fill: paints('dark').fill,
    },
    light: {
      main: '#9a4100', agent: '#0b5c92', gate: '#106a3e', cleared: '#0b5c92', amber: '#775500', warn: '#b8201c', arch: '#6a3bb6',
      text: '#16191e', dim: '#4c545f', faint: '#59626d', line: '#b3bbc6', fill: paints('light').fill,
    },
  },
  radius: 3,
  style: {
    Heading: {},
    // A car's door, with its two stripes and two corners cut off.
    UserMessage: {
      color: '#1b1003',
      backgroundColor: '#ffa93c',
      paddingY: 12,
      paddingLeft: 46,
      paddingRight: 22,
      fill: {
        vector: {
          viewBox: [84, 48],
          slice: [16, 16, 16, 44],
          paths: [
            { d: 'M0 0H70L84 14V48H14L0 34Z', color: '#d9770f' },
            { d: 'M1.400 1.4H69.400L82.600 14.6V46.600H14.600L1.400 33.400Z', color: '#ffa93c' },
            { d: 'M20 1.4H34L26 46.6H14.600L12.600 44.600Z', color: '#1b1003' },
            { d: 'M37 1.4H41L33 46.6H29Z', color: '#fff4dc' },
          ],
        },
      },
    },
  },
  spinner: ['Warming the tires', 'Shifting up', 'Taking the corner', 'Drafting behind', 'In the pits', 'On the straight'],
  done: ['Finished', 'Crossed the line', 'Fastest lap', 'Pitted'],
  icon: tireIcon,
  art: mode => nightRaceArt(paints(mode)),
}
