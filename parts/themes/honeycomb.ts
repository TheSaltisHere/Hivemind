import { round } from './draw'
import { cellIcon, honeycombArt, paints } from './honeycomb-art'
import type { Look } from './make'

// Inside a hive, where honey glows in the dark, or in a sunny garden by day.
export const honeycomb: Look = {
  name: 'honeycomb',
  label: 'Honeycomb',
  inks: {
    dark: {
      main: '#ffb84a', agent: '#8cc8ff', gate: '#a5d46f', cleared: '#8cc8ff', amber: '#ffe08a', warn: '#ff6b5a', arch: '#eba3d3',
      text: '#fcf1de', dim: '#c4ae8b', faint: '#ab9672', line: '#6d5025', fill: paints('dark').fill,
    },
    light: {
      main: '#874600', agent: '#0b5c92', gate: '#416215', cleared: '#0b5c92', amber: '#775500', warn: '#b3231a', arch: '#96306b',
      text: '#2f2008', dim: '#5f4d2c', faint: '#6b5733', line: '#d3b273', fill: paints('light').fill,
    },
  },
  radius: 9,
  style: {
    Heading: {},
    // A spoonful of honey that has begun to run.
    UserMessage: {
      color: '#3a2408',
      backgroundColor: '#ffcb52',
      paddingX: 18,
      paddingTop: 14,
      paddingBottom: 12,
      fill: {
        vector: {
          viewBox: [96, 48],
          slice: [14, 40, 14, 14],
          paths: [
            { d: round(0, 0, 96, 48, 14), color: '#e8951a' },
            { d: round(1.4, 1.4, 93.2, 45.2, 12.6), color: '#ffcb52' },
            { d: 'M58 1H84V2.400H82V6a2.500 2.5 0 0 1 -5 0V2.400H75V8a3 3 0 0 1 -6 0V2.400H67V5a2.500 2.5 0 0 1 -5 0V2.400H58Z', color: '#e8951a' },
            { d: 'M14 4H48a1.200 1.2 0 0 1 0 2.4H14a1.200 1.2 0 0 1 0 -2.400Z', color: '#ffe9ad' },
          ],
        },
      },
    },
  },
  spinner: ['Buzzing', 'Gathering', 'Humming', 'Filling cells', 'Finding flowers', 'Waggling'],
  done: ['Gathered', 'Sealed', 'Filled', 'Buzzed home'],
  icon: cellIcon,
  art: mode => honeycombArt(paints(mode)),
}
