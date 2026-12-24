import { expect, test } from 'claude-code/testing'

import { diffstat } from '../parts/skins/hooks/format'
import { hunksOf } from '../parts/skins/hooks/svg-diff'

test('a new file counts its lines; a last newline ends the last line, it is no line of its own', () => {
  const created = { filePath: '/a/new.ts', type: 'create', content: 'one\ntwo\n', structuredPatch: [] }

  expect(diffstat(created)).toEqual({ added: 2, removed: 0 })
  expect(diffstat({ ...created, content: 'one\ntwo' })).toEqual({ added: 2, removed: 0 })
  expect(hunksOf(created)?.hunks.flatMap(hunk => hunk.lines)).toEqual(['+one', '+two'])
})
