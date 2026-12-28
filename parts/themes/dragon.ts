import { dragonArt, eggIcon, paints } from './dragon-art'
import type { Look } from './make'

// A dragon and its hoard: fire, gold, green scales and purple wings on a night-dark cave, or on paper by day.
export const dragon: Look = {
  name: 'dragon',
  label: 'Dragon',
  inks: {
    dark: {
      main: '#ff9d45', agent: '#74c7f5', gate: '#6fe0a8', cleared: '#74c7f5', amber: '#ffd968', warn: '#ff6257', arch: '#c39bff',
      text: '#f7f0e4', dim: '#b9b0a3', faint: '#94897a', line: '#6d5a34', fill: paints('dark').fill, ground: '#0a0c10',
    },
    light: {
      main: '#9e4700', agent: '#0a5f96', gate: '#0f6b43', cleared: '#0a5f96', amber: '#7d5600', warn: '#b8201c', arch: '#6f3bc2',
      text: '#2e2820', dim: '#5f574a', faint: '#6b6253', line: '#c2a566', fill: paints('light').fill, ground: '#f4ecdd',
    },
  },
  radius: 7,
  style: {
    Heading: { fontFamily: ['serif'] },
    // Green scales in a gold frame, with a crest of gold spikes along the top.
    UserMessage: {
      color: '#fdf6e4',
      backgroundColor: '#15573f',
      paddingX: 26,
      paddingTop: 20,
      paddingBottom: 14,
      fill: {
        vector: {
          viewBox: [120, 80],
          slice: [16, 48, 16, 14],
          repeat: true,
          paths: [
            { d: 'M12 8H108a12 12 0 0 1 12 12V68a12 12 0 0 1 -12 12H12a12 12 0 0 1 -12 -12V20a12 12 0 0 1 12 -12Z', color: '#ffd968' },
            { d: 'M12 9.6H108a10.4 10.4 0 0 1 10.4 10.4V68a10.4 10.4 0 0 1 -10.4 10.4H12a10.4 10.4 0 0 1 -10.4 -10.4V20a10.4 10.4 0 0 1 10.4 -10.4Z', color: '#15573f' },
            { d: 'M76 8.6L81.5 1L87 8.6ZM87 8.6L92.500 1L98 8.6ZM98 8.6L103.500 1L109 8.6Z', color: '#ffd968' },
          ],
        },
      },
    },
  },
  spinner: ['Breathing fire', 'Hatching', 'Circling', 'Counting gold', 'Taking wing', 'Guarding'],
  done: ['Hoarded', 'Hatched', 'Landed', 'Forged'],
  icon: eggIcon,
  art: mode => dragonArt(paints(mode)),
}
