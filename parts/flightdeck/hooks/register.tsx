import { atom, read, update } from 'claude-code'
import { refreshUsage as refreshSkinUsage } from '../../skins/hooks/register'
import type { EngineInterface, Register, RenderChildren } from 'claude-code'

import type { AgentCard, Architect, Beat, Bucket, Check, Gate, Layout, LogLine, Loop, Main, Score, Turn, Usage, View } from '../../../types'
import { EXTRAS, NO_SCORE, levelOf, scoreFrom } from '../../progress/score'
import { LONGEST, PERIODS, beat, bars, emptyAt, fmtHour, gather, paceOf } from './stats'
import { readBill, readPast } from './history'
import {
  DEFAULT_ARCHITECT,
  addCard,
  agentCount,
  resumeCard,
  DEFAULT_GATE,
  DEFAULT_MAIN,
  DEFAULT_TURN,
  DEFAULT_USAGE,
  DEFAULT_VIEW,
  EDIT_TOOLS,
  LISTED,
  afterCall,
  applyStep,
  bucketOf,
  cellWidth,
  piecesThatFit,
  cardTitle,
  afterCompactHooked,
  afterCompactRead,
  afterFillRead,
  costAfter,
  costOf,
  costWith,
  spentOf,
  afterResponse,
  claimCompactRead,
  compactMark,
  contextFill,
  faultKey,
  forgetCompactRead,
  knowsMono,
  titleLines,
  consultTimeline,
  describeInput,
  redact,
  stripControl,
  endConsult,
  fitLegend,
  fmtClock,
  fmtDuration,
  fmtTimer,
  fmtUsd,
  plural,
  gateSummary,
  gauge,
  isAdvising,
  isLoopActive,
  ARCHITECT,
  MAX_CARDS,
  colorsFor,
  kTokens,
  lanes,
  cardsFit,
  limitLabel,
  limitOf,
  fmtResetIn,
  fmtSpeed,
  listOf,
  logRows,
  marksIn,
  momentOf,
  normalize,
  normalizeCard,
  normalizeGate,
  normalizeLog,
  noteTool,
  parseConfig,
  prettyModel,
  promptLine,
  handbackOf,
  adviceLine,
  receiptOf,
  recordCheck,
  keptGate,
  keptMain,
  settleCheck,
  shorten,
  startConsult,
  quickness,
  stepSpeed,
  stepLoop,
  WINDOW_COLORS,
} from './core'
import type { Panel } from './core'
import { THEMES, THEME_NAMES, isTheme, labelOf } from '../../themes'
import { CELL, CHECK, EDGE, EFFORT, FILL_HEIGHT, MARK, OUT, PULSE, ROW, mix } from '../../themes/draw'
import type { Mark } from '../../themes/draw'
import { LOOKS, chooseLook, chooseTheme, chosenTheme } from '../../window/register'
import { isOff } from '../../switch/state'
import { BLOCKS_HEIGHT, blocksSvg } from './blocks'

// The pane's id keeps its first name, so that the app still knows the pane.
export const PANE = 'flightdeck'
const TITLE = 'Hivemind'

// ---------------------------------------------------------------- state

const main = atom({ plugin: 'hivemind', key: 'main' } as const, DEFAULT_MAIN)
const usage = atom({ plugin: 'hivemind', key: 'deckUsage' } as const, DEFAULT_USAGE)
// What the session has cost, kept across restarts: see setCost.
const COST = { plugin: 'hivemind', key: 'cost' } as const
const costKept = atom(COST, null)
const architect = atom({ plugin: 'hivemind', key: 'architect' } as const, DEFAULT_ARCHITECT)
const gate = atom({ plugin: 'hivemind', key: 'gate' } as const, DEFAULT_GATE)
const agents = atom({ plugin: 'hivemind', key: 'agents' } as const, [])
const loops = atom({ plugin: 'hivemind', key: 'loops' } as const, [])
const log = atom({ plugin: 'hivemind', key: 'log' } as const, [])
const turn = atom({ plugin: 'hivemind', key: 'turn' } as const, DEFAULT_TURN)
const receipt = atom({ plugin: 'hivemind', key: 'receipt' } as const, null)
const view = atom({ plugin: 'hivemind', key: 'view' } as const, DEFAULT_VIEW)
const LOOK_LABELS = { auto: 'Auto', light: 'Light', dark: 'Dark' }
const lookAtom = atom({ plugin: 'hivemind', key: 'look' } as const, 'auto')
const windowModeAtom = atom({ plugin: 'hivemind', key: 'windowMode' } as const, null)
const themeAtom = atom({ plugin: 'hivemind', key: 'theme' } as const, null)
/** Whether the dashboard was closed, by the person or by command: then turning Hivemind on leaves it closed. */
const deckClosed = atom({ plugin: 'hivemind', key: 'deckClosed' } as const, false)
const score = atom({ plugin: 'hivemind', key: 'score' } as const, NO_SCORE)
const pulse = atom({ plugin: 'hivemind', key: 'pulse' } as const, [])
const waiting = atom({ plugin: 'hivemind', key: 'waiting' } as const, null)

type ServerBlock = { type: string; id?: string; name?: string; tool_use_id?: string }

// Every read goes through these, so a value saved under an older shape still reads.
async function getMain($: EngineInterface): Promise<Main> {
  return normalize(DEFAULT_MAIN, await read($, main))
}
async function getUsage($: EngineInterface): Promise<Usage> {
  return normalize(DEFAULT_USAGE, await read($, usage))
}
/** Whether this engine's Text takes `mono`; false when it can't say, or has no `$.session.version` to ask. */
async function readMono($: EngineInterface): Promise<boolean> {
  try {
    return knowsMono(await $.session.version())
  } catch {
    return false
  }
}
async function getArchitect($: EngineInterface): Promise<Architect> {
  const a = normalize(DEFAULT_ARCHITECT, await read($, architect))
  return { ...a, consults: listOf(a.consults), ids: listOf(a.ids), seen: listOf(a.seen) }
}
async function getGate($: EngineInterface): Promise<Gate> {
  return normalizeGate(await read($, gate))
}
async function getCards($: EngineInterface): Promise<AgentCard[]> {
  return listOf<unknown>(await read($, agents)).map(normalizeCard)
}
async function getLoops($: EngineInterface): Promise<Loop[]> {
  return listOf<Loop>(await read($, loops))
}
async function getLog($: EngineInterface): Promise<LogLine[]> {
  return normalizeLog(await read($, log))
}
async function getTurn($: EngineInterface): Promise<Turn> {
  return normalize(DEFAULT_TURN, await read($, turn))
}
async function getView($: EngineInterface): Promise<View> {
  return normalize(DEFAULT_VIEW, await read($, view))
}
async function getScore($: EngineInterface): Promise<Score> {
  return scoreFrom(await read($, score))
}
async function getPulse($: EngineInterface): Promise<Beat[]> {
  return listOf<Beat>(await read($, pulse))
}
async function say($: EngineInterface, who: string, text: string, kind: LogLine['kind'] = 'info', agentId: string | null = null) {
  // The log is kept with the conversation, so every line is masked and cut before it is stored.
  const line: LogLine = { at: await $.clock.now(), who, text: shorten(redact(text), 300), kind, agentId }
  await update($, log, list => [...normalizeLog(list), line].slice(-60), { lasts: 'transcript' })
}

async function whoIs($: EngineInterface, agentId: string | undefined) {
  if (!agentId) return 'main'
  const card = (await getCards($)).find(c => c.id === agentId)
  return card ? shorten(cardTitle(card), 14) : 'agent'
}

async function consultStarted($: EngineInterface, id: string, via: string) {
  const t = await getTurn($)
  const moment = momentOf(t)
  const at = await $.clock.now()
  await update($, architect, a => startConsult(normalize(DEFAULT_ARCHITECT, a), { id, at, moment }))
  if (moment === 'before done') await update($, turn, x => ({ ...normalize(DEFAULT_TURN, x), isReviewing: true }))
  await say($, 'architect', `${moment} · ${via}`, 'consult')
}

async function consultEnded($: EngineInterface, advice: string | null, id?: string) {
  const at = await $.clock.now()
  const text = advice ? adviceLine(advice) || null : null
  await update($, architect, a => endConsult(normalize(DEFAULT_ARCHITECT, a), at, text, id))
  await update($, turn, t => ({ ...normalize(DEFAULT_TURN, t), isReviewing: false }))
  await say($, 'architect', text ? `advice: ${shorten(text, 60)}` : 'advice returned', 'consult')
}

async function noteAdvice($: EngineInterface, advice: string) {
  await update($, architect, x => ({ ...normalize(DEFAULT_ARCHITECT, x), lastAdvice: advice }))
  await say($, 'architect', `advice: ${shorten(advice, 60)}`, 'consult')
}

export async function openPane($: EngineInterface) {
  // columns apply when docked beside the transcript, rows when seated inline above the prompt.
  return $.ui.open({ id: PANE, title: TITLE, columns: 66, rows: 8 })
}

/** Whether the person closed the dashboard, as opposed to it never having been open. The atom is read here, where it is defined. */
export function wasClosed($: EngineInterface): Promise<boolean> {
  return read($, deckClosed)
}

async function reopen($: EngineInterface) {
  const opened = await openPane($)
  await update($, deckClosed, () => false)
  if (!opened.isPlaced) $.ui.toast(`Hivemind is not shown yet: ${opened.reason}`)
}

async function resetAll($: EngineInterface) {
  // A reset starts from zero: the past is not counted again.
  await update($, main, m => ({ ...DEFAULT_MAIN, model: normalize(DEFAULT_MAIN, m).model, mode: normalize(DEFAULT_MAIN, m).mode, isWhole: true }), { lasts: 'transcript' })
  await update($, architect, () => DEFAULT_ARCHITECT)
  await update($, gate, () => DEFAULT_GATE, { lasts: 'transcript' })
  await update($, agents, () => [])
  await update($, loops, () => [])
  await update($, log, () => [], { lasts: 'transcript' })
  await update($, turn, () => DEFAULT_TURN)
  await update($, receipt, () => null, { lasts: 'transcript' })
  await update($, view, () => DEFAULT_VIEW)
  await update($, waiting, () => null)
  await update($, pulse, () => [], { lasts: 'transcript' })
  // The context gauge waits for the next measurement rather than showing the pre-clear fill.
  await update($, usage, x => ({ ...normalize(DEFAULT_USAGE, x), tokens: null, compactions: 0, isCompactEstimate: false }))
}

/**
 * Stores the compaction window for the model window `window`. A `summary` breakdown estimates locally
 * and sends no request; until the host gives one, the gauge stays on the model's window (afterCompactRead).
 */
async function readCompactWindow($: EngineInterface, window: number) {
  const r = await $.session.usage({ breakdown: 'summary' }).catch(() => null)
  await update($, usage, x => afterCompactRead(normalize(DEFAULT_USAGE, x), window, r?.context.breakdown))
}

/** The session's cost read fresh, not from the last measurement: the receipt subtracts two of these. */
async function costNow($: EngineInterface): Promise<number | null> {
  const u = await $.session.usage().catch(() => null)
  return u?.cost?.usd ?? null
}

/**
 * Adds the host's cost to what the session has cost in all, kept with the conversation (`lasts`), so it survives a
 * restart. The counter is read after the kept value, and written only if nothing else was meanwhile: an older reading
 * that came late would look like a restart, and count twice. A cost that cannot be read leaves the total as it was.
 */
async function setCost($: EngineInterface) {
  for (let tries = 0; tries < 5; tries += 1) {
    const { value, version } = await $.state.get(COST)
    const usd = await costNow($)
    if (usd === null) return
    if ((await $.state.set(COST, costAfter(value, usd), { ifVersion: version, lasts: 'transcript' })).isSet) return
  }
}

/**
 * Counts once what the session did before the mod counted it, from the session's own file; what is counted meanwhile is added.
 * Two may run at once, a reset may come between, and the window may go to another session: only the first to finish writes, and only to its own.
 */
async function countPast($: EngineInterface): Promise<void> {
  const before = await getMain($)
  if (before.isWhole) return
  const [{ transcriptPath }, old, start] = await Promise.all([$.session.info(), read($, pulse), $.clock.now()])
  if (transcriptPath === '') return
  const past = await readPast($, transcriptPath, start)
  if ((await $.session.info()).transcriptPath !== transcriptPath) return
  let isMine = false
  await update($, main, m => {
    const x = normalize(DEFAULT_MAIN, m)
    isMine = !x.isWhole
    return isMine ? { ...x, steps: Math.max(x.steps, past.requests.size + x.steps - before.steps), isWhole: true } : x
  }, { lasts: 'transcript' })
  if (!isMine) return
  const from = Math.floor(start / 60_000)
  const known = listOf<Beat>(old).find(b => b.at === from) ?? { calls: 0, errors: 0 }
  const now = Math.floor((await $.clock.now()) / 60_000)
  await update($, pulse, p => gather([
    ...past.calls.values(),
    ...listOf<Beat>(p).filter(b => b.at >= from).map(b => (b.at === from ? { at: from, calls: b.calls - known.calls, errors: b.errors - known.errors } : b)),
  ].filter(b => b.calls > 0), now), { lasts: 'transcript' })
}

/**
 * Counts once what the chat cost before Hivemind kept a total, from the chat's own files at list prices, and keeps it as part of
 * `past`. It runs when a main turn completes, and nothing is read once it is kept. A count that cannot yet say where the chat split
 * from its earlier files is left to a later turn; the write is tried again when the cost moved meanwhile. `lock.since` is when the
 * counter's window began: a chat whose every reply came after it is then 0 (see readBill).
 */
async function countCost($: EngineInterface, lock: { isBusy: boolean; since?: number }): Promise<void> {
  // Two counts of the chat's files at once would read them twice: one that starts while another runs is left to it.
  if (lock.isBusy) return
  lock.isBusy = true
  try {
    const [{ value }, { transcriptPath }] = await Promise.all([$.state.get(COST), $.session.info()])
    if (costOf(value)?.before !== undefined || transcriptPath === '') return
    // A counter that restarted is recorded first, so that the files are compared with what it was.
    await setCost($)
    const usd = await costNow($)
    if (usd === null) return
    const until = await $.clock.now()
    const billed = await readBill($, transcriptPath, until, lock.since)
    // The chat may have changed while its files were read: then nothing of the old one is written.
    if (billed === null || (await $.session.info()).transcriptPath !== transcriptPath) return
    for (let tries = 0; tries < 5; tries += 1) {
      const { value: now, version } = await $.state.get(COST)
      if (costOf(now)?.before !== undefined) return
      if ((await $.state.set(COST, costWith(now, billed, usd), { ifVersion: version, lasts: 'transcript' })).isSet) return
    }
  } finally {
    lock.isBusy = false
  }
}

async function noteMode($: EngineInterface, mode: string | undefined) {
  if (mode) await update($, main, m => (normalize(DEFAULT_MAIN, m).mode === mode ? normalize(DEFAULT_MAIN, m) : { ...normalize(DEFAULT_MAIN, m), mode }), { lasts: 'transcript' })
}

// ---------------------------------------------------------------- hooks

export const register: Register = (on, options) => {
  const cfg = parseConfig(options)
  const isPetOn = options.pet !== false // the level box names the next thing the pet wears only while the pet is on
  // tool.check carries no loop id; the tool.call around it does, keyed by the call's id.
  const callLoop = new Map<string, string | null>()
  const counting: { isBusy: boolean; since?: number } = { isBusy: false }

  on('session.start', { cwd: /^/ }, async ($, e, next) => {
    counting.since ??= await $.clock.now()
    // A host without usage (headless, an SDK host, a session not yet bound) just starts without it.
    const u = await $.session.usage().catch(() => null)
    // A resumed session has a fill to draw already: its compaction window is read now, not at its first
    // measurement. Any other start forgets the last reading (the setting may have changed) for that one to read.
    const resumedWindow = u && u.context.tokens !== undefined && u.context.window > 0 ? u.context.window : 0
    if (u) {
      await update($, usage, x => ({
        ...normalize(DEFAULT_USAGE, x),
        tokens: u.context.tokens ?? null,
        window: u.context.window,
        compactFor: resumedWindow,
        compactMisses: 0,
        hasFill: u.context.tokens !== undefined,
        limits: u.rateLimits.map(limitOf),
      }))
      await setCost($)
    }
    if (cfg.openOnStart && !(await isOff($))) void openPane($).catch(() => undefined)
    const done = await next(e)
    if (resumedWindow > 0) await readCompactWindow($, resumedWindow)
    // Not waited for: a long session's file takes a moment to read.
    void countPast($).catch(() => undefined)
    return done
  })

  on('session.end', async ($, e, next) => {
    // A clear empties the state by itself. Writing the counts back here would save them as zeros with the old conversation.
    // The process goes on in another conversation, whose first request may find no fill: no compaction.
    if (e.reason === 'clear' || e.reason === 'resume') await update($, usage, x => ({ ...normalize(DEFAULT_USAGE, x), hasFill: false }))
    return next(e)
  })

  // Kept values come back as the engine's own write (`lasts`), after a restart or a resume: the cleaning is for those only.
  on('state.set', { plugin: 'hivemind', key: 'main' }, async (_$, e, next) => (next.origin.plugin === 'engine' ? next({ ...e, value: keptMain(e.value) }) : next(e)))
  on('state.set', { plugin: 'hivemind', key: 'gate' }, async (_$, e, next) => (next.origin.plugin === 'engine' ? next({ ...e, value: keptGate(e.value) }) : next(e)))

  // The session waiting on the person: since when, and on what. Keeps `since` while it waits on the same thing.
  on('session.state', async ($, e, next) => {
    const result = await next(e)
    if (e.status === 'waiting') {
      const waitsOn = e.waitingFor ?? ''
      const now = await $.clock.now()
      await update($, waiting, w => (w && w.on === waitsOn ? w : { since: now, on: waitsOn }))
    } else if ((await read($, waiting)) !== null) {
      await update($, waiting, () => null)
    }
    return result
  })

  on('ui.close', { id: PANE }, async ($, e, next) => {
    const closed = await next(e)
    // Closed by the switch is not closed by the person: `hadPanel` in parts/switch/register.ts brings it back.
    if (e.origin.kind !== 'unload' && !(await isOff($))) await update($, deckClosed, () => true)
    return closed
  })

  on('ui.open', { id: PANE }, async ($, e, next) => {
    const opened = await next(e)
    await update($, deckClosed, () => false)
    return opened
  })

  // The dashboard is always one click away: a button in the bar under the message box, or a row in the right-click menu.
  // It shows with the dashboard open too: open does not mean the app is showing it.
  on('ui.render', { component: 'SessionMode' }, async ($, e, next) => {
    const modes = await next(e)
    if (e.surface !== 'desktop' || (await isOff($))) return modes
    const { Box, Button } = $.ui.resolve(e)
    return (
      <Box flexDirection="row" alignItems="center" gap={1}>
        <Button key="reopen" onPress={() => reopen($)}>
          Hivemind ▸
        </Button>
        {modes}
      </Box>
    )
  })

  on('ui.render', { component: 'ContextMenu' }, async ($, e, next) => {
    if (await isOff($)) return next(e)

    const { Button } = $.ui.resolve(e)
    return (
      <Button key="hivemind" onPress={() => reopen($)}>
        Open Hivemind
      </Button>
    )
  })

  on('command.run', { command: 'hivemind' }, async ($, e) => {
    const [verb = 'open', arg = ''] = e.args.trim().split(/\s+/)
    if (verb === 'close') {
      await $.ui.close({ id: PANE })
      return { text: 'Side panel closed.' }
    }
    if (verb === 'reset') {
      await resetAll($)
      return { text: 'Hivemind reset.' }
    }
    if (verb === 'layout') {
      const layout: Layout | null = arg === 'compact' || arg === 'wide' || arg === 'auto' || arg === 'mini' ? arg : null
      if (!layout) return { text: 'Usage: /hivemind layout auto|compact|wide|mini' }
      await update($, view, v => ({ ...normalize(DEFAULT_VIEW, v), layout }))
      const opened = await openPane($)
      return { text: opened.isPlaced ? `Hivemind layout: ${layout}.` : `Layout set to ${layout}; the pane is not shown yet: ${opened.reason}` }
    }
    const opened = await openPane($)
    if (!opened.isPlaced) return { text: `Hivemind is not shown yet: ${opened.reason}` }
    return { text: 'Side panel opened. Focus it with ctrl+x tab; 1-6 expand cards, f/s/o open the gate rows.' }
  })

  on('classic.UserPromptSubmit', async ($, e, next) => {
    await noteMode($, e.permission_mode)
    return next(e)
  })

  // /clear, /resume and /branch empty the state and skip session.start: the cost is read again there, as it is on each turn.
  on('classic.SessionStart', { source: /^(clear|resume|fork)$/ }, async ($, e, next) => {
    await setCost($)
    return next(e)
  })

  on('turn.start', { turnId: /^/ }, async ($, e, next) => {
    // A subagent's turn (its spawn, or a resume by SendMessage) is its card's, not the main turn's.
    if (e.agentId !== undefined) return next(e)
    const [now, cost] = await Promise.all([$.clock.now(), costNow($)])
    await setCost($)
    await update($, turn, () => ({ ...DEFAULT_TURN, startedAt: now, costAtStart: cost }))
    await update($, main, m => ({ ...normalize(DEFAULT_MAIN, m), isRunning: true }), { lasts: 'transcript' })
    // A background architect's report reaches the main loop as the text opening this turn. The
    // SubagentHandback tool call (in tool.call) normally carries it first; this is the fallback.
    const back = e.text ? handbackOf(e.text) : null
    const a = back ? await getArchitect($) : null
    if (back && a && a.ids.includes(back.from)) {
      const advice = adviceLine(back.body)
      if (advice && advice !== a.lastAdvice) await noteAdvice($, advice)
    } else if (e.text) {
      // Masked before the cut, so a key the cut would split is masked whole.
      const p = promptLine(redact(e.text))
      await say($, p.who, p.text)
    }
    // A session opened inside a running window skips session.start; by its first turn its kept values are back.
    counting.since ??= await $.clock.now()
    void countPast($).catch(() => undefined)
    return next(e)
  })

  on('turn.step', async function* ($, e, next) {
    // The main loop's model is known when its request starts; a long first request shouldn't read "—".
    if (!e.agentId) {
      let isNewModel = false
      await update($, main, m => {
        const x = normalize(DEFAULT_MAIN, m)
        isNewModel = x.model !== '' && x.model !== e.model
        return { ...x, model: e.model, effort: String(e.effort ?? x.effort), steps: x.steps + 1 }
      }, { lasts: 'transcript' })
      if (isNewModel) await update($, usage, x => forgetCompactRead(normalize(DEFAULT_USAGE, x)))
      // Under the built-in guard session.compact never runs here. A request that finds the context
      // emptied after a response came back follows a compaction: counted as an estimate (afterFillRead).
      const [u0, live] = await Promise.all([getUsage($), $.session.usage().catch(() => null)])
      let hasFill = u0.hasFill
      if (live) {
        const read = afterFillRead(u0, live.context.tokens !== undefined)
        hasFill = read.usage.hasFill
        let isCompaction = false
        if (read.usage !== u0) {
          await update($, usage, x => {
            const r = afterFillRead(normalize(DEFAULT_USAGE, x), live.context.tokens !== undefined)
            isCompaction = r.isCompaction
            return r.usage
          })
        }
        if (isCompaction) await say($, 'main', 'context compacted (estimated)')
      }
      // Time the response as it passes: its first piece that is neither the engine's envelope nor the
      // stop. One clock read in the stream and nothing stored until it has ended.
      const sentAt = await $.clock.now()
      let firstAt: number | null = null
      const s = next(e)
      for await (const c of s) {
        if (firstAt === null && c.kind !== 'engine' && c.kind !== 'stop') firstAt = await $.clock.now()
        yield c
      }
      const result = await s.result
      const speed = result.usage ? stepSpeed(sentAt, firstAt) : null
      if (speed) await update($, main, m => ({ ...normalize(DEFAULT_MAIN, m), speed }), { lasts: 'transcript' })
      // Marked here, not at the next request: two compactions can come with one response between them.
      if (result.usage && !hasFill) await update($, usage, x => afterResponse(normalize(DEFAULT_USAGE, x)))
      return result
    }
    const id = e.agentId
    // A step from an agent whose card finished means it was resumed (SendMessage): it runs again.
    const before = (await getCards($)).find(c => c.id === id)
    if (before && before.status !== 'running') {
      // Flipped in the write: a resume its agent.spawn already logged is not logged again.
      let isResumed = false
      await update($, agents, list =>
        listOf<unknown>(list)
          .map(normalizeCard)
          .map(c => {
            if (c.id !== id || c.status === 'running') return c
            isResumed = true
            return resumeCard(c)
          }),
      )
      if (isResumed) await say($, await whoIs($, id), 'resumed', 'info', id)
    }
    const result = yield* next(e)
    const [cards, a] = await Promise.all([getCards($), getArchitect($)])
    if (cards.some(c => c.id === id)) {
      const step = { model: e.model, usage: result.usage, stopReason: result.stopReason }
      await update($, agents, list => listOf<unknown>(list).map(normalizeCard).map(c => (c.id === id ? applyStep(c, step) : c)))
      if (result.stopReason === 'max_tokens') await say($, await whoIs($, id), 'hit max_tokens', 'error', id)
    } else if (!a.ids.includes(id)) {
      const now = await $.clock.now()
      await update($, loops, l => stepLoop(listOf<Loop>(l), id, now))
    }
    return result
  })

  on('session.measure', async ($, e, next) => {
    await refreshSkinUsage($).catch(() => undefined)
    // The compaction window is read once per model window, not on every measurement (a breakdown
    // estimates every category each time): claimed here, in the same write, so no two reads overlap.
    let isStale = false
    await update($, usage, x => {
      const claim = claimCompactRead(normalize(DEFAULT_USAGE, x), e.context.window)
      isStale = claim.isClaimed
      return {
        ...claim.usage,
        tokens: e.context.tokens ?? null,
        window: e.context.window,
        limits: e.rateLimits.map(limitOf),
      }
    })
    await setCost($)
    const done = await next(e)
    if (isStale) await readCompactWindow($, e.context.window)
    return done
  })

  on('session.compact', async ($, e, next) => {
    // Any compaction reaching this hook, a subagent's or a precompute too, means the guard isn't in the way.
    if (!(await getUsage($)).isCompactHooked) await update($, usage, x => afterCompactHooked(normalize(DEFAULT_USAGE, x)))
    const done = await next(e)
    // A skip is a veto, by a plugin or a blocking PreCompact hook: the conversation stays as it was.
    if (!done.skip && !e.agentId && e.trigger !== 'precompute') {
      await update($, usage, x => {
        const u = normalize(DEFAULT_USAGE, x)
        return { ...u, compactions: u.compactions + 1 }
      })
      await say($, 'main', `context compacted (${e.trigger})`)
    }
    return done
  })

  on('tool.check', async ($, e, next) => {
    const verdict = await next(e)
    if (e.tool_use_id) {
      const check: Check = {
        id: e.tool_use_id,
        bucket: bucketOf(e.tool),
        verdict: verdict.decision === 'allow' ? 'rule' : verdict.decision,
        inSubagent: Boolean(callLoop.get(e.tool_use_id)),
        detail: shorten(describeInput(e.tool, e.input), 90),
      }
      await update($, gate, g => recordCheck(normalizeGate(g), check), { lasts: 'transcript' })
      if (verdict.decision === 'deny') await say($, 'gate', `denied by rule · ${check.detail}`, 'error')
    }
    return verdict
  })

  on('tool.call', { tool: /^/ }, async ($, e, next) => {
    callLoop.set(e.tool_use_id, e.agentId ?? null)
    const ran = await next(e).finally(() => callLoop.delete(e.tool_use_id))
    const didRun = ran.deny === undefined
    // Settle this call's pending ask, if it had one; skip the write (and the redraw) otherwise.
    const g0 = await getGate($)
    const isSettled = settleCheck(g0, e.tool_use_id, didRun) !== g0
    if (isSettled) await update($, gate, g => settleCheck(normalizeGate(g), e.tool_use_id, didRun), { lasts: 'transcript' })
    // Every call that ran, or ran and failed, counts on the pulse; a refused one does not.
    if (didRun) {
      try {
        const minute = Math.floor((await $.clock.now()) / 60_000)
        await update($, pulse, p => beat(listOf<Beat>(p), minute, ran.isError === true), { lasts: 'transcript' })
      } catch {
        // The pulse is a view: one missed call is one missed bar.
      }
    }
    // A background agent hands its report back through this tool; an architect's report is its advice.
    if (String(e.tool) === 'SubagentHandback') {
      const message = (e as unknown as { message?: unknown }).message
      const a = e.agentId ? await getArchitect($) : null
      if (a && e.agentId && a.ids.includes(e.agentId) && typeof message === 'string') {
        const advice = adviceLine(message)
        if (advice && advice !== a.lastAdvice) await noteAdvice($, advice)
      }
      return ran
    }
    if (e.tool === 'Agent') return ran
    const hasFailed = didRun && ran.isError === true
    const isEdit = !hasFailed && didRun && EDIT_TOOLS.has(e.tool)
    const t0 = await getTurn($)
    if (isEdit || hasFailed || (!e.agentId && t0.errorStreak > 0)) {
      await update($, turn, t => afterCall(normalize(DEFAULT_TURN, t), { inSubagent: Boolean(e.agentId), hasFailed, isEdit }))
    }
    const text = shorten(describeInput(e.tool, e), 64)
    if (e.agentId) {
      const id = e.agentId
      await update($, agents, list =>
        listOf<unknown>(list)
          .map(normalizeCard)
          .map(c => (c.id === id ? noteTool(c, { text, isError: hasFailed || ran.deny !== undefined }) : c)),
      )
    }
    // The log keeps what is worth a glance: refusals, errors and edits; the rest is on the cards.
    if (ran.deny !== undefined) await say($, await whoIs($, e.agentId), `${text}  denied`, 'error', e.agentId ?? null)
    else if (hasFailed) await say($, await whoIs($, e.agentId), `${text}  ✗`, 'error', e.agentId ?? null)
    else if (isEdit) await say($, await whoIs($, e.agentId), text, 'info', e.agentId ?? null)
    return ran
  })

  // A server-side review tool never reaches tool.call: it shows only in the assistant's rows.
  // Only response rows carry them. A managed plugin may pass user plugins over on other doors.
  on('session.append', { door: 'response' }, async ($, e, next) => {
    if (!e.agentId && e.message.type === 'assistant') {
      const a = await getArchitect($)
      // Consults this row opened: their result may be in the same row, after the stale read above.
      const opened = new Set<string>()
      for (const block of e.message.content as unknown as readonly ServerBlock[]) {
        if (block.type === 'server_tool_use' && block.name && block.id && ARCHITECT.test(block.name)) {
          if (a.seen.includes(block.id)) continue
          const id = block.id
          await update($, architect, x => {
            const y = normalize(DEFAULT_ARCHITECT, x)
            return { ...y, seen: [...listOf<string>(y.seen), id].slice(-60) }
          })
          opened.add(id)
          await consultStarted($, id, `${block.name} tool`)
        } else if (block.type.endsWith('_tool_result') && block.tool_use_id) {
          const id = block.tool_use_id
          const isOpen = opened.has(id) || (await getArchitect($)).consults.some(c => c.id === id && c.endAt === null)
          if (isOpen) await consultEnded($, null, id)
        }
      }
    }
    return next(e)
  })

  on('agent.spawn', async ($, e, next) => {
    const started = await next(e)
    if (!e.parentAgentId) await noteMode($, e.permissionMode)
    if (started.deny !== undefined || !started.agentId) return started
    const id = started.agentId
    if (ARCHITECT.test(e.subagentType)) {
      await update($, architect, a => {
        const x = normalize(DEFAULT_ARCHITECT, a)
        return { ...x, ids: [...listOf<string>(x.ids), id].slice(-40) }
      })
      await update($, loops, l => listOf<Loop>(l).filter(x => x.id !== id))
      await consultStarted($, id, e.subagentType.split(':').pop() ?? 'agent')
      return started
    }
    const card: AgentCard = {
      ...normalizeCard({}),
      id,
      type: e.name ?? e.subagentType,
      model: started.model,
      // Kept whole for the expanded card, so masked and cleaned here rather than by a cut.
      description: stripControl(redact(e.description ?? '')),
      spawnedAt: await $.clock.now(),
    }
    // Decided in the write: a resume whose first step already put its card back to running is not logged again.
    let isNew = true
    let isResumed = false
    await update($, agents, list => {
      const cards = listOf<unknown>(list).map(normalizeCard)
      const known = cards.find(c => c.id === id)
      isNew = known === undefined
      isResumed = known !== undefined && known.status !== 'running'
      return addCard(cards, card)
    })
    if (isNew) await update($, turn, t => ({ ...normalize(DEFAULT_TURN, t), agents: normalize(DEFAULT_TURN, t).agents + 1 }))
    await update($, loops, l => listOf<Loop>(l).filter(x => x.id !== id))
    if (isNew || isResumed) await say($, shorten(cardTitle(card), 12), isNew ? `spawned · ${card.type}` : 'resumed', 'info', id)
    return started
  })

  on('turn.complete', { turnId: /^/ }, async ($, e, next) => {
    const done = await next(e)
    const id = e.agentId
    const now = await $.clock.now()
    if (!id) {
      const [t, cost] = await Promise.all([getTurn($), costNow($)])
      const r = receiptOf(t, {
        durationMs: e.durationMs,
        costNow: cost,
        reason: e.reason,
      })
      await update($, receipt, () => r, { lasts: 'transcript' })
      await update($, main, m => ({ ...normalize(DEFAULT_MAIN, m), isRunning: false }), { lasts: 'transcript' })
      // Not waited for: reading the chat's files takes a moment.
      void countCost($, counting).catch(() => undefined)
      return done
    }
    if ((await getArchitect($)).ids.includes(id)) {
      await consultEnded($, e.answer, id)
      return done
    }
    const cards = await getCards($)
    if (cards.some(c => c.id === id)) {
      const status = e.reason === 'answer' ? 'done' : e.reason === 'aborted' ? 'stopped' : 'failed'
      await update($, agents, list =>
        listOf<unknown>(list)
          .map(normalizeCard)
          .map(c => (c.id === id ? { ...c, status, endedAt: now, answer: shorten(redact(e.answer), 400) } : c)),
      )
      // This run's own length: a resumed agent's card clock also spans the idle time between runs.
      const took = fmtDuration(e.durationMs)
      await say($, await whoIs($, id), status === 'done' ? `done · ${took}` : status, status === 'done' ? 'done' : 'error', id)
    } else {
      await update($, loops, l => listOf<Loop>(l).map(x => (x.id === id ? { ...x, isDone: true, lastAt: now } : x)))
    }
    return done
  })

  // ---------------------------------------------------------------- drawing

  // After a surface module faults on a surface, this load draws it there as plain text; the other
  // module, and other surfaces, keep theirs. Keyed by faultKey: `desktop:rail.tsx`. `ui.fault` came in
  // Claude Code 2.1.289, and an older engine refuses to load a module that hooks it.
  const faulted = new Set<string>()
  on('ui.fault', async ($, e, next) => {
    const key = faultKey(e.surface, e.module)
    if (e.requestId === PANE && !faulted.has(key)) {
      faulted.add(key)
      $.ui.log(`hivemind: ${e.module} faulted on ${e.surface} (${e.phase}: ${e.reason}); drawing it without animation`)
      $.ui.invalidate('ui.render')
    }
    return next(e)
  })

  // Text's `mono` came in Claude Code 2.1.299, after the 2.1.289 Flightdeck supports. An older engine refuses
  // the prop ("Text prop "mono" is not allowed"): a connector drawn with it unmounts the pane, from the first
  // prompt on, when the first connector appears (#28). So the connectors ask for the face only where the
  // engine says it is that new, read once per load.
  let monoRead: Promise<boolean> | null = null

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const els = $.ui.resolve(e)
    const { Box, Text, Button, Select } = els
    const hasClient = 'Client' in els
    const hasRail = hasClient && !faulted.has(faultKey(e.surface, 'rail.tsx'))
    const hasClock = hasClient && !faulted.has(faultKey(e.surface, 'elapsed.tsx'))
    const look = await read($, lookAtom)
    const mode = await read($, windowModeAtom)
    // On a window the mod painted, the panel takes the window's own colours, and a theme's own things where pictures are drawn.
    const isPainted = e.surface === 'desktop' || e.surface === 'mobile'
    const themeName = await read($, themeAtom)
    const theme = isPainted && mode !== null && themeName !== null ? THEMES[themeName](mode) : null
    const C = theme?.ink ?? colorsFor(isPainted ? mode : null)
    const art = 'Svg' in els ? (theme?.art ?? null) : null
    const [m, stored, a, g, cards, lp, lines, t, r, v, now, mono, sc, pu, wt, spendKept] = await Promise.all([
      getMain($),
      getUsage($),
      getArchitect($),
      getGate($),
      getCards($),
      getLoops($),
      getLog($),
      getTurn($),
      read($, receipt),
      getView($),
      $.clock.now(),
      (monoRead ??= readMono($)),
      getScore($),
      getPulse($),
      read($, waiting),
      read($, costKept),
    ])
    // A limit whose reset has passed is a window that ended: its reading is left out until the next measurement brings one.
    const u = { ...stored, limits: stored.limits.filter(l => l.resetsAt === null || l.resetsAt === undefined || l.resetsAt > now) }
    // What the session has cost in all, read once for this drawing.
    const spent = spentOf(spendKept)
    const minuteNow = Math.floor(now / 60_000)
    // The box stays while its longest period holds a call: hidden with a shorter one empty, its menu could not be reached.
    const pulseLive = pu.some(b => b.at > minuteNow - LONGEST)
    const fiveHour = u.limits.find(l => l.kind === 'five_hour')
    const level = levelOf(sc.xp)
    const nextExtra = EXTRAS.find(x => x.level > level.level)
    // The waiting box's marker blinks only where the client can; else a plain ▶.
    const hasBlink = hasClient && !faulted.has(faultKey(e.surface, 'blink.tsx'))
    // The body's own width, down to the narrowest dock Claude Code seats (24): a wider drawing is cut off at the frame.
    const W = Math.max(24, e.props.bodyColumns)
    const layout = v.layout ?? 'auto'
    const isWide = layout === 'wide' || (layout === 'auto' && W >= 110)
    const colW = isWide ? Math.floor((W - 2) / 2) : W
    const modelName = prettyModel(m.model)
    const viewed = e.props.view?.agentId ?? null
    const advising = isAdvising(a)
    const running = cards.filter(c => c.status === 'running')
    const showArchitect = a.consults.length > 0 || a.ids.length > 0
    // A panel with nothing to show yet takes no room: most sessions never spawn an agent.
    const isEmpty: Record<Panel, boolean> = {
      main: false,
      fuel: u.limits.length === 0,
      architect: !showArchitect,
      gate: g.recent.length === 0 && gateSummary(g).total === 0,
      agents: cards.length === 0,
      loops: lp.length === 0,
      receipt: !m.isRunning && !r,
      level: false,
      pulse: !pulseLive,
      spend: spent === null || spent < 0.01,
      log: false,
    }
    const panels = cfg.panels.filter(p => !isEmpty[p])
    const decider = m.mode === 'auto' ? 'classifier' : 'you'

    // A connector between panels: animated while its flow is live, a dim line otherwise.
    const rail = (key: string, active: boolean, color: string, width: number, marks: number[] = [], isMerge = false) =>
      hasRail ? (
        <els.Client
          key={key}
          module="./rail.tsx"
          width={width}
          height={1}
          props={{ active, width, color, dim: C.line, marks, isMerge, mono }}
        />
      ) : (
        <Text color={C.line} {...(mono ? { mono: true } : {})}>
          {'─'.repeat(Math.max(1, width))}
        </Text>
      )

    // A start time of 0 is unknown (state saved before it was recorded): no clock, not decades.
    const clock = (key: string, since: number, endAt: number | null, color: string) =>
      since <= 0 ? (
        <Text color={color}>—</Text>
      ) : hasClock ? (
        <els.Client key={key} module="./elapsed.tsx" props={{ since, now, endAt, color }} />
      ) : (
        <Text color={color}>{fmtTimer((endAt ?? now) - since)}</Text>
      )

    const isTerminal = e.surface === 'terminal'
    // A row of marks (gate checks, loop dots), sized by `marksIn`. Should a surface draw them wider
    // still, the row is cut at its box rather than running past it.
    const markRow = (marks: RenderChildren, lead = 0) => (
      <Box overflow="hidden" {...(lead ? { marginLeft: lead } : {})}>
        <Text wrap="truncate-start">{marks}</Text>
      </Box>
    )
    // A terminal's border row stands apart from the text above it; a graphical surface draws the
    // border flush against it, so the legend keeps one row of air there.
    const legendGap = isTerminal ? 0 : 1
    // Half a row between boxes that no connector joins. A terminal has no half rows: there they stand together, as before, and only the log stands off.
    const boxGap = isTerminal ? 0 : 0.5

    // A line of coloured pieces, drawn as a row of boxes the way the log draws its lines. A Text nesting
    // coloured Texts truncates as one line in a terminal, but the desktop app wraps each nested piece on its
    // own, lays truncating ones out as blocks of their own, and collapses runs of spaces. So pieces sit `gap`
    // cells apart (a piece's `lead` adds more), each keeps its width, and pieces that don't fit in `room` are
    // left out from the end; or a piece marked `fill` (one span) truncates to what the others leave.
    // With a theme, a span may be a picture instead, `cells` wide; a text with `cells` keeps that much room.
    type Span = { text: string; color?: string; dim?: boolean; bold?: boolean; cells?: number; picture?: RenderChildren }
    type Piece = { spans: Span[]; lead?: number; fill?: boolean }
    const styleOf = (s: Span) => ({
      ...(s.color ? { color: s.color } : {}),
      ...(s.dim ? (s.color ? { dimColor: true } : { color: C.dim }) : {}),
      ...(s.bold ? { bold: true } : {}),
    })
    const widthOf = (p: Piece) => p.spans.reduce((n, s) => n + (s.cells ?? cellWidth(s.text)), 0)
    // The box has a size of its own, as the app takes a picture out while it redraws.
    const pictured = (source: string, alt: string, cells: number, height = ROW) =>
      'Svg' in els ? (
        <Box width={cells} height={height / ROW} flexShrink={0}>
          <els.Svg source={source} alt={alt} height={height} />
        </Box>
      ) : null
    // The marks a text may begin with are a theme's own there.
    const MARKS: Record<string, Mark['kind']> = { '■': 'full', '◆': 'full', '●': 'lit', '○': 'hollow', '◇': 'hollow' }
    const inTheme = (s: Span): Span[] => {
      const text = s.text.trim()
      const kind = MARKS[text[0] ?? '']
      if (!art || !kind || s.picture) return [s]
      const rest = text.slice(1).trim()
      const mark = { text: '', cells: MARK / CELL, picture: pictured(art.marks([{ hue: s.color ?? C.dim, kind }]), text[0]!, MARK / CELL) }
      return rest ? [mark, { ...s, text: rest }] : [mark]
    }
    const spanned = (spans: Span[]) => {
      const parts = spans.flatMap(inTheme)
      if (parts.some(s => s.picture)) {
        return (
          <Box columnGap={0.5}>
            {parts.map(s =>
              s.picture ??
                (s.cells ? (
                  <Box width={s.cells} flexShrink={0}>
                    <Text {...styleOf(s)}>{s.text.trim()}</Text>
                  </Box>
                ) : (
                  <Text {...styleOf(s)}>{s.text.trim()}</Text>
                )),
            )}
          </Box>
        )
      }
      return parts.length === 1 && parts[0] ? <Text {...styleOf(parts[0])}>{parts[0].text}</Text> : <Text>{parts.map(s => <Text {...styleOf(s)}>{s.text}</Text>)}</Text>
    }
    // How much of something is used: `cells` blocks, or a theme's bar, `wide` columns of it. Its words follow it.
    const LABEL = 4.5
    const meter = (o: { label: string; pct: number; cells: number; wide: number; after: Span; pace?: number | undefined }): Span[] => {
      const isHot = o.pct >= 80
      if (art) {
        const source = art.bar(o.wide * CELL, o.pct / 100, { isHot, isMoving: m.isRunning, pace: o.pace })
        const alt = o.pace === undefined ? 'used' : `used, ${Math.round(o.pace * 100)}% of the time gone`
        return [{ text: o.label, dim: true, cells: Math.max(LABEL, cellWidth(o.label) + 0.5) }, { text: '', cells: o.wide, picture: pictured(source, alt, o.wide) }, o.after]
      }
      const g = gauge(o.pct, o.cells)
      return [{ text: `${o.label} `, dim: true }, { text: g.on, color: isHot ? C.warn : C.main }, { text: g.off, color: C.faint }, o.after]
    }
    // A theme's bar gets what the words beside it leave, the same in every panel, so that all of them end on one line.
    const wideIn = (room: number) => Math.max(6, Math.min(24, room - 21))
    // What a theme puts behind a panel and over its edge. The panel stands on it as it is.
    const edged = (hue: string) => (theme ? mix(hue, theme.ink.fill, 0.4) : hue)
    const framed = (hue: string, w: number, panel: RenderChildren, top = 0) =>
      art && 'Svg' in els ? (
        <Box flexDirection="column" width={w} flexShrink={0} marginTop={top}>
          {/* A column, as the app centers a picture in a row. */}
          <Box position="absolute" flexDirection="column" top={0} left={0} right={0} bottom={0} overflow="hidden">
            {/* On its own the picture would be pressed flat, down to the height of the panel. */}
            <Box flexDirection="column" flexShrink={0}>
              <els.Svg source={art.fill(w * CELL, hue)} alt="" height={FILL_HEIGHT} />
            </Box>
          </Box>
          {/* The edges are in here with the panel: only a box that holds a floating one is painted over the one behind it.
              A row, so that a card is as tall as the tallest beside it. */}
          <Box flexGrow={1}>
            {panel}
            {([true, false] as const).map(isTop => (
              <Box position="absolute" flexDirection="column" {...(isTop ? { top: -OUT / ROW } : { bottom: -OUT / ROW })} left={-OUT / CELL} right={-OUT / CELL} height={EDGE / ROW}>
                <els.Svg source={art.edge(w * CELL, hue, isTop)} alt="" height={EDGE} />
              </Box>
            ))}
          </Box>
        </Box>
      ) : (
        panel
      )
    const line = (pieces: (Piece | null)[], room: number, gap = 1, justify?: 'center') => {
      const all = pieces.filter((p): p is Piece => p !== null)
      const shown = all.some(p => p.fill) ? all : all.slice(0, piecesThatFit(all.map(p => ({ width: widthOf(p), lead: p.lead })), room, gap))
      return (
        <Box width={room} columnGap={gap} overflow="hidden" {...(justify ? { justifyContent: justify } : {})}>
          {shown.map(p => {
            const lead = p.lead ? { marginLeft: p.lead } : {}
            if (p.fill && p.spans[0]) {
              return (
                <Text {...styleOf(p.spans[0])} wrap="truncate">
                  {p.spans[0].text}
                </Text>
              )
            }
            return (
              <Box flexShrink={0} {...lead}>
                {spanned(p.spans)}
              </Box>
            )
          })}
        </Box>
      )
    }

    // ---- main
    const effortN = { low: 1, medium: 2, high: 3, xhigh: 4, max: 4 }[m.effort] ?? 0
    const ctxFill = contextFill(u)
    // The limits sit in the fuel panel when it is shown; the main box keeps them only when it is left out.
    const mainLimits = cfg.panels.includes('fuel') ? [] : u.limits
    // The cost sits in the spend box when it is shown; the main box keeps it only when that box is left out.
    const mainCost = cfg.panels.includes('spend') ? null : spent
    const mainPanel = (w: number) => (
      <Box flexDirection="column" borderStyle="round" borderColor={edged(C.main)} paddingX={1} width={w}>
        <Box justifyContent="space-between">
          <Text color={C.main} bold wrap="truncate">
            {modelName} · main
          </Text>
          <Box flexShrink={0}>
            {spanned([wt ? { text: '● waiting', color: C.amber } : m.isRunning ? { text: '● working', color: C.main } : { text: '○ idle', color: C.dim }])}
          </Box>
        </Box>
        {line(
          [
            {
              spans: [
                { text: 'effort ', dim: true },
                art
                  ? { text: '', cells: EFFORT / CELL, picture: pictured(art.effort(effortN, 4), `${effortN} of 4`, EFFORT / CELL) }
                  : { text: `${'▮'.repeat(effortN) + '▯'.repeat(4 - effortN)} `, color: C.main },
                { text: m.effort || '—', color: C.main, bold: true },
              ],
            },
            m.mode ? { spans: [{ text: `mode ${m.mode}`, dim: true }] } : null,
            { spans: [{ text: `${m.steps} req`, dim: true }] },
          ],
          w - 4,
          3,
        )}
        {ctxFill.pct !== null
          ? line(
              [
                {
                  spans: meter({
                    label: 'ctx',
                    pct: ctxFill.pct,
                    cells: 10,
                    wide: wideIn(w - 4 - (u.compactions > 0 ? 2 + cellWidth(compactMark(u)) : 0)),
                    after: { text: ` ${Math.round(ctxFill.pct)}%`, bold: true },
                  }),
                },
                u.tokens !== null ? { spans: [{ text: `${kTokens(u.tokens)}/${kTokens(ctxFill.window)}`, dim: true }] } : null,
                u.compactions > 0 ? { spans: [{ text: compactMark(u), color: C.amber }], lead: 1 } : null,
                // Left out first when the line is short; the ~ in the mark still says it.
                u.compactions > 0 && u.isCompactEstimate ? { spans: [{ text: '(estimated)', color: C.faint }] } : null,
              ],
              w - 4,
            )
          : null}
        {mainCost !== null || mainLimits.length > 0
          ? line(
              [
                mainCost !== null ? { spans: [{ text: fmtUsd(mainCost), color: C.text }] } : null,
                ...mainLimits.slice(0, 2).map((l, i): Piece => {
                  // The time to each reset where the line has room for it: both windows fit from 56 columns,
                  // so a wide pane's half column (59 at 120) has them; a window that doesn't fit is left out.
                  const resetIn = w >= 56 ? fmtResetIn(l.resetsAt, now) : ''
                  return {
                    lead: i > 0 ? 1 : mainCost !== null ? 2 : 0,
                    spans: meter({ label: limitLabel(l.kind), pct: l.pct, cells: 5, wide: 6, after: { text: ` ${Math.round(l.pct)}%${resetIn ? ` ↻${resetIn}` : ''}`, dim: true } }),
                  }
                }),
              ],
              w - 4,
            )
          : null}
        {m.speed && art?.speed && w >= 40 ? (
          <Box justifyContent="space-between">
            <Text color={C.dim}>{`last req  ${fmtSpeed(m.speed)}`}</Text>
            {pictured(art.speed((w - 28) * CELL, quickness(m.speed)), 'the sooner it began, the more there is', w - 28)}
          </Box>
        ) : m.speed ? (
          <Text color={C.dim} wrap="truncate">{`last req  ${fmtSpeed(m.speed)}`}</Text>
        ) : null}
      </Box>
    )

    // ---- architect
    const lastConsult = a.consults[a.consults.length - 1]
    const architectPanel = (w: number) => {
      // Both ends are anchors (the first consult, now): should it run past its box, it asks to lose the middle.
      const tl = consultTimeline(a, now, Math.max(8, w - 4))
      return (
        <Box flexDirection="column" borderStyle="round" borderColor={edged(C.arch)} paddingX={1} width={w}>
          <Box justifyContent="space-between">
            <Text color={C.arch} bold wrap="truncate">
              ARCHITECT · {advising ? 'advising' : 'on call'}
            </Text>
            <Box flexShrink={0}>
              <Text>
                <Text color={C.dim}>consults </Text>
                <Text color={C.arch} bold>
                  {a.consults.length}
                </Text>
              </Text>
            </Box>
          </Box>
          {art ? (
            pictured(art.consults((w - 4) * CELL, tl, advising), 'when the architect was asked', w - 4)
          ) : (
            <Text color={C.arch} wrap="truncate-middle" {...(isPainted && mono ? { mono: true } : {})}>
              {tl}
            </Text>
          )}
          {lastConsult ? (
            <Text color={C.dim} wrap="truncate">
              {advising
                ? `consulting since ${fmtClock(lastConsult.at)}`
                : `last ${fmtDuration(now - (lastConsult.endAt ?? lastConsult.at))} ago · took ${fmtDuration((lastConsult.endAt ?? now) - lastConsult.at)}`}
            </Text>
          ) : (
            <Text color={C.dim}>not consulted yet</Text>
          )}
          <Box flexWrap="wrap" columnGap={2}>
            {(['before a plan', 'error repeats', 'before done'] as const).map(mo => {
              const isOn = lastConsult?.moment === mo
              return spanned([{ text: `${isOn ? '◆' : '◇'} ${mo}`, color: isOn ? C.arch : C.dim, bold: isOn }])
            })}
            <Text color={C.faint}>(inferred)</Text>
          </Box>
          {a.lastAdvice ? (
            <Text color={C.arch} wrap="truncate">
              » {a.lastAdvice}
            </Text>
          ) : null}
        </Box>
      )
    }

    // ---- gate
    const s = gateSummary(g)
    const verdictColor = (c: Check) =>
      c.verdict === 'rule' ? C.gate : c.verdict === 'cleared' ? C.cleared : c.verdict === 'ask' ? C.amber : C.warn
    const checkMark = (c: Check) => (
      <Text color={verdictColor(c)} dimColor={c.inSubagent}>
        {c.verdict === 'deny' ? '✗' : '■'}
      </Text>
    )
    const checksIn = (cells: number) => Math.floor((cells * CELL) / CHECK)
    const checkRow = (strip: Check[]) =>
      art
        ? pictured(
            art.checks(strip.map(c => ({ hue: verdictColor(c), isDim: c.inSubagent, isDenied: c.verdict === 'deny' }))),
            `the last ${plural(strip.length, 'check')}`,
            (strip.length * CHECK) / CELL,
          )
        : markRow(strip.map(checkMark))
    const gatePanel = (w: number) => {
      const strip = g.recent.slice(-Math.max(8, art ? checksIn(w - 4) : marksIn(w - 4, isTerminal)))
      const open = v.gateOpen
      // The totals in words where they all fit, in numbers alone where they don't: the colours say which is which.
      const totalsOf = (isShort: boolean): Piece[] => [
        { spans: [{ text: '■', color: C.gate }, { text: isShort ? ` ${s.rule}` : ` ${s.rule} allowed`, dim: true }] },
        { spans: [{ text: '■', color: C.cleared }, { text: isShort ? ` ${s.cleared}` : ` ${s.cleared} ${decider}`, dim: true }] },
        ...(s.ask > 0 ? [{ spans: [{ text: isShort ? `■ ${s.ask}` : `■ ${s.ask} pending`, color: C.amber }] }] : []),
        { spans: [{ text: isShort ? `✗ ${s.deny}` : `✗ ${s.deny} denied`, color: s.deny > 0 ? C.warn : C.dim }] },
      ]
      const words = totalsOf(false)
      const isShort = piecesThatFit(words.map(p => ({ width: widthOf(p) })), w - 4, 2) < words.length
      const totals = isShort ? totalsOf(true) : words
      return (
        <Box flexDirection="column" borderStyle="round" borderColor={edged(C.gate)} paddingX={1} width={w}>
          <Box justifyContent="space-between">
            <Text color={C.gate} bold wrap="truncate">
              GATE · permissions
            </Text>
            <Box flexShrink={0}>
              <Text color={C.dim}>{plural(s.total, 'check')}</Text>
            </Box>
          </Box>
          {strip.length === 0 ? <Text color={C.faint}>no checks yet</Text> : checkRow(strip)}
          {line(
            [
              ...totals,
              !isShort && w >= 80 && g.recent.some(c => c.inSubagent) ? { spans: [{ text: 'dim: in subagents', color: C.faint }] } : null,
            ],
            w - 4,
            2,
          )}
          {/* Below about 44 columns the three rows' buttons take two lines rather than run past the box. */}
          <Box columnGap={2} flexWrap="wrap">
            {(['file', 'shell', 'other'] as const).map((b: Bucket) => {
              const tl = g.totals[b]
              const n = tl.rule + tl.ask + tl.cleared + tl.deny
              return (
                <Button
                  key={`gate-${b}`}
                  plain
                  hotkey={b[0]}
                  label={`${b} ${n}${open === b ? ' ▾' : ''}`}
                  dimColor={n === 0}
                  onPress={() => update($, view, x => ({ ...normalize(DEFAULT_VIEW, x), gateOpen: normalize(DEFAULT_VIEW, x).gateOpen === b ? null : b }))}
                />
              )
            })}
          </Box>
          {open
            ? g.recent
                .filter(c => c.bucket === open)
                .slice(-LISTED)
                .map(c => (
                  // The verdict sits in a box of its own width, not padded with spaces, which a graphical surface collapses.
                  <Box width={w - 4} columnGap={1} overflow="hidden">
                    <Box width={12} flexShrink={0}>
                      {spanned([
                        { text: c.verdict === 'deny' ? '✗ ' : '■ ', color: verdictColor(c) },
                        { text: c.verdict === 'rule' ? 'allowed' : c.verdict === 'cleared' ? decider : c.verdict === 'ask' ? 'pending' : 'denied', dim: true },
                      ])}
                    </Box>
                    <Text {...(c.inSubagent ? { color: C.dim } : {})} wrap="truncate">
                      {shorten(c.detail, Math.max(10, w - 18))}
                    </Text>
                  </Box>
                ))
            : null}
        </Box>
      )
    }

    // ---- fuel: the plan limits, and when the five-hour one runs out at this pace
    const fuelHue = u.limits.some(l => l.pct >= 80) ? C.amber : C.main
    const fuelPanel = (w: number) => {
      const pace = fiveHour ? emptyAt(fiveHour, now) : null
      return (
        <Box flexDirection="column" borderStyle="round" borderColor={edged(fuelHue)} paddingX={1} width={w}>
          <Text color={fuelHue} bold wrap="truncate">
            FUEL
          </Text>
          {u.limits.slice(0, 2).map(l => {
            const resetIn = fmtResetIn(l.resetsAt, now)
            const bar: Piece = {
              spans: meter({
                label: limitLabel(l.kind),
                pct: l.pct,
                cells: 10,
                wide: wideIn(w - 4),
                after: { text: ` ${Math.round(l.pct)}%`, bold: true },
                pace: paceOf(l, now),
              }),
            }
            const reset = resetIn ? `↻${resetIn}` : ''
            // At the right edge, as the other boxes' own notes are; left out where the bar needs the room.
            const hasReset = reset !== '' && widthOf(bar) + 2 + cellWidth(reset) <= w - 4
            return (
              <Box justifyContent="space-between">
                {line([bar], hasReset ? w - 6 - cellWidth(reset) : w - 4)}
                {hasReset ? (
                  <Box flexShrink={0}>
                    <Text color={C.dim}>{reset}</Text>
                  </Box>
                ) : null}
              </Box>
            )
          })}
          {pace !== null ? (
            <Text color={pace === 'lasts' ? C.dim : C.amber} wrap="wrap">
              {pace === 'lasts' ? 'at this pace: lasts until the reset' : (fiveHour?.pct ?? 0) >= 100 ? 'used up until the reset' : `at this pace: empty around ${fmtHour(pace)}`}
            </Text>
          ) : null}
        </Box>
      )
    }

    // ---- level: what the pet has earned, and the next thing it wears
    const lvlGauge = gauge((level.into * 100) / level.needs, 10)
    const xp = `${level.into}/${level.needs} XP`
    const hoard = (cells: number): Span[] | null =>
      art && [{ text: '', cells, picture: pictured(art.level(cells * CELL, level.into / level.needs), 'the way to the next level', cells) }]
    const levelPanel = (w: number) => (
      <Box flexDirection="column" borderStyle="round" borderColor={edged(C.arch)} paddingX={1} width={w}>
        <Box justifyContent="space-between">
          <Text color={C.arch} bold wrap="truncate">
            {`LEVEL ${level.level}`}
          </Text>
          {isPetOn ? (
            <Box flexShrink={1} overflow="hidden">
              <Text color={C.dim} wrap="truncate">
                {nextExtra ? `next: ${nextExtra.name}` : 'all earned'}
              </Text>
            </Box>
          ) : null}
        </Box>
        {line(
          [
            { spans: hoard(Math.min(36, w - 5 - cellWidth(xp))) ?? [{ text: lvlGauge.on, color: C.arch }, { text: lvlGauge.off, color: C.faint }] },
            { spans: [{ text: xp }], fill: true },
          ],
          w - 4,
          1,
        )}
        <Text color={C.dim} wrap="truncate">
          {`tests ${sc.tests} · commits ${sc.commits} · merges ${sc.merges}`}
        </Text>
      </Box>
    )

    // ---- pulse: the calls of the period picked in its menu, red for what failed
    const pulsePanel = (w: number) => {
      const period = PERIODS.find(p => p.minutes === v.pulseFor) ?? PERIODS[0]
      // Where its bars do not fit, there are fewer, each standing for a multiple of that time.
      const per = period.per * Math.ceil(period.minutes / period.per / (w - 4))
      const list = bars(pu, minuteNow, Math.ceil(period.minutes / per), per)
      const calls = list.reduce((n, b) => n + b.calls, 0)
      const errors = list.reduce((n, b) => n + b.errors, 0)
      const hue = (b: { calls: number; errors: number }) => (b.errors > 0 ? C.warn : b.calls === 0 ? C.faint : C.gate)
      const runs: { text: string; color: string }[] = []
      for (const b of list) {
        const color = hue(b)
        const last = runs[runs.length - 1]
        if (last && last.color === color) last.text += b.glyph
        else runs.push({ text: b.glyph, color })
      }
      const word = calls === 1 ? 'action' : 'actions'
      const said = (
        <Text>
          <Text color={C.text}>{`${calls} ${word}`}</Text>
          {errors > 0 ? <Text color={C.dim}>{' · '}</Text> : null}
          {errors > 0 ? <Text color={C.warn}>{`${errors} failed`}</Text> : null}
        </Text>
      )
      // A drawing cannot use a theme's colour names: where the window is not painted, it takes the dark look's hex.
      const ink = C.gate.startsWith('#') ? C : WINDOW_COLORS.dark
      const alt = `${calls} ${word}${errors > 0 ? `, ${errors} failed` : ''} in the last ${period.label.replace(/^1 /, '')}`
      return (
        <Box flexDirection="column" borderStyle="round" borderColor={edged(C.gate)} paddingX={1} width={w}>
          <Box justifyContent="space-between">
            {w >= 56 ? (
              <Text>
                <Text color={C.gate} bold>
                  PULSE
                </Text>
                <Text>{'  '}</Text>
                {said}
              </Text>
            ) : (
              <Text color={C.gate} bold>
                PULSE
              </Text>
            )}
            <Box flexShrink={0}>
              <Select
                key="pulse-for"
                label="last"
                value={String(period.minutes)}
                options={PERIODS.map(p => ({ value: String(p.minutes), label: p.label }))}
                onSelect={value => update($, view, x => ({ ...normalize(DEFAULT_VIEW, x), pulseFor: Number(value) }))}
              />
            </Box>
          </Box>
          {w >= 56 ? null : said}
          {isTerminal ? (
            <Box overflow="hidden">
              <Text wrap="truncate">
                {runs.map(r => (
                  <Text color={r.color}>
                    {r.text}
                  </Text>
                ))}
              </Text>
            </Box>
          ) : (
            // A surface without a picture element (the terminal's table has none) says the sentence in words. The box
            // has a height of its own, as the app takes the picture out while it redraws: without it, a scroll near the end is pulled back.
            'Svg' in els ? (
              <Box flexDirection="column" height={art ? PULSE / ROW : 3} flexShrink={0}>
                <els.Svg source={art ? art.pulse((w - 4) * CELL, list) : blocksSvg(list, ink)} alt={alt} height={art ? PULSE : BLOCKS_HEIGHT} />
              </Box>
            ) : (
              <Text color={C.dim}>{alt}</Text>
            )
          )}
          {isTerminal ? null : (
            <Box justifyContent="space-between">
              <Text color={C.dim}>{`${period.label} ago`}</Text>
              <Text color={C.dim}>now</Text>
            </Box>
          )}
        </Box>
      )
    }

    // ---- spend: this session's cost as the host counts it, and the last turn's when it cost something
    const spendPanel = (w: number) => (
      <Box flexDirection="column" borderStyle="round" borderColor={edged(C.main)} paddingX={1} width={w}>
        <Box justifyContent="space-between">
          <Text>
            <Text color={C.main} bold>
              SPENT
            </Text>
            <Text color={C.dim}>{' this session'}</Text>
          </Text>
          <Box flexShrink={0}>
            <Text color={C.text} bold>
              {fmtUsd(spent ?? 0)}
            </Text>
          </Box>
        </Box>
        {r && r.costDelta !== null ? <Text color={C.dim}>{`last turn ${fmtUsd(r.costDelta)}`}</Text> : null}
      </Box>
    )

    // ---- waiting: the session waits on the person; a boxed row under the title, or a plain first row in mini
    const waitingDetail = (waitsOn: string) => {
      if (waitsOn === 'permission prompt') {
        // Prompts come one at a time: the oldest one whose call is still open is the one the person is asked about.
        const ask = g.recent.find(c => c.verdict === 'ask' && callLoop.has(c.id))
        return ask ? `wants to run: ${ask.detail}` : 'needs your OK'
      }
      if (waitsOn === 'input needed') return 'has a question for you'
      return 'needs your answer'
    }
    const waitingMarker = hasBlink ? (
      <els.Client key="waiting-blink" module="./blink.tsx" props={{ color: C.amber, off: C.line }} />
    ) : (
      <Text color={C.amber}>▶</Text>
    )
    const waitingRow = (w: number, boxed: boolean) => {
      if (!wt) return null
      if (!boxed) {
        return (
          <Box columnGap={1} overflow="hidden" width={w}>
            {waitingMarker}
            <Text color={C.amber} bold wrap="truncate">
              WAITING FOR YOU
            </Text>
            <Text color={C.dim} wrap="truncate">
              {waitingDetail(wt.on)}
            </Text>
          </Box>
        )
      }
      return framed(
        C.amber,
        w,
        <Box flexDirection="column" borderStyle="round" borderColor={edged(C.amber)} paddingX={1} width={w}>
          <Box justifyContent="space-between" columnGap={1}>
            <Box columnGap={1} overflow="hidden" flexShrink={1}>
              {waitingMarker}
              <Text color={C.amber} bold wrap="truncate">
                WAITING FOR YOU
              </Text>
            </Box>
            <Box flexShrink={0}>{clock('waiting-clock', wt.since, null, C.amber)}</Box>
          </Box>
          <Text color={C.dim} wrap="truncate">
            {waitingDetail(wt.on)}
          </Text>
        </Box>,
        0.5,
      )
    }

    // ---- agents: cards up to the limit, swimlanes beyond it
    const statusColor = (c: AgentCard) => (c.status === 'failed' ? C.warn : c.status === 'done' ? C.gate : C.agent)
    const glyph = (c: AgentCard) => (c.status === 'running' ? '◐' : c.status === 'done' ? '✓' : c.status === 'failed' ? '✗' : '■')
    const expandOnPress = (id: string) => () =>
      update($, view, x => ({ ...normalize(DEFAULT_VIEW, x), expanded: normalize(DEFAULT_VIEW, x).expanded === id ? null : id }))

    // The way a helper has gone, as a theme draws it, `cells` wide.
    const flight = (c: AgentCard, cells: number, from: number, to: number) => (art ? pictured(art.helper(cells * CELL, from, to, c.status), c.status, cells) : null)

    const agentsPanel = (full: number) => {
      // Cards need 20 columns each; when the pane can't hold the limit, lanes take over.
      const fit = cardsFit(full)
      const useLanes = cards.length > fit
      // A theme puts the lanes in a panel of their own; the cards are panels already.
      const w = art && useLanes ? full - 4 : full
      const isNarrow = w < 40
      const header = (
        <Box justifyContent="space-between" width={w}>
          <Text color={C.agent} bold wrap="truncate">
            {isNarrow ? `AGENTS · ${running.length}/${agentCount(cards)}` : `AGENTS · ${running.length} running · ${agentCount(cards)} total`}
          </Text>
          <Box flexShrink={0}>
            <Text color={C.faint}>{`1-${Math.min(cards.length, useLanes ? 6 : fit)}${isNarrow ? '' : ' expand'}`}</Text>
          </Box>
        </Box>
      )
      if (useLanes) {
        const shown = cards.slice(-6)
        // A lane is its glyph, a label, the bar and a clock: below 34 columns the label narrows, below
        // 36 the bar, so a 24-column pane still holds it. From 40 they are as they always were.
        const labelW = Math.min(17, Math.max(7, w - 17))
        const barW = Math.max(4, w - 11 - labelW)
        const geo = lanes(shown, now, barW)
        const list = (
          <Box flexDirection="column" width={w}>
            {header}
            {agentCount(cards) > shown.length ? <Text color={C.faint}>{`+${agentCount(cards) - shown.length} earlier`}</Text> : null}
            {shown.map((c, i) => {
              const gm = geo[i]
              const isViewed = viewed === c.id
              return (
                <Box columnGap={1}>
                  {/* A window's marks are not all as wide as each other: in a box of their own the lanes still start on one line. */}
                  <Box width={isPainted ? MARK / CELL : 1} flexShrink={0}>
                    {art && !isViewed && c.status === 'running' ? (
                      spanned([{ text: '●', color: C.agent }])
                    ) : (
                      <Text color={statusColor(c)} bold={isViewed}>
                        {isViewed ? '▶' : glyph(c)}
                      </Text>
                    )}
                  </Box>
                  <Box width={labelW} flexShrink={0}>
                    <Button key={`card-${c.id}`} plain hotkey={String(i + 1)} label={shorten(cardTitle(c), labelW - 3)} onPress={expandOnPress(c.id)} />
                  </Box>
                  {flight(c, barW, (gm?.before ?? 0) / barW, ((gm?.before ?? 0) + (gm?.bar ?? 1)) / barW) ?? (
                    <Box flexShrink={0}>
                      {/* One column a character, which only a mono font gives on a window. */}
                      <Text {...(isPainted && mono ? { mono: true } : {})}>
                        <Text color={C.line}>{'·'.repeat(gm?.before ?? 0)}</Text>
                        <Text color={statusColor(c)}>{'━'.repeat(gm?.bar ?? 1)}</Text>
                        <Text color={C.line}>{'·'.repeat(gm?.after ?? 0)}</Text>
                      </Text>
                    </Box>
                  )}
                  {clock(`lane-clock-${c.id}`, c.spawnedAt, c.endedAt, C.dim)}
                </Box>
              )
            })}
          </Box>
        )
        return art
          ? framed(
              C.agent,
              full,
              <Box borderStyle="round" borderColor={edged(C.agent)} paddingX={1} width={full}>
                {list}
              </Box>,
            )
          : list
      }
      const shown = cards.slice(-fit)
      const cardW = Math.max(20, Math.floor((w - (shown.length - 1)) / shown.length))
      const centers = shown.map((_, i) => i * (cardW + 1) + Math.floor(cardW / 2))
      return (
        <Box flexDirection="column" width={w}>
          {header}
          {rail('fan-out', running.length > 0, C.agent, w, centers)}
          <Box columnGap={1}>
            {shown.map((c, i) => {
              const isViewed = viewed === c.id
              const sameModel = !c.model || prettyModel(c.model) === modelName
              const said = cardW >= 26 ? `${glyph(c)} ${c.lastStop === 'max_tokens' ? 'max_tokens' : c.status}` : glyph(c)
              // What its words and its clock leave of the last line.
              const left = cardW - 12 - cellWidth(said)
              return framed(
                c.lastStop === 'max_tokens' ? C.warn : C.agent,
                cardW,
                <Box
                  flexDirection="column"
                  borderStyle={isViewed ? 'double' : 'round'}
                  borderColor={c.lastStop === 'max_tokens' ? C.warn : C.agent}
                  borderDimColor={c.status !== 'running' && !isViewed}
                  width={cardW}
                  paddingX={1}
                >
                  <Button
                    key={`card-${c.id}`}
                    plain
                    hotkey={String(i + 1)}
                    label={titleLines(cardTitle(c), cardW - 7, cardW - 4)[0]}
                    onPress={expandOnPress(c.id)}
                  />
                  <Text bold wrap="truncate">
                    {titleLines(cardTitle(c), cardW - 7, cardW - 4)[1]}
                  </Text>
                  <Text color={C.dim} wrap="truncate">
                    {sameModel ? c.type : `${c.type} · ${prettyModel(c.model)}`}
                  </Text>
                  <Text color={C.dim} wrap="truncate">
                    {c.steps > 0 ? `ctx ${kTokens(c.ctx)} · out ${kTokens(c.out)} · ${c.steps} st` : 'starting…'}
                  </Text>
                  <Box columnGap={1}>
                    <Text color={c.lastStop === 'max_tokens' ? C.warn : statusColor(c)}>
                      {said}
                    </Text>
                    <Box flexShrink={0}>{clock(`card-clock-${c.id}`, c.spawnedAt, c.endedAt, C.dim)}</Box>
                    {left >= 5 ? flight(c, left, 0, 1) : null}
                  </Box>
                </Box>,
              )
            })}
          </Box>
          {rail('merge', running.length > 0, C.agent, w, centers, true)}
        </Box>
      )
    }

    const expandedCard = cards.find(c => c.id === v.expanded)
    const expandedPanel = (w: number) =>
      expandedCard ? framed(
        C.agent,
        w,
        <Box flexDirection="column" borderStyle={art ? 'round' : 'single'} borderColor={edged(C.agent)} paddingX={1} width={w}>
          <Text bold wrap="wrap">
            {expandedCard.description || expandedCard.type}
          </Text>
          <Text color={C.dim} wrap="truncate">
            {`${expandedCard.type} · ${prettyModel(expandedCard.model)} · ${expandedCard.status} · ${expandedCard.steps} steps`}
          </Text>
          {expandedCard.tools.length === 0 ? <Text color={C.faint}>no tool calls yet</Text> : null}
          {expandedCard.tools.map(n => (
            <Text color={n.isError ? C.warn : C.text} wrap="truncate">
              {`${n.isError ? '✗' : '·'} ${n.text}`}
            </Text>
          ))}
          {expandedCard.answer ? (
            <Text color={C.dim} wrap="wrap">
              {`» ${shorten(expandedCard.answer, 240)}`}
            </Text>
          ) : null}
        </Box>,
        0.5,
      ) : null

    // ---- other loops (workflow agents, forks): ids that match no card
    const loopsPanel = (w: number) => {
      const active = lp.filter(l => isLoopActive(l, now)).length
      const isNarrow = w < 40
      const title = isNarrow ? 'LOOPS' : 'OTHER LOOPS'
      const said = isNarrow ? `${lp.length} · ${active} active` : `${lp.length} seen · ${active} active`
      // The dots get what the words leave, and none where that is nothing.
      const free = Math.max(0, w - (art ? 4 : 0) - title.length - said.length - 3)
      const dots = lp.slice(Math.max(0, lp.length - (art ? Math.floor((free * CELL) / MARK) : marksIn(free, isTerminal))))
      const row = (
        <Box width={art ? w - 4 : w} columnGap={1}>
          <Text color={C.agent} bold>{title}</Text>
          <Text color={C.dim} wrap="truncate">{said}</Text>
          {dots.length === 0 ? null : art
            ? pictured(
                art.marks(dots.map(l => (isLoopActive(l, now) ? { hue: C.agent, kind: 'lit' } : l.isDone ? { hue: C.dim, kind: 'full' } : { hue: C.faint, kind: 'hollow' }))),
                `${active} of the last ${dots.length} active`,
                (dots.length * MARK) / CELL,
              )
            : markRow(
                dots.map(l => (
                  <Text color={isLoopActive(l, now) ? C.agent : l.isDone ? C.dim : C.faint}>{isLoopActive(l, now) ? '●' : l.isDone ? '✓' : '○'}</Text>
                )),
                1,
              )}
        </Box>
      )
      return art ? (
        <Box borderStyle="round" borderColor={edged(C.agent)} paddingX={1} width={w}>
          {row}
        </Box>
      ) : (
        row
      )
    }

    // ---- receipt: the turn now, or the last one
    const receiptPanel = (w: number) => {
      const isReview = t.isReviewing
      return (
        <Box flexDirection="column" borderStyle="round" borderColor={edged(C.main)} borderDimColor={!m.isRunning && !isReview} paddingX={1} width={w}>
          {m.isRunning ? (
            <Box width={w - 4} columnGap={1} overflow="hidden">
              <Text color={C.main} wrap="truncate">{`◐ back to ${modelName.toLowerCase()} · turn`}</Text>
              <Box flexShrink={0}>{clock('turn-clock', t.startedAt, null, C.main)}</Box>
              {w >= 60 ? <Text color={C.dim} wrap="truncate">{`· ${plural(t.edits, 'edit')} · ${plural(t.errors, 'error')}`}</Text> : null}
            </Box>
          ) : r ? (
            line(
              [
                { spans: [{ text: r.reason === 'answer' ? '✓' : '✗', color: r.reason === 'answer' ? C.gate : C.warn }] },
                {
                  spans: [
                    {
                      text: `last turn ${fmtDuration(r.durationMs)} · ${plural(r.agents, 'agent')} · ${plural(r.edits, 'edit')} · ${plural(r.errors, 'error')}`,
                    },
                  ],
                  fill: true,
                },
                r.costDelta !== null && !cfg.panels.includes('spend') ? { spans: [{ text: `· +${fmtUsd(r.costDelta)}`, color: C.main }] } : null,
              ],
              w - 4,
            )
          ) : (
            <Text color={C.faint}>no turn finished yet</Text>
          )}
          {isReview ? (
            <Text color={C.arch} wrap="wrap">
              architect reviewing before done (inferred)
            </Text>
          ) : null}
        </Box>
      )
    }

    // ---- log: whatever rows the other panels leave, 4 to 8
    // The main box's speed line, the legend's gap and the gap above the log are a row each; so are the gaps between the boxes, as half rows rounded up.
    const used = 2 + legendGap + 5 + (m.speed ? 1 : 0) + 1 + (showArchitect ? 6 : 0) + 6 + (v.gateOpen ? 5 : 0) +
      (cards.length > MAX_CARDS ? 3 + Math.min(6, cards.length) : 8) + (expandedCard ? 8 : 0) + (lp.length ? 1 : 0) + 3 +
      (panels.includes('fuel') ? 4 : 0) + (panels.includes('level') ? 5 : 0) + (panels.includes('pulse') ? (isTerminal ? 5 : 8) : 0) +
      (panels.includes('spend') ? 4 : 0) + (wt ? 4 : 0) + (art ? 1 + (lp.length ? 2 : 0) + (cards.length > MAX_CARDS ? 2 : 0) : 0) + (isTerminal ? 0 : Math.ceil(panels.length / 2))
    const bodyRows = e.props.scroll?.bodyRows ?? e.viewport?.rows ?? 40
    const nLog = logRows(bodyRows, used)
    const shownLines = (viewed ? lines.filter(l => l.agentId === viewed) : lines).slice(-nLog)
    const colorOf = (l: LogLine) =>
      l.kind === 'error' ? C.warn : l.kind === 'consult' ? C.arch : l.who === 'main' ? C.main : l.who === 'gate' ? C.gate : l.who === 'you' ? C.text : C.agent
    // Below 40 columns a line keeps its minute, not its second, and a shorter name.
    const logPanel = (w: number) => (
      <Box flexDirection="column" borderStyle="round" borderColor={edged(C.line)} paddingX={1} {...(art ? {} : { marginTop: boxGap || 1 })} width={w}>
        <Text color={C.dim} bold wrap="truncate">
          {viewed ? 'LOG · this agent' : 'LOG · this session'}
        </Text>
        {shownLines.length === 0 ? <Text color={C.faint}>nothing yet</Text> : null}
        {shownLines.map(l => (
          <Box>
            <Box width={w < 40 ? 6 : 9} flexShrink={0}>
              <Text color={C.faint}>{w < 40 ? fmtClock(l.at).slice(0, 5) : fmtClock(l.at)}</Text>
            </Box>
            <Box width={w < 40 ? 9 : 13} flexShrink={0}>
              <Text color={colorOf(l)} bold wrap="truncate">
                {l.who}
              </Text>
            </Box>
            <Text color={l.kind === 'error' ? C.warn : C.text} wrap="truncate">
              {l.text}
            </Text>
          </Box>
        ))}
      </Box>
    )

    // The color of each panel a theme puts a frame around; the agents' panel sees to its own.
    const HUES: Record<Exclude<Panel, 'agents'>, string> = {
      main: C.main, fuel: fuelHue, architect: C.arch, gate: C.gate, loops: C.agent,
      receipt: C.main, level: C.arch, pulse: C.gate, spend: C.main, log: C.dim,
    }
    const draw = (p: Panel, w: number) => (p === 'agents' ? agentsPanel(w) : framed(HUES[p], w, plain(p, w), p === 'log' ? boxGap || 1 : 0))
    const plain = (p: Exclude<Panel, 'agents'>, w: number) =>
      p === 'main'
        ? mainPanel(w)
        : p === 'fuel'
          ? fuelPanel(w)
          : p === 'architect'
            ? architectPanel(w)
            : p === 'gate'
              ? gatePanel(w)
              : p === 'loops'
                ? loopsPanel(w)
                : p === 'receipt'
                  ? receiptPanel(w)
                  : p === 'level'
                    ? levelPanel(w)
                    : p === 'pulse'
                      ? pulsePanel(w)
                      : p === 'spend'
                        ? spendPanel(w)
                        : logPanel(w)

    // The boxes that stand on their own: no connector before them or after them.
    const isLoose = (p: Panel | undefined) => p === 'fuel' || p === 'level' || p === 'pulse' || p === 'spend'

    // Panels with the flow between them; the agents panel draws its own rails.
    const column = (ps: Panel[], w: number) => {
      // The agents panel only ends in a downward merge rail as stacked cards with none expanded. As
      // swimlanes, or with a card expanded below them, it ends on a plain box, so the panel after it
      // needs the same connector every other box gets rather than butting straight against it.
      // The log's row budget (`used`) has a spare row for lanes; an expanded card's rows are estimated there anyway.
      const agentsEndsConnected = cards.length <= cardsFit(w) && !expandedCard
      return (
        <Box flexDirection="column" width={w}>
          {ps.map((p, i) => {
            const prev = ps[i - 1]
            const link =
              i === 0 ||
              p === 'agents' ||
              (prev === 'agents' && agentsEndsConnected) ||
              p === 'log' ||
              p === 'loops' ||
              prev === 'loops' ||
              isLoose(p) ||
              isLoose(prev)
                ? null
                : rail(`link-${p}`, p === 'architect' ? advising : m.isRunning, p === 'architect' ? C.arch : C.main, w)
            return (
              <Box flexDirection="column" {...(boxGap && i > 0 && !link && p !== 'log' && !(prev === 'agents' && agentsEndsConnected) ? { marginTop: boxGap } : {})}>
                {link}
                {draw(p, w)}
                {p === 'agents' ? expandedPanel(w) : null}
              </Box>
            )
          })}
        </Box>
      )
    }

    // Inline above the prompt (the terminal's main screen), the pane is a summary of at most 8 rows.
    const isMini = layout === 'mini' || (layout === 'auto' && e.props.placement === 'inline')
    if (isMini) {
      const live = [...cards.filter(c => c.status === 'running'), ...cards.filter(c => c.status !== 'running').reverse()].slice(0, 3)
      const counts = `${s.rule} allowed · ${s.cleared} ${decider}${s.ask > 0 ? ` · ${s.ask} pending` : ''} · ${s.deny} denied`
      const free = W - 'gate'.length - 2 - counts.length
      const strip = g.recent.slice(-(art ? Math.max(1, checksIn(free)) : Math.max(4, marksIn(free, isTerminal))))
      return (
        <Box flexDirection="column" width={W}>
          {waitingRow(W, false)}
          {line(
            [
              {
                spans: [
                  { text: modelName, color: C.main, bold: true },
                  { text: m.isRunning ? ' ● working' : ' ○ idle', color: m.isRunning ? C.main : C.dim },
                ],
              },
              ctxFill.pct !== null
                ? {
                    spans: [
                      ...meter({ label: '· ctx', pct: ctxFill.pct, cells: 6, wide: 8, after: { text: ` ${Math.round(ctxFill.pct)}%` } }),
                      ...(u.compactions > 0 ? [{ text: ` ${compactMark(u)}`, color: C.amber }] : []),
                    ],
                  }
                : u.compactions > 0
                  ? { spans: [{ text: compactMark(u), color: C.amber }] }
                  : null,
              spent !== null ? { spans: [{ text: `· ${fmtUsd(spent)}`, dim: true }] } : null,
              showArchitect ? { spans: [{ text: `· architect ${advising ? 'advising' : a.consults.length}`, color: C.arch }] } : null,
            ],
            W,
          )}
          {strip.length > 0 ? (
            <Box columnGap={1}>
              <Text color={C.dim}>gate</Text>
              {checkRow(strip)}
              <Text color={s.deny > 0 ? C.warn : s.ask > 0 ? C.amber : C.dim} wrap="truncate">
                {counts}
              </Text>
            </Box>
          ) : null}
          {live.map(c => (
            <Box columnGap={1}>
              {/* As wide for every mark, so that the names line up. */}
              <Box width={isTerminal ? 1 : 2} flexShrink={0}>
                <Text color={statusColor(c)}>{glyph(c)}</Text>
              </Box>
              <Box width={Math.max(6, W - 30)} flexShrink={0}>
                <Text wrap="truncate">{cardTitle(c)}</Text>
              </Box>
              {c.steps > 0 ? <Text color={C.dim}>{`ctx ${kTokens(c.ctx)}`}</Text> : null}
              {clock(`mini-clock-${c.id}`, c.spawnedAt, c.endedAt, C.dim)}
            </Box>
          ))}
          {agentCount(cards) > live.length ? (
            <Text color={C.faint} wrap="truncate">{`+${agentCount(cards) - live.length} more agents · /hivemind layout compact for all`}</Text>
          ) : null}
          {lp.length > 0 ? (
            <Text color={C.dim} wrap="truncate">{`other loops ${lp.length} · ${lp.filter(l => isLoopActive(l, now)).length} active`}</Text>
          ) : null}
          {!m.isRunning && r ? (
            <Text color={C.dim} wrap="truncate">
              {`last turn ${fmtDuration(r.durationMs)} · ${plural(r.agents, 'agent')} · ${plural(r.edits, 'edit')} · ${plural(r.errors, 'error')}${r.costDelta !== null ? ` · +${fmtUsd(r.costDelta)}` : ''}`}
            </Text>
          ) : null}
        </Box>
      )
    }

    const legend = fitLegend(
      [
        { label: 'main', color: C.main },
        { label: 'agents', color: C.agent },
        { label: 'gate', color: C.gate },
        ...(showArchitect ? [{ label: 'architect', color: C.arch }] : []),
      ],
      W,
    )

    const body = isWide ? (
      <Box flexDirection="column">
        <Box columnGap={2}>
          {column(panels.filter(p => p === 'main' || p === 'fuel' || p === 'architect' || p === 'gate'), colW)}
          {column(panels.filter(p => p === 'agents' || p === 'loops' || p === 'receipt' || p === 'level' || p === 'pulse' || p === 'spend'), colW)}
        </Box>
        {panels.includes('log') ? draw('log', W) : null}
      </Box>
    ) : (
      column(panels, W)
    )

    // The frame's own title names the pane, so HIVEMIND is the first to go, then the architect, who has a panel. A window's
    // capitals are wider than a column.
    const model: Piece = {
      spans: [
        { text: modelName.toUpperCase(), color: C.main, bold: true },
        wt ? { text: ' WAITING', color: C.amber, bold: true } : { text: m.isRunning ? ' WORKS' : ' IDLE', bold: true },
      ],
    }
    const onCall: Piece = {
      spans: [
        { text: '· ', color: C.dim, bold: true },
        { text: 'ARCHITECT', color: C.arch, bold: true },
        { text: advising ? ' ADVISING' : ' ON CALL', bold: true },
      ],
    }
    const withArchitect = showArchitect ? [model, onCall] : [model]
    const titles = [[{ spans: [{ text: 'HIVEMIND', bold: true }, { text: ' ·', color: C.dim, bold: true }] }, ...withArchitect], withArchitect]
    const titleThatFits = titles.find(pieces => pieces.reduce((sum, piece) => sum + widthOf(piece) + 1, -1) * (isPainted ? 1.15 : 1) <= W) ?? [model]

    return (
      <Box flexDirection="column" width={W}>
        {line(titleThatFits, W, 1, 'center')}
        {waitingRow(W, true)}
        <Box key="legend" justifyContent="center" columnGap={2} marginBottom={legendGap} {...(art && wt ? { marginTop: 0.5 } : {})}>
          {legend.map(l => (
            <Box flexShrink={0}>
              {spanned([{ text: '■', color: l.color }, { text: ` ${l.label}`, dim: true }])}
            </Box>
          ))}
        </Box>
        {/* Only where the window takes the colors; a terminal has its own. */}
        {mode !== null && isPainted ? (
          <Box key="look" justifyContent="center" flexWrap="wrap" columnGap={1} marginBottom={1}>
            <Select
              key="theme"
              label="theme"
              value={chosenTheme()}
              options={THEME_NAMES.map(value => ({ value, label: labelOf(value) }))}
              onSelect={value => (isTheme(value) ? chooseTheme($, value) : undefined)}
            />
            {LOOKS.map(name => (
              <Button key={`look-${name}`} variant={name === look ? 'primary' : 'secondary'} onPress={() => chooseLook($, name)}>
                {LOOK_LABELS[name]}
              </Button>
            ))}
          </Box>
        ) : null}
        {body}
      </Box>
    )
  }).catch(async ($, e, next) => {
    // Without this a failed draw leaves the engine's empty pane.
    const { Box, Text } = $.ui.resolve(e)
    const mode = e.surface === 'desktop' || e.surface === 'mobile' ? await read($, windowModeAtom).catch(() => null) : null
    const { warn } = colorsFor(mode)
    return (
      <Box flexDirection="column" width={Math.max(20, e.props.bodyColumns)}>
        <Text bold>HIVEMIND</Text>
        <Text color={warn} wrap="wrap">{`draw failed (${next.error.kind}): ${next.error.message ?? 'no message'}`}</Text>
      </Box>
    )
  })
}
