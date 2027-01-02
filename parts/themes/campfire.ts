import { campfireArt, flameIcon, paints } from './campfire-art'
import { round } from './draw'
import type { Look } from './make'

// By the fire at night, or in the camp on a clear morning.
export const campfire: Look = {
  name: 'campfire',
  label: 'Campfire',
  inks: {
    dark: {
      main: '#ffa35c', agent: '#92cbe0', gate: '#9dd485', cleared: '#92cbe0', amber: '#ffdc87', warn: '#ff7260', arch: '#cfb0ea',
      text: '#f7efe0', dim: '#bdb3a1', faint: '#a39985', line: '#6b4d30', fill: paints('dark').fill,
    },
    light: {
      main: '#93430b', agent: '#175a72', gate: '#3a6325', cleared: '#175a72', amber: '#775300', warn: '#b3241a', arch: '#70409a',
      text: '#2c2318', dim: '#5a4e3d', faint: '#685b48', line: '#c3a57c', fill: paints('light').fill,
    },
  },
  radius: 8,
  style: {
    Heading: { fontFamily: ['serif'] },
    // Leather with a seam all round.
    UserMessage: {
      color: '#fdf3df',
      backgroundColor: '#5e4028',
      fontFamily: ['serif'],
      paddingX: 20,
      paddingY: 14,
      fill: {
        vector: {
          viewBox: [66, 58],
          slice: [18, 18, 20, 18],
          repeat: true,
          paths: [
            { d: round(0, 0, 66, 58, 10), color: '#8a6642' },
            { d: round(1.4, 1.4, 63.2, 55.2, 8.6), color: '#5e4028' },
            // The stitches: along the edges they are laid again and again, each round of them 10 long.
            { d: [10, 20, 30, 40, 50].flatMap(x => [round(x - 1, 5, 6, 1.6, 0.7), round(x - 1, 51.4, 6, 1.6, 0.7)]).join('') + [10, 20, 30, 40].flatMap(y => [round(5, y + 1, 1.6, 6, 0.7), round(59.4, y + 1, 1.6, 6, 0.7)]).join(''), color: '#c9a679' },
          ],
        },
      },
    },
  },
  spinner: ['Gathering wood', 'Lighting the fire', 'Toasting', 'Telling stories', 'Watching stars', 'Following the trail'],
  done: ['Toasted', 'Camp is set', 'Reached the top', 'Told'],
  icon: flameIcon,
  art: mode => campfireArt(paints(mode)),
}
