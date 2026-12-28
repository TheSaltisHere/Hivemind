import { departuresArt, paints, planeIcon } from './departures-art'
import type { Look } from './make'

// An airport's board of flaps at night, or the bright hall in front of it by day.
export const departures: Look = {
  name: 'departures',
  label: 'Departures',
  inks: {
    dark: {
      main: '#ffd23f', agent: '#7fcfff', gate: '#63d897', cleared: '#7fcfff', amber: '#ffb054', warn: '#ff625a', arch: '#cfaaff',
      text: '#f5f4ee', dim: '#a6abb3', faint: '#8b919b', line: '#4a515c', fill: paints('dark').fill, ground: paints('dark').ground,
    },
    light: {
      main: '#7d5a00', agent: '#0b5c92', gate: '#106a3e', cleared: '#0b5c92', amber: '#984600', warn: '#b8201c', arch: '#6b3cb8',
      text: '#1b1d22', dim: '#50555e', faint: '#60656f', line: '#b7bdc6', fill: paints('light').fill, ground: paints('light').ground,
    },
  },
  radius: 4,
  style: {
    Heading: { fontFamily: ['mono'] },
    // A boarding pass, with the part that is torn off at its right.
    UserMessage: {
      color: '#1b1d22',
      backgroundColor: '#f4efe0',
      paddingTop: 13,
      paddingBottom: 13,
      paddingLeft: 26,
      paddingRight: 64,
      fill: {
        vector: {
          viewBox: [120, 52],
          slice: [16, 56, 16, 18],
          repeat: true,
          paths: [
            { d: 'M6 0H68A5 5 0 0 0 78 0H114A6 6 0 0 1 120 6V46A6 6 0 0 1 114 52H78A5 5 0 0 0 68 52H6A6 6 0 0 1 0 46V6A6 6 0 0 1 6 0Z', color: '#cfc7ae' },
            { d: 'M6 1H67A6 6 0 0 0 79 1H114A5 5 0 0 1 119 6V46A5 5 0 0 1 114 51H79A6 6 0 0 0 67 51H6A5 5 0 0 1 1 46V6A5 5 0 0 1 6 1Z', color: '#f4efe0' },
            { d: 'M6 0H11V52H6A6 6 0 0 1 0 46V6A6 6 0 0 1 6 0Z', color: '#ffc21f' },
            { d: 'M72.4 8H73.6V13H72.4ZM72.4 18H73.6V23H72.4ZM72.4 28H73.6V33H72.4ZM72.4 39H73.6V44H72.4Z', color: '#8c8878' },
            { d: 'M83 10H85V42H83ZM87 10H88V42H87ZM90 10H93V42H90ZM95 10H96V42H95ZM98 10H100V42H98ZM102 10H103V42H102ZM105 10H108V42H105ZM110 10H111.500V42H110Z', color: '#1b1d22' },
          ],
        },
      },
    },
  },
  spinner: ['Boarding', 'Taxiing', 'Climbing', 'Cruising', 'Circling', 'On approach'],
  done: ['Landed', 'Arrived', 'Delivered', 'Touched down'],
  icon: planeIcon,
  art: mode => departuresArt(paints(mode)),
}
