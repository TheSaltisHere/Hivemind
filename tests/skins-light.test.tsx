import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'

import { DEFAULT_PREFS } from '../parts/skins/hooks/command'
import { ACCENT_RED } from '../parts/skins/hooks/prose'
import { PAPER, forTheme, toLight } from '../parts/skins/hooks/light'
import { SKINS } from '../parts/skins/hooks/themes'
import ayu from '../parts/skins/hooks/themes/ayu'
import github from '../parts/skins/hooks/themes/github'

// Every chat style has to read on the mod's cream paper window, in light mode.
const WINDOW = '#f4ecdd'
const SLOTS = ['read', 'write', 'run', 'search', 'web', 'mcp', 'other', 'user', 'fg', 'muted', 'ok', 'err', 'warn'] as const
const HEX = /^#[0-9a-f]{6}$/i

const luminance = (hex: string) => {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map(i => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255

    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })

  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a: string, b: string) => (Math.max(luminance(a), luminance(b)) + 0.05) / (Math.min(luminance(a), luminance(b)) + 0.05)

test('every skin reads on the paper window and on its own bands', () => {
  for (const skin of SKINS) {
    const { palette } = forTheme(skin, true, true)

    expect([skin.name, palette.surface, palette.zebra]).toEqual([skin.name, PAPER.surface, PAPER.zebra])

    for (const slot of SLOTS) {
      const color = palette[slot]

      if (!HEX.test(color)) {
        continue
      }

      expect([skin.name, slot, contrast(color, WINDOW) >= 4.5]).toEqual([skin.name, slot, true])
      expect([skin.name, slot, contrast(color, palette.surface) >= 4.5]).toEqual([skin.name, slot, true])
    }
  }
})

test('github keeps its own light palette on the paper window', () => {
  expect(forTheme(github, true, true).palette).toEqual(github.light)
})

test('without the paper, a light skin keeps its own light palette, and dark or terminal stays the skin', () => {
  for (const skin of SKINS) {
    const plain = forTheme(skin, true)

    expect([skin.name, plain.palette]).toEqual([skin.name, skin.light ?? toLight(skin.palette)])
    expect(forTheme(skin, false, true)).toBe(skin)
  }
})

test('the inline code red is the github light error red', () => {
  expect(ACCENT_RED.light).toBe(github.light?.err)
})

// A computer with the window painted (or not), in the mode given, and the saved prefs of the skin settings.
const REPLY = '# Title\n\nSome `code`\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n```ts\nconst a = 1\n```'
const SITE = { plugin: 'hivemind', viewport: { columns: 100, rows: 30 }, surface: 'desktop' }
const start = { surface: 'desktop', isInteractive: true, cwd: '/work' } as const

function computer(on: On, { isLight, skin }: { isLight: boolean; skin: string }) {
  const clock = mock.clock(on, { now: 10_000 })
  // Tables as text grids: the header band is the paper's, where the svg table would draw its own.
  const store = new Map<string, unknown>([['theme', 'classic'], ['prefs', { ...DEFAULT_PREFS, skin, tables: 'text' }]])
  on('session.cwd', () => ({ value: '/work' }))
  on('session.start', () => ({ cwd: '/work' }))
  on('env.get', () => ({ value: undefined }))
  on('config.list', () => ({ value: [] }) as never)
  on('store.get', (_$, e) => ({ value: store.get(e.key) }) as never)
  on('store.set', (_$, e) => (store.set(e.key, e.value), { value: undefined }))
  on('ui.log', () => ({ value: undefined }))
  on('ui.toast', () => ({ value: undefined }))
  on('ui.status', () => ({ value: undefined }))
  on('ui.open', () => ({ value: { isPlaced: true as const } }))
  on('command.register', (_$, e) => ({ value: { command: e.name } }))
  on('tool.register', () => ({ value: { tool: 'mcp__hivemind__design' } }))
  on('session.usage', () => ({ value: { startedAt: 0, context: { window: 200000 }, rateLimits: [] } }))
  on('process.run', () => ({ value: isLight ? { exitCode: 1, stdout: '', stderr: 'does not exist' } : { exitCode: 0, stdout: 'Dark\n', stderr: '' } }) as never)
  on('theme.set', () => ({ value: { isDrawn: true, requestId: 'theme' } }) as never)
  on('ui.render', () => ({ type: 'Text', props: {}, children: ['stock row'] }))

  return { clock }
}

async function onLightWindow($: Engine, on: On, skin: string) {
  const { clock } = computer(on, { isLight: true, skin })
  const started = $.session.start(start)
  await clock.advance(1000)
  await started
}

test('a non-github skin on a painted light window draws its code and tables on the paper band', async ($, on) => {
  await onLightWindow($, on, 'ayu')
  const text = JSON.stringify(
    await $.ui.render({ ...SITE, component: 'AssistantMessage', requestId: 'm1', props: { text: REPLY, isStreaming: false } } as never)
  )
  expect(text).toContain('#e9dfcc')

  // The skin's own colours before the light reading, and not the one drawn: none may reach the window.
  const drawn = forTheme(ayu, true, true).palette
  const raw = SLOTS.filter(
    slot => HEX.test(ayu.palette[slot]) && (ayu.light?.[slot] ?? ayu.palette[slot]) !== drawn[slot]
  ).map(slot => (ayu.light?.[slot] ?? ayu.palette[slot]).toLowerCase())
  expect(raw.length > 0).toBe(true)
  expect(raw.filter(color => text.toLowerCase().includes(color))).toEqual([])
})

test('the skin settings pane on a painted light window with github shows the light text, not the dark one', async ($, on) => {
  await onLightWindow($, on, 'github')
  const pane = { ...SITE, component: 'Pane', requestId: 'skins-settings', props: { bodyColumns: 80, bodyRows: 40, placement: 'dock' } }
  const text = JSON.stringify(await $.ui.render(pane as never))
  const light = github.light as typeof github.palette

  expect(text).toContain(light.muted)
  expect(text).not.toContain('"color":"#e6edf3"')
})
