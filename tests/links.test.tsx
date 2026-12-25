import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'

import { DEFAULT_PREFS } from '../parts/skins/hooks/command'
import { hyperlinksFrom, safeHref, touchOf } from '../parts/skins/hooks/links'

// Links and touched files: which URLs become a `Link`, which terminals draw them, and how a path
// in a reply finds the file this turn changed. A URL that is not safe stays plain text.
const DESKTOP = { plugin: 'hivemind', viewport: { columns: 100, rows: 30 }, surface: 'desktop' }
const TERMINAL = { ...DESKTOP, surface: 'terminal' }
const start = { surface: 'desktop', isInteractive: true, cwd: '/work' } as const
const HTTPS = 'See https://example.com/a for more.'
const HTTP = 'See http://example.com/a for more.'
// On the desktop plain prose is left to Claude Code: a task list is a block the skin draws itself.
const DESKTOP_HTTPS = `- [ ] ${HTTPS}`
const DESKTOP_HTTP = `- [ ] ${HTTP}`

function computer(on: On, env: Record<string, string | undefined> = {}) {
  const clock = mock.clock(on, { now: 10_000 })
  const store = new Map<string, unknown>([['prefs', { ...DEFAULT_PREFS }]])
  on('session.cwd', () => ({ value: '/work' }))
  on('session.start', () => ({ cwd: '/work' }))
  on('env.get', (_$, e) => ({ value: env[e.name] }) as never)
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
  on('process.run', () => ({ value: { exitCode: 0, stdout: 'Dark\n', stderr: '' } }) as never)
  on('theme.set', () => ({ value: { isDrawn: true, requestId: 'theme' } }) as never)
  on('ui.render', () => ({ type: 'Text', props: {}, children: ['stock row'] }))

  return { clock }
}

async function started($: Engine, on: On, env?: Record<string, string | undefined>) {
  const { clock } = computer(on, env)
  const session = $.session.start(start)
  await clock.advance(1000)
  await session
}

// Every node of the drawn tree, at any depth.
type Node = { type?: string; props?: Record<string, unknown> }
function nodesOf(value: unknown, out: Node[] = []): Node[] {
  if (Array.isArray(value)) {
    for (const item of value) {
      nodesOf(item, out)
    }
  } else if (value !== null && typeof value === 'object') {
    const node = value as Node & Record<string, unknown>

    if (node.type !== undefined) {
      out.push(node)
    }

    for (const child of Object.values(node)) {
      nodesOf(child, out)
    }
  }

  return out
}

async function reply($: Engine, surface: typeof DESKTOP | typeof TERMINAL, text: string) {
  const tree = await $.ui.render({ ...surface, component: 'AssistantMessage', requestId: 'm1', props: { text, isStreaming: false } } as never)

  return { text: JSON.stringify(tree), links: nodesOf(tree).filter(node => node.type === 'Link') }
}

test('safeHref keeps the https and localhost addresses it should keep, in the form the engine takes', () => {
  const kept: Array<[string, string]> = [
    ['https://example.com/a', 'https://example.com/a'],
    ['HTTPS://EXAMPLE.com', 'https://example.com/'],
    ['http://localhost:3000/x', 'http://localhost:3000/x'],
    ['http://127.0.0.1:8080/', 'http://127.0.0.1:8080/'],
    ['https://example.com/a b', 'https://example.com/a%20b'],
    [`https://example.com/${'a'.repeat(2028)}`, `https://example.com/${'a'.repeat(2028)}`],
  ]

  for (const [input, href] of kept) {
    expect(safeHref(input)).toBe(href)
  }
})

test('safeHref turns away every address the engine must not link', () => {
  const refused = [
    'http://example.com',
    'http://localhost.evil.com',
    'javascript:alert(1)',
    'data:text/html,x',
    'file:///etc/passwd',
    'ftp://example.com/a',
    'https://user@evil.com',
    'https://example.com/?q=a@b',
    'not a url',
    '',
    `https://example.com/${'a'.repeat(2029)}`,
  ]

  for (const input of refused) {
    expect(safeHref(input)).toBeNull()
  }
})

test('hyperlinksFrom says yes for the terminals that draw OSC 8 links', () => {
  const yes = [
    { FORCE_HYPERLINK: '1', CI: '1' },
    { WT_SESSION: 'x' },
    { KONSOLE_VERSION: '1' },
    { VTE_VERSION: '5000' },
    { TERM_PROGRAM: 'iTerm.app' },
    { TERM_PROGRAM: 'Apple_Terminal', TERM_PROGRAM_VERSION: '455.1' },
    { TERM: 'xterm-kitty' },
    { FORCE_HYPERLINK: '', TERM_PROGRAM: 'iTerm.app' },
  ]

  for (const env of yes) {
    expect(hyperlinksFrom(env)).toBe(true)
  }
})

test('hyperlinksFrom says no where links are off or not drawn', () => {
  const no = [
    {},
    { FORCE_HYPERLINK: '0', TERM_PROGRAM: 'iTerm.app' },
    { CI: '1', TERM_PROGRAM: 'iTerm.app' },
    { TMUX: 'x', TERM_PROGRAM: 'iTerm.app' },
    { VTE_VERSION: '4999' },
    { TERM_PROGRAM: 'Apple_Terminal', TERM_PROGRAM_VERSION: '454' },
    { TERM: 'xterm-256color' },
  ]

  for (const env of no) {
    expect(hyperlinksFrom(env)).toBe(false)
  }
})

test('touchOf finds the file a path names, however the path is written, and keeps its line number out', () => {
  const touched = { '/work/src/a.ts': 'edited', '/work/new.md': 'created' } as const
  const same = ['src/a.ts', './src/a.ts', '/work/src/a.ts', 'src/a.ts:12', 'src/a.ts:12:3']

  for (const path of same) {
    expect(touchOf(touched, path, '/work')).toBe('edited')
  }

  expect(touchOf(touched, 'new.md', '/work')).toBe('created')
  expect(touchOf(touched, 'a.ts', '/work')).toBeUndefined()
  expect(touchOf(touched, '', '/work')).toBeUndefined()
  expect(touchOf(touched, 'src/b.ts', '/work')).toBeUndefined()
})

test('on the desktop an https address in a reply is drawn as a link to that address', async ($, on) => {
  await started($, on)
  const drawn = await reply($, DESKTOP, DESKTOP_HTTPS)

  expect(drawn.links.some(node => node.props?.href === 'https://example.com/a')).toBe(true)
})

test('on the desktop an http address to a remote host is text, not a link', async ($, on) => {
  await started($, on)
  const drawn = await reply($, DESKTOP, DESKTOP_HTTP)

  expect(drawn.links).toHaveLength(0)
  expect(drawn.text.includes('http://example.com/a')).toBe(true)
})

test('in a terminal with FORCE_HYPERLINK set to 1 an https address is a link', async ($, on) => {
  await started($, on, { FORCE_HYPERLINK: '1' })
  const drawn = await reply($, TERMINAL, HTTPS)

  expect(drawn.links.some(node => node.props?.href === 'https://example.com/a')).toBe(true)
})

test('in a terminal with FORCE_HYPERLINK set to 0 the same address is text, not a link', async ($, on) => {
  await started($, on, { FORCE_HYPERLINK: '0' })
  const drawn = await reply($, TERMINAL, HTTPS)

  expect(drawn.links).toHaveLength(0)
  expect(drawn.text.includes('https://example.com/a')).toBe(true)
})
