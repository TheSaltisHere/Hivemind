import { SVG_COLORS, SVG_COLORS_LIGHT } from '../parts/flightdeck/hooks/core'
import { spinnerColor } from '../parts/skins/hooks/icons'
import { ACCENT_RED } from '../parts/skins/hooks/prose'
import github from '../parts/skins/hooks/themes/github'
import { deeper } from '../parts/pet/hooks/daylight'
import { problems, theme } from '../parts/window/register'
import { expect, test } from 'claude-code/testing'

const GROUND = '#0a0c10'
const PANEL = '#13171d'
const GREY = '#8d96a0'

const light = (hex: string) => {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map(i => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255

    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })

  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a: string, b: string) => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05)

test('chat, dashboard and window share their colors', () => {
  expect([github.palette.surface, github.palette.muted, github.palette.fg]).toEqual([PANEL, GREY, '#e6edf3'])
  expect(SVG_COLORS).toEqual({ running: github.palette.web, done: github.palette.ok, failed: github.palette.err, other: github.palette.search, label: GREY })
  expect(ACCENT_RED.dark).toBe(github.palette.err)

  for (const mode of ['thinking', 'responding', 'tool-use', 'tool-input', 'requesting'] as const) {
    expect(Object.values(github.palette)).toContain(spinnerColor(mode, github.palette))
  }
})

test('every one of them reads well on the window and on its panels', () => {
  for (const color of [...Object.values(SVG_COLORS), ACCENT_RED.dark, github.palette.fg, github.palette.muted]) {
    for (const ground of [GROUND, PANEL, '#191e25']) {
      expect([color, ground, contrast(color, ground) >= 4.5]).toEqual([color, ground, true])
    }
  }
})

test('the window has the same green, red, gold and blue as the chat, and its buttons can be read', () => {
  const { inputs } = theme as unknown as { inputs: { dark: Record<string, string> } }
  const color = (name: string) => inputs.dark[name] ?? 'missing'
  const { ok, err, warn, web } = github.palette

  expect(['text-git-added', 'text-git-removed', 'text-git-modified'].map(color)).toEqual([ok, err, warn])
  expect(['role-success-400', 'role-danger-400', 'role-warning-300', 'role-accent-300'].map(color)).toEqual([ok, err, warn, web])

  for (const role of ['accent', 'danger', 'success', 'warning', 'pro']) {
    for (const fill of ['fill', 'fill-hover']) {
      const seen = contrast(color(`role-${role}-on`), color(`role-${role}-${fill}`))

      expect([role, fill, seen >= 4.4]).toEqual([role, fill, true])
    }
  }
})

test('the light half is GitHub Light on paper, and reads well', () => {
  const { inputs } = theme as unknown as { inputs: { light: Record<string, string> } }
  const pale = github.light ?? github.palette

  expect(problems.filter(line => line.includes('Desktop won'))).toEqual([])
  expect(inputs.light['text-git-added']).toBe(pale.ok)

  for (const color of [
    ...Object.values(SVG_COLORS_LIGHT),
    ...['read', 'write', 'run', 'search', 'web', 'mcp', 'other', 'user', 'fg', 'muted', 'ok', 'err', 'warn']
      .map(key => (pale as unknown as Record<string, string>)[key] ?? ''),
  ]) {
    for (const ground of ['#f4ecdd', '#faf5ea', pale.surface, pale.zebra]) {
      expect([color, ground, contrast(color, ground) >= 4.5]).toEqual([color, ground, true])
    }
  }

  for (const role of ['accent', 'danger', 'success', 'warning', 'pro']) {
    const seen = contrast(inputs.light[`role-${role}-on`] ?? '', inputs.light[`role-${role}-fill`] ?? '')
    expect([role, seen >= 4.4]).toEqual([role, true])
  }

  // The palest things he carries still show on paper.
  for (const color of ['#e6edf3', '#c9d1d9', '#f2e36b', '#d8ff6b', '#ffffff', '#7ee787']) {
    expect([color, contrast(deeper(color), '#f4ecdd') >= 1.9]).toEqual([color, true])
  }
})
