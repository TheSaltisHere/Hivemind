import type { Look } from './make'
import { paints, promptIcon, retroArt } from './retro-art'

// The look Hivemind began with, drawn again: clay, blue, green and purple light on a black screen, or on warm paper by day.
export const retro: Look = {
  name: 'retro',
  label: 'Retro',
  inks: {
    dark: {
      main: '#ee8a66', agent: '#6cb2ff', gate: '#4fca63', cleared: '#6cb2ff', amber: '#e3ae3f', warn: '#ff6259', arch: '#d2a8ff',
      text: '#eaf0f7', dim: '#a3acb7', faint: '#8f99a5', line: '#3d444e', fill: paints('dark').fill,
    },
    light: {
      main: '#a34c2b', agent: '#0550ae', gate: '#187231', cleared: '#0550ae', amber: '#7d5300', warn: '#bf1f2a', arch: '#7343c8',
      text: '#2d3138', dim: '#565e66', faint: '#5b636b', line: '#cfc0a4', fill: paints('light').fill,
    },
  },
  radius: 6,
  style: {
    Heading: { fontFamily: ['mono'] },
    // A window of an old game: its corners go in steps, and it is lit along the top.
    UserMessage: {
      color: '#ffeade',
      backgroundColor: '#3a2118',
      fontFamily: ['mono'],
      paddingX: 20,
      paddingTop: 13,
      paddingBottom: 14,
      fill: {
        vector: {
          viewBox: [60, 40],
          slice: [10, 10, 10, 10],
          paths: [
            { d: 'M6 0H54V3H57V6H60V34H57V37H54V40H6V37H3V34H0V6H3V3H6Z', color: '#d97757' },
            { d: 'M7 2H53V5H55V7H58V33H55V35H53V38H7V35H5V33H2V7H5V5H7Z', color: '#3a2118' },
            { d: 'M7 2H53V4H7Z', color: '#7a4430' },
          ],
        },
      },
    },
  },
  spinner: ['Booting', 'Loading', 'Crunching', 'Compiling', 'Blinking', 'Pressing start'],
  done: ['Loaded', 'Saved', 'Ready', 'Level cleared'],
  icon: promptIcon,
  art: mode => retroArt(paints(mode)),
}
