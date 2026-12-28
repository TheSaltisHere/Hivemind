import { departuresArt, paints, planeIcon } from './departures-art'
import type { Look } from './make'

// An airport's board of flaps at night, or the bright hall in front of it by day.
export const departures: Look = {
  name: 'departures',
  label: 'Departures',
  inks: {
    dark: {
      main: '#ffd23f', agent: '#7fcfff', gate: '#63d897', cleared: '#7fcfff', amber: '#ffb054', warn: '#ff625a', arch: '#cfaaff',
      text: '#f5f4ee', dim: '#a6abb3', faint: '#8b919b', line: '#4a515c', fill: paints('dark').fill,
    },
    light: {
      main: '#7d5a00', agent: '#0b5c92', gate: '#106a3e', cleared: '#0b5c92', amber: '#984600', warn: '#b8201c', arch: '#6b3cb8',
      text: '#1b1d22', dim: '#50555e', faint: '#60656f', line: '#b7bdc6', fill: paints('light').fill,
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
      paddingRight: 48,
      fill: {
        vector: {
          viewBox: [108, 52],
          slice: [16, 48, 16, 18],
          repeat: true,
          paths: [
            { d: 'M6 0H61A5 5 0 0 0 71 0H102A6 6 0 0 1 108 6V46A6 6 0 0 1 102 52H71A5 5 0 0 0 61 52H6A6 6 0 0 1 0 46V6A6 6 0 0 1 6 0Z', color: '#cfc7ae' },
            { d: 'M6 1H60A6 6 0 0 0 72 1H102A5 5 0 0 1 107 6V46A5 5 0 0 1 102 51H72A6 6 0 0 0 60 51H6A5 5 0 0 1 1 46V6A5 5 0 0 1 6 1Z', color: '#f4efe0' },
            { d: 'M6 0H11V52H6A6 6 0 0 1 0 46V6A6 6 0 0 1 6 0Z', color: '#ffc21f' },
            { d: 'M65.4 8H66.6V13H65.4ZM65.4 18H66.6V23H65.4ZM65.4 28H66.6V33H65.4ZM65.4 39H66.6V44H65.4Z', color: '#8c8878' },
            { d: 'M76 10H78V42H76ZM80 10H81V42H80ZM83 10H86V42H83ZM88 10H89V42H88ZM91 10H93V42H91ZM95 10H96V42H95ZM98 10H100V42H98Z', color: '#1b1d22' },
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
