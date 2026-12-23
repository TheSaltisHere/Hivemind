import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Doing, Helper, PetProps, Won, Work } from '../../../types'
import { STAGE_ROWS } from './moves'
import { COLUMNS } from './sprite'
import { commandOf, draftOf, isBrokenAfter, winOf, workOf } from './work'

const ended = atom({ plugin: 'hivemind', key: 'ended' } as const, { count: 0, isGood: true })
const doing = atom({ plugin: 'hivemind', key: 'doing' } as const, { count: 0, work: 'thinking', isOver: true } as Doing)
const won = atom({ plugin: 'hivemind', key: 'won' } as const, { count: 0, win: 'trophy' } as Won)
// Each running agent's little one: the work it does now, and how it ended once it is over.
export const crew = atom({ plugin: 'hivemind', key: 'crew' } as const, [] as Helper[])

// How much of a call's arguments the pet looks at while Claude writes them, and how often.
const LOOK_UP_TO = 4000
const LOOK_EVERY = 80
const MANY_FAILURES = 2 // test runs in a row; the one that then passes is worth a goal
const WIDEST = 130 // columns of the message box the pet uses

/** No call runs any more, whatever was heard of the last one: a question's sign must not stay up. */
async function settle($: EngineInterface): Promise<void> {
  await update($, doing, last => (last.isOver ? last : { ...last, isOver: true })).catch(() => undefined)
}

/** Changes the crew only when the change alters it: an unchanged crew is not written again. Nothing here may throw. */
async function alter($: EngineInterface, edit: (list: Helper[]) => Helper[]): Promise<void> {
  const before = await read($, crew).catch(() => undefined)

  if (before === undefined || JSON.stringify(edit(before)) === JSON.stringify(before)) {
    return
  }

  await update($, crew, list => edit(list)).catch(() => undefined)
}

// A call of the agent begins: its kind is the newest work, one more call is counted, and it is not over.
const callBegins = (id: string, work: Work) => (list: Helper[]): Helper[] =>
  list.some(helper => helper.id === id)
    ? list.map(helper => (helper.id === id && helper.end === undefined ? { ...helper, work, count: (helper.count ?? 0) + 1, isOver: false } : helper))
    : [...list, { id, work, count: 1, isOver: false }]

// A call of the agent is over; its kind stays until the pet has shown it.
const callEnds = (id: string) => (list: Helper[]): Helper[] =>
  list.map(helper => (helper.id === id && helper.end === undefined ? { ...helper, isOver: true } : helper))

// The agents that have ended stay, so the pet can play their end: the last eight of them; the older ones go.
const withLastEnded = (list: Helper[]): Helper[] => {
  const kept = new Set(list.filter(helper => helper.end !== undefined).slice(-8))

  return list.filter(helper => helper.end === undefined || kept.has(helper))
}

const windowMode = atom({ plugin: 'hivemind', key: 'windowMode' } as const, null)

/** An agent that waits, for an approval or for one of its own, is still at work. */
const isAtWork = ({ status }: { status: string }) => ['running', 'waiting', 'pending'].includes(status)

export const register: Register = on => {
  let isBroken = false // the last run failed, and nothing has passed since
  let failures = 0 // test runs failed since the last that passed
  let calls = 0
  let shown = 0 // the call it acts out now
  const running = new Map<number, Doing['work']>() // several can run at a time; it acts out the newest
  const agentCalls = new Map<string, Map<number, Work>>() // each agent's calls still running, by number, with their kind

  // The pet only watches: every call goes on exactly as it came.
  on('tool.call', { tool: /$/ }, async ($, e, next) => {
    if (e.agentId !== undefined) {
      const { agentId } = e
      const open = agentCalls.get(agentId) ?? new Map<number, Work>()
      agentCalls.set(agentId, open)
      calls += 1 // one counter for every call: the main session's keys stay unique too
      const mine = calls
      const work = workOf(e.tool, e)
      open.set(mine, work)
      await alter($, callBegins(agentId, work))

      try {
        return await next(e)
      } finally {
        // Back to the agent's newest call that still runs, or over when none does.
        const wasNewest = [...open.keys()].at(-1) === mine
        open.delete(mine)
        const other = [...open.values()].at(-1)

        if (other === undefined) {
          // A call of an earlier run says nothing of this one: only the run that owns the calls ends them.
          if (agentCalls.get(agentId) === open) {
            agentCalls.delete(agentId)
            await alter($, callEnds(agentId))
          }
        } else if (wasNewest && agentCalls.get(agentId) === open) {
          await alter($, callBegins(agentId, other))
        }
      }
    }

    const command = commandOf(e.tool, e)
    const work = workOf(e.tool, e, isBroken)
    calls += 1
    const mine = calls
    running.set(mine, work)
    shown = mine
    await update($, doing, last => ({ count: last.count + 1, work, isOver: false })).catch(() => undefined)

    try {
      const ran = await next(e)
      const win = command === '' ? undefined : winOf(command, ran)

      if (command !== '') {
        isBroken = isBrokenAfter(work, ran, isBroken)
        failures += work === 'testing' && isBrokenAfter(work, ran, false) ? 1 : 0
      }

      if (win !== undefined) {
        const isComeback = win === 'trophy' && failures >= MANY_FAILURES
        failures = win === 'trophy' ? 0 : failures
        await update($, won, last => ({ count: last.count + 1, win, isComeback })).catch(() => undefined)
      }

      return ran
    } finally {
      running.delete(mine)

      if (shown === mine) {
        // Back to what still runs beside it, if anything does.
        const [newest, other] = [...running].at(-1) ?? [0, undefined]
        shown = newest
        await update($, doing, last =>
          other === undefined ? { ...last, isOver: true } : { count: last.count + 1, work: other, isOver: false },
        ).catch(() => undefined)
      }
    }
  })

  // Most of the time goes into writing the next step, so the pet acts it out from there on. Every piece goes on as it came.
  on('turn.step', { turnId: /$/ }, async function* ($, e, next) {
    if (e.agentId !== undefined) {
      return yield* next(e)
    }

    const stream = next(e)
    let tool = ''
    let json = ''
    let looked = 0
    let draft: { count: number; work: string } | undefined

    try {
      for await (const chunk of stream) {
        if (chunk.kind === 'tool') {
          tool = chunk.name
          json = ''
          looked = -LOOK_EVERY
        } else if (chunk.kind === 'input' && json.length < LOOK_UP_TO) {
          json += chunk.json
        }

        if ((chunk.kind === 'tool' || chunk.kind === 'input') && looked < LOOK_UP_TO && json.length - looked >= LOOK_EVERY) {
          looked = json.length
          const work = draftOf(tool, json, isBroken)

          if (work !== undefined && work !== draft?.work) {
            draft = await update($, doing, last => ({ count: last.count + 1, work, isOver: false })).catch(() => draft)
          }
        }

        yield chunk
      }

      return await stream.result
    } finally {
      const mine = draft?.count

      if (mine !== undefined) {
        await update($, doing, last => (last.count === mine ? { ...last, isOver: true } : last)).catch(() => undefined)
      }
    }
  })

  on('turn.start', { turnId: /$/ }, async ($, e, next) => {
    const { agentId } = e

    if (agentId === undefined) {
      // A main turn starts clean: only the helpers that truly still work stay, and no call is left over from before.
      const working = await $.agent.list().then(all => all.filter(isAtWork).map(agent => agent.id)).catch((): string[] => [])
      await alter($, list => withLastEnded(list).filter(helper => helper.end !== undefined || working.includes(helper.id)))
      await settle($)
    } else {
      // The agent's entry is replaced in place if it is there, else it goes at the end; the ended ones stay, as above.
      await alter($, list => {
        const entry: Helper = { id: agentId, work: 'thinking', count: 0, isOver: true }

        return list.some(helper => helper.id === agentId)
          ? withLastEnded(list.map(helper => (helper.id === agentId ? entry : helper)))
          : withLastEnded([...list, entry])
      })
    }

    return next(e)
  })

  on('turn.complete', { turnId: /$/ }, async ($, e, next) => {
    const { agentId } = e

    if (agentId !== undefined) {
      const end: Helper['end'] = e.reason === 'answer' ? 'good' : 'bad'
      agentCalls.delete(agentId)
      // The entry stays, so that the pet can play the end, until the next agent or the next main turn.
      await alter($, list => list.map(helper => (helper.id === agentId && helper.end === undefined ? { ...helper, end } : helper)))
    } else {
      running.clear()
      shown = 0
      await settle($)

      // An agent that ended without a word leaves now; only if the agent list can be read.
      const working = await $.agent.list().then(all => all.filter(isAtWork).map(agent => agent.id)).catch(() => undefined)

      if (working !== undefined) {
        await alter($, list => list.filter(helper => helper.end !== undefined || working.includes(helper.id)))
      }

      // A stopped turn is no reason to cheer.
      if (e.reason !== 'aborted') {
        await update($, ended, last => ({ count: last.count + 1, isGood: e.reason === 'answer' })).catch(() => undefined)
      }
    }

    return next(e)
  })

  on('ui.render', { component: 'BesidePrompt' }, async ($, e, next) => {
    if (e.surface !== 'desktop') {
      return next(e)
    }

    const { Box, Client } = $.ui.resolve(e)
    // The message box lies between two gutters alike; the pet has its whole length, a little short of the far end.
    const { floatColumns, maxColumns } = e.props
    const columns = Math.max(COLUMNS, Math.min(WIDEST, Math.floor(floatColumns - 2 * maxColumns - 4)))
    const props: PetProps = {
      isWorking: e.props.isWorking,
      ended: await read($, ended),
      doing: await read($, doing),
      won: await read($, won),
      helpers: await read($, crew),
      columns,
      isLight: (await read($, windowMode)) === 'light',
    }

    // A cell of no width takes no room; the pet floats from it, standing on the message box.
    return (
      <Box width={0}>
        <Box position="absolute" anchor="above" right={1}>
          <Client key="pet" module="./pet.tsx" props={props} width={columns} height={STAGE_ROWS} />
        </Box>
      </Box>
    )
  })
}
