import type { Look } from './make'
import { paints, planetIcon, starMapArt } from './star-map-art'

// A chart of the night sky, or the same chart printed on pale paper by day.
export const starMap: Look = {
  name: 'star-map',
  label: 'Star map',
  inks: {
    dark: {
      main: '#ffb985', agent: '#8bbcff', gate: '#83e2c6', cleared: '#8bbcff', amber: '#ffe39f', warn: '#ff7282', arch: '#c9adff',
      text: '#eff1ff', dim: '#a5acd8', faint: '#8d94c4', line: '#4a5190', fill: paints('dark').fill, ground: paints('dark').ground,
    },
    light: {
      main: '#9f450b', agent: '#2358a8', gate: '#0e6a58', cleared: '#2358a8', amber: '#775700', warn: '#b5203a', arch: '#6a3cc0',
      text: '#1d2140', dim: '#50567a', faint: '#5f6589', line: '#a3a9d3', fill: paints('light').fill, ground: paints('light').ground,
    },
  },
  radius: 14,
  style: {
    // Night blue, with small stars in its corners.
    UserMessage: {
      color: '#ffffff',
      backgroundColor: '#463f8c',
      paddingX: 24,
      paddingY: 13,
      fill: {
        vector: {
          viewBox: [100, 64],
          slice: [22, 34, 22, 34],
          paths: [
            { d: 'M20 0H80A20 20 0 0 1 100 20V44A20 20 0 0 1 80 64H20A20 20 0 0 1 0 44V20A20 20 0 0 1 20 0Z', color: '#8f94ea' },
            { d: 'M20 1.2H80A18.8 18.8 0 0 1 98.8 20V44A18.8 18.8 0 0 1 80 62.8H20A18.8 18.8 0 0 1 1.2 44V20A18.8 18.8 0 0 1 20 1.2Z', color: '#463f8c' },
            { d: 'M86 6L87.4 10.6L92 12L87.4 13.4L86 18L84.600 13.4L80 12L84.600 10.6Z', color: '#ffe39f' },
            { d: 'M13 50h1.6v1.6h-1.6ZM22 57h1.4v1.4h-1.4ZM10 11h1.4v1.4h-1.4ZM24 5h1.6v1.6h-1.6ZM74 7h1.4v1.4h-1.4ZM88 48h1.6v1.6h-1.6ZM79 56h1.4v1.4h-1.4Z', color: '#c3c6ff' },
          ],
        },
      },
    },
  },
  spinner: ['Charting', 'Orbiting', 'Drifting', 'Counting stars', 'Docking', 'Listening for signals'],
  done: ['Landed', 'Charted', 'Docked', 'Splashed down'],
  icon: planetIcon,
  art: mode => starMapArt(paints(mode)),
}
