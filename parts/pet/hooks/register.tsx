import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import { limitOf } from '../../flightdeck/hooks/core'
import { isOff } from '../../switch/state'
import { changeSaved } from '../../progress/saved'
import type { Brought, Doing, Helper, LimitSign, PetProps, Stuck, Won, Work } from '../../../types'
import { NO_SCORE, levelOf } from '../../progress/score'
import { STAGE_ROWS } from './moves'
import { OUTFITS } from './outfits'
import { COLUMNS } from './pixels'
import { asking } from './portrait'
import { WARN_AT, dueLimit, isSameWindow, signLines, spentUntil } from './sign'
import type { DueLimit, Limit } from './sign'
import { actedOut, amid, backgroundWork, commandOf, conflictAfter, draftOf, isBrokenAfter, isMergeCall, winOf, workOf } from './work'

const ended = atom({ plugin: 'hivemind', key: 'ended' } as const, { count: 0, isGood: true })
const doing = atom({ plugin: 'hivemind', key: 'doing' } as const, { count: 0, work: 'thinking', isOver: true } as Doing)
const won = atom({ plugin: 'hivemind', key: 'won' } as const, { count: 0, win: 'trophy' } as Won)
const theme = atom({ plugin: 'hivemind', key: 'theme' } as const, null)
const stuck = atom({ plugin: 'hivemind', key: 'stuck' } as const, { count: 0, isOn: false } as Stuck)
// What the pet has brought out while it rests: the pet says so, and the drawing beside it shows it.
const broughtOut = atom({ plugin: 'hivemind', key: 'brought' } as const, null)
// Each running agent's little one: the work it does now, and how it ended once it is over.
export const crew = atom({ plugin: 'hivemind', key: 'crew' } as const, [] as Helper[])
// The usage limit sign: a count that moves with each new one, the count last shown in full, and the limit it is for.
const limitSign = atom({ plugin: 'hivemind', key: 'limitSign' } as const, { count: 0, shown: 0, limit: null } as LimitSign)
const score = atom({ plugin: 'hivemind', key: 'score' } as const, NO_SCORE)
// The reset of the usage limit that stopped the work, while it is used up: the pet sleeps until then.
const spent = atom({ plugin: 'hivemind', key: 'spentUntil' } as const, null)
// What still runs in the background after the reply has ended, as the work the pet acts out.
const background = atom({ plugin: 'hivemind', key: 'background' } as const, null)

// How much of a call's arguments the pet looks at while Claude writes them, and how often.
const LOOK_UP_TO = 4000
const LOOK_EVERY = 80
const MANY_FAILURES = 2 // test runs in a row; the one that then passes is worth a goal
const STUCK_AFTER = 3 // failed runs of one kind in a row
// The kinds of run the red flag counts: three failures of one of them in a row raise it.
const RUNS: ReadonlySet<Work> = new Set<Work>(['testing', 'building', 'training', 'evaluating'])
const WIDEST = 130 // columns of the message box the pet uses

/** No call runs any more, whatever was heard of the last one: a question's sign must not stay up. */
async function settle($: EngineInterface): Promise<void> {
  await update($, doing, last => (last.isOver ? last : { ...last, isOver: true })).catch(() => undefined)
}

/** Takes the red flag down: the count of stuck runs stays. */
async function lower($: EngineInterface): Promise<void> {
  await update($, stuck, last => (last.isOn ? { ...last, isOn: false } : last)).catch(() => undefined)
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

// The counters of one session's calls: the call it acts out, the calls still running, and each agent's calls by number.
type Track = {
  calls: number
  shown: number
  running: Map<number, Work>
  agentCalls: Map<string, Map<number, Work>>
}

// A call of an agent begins: its work shows on the agent's little one, and the call stays open until its end runs.
const beginAgent = async ($: EngineInterface, track: Track, agentId: string, work: Work): Promise<() => Promise<void>> => {
  const open = track.agentCalls.get(agentId) ?? new Map<number, Work>()
  track.agentCalls.set(agentId, open)
  track.calls += 1 // one counter for every call: the main session's keys stay unique too
  const mine = track.calls
  open.set(mine, work)
  await alter($, callBegins(agentId, work))

  return async () => {
    // Back to the agent's newest call that still runs, or over when none does.
    const wasNewest = [...open.keys()].at(-1) === mine
    open.delete(mine)
    const other = [...open.values()].at(-1)

    if (other === undefined) {
      // A call of an earlier run says nothing of this one: only the run that owns the calls ends them.
      if (track.agentCalls.get(agentId) === open) {
        track.agentCalls.delete(agentId)
        await alter($, callEnds(agentId))
      }
    } else if (wasNewest && track.agentCalls.get(agentId) === open) {
      await alter($, callBegins(agentId, other))
    }
  }
}

// A call of the main session begins: its work is the newest, and the pet acts it out.
const beginMain = async ($: EngineInterface, track: Track, work: Work): Promise<() => Promise<void>> => {
  track.calls += 1
  const mine = track.calls
  track.running.set(mine, work)
  track.shown = mine
  await update($, doing, last => ({ count: last.count + 1, work, isOver: false })).catch(() => undefined)

  return async () => {
    track.running.delete(mine)

    if (track.shown === mine) {
      // Back to what still runs beside it, if anything does.
      const [newest, other] = [...track.running].at(-1) ?? [0, undefined]
      track.shown = newest
      await update($, doing, last =>
        other === undefined ? { ...last, isOver: true } : { count: last.count + 1, work: other, isOver: false },
      ).catch(() => undefined)
    }
  }
}

// The agents that have ended stay, so the pet can play their end: the last eight of them; the older ones go.
const withLastEnded = (list: Helper[]): Helper[] => {
  const kept = new Set(list.filter(helper => helper.end !== undefined).slice(-8))

  return list.filter(helper => helper.end === undefined || kept.has(helper))
}

const windowMode = atom({ plugin: 'hivemind', key: 'windowMode' } as const, null)

/** The limits warned of, by kind, as the store holds them: a value that is not a number is left out. */
const warnedOf = (stored: unknown): Record<string, number> => {
  const warned: Record<string, number> = {}

  if (typeof stored === 'object' && stored !== null) {
    for (const [kind, at] of Object.entries(stored)) {
      if (typeof at === 'number' && Number.isFinite(at)) warned[kind] = at
    }
  }

  return warned
}

/** The limit sign as the store holds it. A reload can meet the old shape (`lines`, no `shown`): that one falls back to the start. */
const signOf = (stored: unknown): LimitSign => {
  const value = stored as Partial<LimitSign> | null | undefined

  return typeof value?.count === 'number' && typeof value.shown === 'number'
    ? { count: value.count, shown: value.shown, limit: limitOfSign(value.limit) }
    : { count: 0, shown: 0, limit: null }
}

/** The limit a sign is for, as the store holds it: nothing when it is not a whole limit. */
const limitOfSign = (stored: unknown): LimitSign['limit'] => {
  const limit = stored as Partial<NonNullable<LimitSign['limit']>> | null | undefined

  return typeof limit?.kind === 'string' && typeof limit.pct === 'number' && typeof limit.resetsAt === 'number'
    ? { kind: limit.kind, pct: limit.pct, resetsAt: limit.resetsAt }
    : null
}

/** An agent that waits, for an approval or for one of its own, is still at work. */
const isAtWork = ({ status }: { status: string }) => ['running', 'waiting', 'pending'].includes(status)

/** Keeps the little ones of the agents that still work, after `trim`. Nothing changes when the agent list cannot be read. */
async function keepWorking($: EngineInterface, trim: (list: Helper[]) => Helper[] = list => list): Promise<void> {
  const working = await $.agent.list().then(all => all.filter(isAtWork).map(agent => agent.id), () => undefined)

  if (working !== undefined) {
    await alter($, list => trim(list).filter(helper => helper.end !== undefined || working.includes(helper.id)))
  }
}

/** The limit due a sign now: not one whose window this session has shown, and not one the saved warnings hold. */
async function dueNow(
  $: EngineInterface,
  limits: Limit[],
  shownSigns: ReadonlyMap<string, number>,
  now: number,
): Promise<DueLimit | undefined> {
  const fresh = limits.filter(limit => {
    const shown = shownSigns.get(limit.kind)

    return shown === undefined || limit.resetsAt === null || !isSameWindow(shown, limit.resetsAt)
  })
  const stored = await $.store.get('warned').then(warnedOf, () => undefined)

  return dueLimit(fresh, stored ?? {}, now)
}

/** The sign to hold up now: the limit waiting to be shown, if its reset is still to come and no session has shown it for its window. */
async function waitingSign($: EngineInterface, shownSigns: ReadonlyMap<string, number>): Promise<PetProps['sign']> {
  const sign = signOf(await read($, limitSign))

  if (sign.limit === null || sign.count === sign.shown) return undefined

  const now = await $.clock.now()

  if (sign.limit.resetsAt <= now) return undefined

  const due = await dueNow($, [sign.limit], shownSigns, now)

  return due === undefined ? undefined : { count: sign.count, shown: sign.shown, lines: signLines(due, now) }
}

export const register: Register = on => {
  let isBroken = false // the last run failed, and nothing has passed since
  let failures = 0 // test runs failed since the last that passed
  const conflicts = new Map<string, number>() // open merge conflicts, by agent: for how many turns more; '' for the main session
  const track: Track = { calls: 0, shown: 0, running: new Map(), agentCalls: new Map() } // several can run at a time; it acts out the newest
  const failing = new Map<Work, number>() // failed runs in a row, by kind of run
  let stuckOn: Work | undefined // the kind of run the red flag is for
  let isRaised = false // the red flag goes up once a turn
  const shownSigns = new Map<string, number>() // the signs shown this session, by limit: they hold when the store cannot

  // The pet only watches: every call goes on exactly as it came.
  on('tool.call', { tool: /$/ }, async ($, e, next) => {
    if (e.agentId !== undefined) {
      const { agentId } = e
      const end = await beginAgent($, track, agentId, amid(actedOut(e.tool, e), conflicts.get(agentId) ?? 0))

      try {
        const ran = await next(e)
        const command = commandOf(e.tool, e)

        if (command !== '') {
          conflicts.set(agentId, conflictAfter(command, ran, conflicts.get(agentId) ?? 0))
        }

        return ran
      } finally {
        await end()
      }
    }

    const command = commandOf(e.tool, e)
    // It acts out what the sentence says; the command alone says whether the run passed or failed.
    const work = workOf(e.tool, e, isBroken)
    const end = await beginMain($, track, amid(actedOut(e.tool, e, isBroken), conflicts.get('') ?? 0))

    try {
      const ran = await next(e)
      // A refused call is shown as such, and counts for nothing else.
      const win = ran.deny !== undefined ? 'refused' : command !== '' ? winOf(command, ran) : isMergeCall(e.tool, ran) ? 'merged' : undefined

      if (command !== '') {
        conflicts.set('', conflictAfter(command, ran, conflicts.get('') ?? 0))
        isBroken = isBrokenAfter(work, ran, isBroken)
        failures += work === 'testing' && isBrokenAfter(work, ran, false) ? 1 : 0

        // A run the person stopped counts for nothing here: isBrokenAfter leaves what was known as it was.
        if (RUNS.has(work) && !next.signal.aborted) {
          const hasFailed = isBrokenAfter(work, ran, false)
          const hasPassed = !isBrokenAfter(work, ran, true)

          if (hasFailed) {
            const count = (failing.get(work) ?? 0) + 1
            failing.set(work, count)

            if (count >= STUCK_AFTER && stuckOn === undefined && !isRaised) {
              stuckOn = work
              isRaised = true
              await update($, stuck, last => ({ count: last.count + 1, isOn: true })).catch(() => undefined)
            }
          } else if (hasPassed) {
            failing.delete(work)

            if (stuckOn === work) {
              stuckOn = undefined
              await lower($)
            }
          }
        }
      }

      if (win !== undefined) {
        const isComeback = win === 'trophy' && failures >= MANY_FAILURES
        failures = win === 'trophy' ? 0 : failures
        await update($, won, last => ({ count: last.count + 1, win, isComeback })).catch(() => undefined)
      }

      return ran
    } finally {
      await end()
    }
  })

  // The chat is made shorter. Ahead of time (`precompute`) nothing changes yet, so there is nothing to show.
  on('session.compact', { trigger: /$/ }, async ($, e, next) => {
    if (e.trigger === 'precompute') {
      return next(e)
    }

    const end = e.agentId !== undefined ? await beginAgent($, track, e.agentId, 'packing') : await beginMain($, track, 'packing')

    try {
      return await next(e)
    } finally {
      await end()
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
          const found = draftOf(tool, json, isBroken)
          const work = found && amid(found, conflicts.get('') ?? 0)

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
      // A new main turn goes on past a used-up limit: the pet wakes.
      if ((await read($, spent).catch(() => null)) !== null) {
        await update($, spent, () => null).catch(() => undefined)
      }

      // The work in the background is told anew when the reply ends; a stopped reply tells nothing, and old work must not stay.
      await update($, background, () => null).catch(() => undefined)

      // A turn nobody typed goes on with the same task: its failures still count.
      if (e.text !== '') {
        failing.clear()
        isRaised = false
        const isUp = (await read($, stuck).catch(() => undefined))?.isOn === true

        if (stuckOn !== undefined || isUp) {
          stuckOn = undefined
          await lower($)
        }
      }

      // A main turn starts clean: only the helpers that truly still work stay, and no call is left over from before.
      conflicts.set('', Math.max(0, (conflicts.get('') ?? 0) - 1))
      await keepWorking($, withLastEnded)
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
      track.agentCalls.delete(agentId)
      conflicts.delete(agentId)
      // The entry stays, so that the pet can play the end, until the next agent or the next main turn.
      await alter($, list => list.map(helper => (helper.id === agentId && helper.end === undefined ? { ...helper, end } : helper)))
    } else {
      track.running.clear()
      track.shown = 0
      await settle($)

      // An agent that ended without a word leaves now; only if the agent list can be read.
      await keepWorking($)

      // A stopped turn is no reason to cheer.
      if (e.reason !== 'aborted') {
        await update($, ended, last => ({ count: last.count + 1, isGood: e.reason === 'answer' })).catch(() => undefined)
      }
    }

    return next(e)
  })

  // A cleared or resumed session starts with no agents: one whose end is never heard must not keep the pet directing.
  on('session.end', { reason: /^(clear|resume)$/ }, async ($, e, next) => {
    await update($, crew, () => []).catch(() => undefined)
    await update($, background, () => null).catch(() => undefined)
    isBroken = false
    failures = 0
    failing.clear()
    conflicts.clear()
    stuckOn = undefined
    isRaised = false

    return next(e)
  })

  // A limit nearly spent is due a sign once for each window. The sign counts as shown only when the pet has held it up in full
  // (see the hook below), so a measure saves nothing: it only makes the sign due.
  on('session.measure', { changed: 'rateLimits' }, async ($, e, next) => {
    const done = await next(e)

    try {
      const limits = e.rateLimits.map(limitOf)

      // The pet is drawn in the desktop app only: a measure elsewhere must not make a sign due for the window.
      if (limits.some(limit => limit.pct >= WARN_AT) && (await $.session.surfaces()).includes('desktop')) {
        const now = await $.clock.now()
        const due = await dueNow($, limits, shownSigns, now)

        if (due !== undefined) {
          const limit = { kind: due.kind, pct: due.pct, resetsAt: due.resetsAt }
          const held = await waitingSign($, shownSigns)

          await update($, limitSign, last => {
            const sign = signOf(last)
            // A sign waiting for its limit keeps its count and lines: only its own figures are renewed, if this measure has them.
            const waiting = held?.count === sign.count && sign.count !== sign.shown ? sign.limit : null

            if (waiting !== null) {
              const own = limits.find(
                other => other.kind === waiting.kind && other.resetsAt !== null && isSameWindow(other.resetsAt, waiting.resetsAt),
              )

              return own === undefined || own.resetsAt === null
                ? sign
                : { ...sign, limit: { kind: own.kind, pct: own.pct, resetsAt: own.resetsAt } }
            }

            return { ...sign, count: sign.count + 1, limit }
          }).catch(() => undefined)
        }
      }
    } catch {
      // The sign is a nicety: a measure never fails for it.
    }

    return done
  })

  // The main reply has ended: what still runs in the background is what the pet acts out.
  on('classic.Stop', async ($, e, next) => {
    if (e.agent_id === undefined) {
      await update($, background, () => backgroundWork(e.background_tasks)).catch(() => undefined)
    }

    return next(e)
  })

  // The main reply stops because a usage limit is used up: the pet sleeps until the reset, or until the next turn.
  on('classic.StopFailure', { error: 'rate_limit' }, async ($, e, next) => {
    if (e.agent_id === undefined) {
      try {
        const limits = (await $.session.usage()).rateLimits.map(limitOf)
        const now = await $.clock.now()
        const until = spentUntil(limits, now)

        if (until !== null) {
          await update($, spent, () => until)
          $.clock.after(until - now, () => {
            void update($, spent, last => (last === until ? null : last)).catch(() => undefined)
          })
        }
      } catch {
        // The sleep is a nicety: a stop never fails for it.
      }
    }

    return next(e)
  })

  // The pet has held its sign up in full: it counts as shown, and its window is saved as warned of. A count that has moved
  // on since is not shown. Never throws.
  on('ui.message', { component: 'BesidePrompt', element: 'pet' }, async ($, e, next) => {
    const { shown, brought } = (e.data ?? {}) as { shown?: unknown; brought?: Brought }

    if (brought !== undefined) {
      await update($, broughtOut, () => brought).catch(() => undefined)
    }

    const sign = signOf(await read($, limitSign).catch(() => undefined))

    if (typeof shown === 'number' && sign.limit !== null && sign.count === shown && sign.shown !== shown) {
      const limit = sign.limit

      await update($, limitSign, last => {
        const now = signOf(last)

        return now.count === shown ? { ...now, shown } : now
      }).catch(() => undefined)
      shownSigns.set(limit.kind, limit.resetsAt)
      await changeSaved($, 'warned', warnedOf, warned => ({ ...warned, [limit.kind]: limit.resetsAt })).catch(() => undefined)
    }

    return next(e)
  })

  on('ui.render', { component: 'BesidePrompt' }, async ($, e, next) => {
    // Off: the pet is left out, and the app's own row stands.
    if (e.surface !== 'desktop' || (await isOff($))) {
      return next(e)
    }

    const { Box, Client } = $.ui.resolve(e)
    // The message box lies between two gutters alike; the pet has its whole length, a little short of the far end.
    const { floatColumns, maxColumns } = e.props
    const columns = Math.max(COLUMNS, Math.min(WIDEST, Math.floor(floatColumns - 2 * maxColumns - 4)))
    const sign = await waitingSign($, shownSigns)
    const until = await read($, spent)
    const inBackground = await read($, background)
    const props: PetProps = {
      isWorking: e.props.isWorking,
      ended: await read($, ended),
      doing: await read($, doing),
      won: await read($, won),
      stuck: await read($, stuck),
      level: levelOf((await read($, score)).xp).level,
      helpers: await read($, crew),
      columns,
      isLight: (await read($, windowMode)) === 'light',
    }

    const name = await read($, theme)
    if (name !== null) props.theme = name

    // Left out when nothing waits: a prop holds no undefined.
    if (sign !== undefined) props.sign = sign

    // Left out too unless a limit is still used up: the clock is read only when there is one.
    if (until !== null && until > (await $.clock.now())) props.isSpent = true

    // Left out too unless work still runs in the background.
    if (inBackground !== null) props.background = inBackground

    // A cell of no width takes no room; the pet floats from it, standing on the message box.
    return (
      <Box width={0}>
        {name === null ? null : (
          <Box position="absolute" anchor="above" right={1}>
            <Client key={`beside-${name}`} module="./beside.tsx" props={{ theme: name, columns, brought: await read($, broughtOut) }} width={columns} height={STAGE_ROWS} />
          </Box>
        )}
        <Box position="absolute" anchor="above" right={1}>
          <Client key="pet" module="./pet.tsx" props={props} width={columns} height={STAGE_ROWS} />
        </Box>
      </Box>
    )
  })

  // The app hides the pet's own place while a question is open, so the pet stands on the question.
  on('ui.render', { component: 'AskUserQuestion' }, async ($, e, next) => {
    const theirs = await next(e)

    if (e.surface !== 'desktop' || (await isOff($))) {
      return theirs
    }

    const { Box, Svg } = $.ui.resolve(e)
    const isLight = (await read($, windowMode)) === 'light'
    const name = await read($, theme)

    return (
      <Box flexDirection="column">
        <Svg source={asking(isLight, name === null ? undefined : OUTFITS[name])} alt="The pet asks you a question" />
        {theirs}
      </Box>
    )
  })
}
