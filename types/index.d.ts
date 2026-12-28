
// Every colour a skin names. `fg` is body text, `muted` secondary text, `surface` the
// band behind a table header, `zebra` every other table row. `border` is optional: the
// outline around a typed prompt, which follows `muted` until a skin sets it.
export type SkinSlot =
  | 'read'
  | 'write'
  | 'run'
  | 'search'
  | 'web'
  | 'mcp'
  | 'other'
  | 'user'
  | 'fg'
  | 'muted'
  | 'surface'
  | 'zebra'
  | 'border'
  | 'ok'
  | 'err'
  | 'warn'

// The themes there are. Classic is the look Hivemind began with.
export type ThemeName =
  | 'classic'
  | 'retro'
  | 'dragon'
  | 'ninja'
  | 'night-hero'
  | 'iron-king'
  | 'star-map'
  | 'departures'
  | 'tape-deck'
  | 'honeycomb'
  | 'blueprint'
  | 'campfire'
  | 'woodblock'
  | 'cross-stitch'
  | 'comic'
  | 'noodle-bar'
  | 'night-race'
  | 'potion-lab'
  | 'street-art'

// What /skin and the settings pane change. `skin` is a skin's name, or 'off'.
export type Prefs = {
  skin: string
  icons: 'unicode' | 'ascii'
  // Which side the outline around a typed prompt sits on; 'right' matches the desktop app.
  // 'plain' drops the outline for a leading marker.
  prompt: 'left' | 'right' | 'plain'
  // Whose words the spinner and the turn footer show: 'claude' keeps Claude Code's own,
  // whatever the skin says; 'skin' draws the skin's.
  words: 'claude' | 'skin'
  // How inline code reads: 'skin' in the skin's own colour on its band, 'accent' as a red word
  // on the band, as Notion draws it.
  code: 'skin' | 'accent'
  rail: boolean
  // 'text' keeps the skin but draws tables and code as text the desktop can select.
  tables: 'on' | 'text' | 'off'
  shimmer: boolean
  band: boolean
  // When each plan limit resets, beside its meter in the band.
  countdown: boolean
  clipOutput: boolean
  markdown: boolean
  quiet: boolean
  charts: boolean
  // Display formulas as cards and inline TeX as Unicode.
  math: boolean
  // Tables and code in slash-command output drawn the way replies are.
  commands: boolean
  // Shell output as a card: the command, its exit status, stderr apart, long output folded.
  shell: boolean
  // Fenced code on the terminal and shell output in the skin's colours.
  highlight: boolean
  // The model-only note that charts and diagrams draw here.
  hints: boolean
  // Bare URLs as links: OSC 8 where the terminal draws it, anchors on the desktop.
  links: boolean
  // Copy buttons on tables, code, diagrams and whole replies.
  copy: boolean
  // Long code, tables and shell output folded behind a `▾ N more` control.
  fold: boolean
  // Runs of reads and searches drawn open, as if each had been expanded, not as one line.
  expand: boolean
  // The band's Compact button, and its nudge once the context is full enough to be worth it.
  compact: boolean
  // While /skin calm is on, the parts it changed as they were before it, for calm off to
  // put back; null while it is off.
  calm: CalmSnapshot | null
}

// The prefs /skin calm changes: no shimmer, no rail line above each tool row, quiet output.
export type CalmSnapshot = { shimmer: boolean; rail: boolean; quiet: boolean }

// A skin someone made in the settings pane or through their agent: a built-in skin
// with some slots and words changed.
export type CustomSkin = {
  name: string
  label: string
  base: string
  palette: Partial<Record<SkinSlot, string>>
  spinner: string[]
  done: string[]
}

// How full the context window is and how much of each plan limit is spent, in percent,
// as the band above the prompt shows them, and when each limit resets (epoch ms) where known.
export type UsageSnap = { context: number | null; limits: { label: string; percent: number; resetsAt?: number }[] }

/**
 * What the session has cost: `now` is Claude Code's own counter, which starts at zero each time the program does; `past` is what the runs before it came to.
 * `before` is what the chat cost before Hivemind kept a total, counted once from the chat's own files at list prices and part of `past`; missing until counted.
 */
export type Cost = { past: number; now: number; before?: number }

// What one turn did, shown in its footer.
export type TurnStats = { tools: number; added: number; removed: number }

// What this turn did to a file: made it, or changed one that was there.
export type Touch = 'created' | 'edited'

// How a tool row stands: opened or closed by the person, or `auto`, open only when the
// call failed.
export type Disclosure = 'auto' | 'open' | 'closed'

export type Moment = 'before a plan' | 'error repeats' | 'before done'

export type Bucket = 'file' | 'shell' | 'other'

/** rule: settings allowed it. ask: put to the decider, outcome pending. cleared: asked, then ran. deny: refused. */
export type Verdict = 'rule' | 'ask' | 'cleared' | 'deny'

export type Main = {
  model: string
  effort: string
  mode: string
  steps: number
  isRunning: boolean
  /** The main loop's last answered request: time to its first piece of response. Null until one is
   *  measured, absent in older state; a `tokPerS` from older state is ignored. */
  speed?: { ttftMs: number } | null
  /** Whether its steps, and the pulse, hold the time before the mod counted too. */
  isWhole: boolean
}

export type Usage = {
  tokens: number | null
  window: number
  /** The compaction window (`autoCompactWindow`, or the host's own) the host measures context against, when auto-compaction
   *  is on and the window is smaller than the model's; null when none is set or none could be read. */
  compactWindow: number | null
  /** The model window `compactWindow` was read for, so a model switch reads it again; 0 = not read yet. */
  compactFor: number
  /** Reads for this model window that came back with no breakdown or failed; it stops asking at 3. */
  compactMisses: number
  /** `resetsAt`: when the window resets, in ms since the epoch; null when the API gave no time,
   *  absent in state saved before it was kept. */
  limits: { kind: string; pct: number; resetsAt?: number | null }[]
  compactions: number
  /** `compactions` counts main-loop requests that found the context emptied (afterFillRead), not
   *  session.compact calls, which Claude Code's built-in guard keeps from user plugins. */
  isCompactEstimate: boolean
  /** session.compact has reached Flightdeck: from then on the count is that hook's alone. */
  isCompactHooked: boolean
  /** A main-loop response has come back since the context last started over (a new session, a /clear,
   *  a compaction), so `$.session.usage()` reports a fill until the next compaction. */
  hasFill: boolean
}

export type Consult = { id: string; at: number; endAt: number | null; moment: Moment }

export type Architect = { consults: Consult[]; ids: string[]; seen: string[]; lastAdvice: string }

export type Check = {
  id: string
  bucket: Bucket
  verdict: Verdict
  inSubagent: boolean
  detail: string
}

export type Tally = { rule: number; ask: number; cleared: number; deny: number }

export type Gate = { recent: Check[]; totals: Record<Bucket, Tally> }

export type ToolNote = { text: string; isError: boolean }

export type AgentCard = {
  /** Which agent of the session it is, the first being 1. */
  n: number
  id: string
  type: string
  model: string
  description: string
  status: string
  spawnedAt: number
  endedAt: number | null
  /** The agent's context now: input + cache read + cache write of its latest step. */
  ctx: number
  /** Output tokens summed over its steps. */
  out: number
  steps: number
  lastStop: string | null
  tools: ToolNote[]
  answer: string
}

/** A model loop whose id matches no card: a workflow agent, a compaction or a memory fork. */
export type Loop = { id: string; steps: number; lastAt: number; isDone: boolean }

export type LogLine = {
  at: number
  who: string
  text: string
  agentId: string | null
  kind: 'info' | 'error' | 'consult' | 'done'
}

export type Turn = {
  /** Agents started in it. */
  agents: number
  edits: number
  errorStreak: number
  errors: number
  isReviewing: boolean
  startedAt: number
  costAtStart: number | null
}

export type Receipt = {
  durationMs: number
  agents: number
  edits: number
  errors: number
  costDelta: number | null
  reason: string
}

export type Layout = 'auto' | 'compact' | 'wide' | 'mini'

/** `pulseFor` is how many minutes back the pulse looks. */
export type View = { expanded: string | null; gateOpen: Bucket | null; layout: Layout | null; pulseFor: number }

/** How the last turn ended: a count that moves with each one, and whether it ended well. */
export type Ended = { count: number; isGood: boolean }

/** Runs of one kind that failed again and again: a count that moves each time, and whether it still is so. */
export type Stuck = { count: number; isOn: boolean }

/** The kinds of work the pet acts out. */
export type Work =
  | 'thinking' | 'planning' | 'reading' | 'searching' | 'typing' | 'debugging' | 'running' | 'testing' | 'installing'
  | 'building' | 'reviewing' | 'deploying' | 'querying' | 'browsing' | 'asking'
  // Work on models.
  | 'training' | 'evaluating' | 'sorting' | 'chatting' | 'studying' | 'delegating'
  // Work that belongs to one field: security, games, hardware, mobile apps, design, documents, blockchain.
  | 'securing' | 'playing' | 'wiring' | 'launching' | 'designing' | 'publishing' | 'minting'
  // The upkeep of any project: linting and formatting, removing files, a merge conflict, the chat being compacted.
  | 'tidying' | 'deleting' | 'untangling' | 'packing'

/** What the pet makes a show of: tests that passed, code that was pushed, committed or merged, and a step that was refused. */
export type Win = 'trophy' | 'rocket' | 'commit' | 'merged' | 'refused'

/** The newest win of the main session: a count that moves with each one. */
export type Won = { count: number; win: Win; isComeback?: boolean } // `isComeback`: tests that had failed again and again

/** The newest tool call of the main session: a count that moves with each one. */
export type Doing = { count: number; work: Work; isOver: boolean }

/** One agent at work: the kind of work it does now, and how it ended once it is over. */
export type Helper = {
  id: string
  work: Work // the kind of the agent's newest call
  count: number // how many calls the agent has made; each new call counts one more
  isOver: boolean // whether that newest call is over
  end?: 'good' | 'bad'
}

export type PetProps = {
  isWorking: boolean
  ended: Ended
  doing: Doing
  won: Won
  stuck?: Stuck | undefined
  level?: number | undefined // what it has earned decides what it wears
  sign?: { count: number; shown: number; lines: [string, string] } | undefined // the sign to hold up: `count` is its number, `shown` the last one shown in full
  isSpent?: boolean | undefined // a limit is used up and the work stopped for it: the pet sleeps
  background?: Work | undefined // what still runs in the background after the reply has ended: the pet acts it out
  helpers: Helper[] // the agents of the session, each with a little one of its own
  columns: number // of the stage the pet moves on
  isLight: boolean // the window behind the pet
  theme?: ThemeName | undefined // whose outfit it wears; none while the app has its own colors
}

/** One of the things the pet brings in a theme, and where it goes: `right` is how far its right end is from the stage's, `head` how high
 * the pet holds it, on its head or its hat. In pixels. */
export type Spot = { thing: number; right: number; w: number; h: number; head: number }

/** What the pet has set down beside it. `drop` is what it let go of, so far `up` from the floor. Each word of it has an `id` of its own. */
export type Brought = { id: number; things: Spot[]; drop?: Spot & { up: number } }

/** Points earned for real work, kept across sessions, and what they were earned for. */
export type Score = { xp: number; tests: number; commits: number; merges: number }

/** The usage limit sign: `count` moves with each new one, `shown` is the last one held up in full, `limit` is what it is for. */
export type LimitSign = { count: number; shown: number; limit: { kind: string; pct: number; resetsAt: number } | null }

/** Tool calls counted together: `at` is the minute since the epoch, or the first minute of their hour or day once they are older. */
export type Beat = { at: number; calls: number; errors: number }

/** Since when the session waits on the person, and on what. */
export type Waiting = { since: number; on: string }

declare module 'claude-code' {
  interface PluginState {
    'hivemind': {
      prefs: Prefs
      custom: Record<string, CustomSkin>
      startedAt: number
      frame: number
      turns: Record<string, TurnStats>
      duration: StateFamily<number>
      editing: SkinSlot
      usage: UsageSnap
      // What the session has cost, kept across restarts: null until it is read.
      cost: Cost | null
      // The usage band's countdowns by limit label, as last drawn.
      countdowns: Record<string, string>
      isLight: boolean
      // The person's choice for the window, and what the window part painted: null while the app has its own colors.
      look: 'auto' | 'light' | 'dark'
      windowMode: 'light' | 'dark' | null
      // The theme painted on the window: null while the app has its own colors.
      theme: ThemeName | null
      // Whether Hivemind is off, as the saved switch says: null until it is read.
      isOff: boolean | null
      images: StateFamily<boolean>
      quiet: StateFamily<boolean>
      // A shell call's command, for its output card's header: ToolResult does not carry it.
      command: StateFamily<string>
      // Each tool row's chevron, and whether its opened answer shows past the fold.
      disclosure: StateFamily<Disclosure>
      showAll: StateFamily<boolean>
      // Files the turn created or edited, by absolute path, for their colour in rows and prose.
      touched: Record<string, Touch>
      // Per drawing, the keys of the blocks the person unfolded.
      folds: StateFamily<string[]>
      compacting: boolean
      settle: number
      lastReply: string

      main: Main
      deckUsage: Usage
      architect: Architect
      gate: Gate
      agents: AgentCard[]
      loops: Loop[]
      log: LogLine[]
      turn: Turn
      receipt: Receipt | null
      view: View
      deckClosed: boolean

      ended: Ended
      doing: Doing
      won: Won
      stuck: Stuck
      crew: Helper[]
      brought: Brought | null

      score: Score
      limitSign: LimitSign
      // The reset of the usage limit that stopped the work (ms since the epoch), while it is used up.
      spentUntil: number | null
      // What still runs in the background after the reply has ended, as the work the pet acts out.
      background: Work | null
      pulse: Beat[]
      waiting: Waiting | null
    }
  }
}
