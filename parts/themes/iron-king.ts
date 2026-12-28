import { gearIcon, ironKingArt, paints } from './iron-king-art'
import type { Look } from './make'

// A king in iron and a green hood, in the hall of his castle by night or by day.
export const ironKing: Look = {
  name: 'iron-king',
  label: 'Iron king',
  inks: {
    dark: {
      main: '#57d38c', agent: '#8fc4ff', gate: '#b5e07c', cleared: '#8fc4ff', amber: '#ffd36e', warn: '#ff655d', arch: '#cda9ff',
      text: '#f0f6f1', dim: '#aab8b0', faint: '#8e9c94', line: '#46564d', fill: paints('dark').fill,
    },
    light: {
      main: '#11683c', agent: '#1c5590', gate: '#4a6512', cleared: '#1c5590', amber: '#765400', warn: '#b5221d', arch: '#6a3bb6',
      text: '#16241c', dim: '#49584f', faint: '#56655c', line: '#a6b5aa', fill: paints('light').fill,
    },
  },
  radius: 2,
  style: {
    Heading: {},
    // An iron plate in a green frame, with a rivet in each corner.
    UserMessage: {
      color: '#16241c',
      backgroundColor: '#d3dce6',
      paddingX: 26,
      paddingY: 14,
      fill: {
        vector: {
          viewBox: [84, 56],
          slice: [18, 18, 18, 18],
          paths: [
            { d: 'M11 0H73L84 11V45L73 56H11L0 45V11Z', color: '#2f7d4a' },
            { d: 'M12 2.500H72L81.500 12V44L72 53.500H12L2.500 44V12Z', color: '#d3dce6' },
            { d: [[11, 11], [73, 11], [11, 45], [73, 45]].map(([x, y]) => `M${x! - 2.6} ${y}a2.600 2.600 0 1 1 5.200 0a2.600 2.600 0 1 1 -5.200 0Z`).join(''), color: '#6b788c' },
          ],
        },
      },
    },
  },
  spinner: ['Forging a plan', 'Winding the gears', 'Holding court', 'Raising the bridge', 'Sealing a letter', 'Polishing the crown'],
  done: ['By decree', 'Forged', 'Sealed', 'Long live the king'],
  icon: gearIcon,
  art: mode => ironKingArt(paints(mode)),
}
