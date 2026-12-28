import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'

import { WINDOW_COLORS } from '../parts/flightdeck/hooks/core'
import github from '../parts/skins/hooks/themes/github'

// On a window the mod has painted, the dashboard panel takes the chat's own GitHub colours, not the app's named ones.
const NAMED = ['claude', 'suggestion', 'success', 'permission', 'merged', 'warning', 'error', 'inactive', 'subtle']
const GROUND = { dark: '#0a0c10', light: '#f4ecdd' } as const

const light = (hex: string) => {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map(i => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255

    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })

  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a: string, b: string) => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05)

type Setup = { isLight: boolean; isPainted: boolean; setting?: string; saved?: string }

// The same computer as in light.test.tsx: a session that starts, with the window painted or not.
function computer(on: On, { isLight, isPainted, setting, saved }: Setup) {
  const clock = mock.clock(on, { now: 10_000 })
  const store = new Map<string, unknown>([['theme', 'classic'], ...(saved === undefined ? [] : [['look', saved] as const])])
  const system = { isLight }
  on('session.cwd', () => ({ value: '/work' }))
  on('session.start', () => ({ cwd: '/work' }))
  on('env.get', () => ({ value: undefined }))
  on('config.list', () => ({ value: setting === undefined ? [] : [{ key: 'theme', value: setting }] }) as never)
  on('store.get', (_$, e) => ({ value: store.get(e.key) }) as never)
  on('store.set', (_$, e) => (store.set(e.key, e.value), { value: undefined }))
  on('ui.log', () => ({ value: undefined }))
  on('ui.toast', () => ({ value: undefined }))
  on('ui.status', () => ({ value: undefined }))
  on('ui.open', () => ({ value: { isPlaced: true as const } }))
  on('command.register', (_$, e) => ({ value: { command: e.name } }))
  on('tool.register', () => ({ value: { tool: 'mcp__hivemind__design' } }))
  on('session.usage', () => ({ value: { startedAt: 0, context: { window: 200000 }, rateLimits: [] } }))
  on('process.run', () => ({
    value: system.isLight ? { exitCode: 1, stdout: '', stderr: 'does not exist' } : { exitCode: 0, stdout: 'Dark\n', stderr: '' },
  }) as never)
  on('theme.set', () => {
    if (!isPainted) {
      throw new Error('no theme')
    }

    return { value: { isDrawn: true, requestId: 'theme' } } as never
  })
  on('ui.render', () => ({ type: 'Text', props: {}, children: ['stock row'] }))

  return { clock }
}

const start = { surface: 'desktop', isInteractive: true, cwd: '/work' } as const
const SITE = { plugin: 'hivemind', viewport: { columns: 100, rows: 30 }, surface: 'desktop' }
const PANE = { ...SITE, component: 'Pane', requestId: 'flightdeck', props: { bodyColumns: 60, bodyRows: 40, placement: 'dock' } }

// The drawn panel, as JSON, on the given surface.
async function drawn($: Engine, surface: string) {
  return JSON.stringify(await $.ui.render({ ...PANE, surface } as never))
}

const CASES = [
  { name: 'a dark computer', isLight: false, mode: 'dark' },
  { name: 'a light computer', isLight: true, mode: 'light' },
] as const

for (const { name, isLight, mode } of CASES) {
  test(`the panel draws in the window's own colours on ${name}`, async ($, on) => {
    const { clock } = computer(on, { isLight, isPainted: true })
    const started = $.session.start(start)
    await clock.advance(1000)
    await started

    const text = await drawn($, 'desktop')
    const window = Object.values(WINDOW_COLORS[mode]).map(color => color.toLowerCase())

    // (a) no named colours, on any colour prop
    for (const color of NAMED) {
      expect([color, new RegExp(`"(?:color|borderColor|dim|dimColor)":"${color}"`).test(text)]).toEqual([color, false])
    }

    // (a) all that is written is in one of the window's own
    const hexes = [...text.matchAll(/"color":"(#[0-9a-f]{6})"/gi)].map(([, hex]) => hex!.toLowerCase())
    expect(hexes.length > 0).toBe(true)
    expect(hexes.filter(hex => !window.includes(hex))).toEqual([])
  })
}

// Every Text in a drawn tree, with its props.
function texts(node: unknown, out: Record<string, unknown>[] = []): Record<string, unknown>[] {
  if (Array.isArray(node)) {
    for (const child of node) {
      texts(child, out)
    }
  } else if (node !== null && typeof node === 'object') {
    const n = node as { type?: unknown; props?: Record<string, unknown> }

    if (n.type === 'Text') {
      out.push(n.props ?? {})
    }

    for (const value of Object.values(n)) {
      texts(value, out)
    }
  }

  return out
}

test('on a painted window the idle panel draws no dimmed text and no named colour', async ($, on) => {
  const { clock } = computer(on, { isLight: false, isPainted: true })
  const started = $.session.start(start)
  await clock.advance(1000)
  await started

  const props = texts(await $.ui.render({ ...PANE, surface: 'desktop' } as never))
  expect(props.length > 0).toBe(true)
  expect(props.filter(p => p.dimColor === true)).toEqual([])
  expect(props.filter(p => NAMED.includes(String(p.color)))).toEqual([])
})

test('on a terminal the panel keeps the named colours', async ($, on) => {
  const { clock } = computer(on, { isLight: false, isPainted: true })
  const started = $.session.start(start)
  await clock.advance(1000)
  await started

  const text = await drawn($, 'terminal')
  const named = NAMED.filter(color => new RegExp(`"(?:color|borderColor|dim|dimColor)":"${color}"`).test(text))
  expect(named.length > 0).toBe(true)
})

test('the window colours are the chat\'s GitHub colours, in both modes', () => {
  const dark = WINDOW_COLORS.dark
  const paper = WINDOW_COLORS.light
  const lightPalette = github.light as typeof github.palette

  expect([dark.gate, dark.warn, dark.amber, dark.arch, dark.agent, dark.dim, dark.text]).toEqual([
    github.palette.ok,
    github.palette.err,
    github.palette.warn,
    github.palette.search,
    github.palette.web,
    github.palette.muted,
    github.palette.fg,
  ])
  expect([paper.gate, paper.warn, paper.amber, paper.arch, paper.agent, paper.dim, paper.text]).toEqual([
    lightPalette.ok,
    lightPalette.err,
    lightPalette.warn,
    lightPalette.search,
    lightPalette.web,
    lightPalette.muted,
    lightPalette.fg,
  ])
})

test('every window colour except the line reads on its window', () => {
  for (const mode of ['dark', 'light'] as const) {
    for (const [key, color] of Object.entries(WINDOW_COLORS[mode])) {
      if (key === 'line') {
        continue
      }

      expect([mode, key, contrast(color, GROUND[mode]) >= 4.5]).toEqual([mode, key, true])
    }
  }
})
