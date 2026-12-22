import type { Register, ThemeSetArgs } from 'claude-code'

import { makeColors } from './make-colors.js'

// GitHub Dark with a slightly darker ground, dark mode only. One solid color sits behind the whole window so the
// sidebar and the chat match.
const { theme } = makeColors({
  label: 'GitHub Dark',
  only: 'dark',
  roles: { accent: '#1f6feb' },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#0a0c10',
        'surface-1': '#0a0c10',
        'surface-2': '#13171d',
        'surface-3': '#191e25',
        'text-primary': '#e6edf3',
        'text-secondary': '#b7bfc8',
        'text-muted': '#8d96a0',
      },
    },
  },
})

const LOOK: ThemeSetArgs = { colors: theme, backdrop: { color: '#0a0c10' } }

export const register: Register = on => {
  on('session.start', { cwd: /$/ }, async ($, e, next) => {
    // Whatever goes wrong with the colors stays here: the other parts start all the same.
    try {
      const set = await $.theme.set(LOOK)

      if (!set.isDrawn) {
        $.ui.status(set.reason)
      }
    } catch (error) {
      $.ui.log(`colors: ${error instanceof Error ? error.message : String(error)}`, { to: 'debug' })
    }

    return next(e)
  })
}
