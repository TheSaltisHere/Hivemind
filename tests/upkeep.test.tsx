import { isAwake } from '../parts/pet/hooks/pet'
import { WHITE } from '../parts/pet/hooks/sprite'
import { amid, conflictAfter, isMergeCall, winOf, workOf } from '../parts/pet/hooks/work'
import { expect, test } from 'claude-code/testing'

const bash = (command: string) => workOf('Bash', { command })
const out = (text: string) => ({ result: { stdout: text, stderr: '' } })

// Upkeep: linting and formatting tidy the code, deleting removes files.
const TIDYING = [
  'npx prettier --write .', 'eslint --fix src', 'ruff check --fix .', 'black .', 'cargo fmt', 'cargo clippy',
  'gofmt -w .', 'swiftlint', 'shellcheck a.sh', 'npm run lint', 'npm run format', 'hadolint Dockerfile',
  'pre-commit run --all-files',
]
const DELETING = [
  'rm -rf dist', 'rmdir old', 'unlink a.txt', 'shred -u secret', 'trash old.zip', 'git rm a.py', 'git clean -fdx',
  'cargo clean', 'npm run clean',
]

test('linters and formatters tidy, and removing files deletes', () => {
  for (const command of TIDYING) expect([command, bash(command)]).toEqual([command, 'tidying'])
  for (const command of DELETING) expect([command, bash(command)]).toEqual([command, 'deleting'])
  expect(bash('mypy .')).toBe('running')
  expect(bash('rm -rf dist && npm run build')).toBe('building')
})

test('a type checker runs and is not tidying, and trash is a deleting tool by name', () => {
  expect(bash('mypy .')).toBe('running')
  expect(bash('pyright')).toBe('running')
  expect(workOf('mcp__files__delete_file', {})).toBe('deleting')
  expect(workOf('mcp__files__trash_item', {})).toBe('deleting')
})

test('a merge conflict is open from the clash, through the next turn, and closes once it is settled', () => {
  const CLASH = out('Auto-merging a.py\nCONFLICT (content): Merge conflict in a.py\nAutomatic merge failed; fix conflicts and then commit.')
  // The clash opens it for two main turns.
  expect(conflictAfter('git merge feature', { ...CLASH, isError: true }, 0)).toBe(2)
  expect(conflictAfter('git pull', out('Already up to date.'), 0)).toBe(0)
  // A status that still lists unmerged paths keeps it open.
  expect(conflictAfter('git status', out('Unmerged paths:\n  both modified:   a.py'), 2)).toBe(2)
  // A status with nothing unmerged settles it.
  expect(conflictAfter('git status', out('On branch main\nAll conflicts fixed but you are still merging.'), 2)).toBe(0)
  // A commit that goes through ends the merge; one with nothing to commit does not.
  expect(conflictAfter('git commit -m "fix merge"', out('[main 3f2a1b] fix merge'), 2)).toBe(0)
  expect(conflictAfter('git commit -m x', out('nothing to commit, working tree clean'), 2)).toBe(2)
  expect(conflictAfter('git rebase --continue', out(''), 2)).toBe(0)
  expect(conflictAfter('git merge --abort', out(''), 2)).toBe(0)
  // Any other command keeps it, and a failed one too; a refused call changes nothing.
  expect(conflictAfter('ls', out('a.py'), 2)).toBe(2)
  expect(conflictAfter('ls', out('a.py'), 0)).toBe(0)
  expect(conflictAfter('ls', { isError: true, result: 'boom' }, 2)).toBe(2)
  expect(conflictAfter('git commit -m x', { deny: 'no' }, 2)).toBe(2)
})

test('with a conflict open, going through the code is untangling it', () => {
  expect(amid('reading', 2)).toBe('untangling')
  expect(amid('typing', 1)).toBe('untangling')
  expect(amid('testing', 2)).toBe('testing')
  expect(amid('reading', 0)).toBe('reading')
})

test('a merged pull request is the win, unless it is only queued or was not merged', () => {
  expect(winOf('gh pr merge 5 --merge', { result: '' })).toBe('merged')
  expect(winOf('gh pr merge 5 --auto --merge', { result: '' })).toBe(undefined)
  expect(winOf('gh pr merge 5 --merge', { result: 'Pull request is not mergeable' })).toBe(undefined)
  expect(winOf('git push && gh pr merge 5 --merge', { result: '' })).toBe('merged')
})

test('a merge made by a GitHub or GitLab tool is a merge too', () => {
  expect(isMergeCall('mcp__github__merge_pull_request', { result: 'ok' })).toBe(true)
  expect(isMergeCall('mcp__gitlab__merge_merge_request', {})).toBe(true)
  expect(isMergeCall('mcp__github__merge_pull_request', { isError: true })).toBe(false)
  expect(isMergeCall('mcp__github__create_pull_request', {})).toBe(false)
})

const SITE = { maxColumns: 10, floatRows: 10, floatColumns: 80, view: {} }
const beside = (isWorking: boolean) =>
  ({ plugin: 'hivemind', surface: 'desktop', component: 'BesidePrompt', props: { ...SITE, isWorking } }) as never
type Ui = { findAll: (query: object) => Promise<unknown[]>; advance: (ms: number) => Promise<void>; unmount: () => Promise<void> }
const drawn = async (ui: Ui) => JSON.stringify(await ui.findAll({ type: 'Box', in: 'pet' }))

type Drawn = { props: { width: number; height: number; backgroundColor: string } }
const boxes = async (ui: Ui) => ((await ui.findAll({ type: 'Box', in: 'pet' })) as Drawn[]).map(({ props }) => props)
// The sign's white bar, and the pile's sheets or the box they become: each by its size and color.
const near = (a: number, b: number) => Math.abs(a - b) < 1e-6
const isSign = (all: Drawn['props'][]) => all.some(box => box.backgroundColor === WHITE && near(box.width, 2.25) && near(box.height, 0.26))
const isPile = (all: Drawn['props'][]) => all.filter(box => box.backgroundColor === WHITE && near(box.width, 4.5)).length >= 4

test('a refused call shows the refused scene, and a call that ran does not', async ($, on) => {
  on('clock.now', () => ({ value: 1 }) as never)
  on('ui.log', () => ({ value: undefined }) as never)
  let answer: object = { result: 'ok' }
  on('tool.call', () => answer as never)
  const ui = (await $.ui.mount(beside(true))) as unknown as Ui
  await $.tool.call({ tool: 'Bash', command: 'rm -rf dist' } as never)
  await ui.advance(500)
  expect(isSign(await boxes(ui))).toBe(false)

  answer = { deny: 'not now' }
  await $.tool.call({ tool: 'Bash', command: 'rm -rf dist' } as never)
  await ui.advance(500)
  expect(isSign(await boxes(ui))).toBe(true)
  await ui.advance(4000)
  expect(isSign(await boxes(ui))).toBe(false)
  await ui.unmount()
})

const chat = [{ role: 'user', text: 'hi', toolUses: [] }]

test('a compaction shows packing while it runs, outside a turn too, and stops when it is over', async ($, on) => {
  on('clock.now', () => ({ value: 1 }) as never)
  on('ui.log', () => ({ value: undefined }) as never)
  let finish: () => void = () => undefined
  let begin: () => void = () => undefined
  const begun = new Promise<void>(done => {
    begin = done
  })
  on('session.compact', (async () => {
    begin()
    await new Promise<void>(done => {
      finish = done
    })

    return { messages: chat }
  }) as never)
  const ui = (await $.ui.mount(beside(false))) as unknown as Ui
  await ui.advance(4000) // it waves first
  const compacting = $.session.compact({ messages: chat, trigger: 'manual' } as never)
  await begun
  await ui.advance(1000)
  expect(isPile(await boxes(ui))).toBe(true)

  finish()
  await compacting
  await ui.advance(3000)
  expect(isPile(await boxes(ui))).toBe(false)
  await ui.unmount()
})

test('a compaction ahead of time shows nothing', async ($, on) => {
  on('clock.now', () => ({ value: 1 }) as never)
  on('ui.log', () => ({ value: undefined }) as never)
  let finish: () => void = () => undefined
  let begin: () => void = () => undefined
  const begun = new Promise<void>(done => {
    begin = done
  })
  on('session.compact', (async () => {
    begin()
    await new Promise<void>(done => {
      finish = done
    })

    return { messages: chat }
  }) as never)
  const ui = (await $.ui.mount(beside(false))) as unknown as Ui
  await ui.advance(4000) // it waves first
  const compacting = $.session.compact({ messages: chat, trigger: 'precompute' } as never)
  await begun
  await ui.advance(1000)
  expect(isPile(await boxes(ui))).toBe(false)
  finish()
  await compacting
  await ui.unmount()
})

test('a conflict stays open until git truly says it is settled', () => {
  const piped = (text: string) => ({ result: { stdout: text, stderr: '' } })
  expect(conflictAfter('git commit -m x 2>&1 | tail -5', piped('error: Committing is not possible because you have unmerged files.'), 2)).toBe(2)
  expect(conflictAfter('git rebase --continue 2>&1 | tail', piped('a: needs merge\nYou must edit all merge conflicts'), 2)).toBe(2)
  expect(conflictAfter('git status | head -3', piped('interactive rebase in progress; onto 1a2b3c'), 2)).toBe(2)
  expect(conflictAfter('git status -sb | head -1', piped('## main'), 2)).toBe(2)
  expect(conflictAfter('git status', piped('On branch main\nnothing to commit, working tree clean'), 2)).toBe(0)
  expect(conflictAfter('git status -s', piped('M  a.ts'), 2)).toBe(0)
})

test('in a line of several, the last merge or the last giving up counts', () => {
  const clash = { result: { stdout: 'CONFLICT (content): Merge conflict in a.ts', stderr: '' } }
  expect(conflictAfter('git merge --abort; git merge y', clash, 2)).toBe(2)
  expect(conflictAfter('git reset --hard main && git cherry-pick abc', clash, 0)).toBe(2)
  expect(conflictAfter('git merge y || git merge --abort', clash, 0)).toBe(0)
  expect(conflictAfter('git merge-tree --write-tree a b', clash, 0)).toBe(0)
})

test('a merge that did not happen is no merge, and leaves the push its rocket', () => {
  expect(winOf('git push; gh pr merge 5 || true', out('Pull request #5 is not mergeable'))).toBe('rocket')
  expect(winOf('gh pr merge 5 --squash', out('Pull request #5 will be added to the merge queue for main when ready'))).toBe(undefined)
})

test('looking at what was deleted deletes nothing', () => {
  for (const tool of ['mcp__x__list_deleted_items', 'mcp__x__list_trash', 'mcp__x__get_delete_status']) expect([tool, workOf(tool, {})]).toEqual([tool, 'reading'])
  expect(workOf('mcp__x__delete_file', {})).toBe('deleting')
})

test('a compaction goes on, and ends, while you are in another window', () => {
  const doing = (isOver: boolean) => ({ isWorking: false, helpers: [], doing: { count: 1, work: 'packing', isOver } }) as unknown as Parameters<typeof isAwake>[0]
  const shown = (pose: string) => ({ pose, crew: { mates: [], more: 0 } }) as unknown as Parameters<typeof isAwake>[1]
  expect(isAwake(doing(false), shown('idle'), false, false)).toBe(true)
  expect(isAwake(doing(true), shown('packing'), false, false)).toBe(true)
  expect(isAwake(doing(true), shown('idle'), false, false)).toBe(false)
})
