import { atom, update } from 'claude-code'
import type { Register } from 'claude-code'

import { commandOf, isMergeCall, winOf } from '../pet/hooks/work'
import type { Win } from '../../types'
import { changeSaved } from './saved'
import { EXTRAS, NO_SCORE, levelOf, scored, scoreFrom } from './score'

const score = atom({ plugin: 'hivemind', key: 'score' } as const, NO_SCORE)

/** The text of a level-up toast: what the pet earns at that level, if anything. */
const levelUp = (level: number, isPetOn: boolean): string => {
  const extra = isPetOn ? EXTRAS.find(found => found.level === level) : undefined

  return extra === undefined ? `Level ${level}` : `Level ${level}: the pet earned a ${extra.name}`
}

export const register: Register = (on, options) => {
  const isPetOn = options.pet !== false

  on('session.start', { cwd: /./ }, async ($, e, next) => {
    try {
      const stored = await $.store.get('score')
      await update($, score, () => scoreFrom(stored))
    } catch {
      // Points that cannot be read start again from zero: the session goes on.
    }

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

        if (levelOf(before).level < level) {
          $.ui.toast(levelUp(level, isPetOn))
        }
      }
    } catch {
      // Points are a bonus: whatever fails here, the tool's own result goes back unchanged.
    }

    return ran
  })
}
