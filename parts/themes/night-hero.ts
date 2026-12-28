import type { Look } from './make'
import { moonIcon, nightHeroArt, paints } from './night-hero-art'

// A caped hero on the roofs of a city at night, or at first light.
export const nightHero: Look = {
  name: 'night-hero',
  label: 'Night hero',
  inks: {
    dark: {
      main: '#ffc24a', agent: '#6fd0ff', gate: '#7fdca4', cleared: '#6fd0ff', amber: '#ffe08a', warn: '#ff6469', arch: '#c5b8f0',
      text: '#f3f4f7', dim: '#b2b7c3', faint: '#969ba9', line: '#4b505e', fill: paints('dark').fill,
    },
    light: {
      main: '#8a4b00', agent: '#0b5a92', gate: '#17693d', cleared: '#0b5a92', amber: '#765400', warn: '#b71f28', arch: '#6639bd',
      text: '#1a1b20', dim: '#4d515d', faint: '#5b606c', line: '#a9aeba', fill: paints('light').fill,
    },
  },
  radius: 5,
  style: {
    Heading: {},
    // A cowl with its two pointed ears.
    UserMessage: {
      color: '#f3f4f7',
      backgroundColor: '#1d1f26',
      paddingX: 24,
      paddingTop: 20,
      paddingBottom: 12,
      fill: {
        vector: {
          viewBox: [96, 64],
          slice: [24, 28, 18, 28],
          paths: [
            { d: 'M2 0L18 9H78L94 0V50A14 14 0 0 1 80 64H16A14 14 0 0 1 2 50Z', color: '#6a7182' },
            { d: 'M3.800 3L17.600 10.8H78.400L92.200 3V50A12.200 12.200 0 0 1 80 62.200H16A12.200 12.200 0 0 1 3.800 50Z', color: '#1d1f26' },
          ],
        },
      },
    },
  },
  spinner: ['Watching the city', 'Swinging over', 'Following a trail', 'Lighting the signal', 'On the roofs', 'Gliding'],
  done: ['Case closed', 'Landed', 'Back at base', 'City is safe'],
  icon: moonIcon,
  art: mode => nightHeroArt(paints(mode)),
}
