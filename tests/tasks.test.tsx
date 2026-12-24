import { expect, test } from 'claude-code/testing'

import { splitBlocks } from '../parts/skins/hooks/blocks'
import { blockRows } from '../parts/skins/hooks/prose'
import github from '../parts/skins/hooks/themes/github'

const look = {
  ui: { Box: 'Box', Text: 'Text', Link: 'Link', Markdown: 'Markdown' },
  skin: { palette: github.palette },
  prefs: { icons: 'unicode', code: 'plain' },
  surface: 'desktop',
  links: false,
} as never

const drawn = (text: string) => JSON.stringify(blockRows(look, splitBlocks(text, { prose: false })))

test('a task item reads as the reply does: no ticks, stars or link brackets', () => {
  const open = drawn('- [ ] run `npm test` and **check** [docs](https://x.dev)')

  expect(open).toContain('npm test')
  expect(open).toContain('check')
  expect(open).not.toMatch(/`|\*\*|\]\(/)
})

test('a done task item keeps its muted colour', () => {
  expect(drawn('- [x] **done**')).toContain(`"color":"${github.palette.muted}"`)
})

test('every run of a done item is muted, but its code keeps its colour', () => {
  const done = drawn('- [x] plain **bold** https://x.dev src/a.ts')

  expect(done).not.toContain(github.palette.fg)
  expect(done).not.toContain(github.palette.web)
  expect(done).not.toContain(github.palette.read)
  expect(drawn('- [x] run `npm test`')).toContain(`"color":"${github.palette.search}"`)
})

test('a task item over 2000 characters is one plain run, and draws at once', () => {
  const long = '1 '.repeat(25_000)
  const started = Date.now()
  const out = drawn(`- [ ] ${long}`)

  expect(Date.now() - started).toBeLessThan(300)
  expect(out).toContain('"children":["1 1 ')
})
