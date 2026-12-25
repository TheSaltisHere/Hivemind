import { atom, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import { commandOf, isMergeCall, winOf } from '../pet/hooks/work'
import type { Win } from '../../types'
import { isOff } from '../switch/state'
import { changeSaved } from './saved'
import { EXTRAS, NO_SCORE, levelOf, scored, scoreFrom } from './score'

const score = atom({ plugin: 'hivemind', key: 'score' } as const, NO_SCORE)

/** The text of a level-up toast: what the pet earns at that level, if anything. */
const levelUp = (level: number, isPetOn: boolean): string => {
  const extra = isPetOn ? EXTRAS.find(found => found.level === level) : undefined

  return extra === undefined ? `Level ${level}` : `Level ${level}: the pet earned a ${extra.name}`
}

/** Reads the saved points into the atom. Never throws: points that cannot be read start again from zero. */
async function loadScore($: EngineInterface): Promise<void> {
  try {
    const stored = await $.store.get('score')
    await update($, score, () => scoreFrom(stored))
  } catch {
    // Points that cannot be read start again from zero: the session goes on.
  }
}

export const register: Register = (on, options) => {
  const isPetOn = options.pet !== false

  on('session.start', { cwd: /./ }, async ($, e, next) => {
    await loadScore($)

    return next(e)
  })

  // /clear, /resume and /branch empty the state and skip session.start: the saved points are read again there, and on each turn.
  on('classic.SessionStart', { source: /^(?:clear|resume|fork)$/ }, async ($, e, next) => {
    await loadScore($)

    return next(e)
  })

  on('turn.start', { turnId: /./ }, async ($, e, next) => {
    // A subagent's turn is not the main turn's, and its points are the main session's.
    if (e.agentId === undefined) await loadScore($)

    return next(e)
  })

  on('tool.call', { tool: /./ }, async ($, e, next) => {
    const ran = await next(e)

    try {
      const command = commandOf(e.tool, e)
      const win: Win | undefined =
        ran.deny !== undefined ? undefined : command !== '' ? winOf(command, ran) : isMergeCall(e.tool, ran) ? 'merged' : undefined

      if (win !== undefined) {
        const after = await changeSaved($, 'score', scoreFrom, s => scored(s, win))
        const before = after.xp - scored(NO_SCORE, win).xp
        await update($, score, () => after)

        const level = levelOf(after.xp).level

        // Off, the points still count; only the toast is left out.
        if (levelOf(before).level < level && !(await isOff($))) {
          $.ui.toast(levelUp(level, isPetOn))
        }
      }
    } catch {
      // Points are a bonus: whatever fails here, the tool's own result goes back unchanged.
    }

    return ran
  })
}
