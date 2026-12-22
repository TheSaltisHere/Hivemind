import type { Register, ThemeSetArgs } from 'claude-code'

import { makeColors } from './make-colors.js'

// GitHub Dark with a slightly darker ground, dark mode only. One solid color sits behind the whole window so the
// sidebar and the chat match.
export const { theme } = makeColors({
  label: 'GitHub Dark',
  only: 'dark',
  // GitHub's own shades, the same as in the chat (`parts/skins/hooks/themes/github.ts`). Text in a role's color takes a
  // lighter stop than its buttons do.
  roles: {
    accent: { seed: '#1f6feb', stops: { 300: '#58a6ff', 450: '#1f6feb' } },
    danger: { seed: '#f85149', stops: { 250: '#ff7b72', 300: '#ff7b72', 400: '#f85149', 450: '#da3633' } },
    success: { seed: '#3fb950', stops: { 250: '#56d364', 400: '#3fb950', 450: '#238636' } },
    warning: { seed: '#d29922', stops: { 300: '#d29922' } },
    pro: { seed: '#a371f7', stops: { 250: '#d2a8ff', 300: '#bc8cff', 400: '#a371f7', 450: '#8957e5' } },
  },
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
    git: {
      added: '#3fb950',
      removed: '#f85149',
      modified: '#d29922',
      merged: '#bc8cff',
      closed: '#ff7b72',
      conflicting: '#f0883e',
      draft: '#a2aab4',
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
