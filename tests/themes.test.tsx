import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'

import { THEMES, THEME_NAMES, choiceOf, inForce } from '../parts/themes'
import { GROUND } from '../parts/themes/theme'

// The themes: which one is chosen, saved and painted, and that every one of them can be read.
const start = { surface: 'desktop', isInteractive: true, cwd: '/work' } as const
const WAY_BACK = 'New look. For the old one: /hivemind theme classic'
type Set = { backdrop?: unknown; style?: unknown; overrideColorScheme?: string; colors?: unknown }

function computer(on: On, saved: Map<string, unknown>, { refusesStyle = false, isDark = true, isDrawn = true } = {}) {
  const clock = mock.clock(on, { now: 10_000 })
  const sets: Set[] = []
  const toasts: string[] = []
  const flags = { readsFail: false }
  on('session.id', () => ({ value: 'one' }) as never)
  on('session.cwd', () => ({ value: '/work' }))
  on('session.start', () => ({ cwd: '/work' }))
  on('session.usage', () => ({ value: { startedAt: 0, context: { window: 200000 }, rateLimits: [] } }))
  on('env.get', () => ({ value: undefined }))
  on('config.list', () => ({ value: [] }) as never)
  on('store.get', (_$, e) => {
    if (flags.readsFail) throw new Error('disk full')
    return { value: saved.get(e.key) } as never
  })
  on('store.set', (_$, e) => {
    // A save that asks for a key nobody saved yet misses one that is there.
    if ((e as { ifVersion?: number }).ifVersion === 0 && saved.has(e.key)) return { value: { isSet: false, version: 1 } } as never
    saved.set(e.key, e.value)
    return { value: { isSet: true, version: 1 } } as never
  })
  on('store.keys', () => ({ value: [...saved.keys()] }) as never)
  on('ui.log', () => ({ value: undefined }))
  on('ui.toast', (_$, e) => (toasts.push(String((e as { text?: string }).text)), { value: undefined }))
  on('ui.status', () => ({ value: undefined }))
  on('ui.open', () => ({ value: { isPlaced: true as const } }))
  on('ui.close', () => ({ value: undefined }))
  on('ui.panes', () => ({ value: [] }) as never)
  on('command.register', (_$, e) => ({ value: { command: e.name } }) as never)
  on('tool.register', () => ({ value: { tool: 'mcp__hivemind__design' } }))
  on('process.run', () => ({ value: { exitCode: 0, stdout: isDark ? 'Dark\n' : '', stderr: '' } }) as never)
  on('prompt.compose', () => ({ sections: [] }) as never)
  on('theme.clear', () => ({ value: { isDrawn: true, requestId: 'theme' } }) as never)
  on('theme.set', (_$, e) => {
    const set = e as Set
    if (refusesStyle && set.style !== undefined) throw new Error('style: out of range')
    sets.push(set)
    return { value: isDrawn ? { isDrawn, requestId: 'theme' } : { isDrawn, requestId: 'theme', reason: 'nothing draws it yet' } } as never
  })
  return { clock, sets, flags, toasts }
}

const textOf = (result: unknown): string => (result as { text?: string } | undefined)?.text ?? ''
const theme = ($: { command: { run: (e: never) => Promise<unknown> } }, args: string) => $.command.run({ command: 'hivemind', args: `theme ${args}`.trim() } as never).then(textOf)
const last = (sets: Set[]) => sets.at(-1)

test('a saved choice that is damaged or no longer there counts as none', () => {
  const none = choiceOf(undefined)

  expect([choiceOf('dragn'), choiceOf(7), choiceOf(null), choiceOf({ name: 'dragon' }), choiceOf('toString')]).toEqual([none, none, none, none, none])
  expect([none, choiceOf('dragon'), choiceOf('classic')]).toEqual(['retro', 'dragon', 'classic'])
})

test('Retro is a theme of its own, and Classic, the look from before, is none', () => {
  expect([inForce('retro'), inForce('dragon'), inForce('classic')]).toEqual(['retro', 'dragon', null])
})

for (const mode of ['dark', 'light'] as const) {
  test(`with nothing chosen a ${mode} window is Retro, and the way back is said once to a person who had Hivemind before`, async ($, on) => {
    const saved = new Map<string, unknown>([['score', { xp: 10 }]])
    const { clock, sets, toasts } = computer(on, saved, { isDark: mode === 'dark' })
    await $.session.start(start)
    expect(last(sets)?.style).toEqual(THEMES.retro(mode).style)
    expect(toasts).toEqual([WAY_BACK])

    await clock.advance(12_000)
    await $.session.start(start)
    saved.set('look', mode === 'dark' ? 'light' : 'dark')
    await clock.advance(6000)
    expect(toasts).toEqual([WAY_BACK])
  })
}

test('a person who is new to Hivemind is told nothing of an old look, then or later', async ($, on) => {
  const saved = new Map<string, unknown>()
  const { clock, sets, toasts } = computer(on, saved)
  await $.session.start(start)
  saved.set('score', { xp: 10 })
  await clock.advance(12_000)
  await $.session.start(start)
  expect(last(sets)?.style).toEqual(THEMES.retro('dark').style)
  expect([toasts, saved.get('theme')]).toEqual([[], 'retro'])
})

for (const choice of ['classic', 'dragon', 'retro']) {
  test(`a person who chose ${choice} is told nothing, and their choice stays`, async ($, on) => {
    const saved = new Map<string, unknown>([['theme', choice]])
    const { toasts } = computer(on, saved)
    await $.session.start(start)
    expect([toasts, saved.get('theme')]).toEqual([[], choice])
  })
}

test('where no window draws the new look nothing is said, so that it is said when one does', async ($, on) => {
  const saved = new Map<string, unknown>()
  const { toasts } = computer(on, saved, { isDrawn: false })
  await $.session.start(start)
  expect([toasts, saved.has('theme')]).toEqual([[], false])
})

test('/hivemind theme saves a theme and paints it, and classic brings the old window back', async ($, on) => {
  const saved = new Map<string, unknown>([['theme', 'classic']])
  const { sets } = computer(on, saved)
  await $.session.start(start)
  expect(last(sets)?.backdrop).toEqual({ color: GROUND.dark })
  expect(last(sets)?.style).toBeUndefined()

  expect(await theme($, 'Dragon')).toBe('Theme: Dragon.')
  expect(saved.get('theme')).toBe('dragon')
  expect(last(sets)?.style).toEqual(THEMES.dragon('dark').style)

  // As the menu writes it, with a space.
  expect(await theme($, 'Star  map')).toBe('Theme: Star map.')
  expect(saved.get('theme')).toBe('star-map')

  await theme($, 'classic')
  expect(saved.get('theme')).toBe('classic')
  expect(last(sets)?.style).toBeUndefined()
})

test('/hivemind theme alone, or with a name there is not, changes nothing and lists them all', async ($, on) => {
  const saved = new Map<string, unknown>([['theme', 'dragon']])
  const { sets } = computer(on, saved)
  await $.session.start(start)
  const before = sets.length

  for (const args of ['', 'dragn']) {
    const said = await theme($, args)

    for (const name of ['classic', ...THEME_NAMES]) {
      expect([name, said.includes(name)]).toEqual([name, true])
    }

    expect(said).toContain('dragon (now)')
  }

  expect(saved.get('theme')).toBe('dragon')
  expect(sets.length).toBe(before)
})

test('a theme chosen in another chat reaches this one, and a save that cannot be read changes nothing', async ($, on) => {
  const saved = new Map<string, unknown>([['theme', 'classic']])
  const { clock, sets, flags } = computer(on, saved)
  await $.session.start(start)

  saved.set('theme', 'dragon')
  await clock.advance(6000)
  expect(last(sets)?.style).toEqual(THEMES.dragon('dark').style)
  const count = sets.length

  flags.readsFail = true
  await clock.advance(12_000)
  expect(sets.length).toBe(count)
})

test('off clears the theme, and on brings it back', async ($, on) => {
  const saved = new Map<string, unknown>([['theme', 'dragon']])
  const { sets } = computer(on, saved)
  await $.session.start(start)
  await $.command.run({ command: 'hivemind', args: 'off' } as never)
  const count = sets.length
  expect(await theme($, 'classic')).toContain('off')
  expect(saved.get('theme')).toBe('dragon')
  await $.command.run({ command: 'hivemind', args: 'on' } as never)
  expect(sets.length).toBe(count + 1)
  expect(last(sets)?.style).toEqual(THEMES.dragon('dark').style)
})

test('with the window colors turned off in the settings, the command says so and saves nothing', { options: { look: false } }, async ($, on) => {
  const saved = new Map<string, unknown>()
  computer(on, saved)
  await $.session.start(start)
  expect(await theme($, 'dragon')).toContain('settings')
  expect(saved.has('theme')).toBe(false)
})

test('a refused message style leaves the theme without it', async ($, on) => {
  const { sets } = computer(on, new Map<string, unknown>([['theme', 'dragon']]), { refusesStyle: true })
  await $.session.start(start)
  expect(last(sets)?.backdrop).toEqual({ color: GROUND.dark })
  expect(last(sets)?.style).toBeUndefined()
})

test('a theme is light on a light computer, and dark there once Dark is saved', async ($, on) => {
  const saved = new Map<string, unknown>([['theme', 'dragon']])
  const { clock, sets } = computer(on, saved, { isDark: false })
  await $.session.start(start)
  expect([last(sets)?.overrideColorScheme, last(sets)?.backdrop]).toEqual(['light', { color: GROUND.light }])
  saved.set('look', 'dark')
  await clock.advance(6000)
  expect([last(sets)?.overrideColorScheme, last(sets)?.backdrop]).toEqual(['dark', { color: GROUND.dark }])
})

const light = (hex: string) => {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map(i => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255

    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })

  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a: string, b: string) => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05)

const BOTH = THEME_NAMES.flatMap(name => (['dark', 'light'] as const).map(mode => [name, mode] as const))

for (const [name, mode] of BOTH) {
  test(`${name}, ${mode}: everything written in it can be read`, () => {
    const { ink, style } = THEMES[name](mode)
    const bubble = style.UserMessage as { color: string; backgroundColor: string }

    for (const paper of [GROUND[mode], ink.fill]) {
      for (const key of ['text', 'dim', 'faint', 'main', 'agent', 'gate', 'cleared', 'arch', 'amber', 'warn'] as const) {
        expect([key, paper, contrast(ink[key], paper) >= 4.5]).toEqual([key, paper, true])
      }
    }

    expect(contrast(bubble.color, bubble.backgroundColor) >= 4.5).toBe(true)

    // Red means failed, and nothing else is red.
    const [r = 0, g = 0, b = 0] = [1, 3, 5].map(i => Number.parseInt(ink.warn.slice(i, i + 2), 16))
    expect(r > 1.6 * g && r > 1.6 * b).toBe(true)
  })
}

// The chat's own rows. A person who picked a chat style in /skin keeps it, whatever the theme.
const CALL = { tool_use_id: 'c1', tool: 'Bash', input: { command: 'npm test' }, output: 'ok', isRunning: false, isErrored: false, isInterrupted: false }
const row = async ($: { ui: { render: (e: never) => Promise<unknown> } }, props: object = {}, surface = 'desktop') =>
  JSON.stringify(await $.ui.render({ plugin: 'hivemind', surface, component: 'ToolUse', requestId: 'c1', viewport: { columns: 100, rows: 30 }, props: { ...CALL, ...props } } as never))

test('a tool row wears the theme, and a failed one is red', async ($, on) => {
  on('ui.render', () => ({ type: 'Text', props: {}, children: ['stock'] }) as never)
  computer(on, new Map<string, unknown>([['theme', 'dragon']]))
  await $.session.start(start)
  const { mark, palette } = THEMES.dragon('dark').skin

  const done = await row($)
  expect(done).toContain(JSON.stringify(mark!.draw(mark!.hue, false)))
  expect(done).toContain('npm test')
  expect(await row($, { isRunning: true })).toContain(JSON.stringify(mark!.draw(mark!.hue, true)))

  const failed = await row($, { isErrored: true })
  expect(failed).toContain(JSON.stringify(mark!.draw(palette.err, false)))
  expect(failed).not.toContain(mark!.hue)
})

test('a chat style the person chose stays theirs in a theme', async ($, on) => {
  on('ui.render', () => ({ type: 'Text', props: {}, children: ['stock'] }) as never)
  const saved = new Map<string, unknown>([['theme', 'classic'], ['prefs', { skin: 'dracula' }]])
  computer(on, saved)
  await $.session.start(start)
  const before = await row($)
  await theme($, 'dragon')
  expect(await row($)).toBe(before)
})

test('a terminal keeps its rows in every theme', async ($, on) => {
  on('ui.render', () => ({ type: 'Text', props: {}, children: ['stock'] }) as never)
  computer(on, new Map<string, unknown>([['theme', 'classic']]))
  await $.session.start(start)
  const before = await row($, {}, 'terminal')
  await theme($, 'dragon')
  expect(await row($, {}, 'terminal')).toBe(before)
})

test('behind the chat and the sidebar every theme has the same plain colors as Classic', async ($, on) => {
  const { sets } = computer(on, new Map<string, unknown>([['theme', 'classic']]))
  await $.session.start(start)
  const painted = () => [last(sets)?.colors, last(sets)?.backdrop, last(sets)?.overrideColorScheme]
  const plain = painted()

  for (const name of THEME_NAMES) {
    await theme($, name)
    expect([name, painted(), last(sets)?.style === undefined]).toEqual([name, plain, false])
  }
})

test("every theme's chat colors can be read, on the window and on a code card", () => {
  for (const [name, mode] of BOTH) {
    const { skin, ink } = THEMES[name](mode)
    const { surface, zebra, border: _border, ...text } = skin.palette
    for (const [slot, color] of [...Object.entries(text), ['mark', skin.mark?.hue ?? text.fg]] as [string, string][]) {
      for (const behind of [GROUND[mode], ink.fill, surface, zebra]) expect([name, mode, slot, behind, contrast(color, behind) >= 4.5]).toEqual([name, mode, slot, behind, true])
    }
  }
})

test('one failed call does not turn a whole stretch of the pulse red: the red grows with the share that failed', () => {
  const paths = (svg: string): string[] => svg.match(/<path d="M[^>]*>/g) ?? []
  for (const [name, mode] of BOTH) {
    const drawn = (errors: number) => THEMES[name](mode).art.pulse(100, [{ level: 8, glyph: '█', calls: 100, errors }])
    // What is there without a bar too, such as lamps that are out, is no part of it.
    const ground = paths(THEMES[name](mode).art.pulse(100, [{ level: 0, glyph: '', calls: 0, errors: 0 }]))
    const clean = paths(drawn(0)).filter(path => !ground.includes(path))
    expect(clean.length > 0).toBe(true)
    for (const errors of [1, 50, 99]) expect(clean.every(path => paths(drawn(errors)).includes(path))).toBe(true)
    expect(clean.some(path => paths(drawn(100)).includes(path))).toBe(false)
    expect(new Set([0, 1, 50, 99, 100].map(drawn)).size).toBe(5)
  }
})
