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
