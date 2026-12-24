import type { EngineInterface, On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'

import { changeSaved } from '../parts/progress/saved'
import { levelOf } from '../parts/progress/score'

// Points for real work: a passed test run is saved, a failed or refused one is not, and a broken store leaves the call alone.
const PASSED = { result: { stdout: '12 passed, 0 failed', stderr: '' } }
const FAILED = { result: { stdout: '2 failed, 9 passed', stderr: '' } }

// A save that other sessions can change: the value is kept with its version, and a write with an old version is refused.
function store(on: On, seed: Record<string, unknown> = {}) {
  const saved = new Map<string, { value: unknown; version: number }>(
    Object.entries(seed).map(([key, value]) => [key, { value, version: 1 }]),
  )
  on('store.get', (_$, e) => {
    const held = saved.get(e.key)

    return (e.isVersioned === true ? { value: held?.value, version: held?.version ?? 0 } : { value: held?.value }) as never
  })
  on('store.set', (_$, e) => {
    const held = saved.get(e.key)
    const isSet = e.ifVersion === undefined || e.ifVersion === (held?.version ?? 0)

    if (isSet) {
      saved.set(e.key, { value: e.value, version: (held?.version ?? 0) + 1 })
    }

    return { value: { isSet, version: held?.version ?? 0 } } as never
  })

  return saved
}

function host(on: On, saved: Map<string, { value: unknown; version: number }>) {
  mock.clock(on, { now: 10_000 })
  on('ui.log', () => ({ value: undefined }) as never)

  return saved
}

// The saved points, as the tests read them.
const scoreOf = (saved: Map<string, { value: unknown }>) => saved.get('score')?.value as { xp: number; tests: number } | undefined

test('changeSaved reads again and retries when the version moved, and gives up after 3', async () => {
  const saved = new Map<string, { value: unknown; version: number }>([['score', { value: 7, version: 2 }]])
  let writes = 0
  const $ = {
    store: {
      get: async () => saved.get('score'),
      set: async (_key: string, value: unknown, options: { ifVersion: number }) => {
        writes += 1
        // Another session saves first, once: the write with the old version is refused.
        if (writes === 1) {
          saved.set('score', { value: 50, version: 3 })
          return { isSet: false }
        }

        const held = saved.get('score')!
        const isSet = options.ifVersion === held.version
        if (isSet) saved.set('score', { value, version: held.version + 1 })
        return { isSet }
      },
    },
  } as unknown as EngineInterface

  expect(await changeSaved($, 'score', stored => stored as number, value => value + 1)).toBe(51)
  expect(saved.get('score')?.value).toBe(51)
  expect(writes).toBe(2)

  const refused = { store: { get: async () => ({ value: 1, version: 1 }), set: async () => ({ isSet: false }) } } as unknown as EngineInterface
  await expect(changeSaved(refused, 'score', stored => stored as number, value => value + 1)).rejects.toThrow('could not save score')
})

test('a passed test run adds 10 points, and the points are saved', async ($, on) => {
  const saved = host(on, store(on))
  on('tool.call', () => PASSED as never)
  await $.tool.call({ tool: 'Bash', command: 'npm test' } as never)

  expect(scoreOf(saved)).toEqual({ xp: 10, tests: 1, commits: 0, merges: 0 })
})

test('a failed test run adds no points', async ($, on) => {
  const saved = host(on, store(on))
  on('tool.call', () => FAILED as never)
  await $.tool.call({ tool: 'Bash', command: 'npm test' } as never)

  expect(scoreOf(saved)).toBeUndefined()
})

test('a refused call adds no points', async ($, on) => {
  const saved = host(on, store(on))
  on('tool.call', () => ({ deny: 'no' }) as never)
  await $.tool.call({ tool: 'Bash', command: 'npm test' } as never)

  expect(scoreOf(saved)).toBeUndefined()
})

test('a store that throws leaves the tool result unchanged', async ($, on) => {
  host(on, new Map())
  on('store.get', () => {
    throw new Error('disk full')
  })
  on('store.set', () => {
    throw new Error('disk full')
  })
  on('tool.call', () => PASSED as never)

  expect(await $.tool.call({ tool: 'Bash', command: 'npm test' } as never)).toEqual(PASSED as never)
})

test('a level up raises a toast, with the medal once level 4 is reached', async ($, on) => {
  const toasts: string[] = []
  const saved = host(on, store(on, { score: { xp: 90, tests: 9, commits: 0, merges: 0 } }))
  on('ui.toast', (_$, e) => {
    toasts.push(String((e as { text?: string }).text ?? ''))
    return { value: undefined } as never
  })
  on('tool.call', () => PASSED as never)
  await $.tool.call({ tool: 'Bash', command: 'npm test' } as never)

  expect(scoreOf(saved)?.xp).toBe(100)
  expect(toasts.some(text => text.includes('Level 2') && text.includes('scarf'))).toBe(true)
})

test('with the pet off, a level up toast is only the level, with no medal or scarf to name', { options: { pet: false } }, async ($, on) => {
  const toasts: string[] = []
  host(on, store(on, { score: { xp: 90, tests: 9, commits: 0, merges: 0 } }))
  on('ui.toast', (_$, e) => {
    toasts.push(String((e as { text?: string }).text ?? ''))
    return { value: undefined } as never
  })
  on('tool.call', () => PASSED as never)
  await $.tool.call({ tool: 'Bash', command: 'npm test' } as never)

  expect(toasts).toEqual(['Level 2'])
})

test('levelOf: 0 points is level 1, 100 starts level 2, 300 starts level 3', () => {
  expect(levelOf(0)).toEqual({ level: 1, into: 0, needs: 100 })
  expect(levelOf(99)).toEqual({ level: 1, into: 99, needs: 100 })
  expect(levelOf(100)).toEqual({ level: 2, into: 0, needs: 200 })
  expect(levelOf(299)).toEqual({ level: 2, into: 199, needs: 200 })
  expect(levelOf(300)).toEqual({ level: 3, into: 0, needs: 300 })
})
