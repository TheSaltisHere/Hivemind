import type { Look } from './make'
import { paints, playIcon, tapeDeckArt } from './tape-deck-art'

// A stereo of wood and warm lamps in the evening, or cream and card by day.
export const tapeDeck: Look = {
  name: 'tape-deck',
  label: 'Tape deck',
  inks: {
    dark: {
      main: '#ff9550', agent: '#5fcfc6', gate: '#aed672', cleared: '#5fcfc6', amber: '#ffd074', warn: '#ff6757', arch: '#eb9cbd',
      text: '#f8edde', dim: '#bfae99', faint: '#a29079', line: '#6b5644', fill: paints('dark').fill, ground: paints('dark').ground,
    },
    light: {
      main: '#983f08', agent: '#0b6660', gate: '#44661a', cleared: '#0b6660', amber: '#7a5800', warn: '#b01d1a', arch: '#9b2f63',
      text: '#2b221c', dim: '#5f5140', faint: '#6e5f4c', line: '#c5b08f', fill: paints('light').fill, ground: paints('light').ground,
    },
  },
  radius: 5,
  style: {
    Heading: { fontFamily: ['serif'] },
    // A cassette's label: three stripes, and a line to write on.
    UserMessage: {
      color: '#2b221c',
      backgroundColor: '#f6e7c8',
      fontFamily: ['serif'],
      paddingTop: 11,
      paddingBottom: 15,
      paddingLeft: 36,
      paddingRight: 18,
      fill: {
        vector: {
          viewBox: [80, 44],
          slice: [10, 16, 14, 30],
          paths: [
            { d: 'M5 0H75A5 5 0 0 1 80 5V39A5 5 0 0 1 75 44H5A5 5 0 0 1 0 39V5A5 5 0 0 1 5 0Z', color: '#d8c193' },
            { d: 'M5 1H75A4 4 0 0 1 79 5V39A4 4 0 0 1 75 43H5A4 4 0 0 1 1 39V5A4 4 0 0 1 5 1Z', color: '#f6e7c8' },
            { d: 'M8 1H12V43H8Z', color: '#e4572e' },
            { d: 'M13 1H17V43H13Z', color: '#f3a712' },
            { d: 'M18 1H22V43H18Z', color: '#2f9c95' },
            { d: 'M28 36H70V37H28Z', color: '#cdb98f' },
          ],
        },
      },
    },
  },
  spinner: ['Rewinding', 'Pressing play', 'Mixing', 'Tuning in', 'Turning it up', 'Recording'],
  done: ['Recorded', 'Mixed', 'Played', 'Mastered'],
  icon: playIcon,
  art: mode => tapeDeckArt(paints(mode)),
}
