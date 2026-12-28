import { blueprintArt, crossIcon, paints } from './blueprint-art'
import type { Look } from './make'

// A builder's plan: white lines on blue paper, or blue ones on white.
export const blueprint: Look = {
  name: 'blueprint',
  label: 'Blueprint',
  inks: {
    dark: {
      main: '#ffc79a', agent: '#93d6ff', gate: '#aeeabc', cleared: '#93d6ff', amber: '#ffe694', warn: '#ff9090', arch: '#dccbff',
      text: '#f0f6ff', dim: '#b3cbee', faint: '#9dbae4', line: '#5f8bc6', fill: paints('dark').fill,
    },
    light: {
      main: '#974008', agent: '#0b5c92', gate: '#17683a', cleared: '#0b5c92', amber: '#775500', warn: '#b3201e', arch: '#6739b0',
      text: '#12315e', dim: '#3f5679', faint: '#4f6588', line: '#9db9e0', fill: paints('light').fill,
    },
  },
  radius: 2,
  style: {
    Heading: { fontFamily: ['mono'] },
    // A plan with one corner turned over.
    UserMessage: {
      color: '#f0f6ff',
      backgroundColor: '#1f4c8c',
      fontFamily: ['mono'],
      paddingY: 12,
      paddingLeft: 18,
      paddingRight: 26,
      fill: {
        vector: {
          viewBox: [80, 48],
          slice: [20, 24, 14, 14],
          paths: [
            { d: 'M0 0H64L80 16V48H0Z', color: '#d5e6ff' },
            { d: 'M1.400 1.4H63.400L78.600 16.6V46.600H1.400Z', color: '#1f4c8c' },
            { d: 'M63.400 0.6L79.400 16.6H63.400Z', color: '#d5e6ff' },
            { d: 'M64.800 4L76 15.2H64.800Z', color: '#3a72ba' },
          ],
        },
      },
    },
  },
  spinner: ['Measuring', 'Drafting', 'Ruling lines', 'Checking the scale', 'Building', 'Leveling'],
  done: ['Built', 'Drafted', 'Measured', 'Signed off'],
  icon: crossIcon,
  art: mode => blueprintArt(paints(mode)),
}
