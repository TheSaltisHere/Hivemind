// Pure data: defaults, reducers, formatting and layout math. Nothing here touches `$`, so every
// behaviour is testable directly (the test kit cannot raise a subagent's tool call or a
// permission check inside a call; these functions are what the hooks apply).
import type {
  AgentCard,
  Architect,
  Bucket,
  Check,
  Cost,
  Gate,
  LogLine,
  Loop,
  Main,
  Moment,
  Receipt,
  Tally,
  ToolNote,
  Turn,
  Usage,
  View,
} from '../../../types'

// ---------------------------------------------------------------- defaults

/** The agent types and server tools that count as the architect, and the agent cards drawn side by side. */
export const ARCHITECT = /advisor|architect/i
export const MAX_CARDS = 3

export const DEFAULT_MAIN: Main = { model: '', effort: '', mode: '', steps: 0, isRunning: false, speed: null, isWhole: false }
export const DEFAULT_USAGE: Usage = {
  tokens: null,
  window: 0,
  compactWindow: null,
  compactFor: 0,
  compactMisses: 0,
  limits: [],
  compactions: 0,
  isCompactEstimate: false,
  isCompactHooked: false,
  hasFill: false,
}
export const DEFAULT_ARCHITECT: Architect = { consults: [], ids: [], seen: [], lastAdvice: '' }
const ZERO: Tally = { rule: 0, ask: 0, cleared: 0, deny: 0 }
export const DEFAULT_GATE: Gate = { recent: [], totals: { file: ZERO, shell: ZERO, other: ZERO } }
export const DEFAULT_TURN: Turn = { agents: 0, edits: 0, errorStreak: 0, errors: 0, isReviewing: false, startedAt: 0, costAtStart: null }
export const DEFAULT_VIEW: View = { expanded: null, gateOpen: null, layout: null, pulseFor: 60 }

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** A stored object merged over its defaults, so a value saved under an older shape still reads. */
export const normalize = <T extends object>(def: T, stored: unknown): T =>
  isObject(stored) ? ({ ...def, ...stored } as T) : def

/** A stored list, or empty when what is stored is not a list. */
export const listOf = <T>(stored: unknown): T[] => (Array.isArray(stored) ? (stored as T[]) : [])

export const normalizeGate = (stored: unknown): Gate => {
  const g = normalize(DEFAULT_GATE, stored)
  const totals = normalize(DEFAULT_GATE.totals, g.totals)
  return {
    recent: listOf<Check>(g.recent),
    totals: { file: normalize(ZERO, totals.file), shell: normalize(ZERO, totals.shell), other: normalize(ZERO, totals.other) },
  }
}

export const normalizeCard = (stored: unknown): AgentCard =>
  normalize<AgentCard>(
    {
      n: 0,
      id: '',
      type: 'agent',
      model: '',
      description: '',
      status: 'running',
      spawnedAt: 0,
      endedAt: null,
      ctx: 0,
      out: 0,
      steps: 0,
      lastStop: null,
      tools: [],
      answer: '',
    },
    stored,
  )

export const normalizeLog = (stored: unknown): LogLine[] =>
  listOf<Record<string, unknown>>(stored).map(l => ({
    at: typeof l.at === 'number' ? l.at : 0,
    who: String(l.who ?? ''),
    text: String(l.text ?? ''),
    agentId: typeof l.agentId === 'string' ? l.agentId : null,
    kind: l.kind === 'error' || l.kind === 'consult' || l.kind === 'done' ? l.kind : 'info',
  }))

// ---------------------------------------------------------------- config

export type Panel = 'main' | 'fuel' | 'architect' | 'gate' | 'agents' | 'loops' | 'receipt' | 'level' | 'pulse' | 'spend' | 'log'
const PANELS: readonly Panel[] = ['main', 'fuel', 'spend', 'agents', 'loops', 'architect', 'receipt', 'pulse', 'gate', 'level', 'log']

export type Config = {
  panels: Panel[]
  openOnStart: boolean
}

/** The plugin's `/config` values, read leniently: anything malformed falls back to the default. */
export const parseConfig = (o: Readonly<Record<string, unknown>>): Config => {
  const str = (k: string, d: string) => (typeof o[k] === 'string' && o[k] !== '' ? (o[k] as string) : d)
  const bool = (k: string, d: boolean) => (typeof o[k] === 'boolean' ? (o[k] as boolean) : d)
  const panels = str('panels', PANELS.join(','))
    .split(',')
    .map(s => s.trim())
    .filter((p): p is Panel => (PANELS as readonly string[]).includes(p))
  return {
    panels: panels.length > 0 ? [...new Set(panels)] : [...PANELS],
    openOnStart: bool('openOnStart', true),
  }
}

// ---------------------------------------------------------------- palette

export type Colors = Record<'main' | 'agent' | 'gate' | 'cleared' | 'arch' | 'amber' | 'warn' | 'dim' | 'faint' | 'line' | 'text', string>

/** The person's own theme colours, used where the mod has not painted the window. */
export const THEME_COLORS: Colors = {
  main: 'claude',
  agent: 'suggestion',
  gate: 'success',
  cleared: 'permission',
  arch: 'merged',
  amber: 'warning',
  warn: 'error',
  dim: 'inactive',
  faint: 'subtle',
  line: 'subtle',
  text: 'text',
}

/** The chat's GitHub colours, for a window the mod has painted. `line` is for dividers and quiet borders. */
export const WINDOW_COLORS: Record<'light' | 'dark', Colors> = {
  dark: {
    main: '#d97757',
    agent: '#58a6ff',
    gate: '#3fb950',
    cleared: '#58a6ff',
    arch: '#d2a8ff',
    amber: '#d29922',
    warn: '#f85149',
    dim: '#8d96a0',
    faint: '#8d96a0',
    line: '#30363d',
    text: '#e6edf3',
  },
  light: {
    main: '#a34c2b',
    agent: '#0550ae',
    gate: '#187231',
    cleared: '#0550ae',
    arch: '#7343c8',
    amber: '#855900',
    warn: '#bf1f2a',
    dim: '#5b636b',
    faint: '#5b636b',
    line: '#cfc0a4',
    text: '#2d3138',
  },
}

/** The colours a panel is drawn in: the window's own when the mod painted it, otherwise the theme's. */
export const colorsFor = (mode: 'light' | 'dark' | null): Colors => (mode === null ? THEME_COLORS : WINDOW_COLORS[mode])

// ---------------------------------------------------------------- formatting

/**
 * A model id as people say it, from any provider's spelling: `claude-opus-5-5[1m]` → `Opus 5.5 1M`,
 * `us.anthropic.claude-sonnet-4-5-20250929-v1:0` → `Sonnet 4.5`, `claude-3-5-haiku-20241022` →
 * `Haiku 3.5`. Anything else is shown as given, cut to 22 characters.
 */
export const prettyModel = (id: string) => {
  if (!id) return '—'
  const cap = (f: string) => f.charAt(0).toUpperCase() + f.slice(1)
  const big = /\[1m\]|-1m\b/i.test(id) ? ' 1M' : ''
  const now = /claude-([a-z]+)-(\d+)(?:-(\d{1,2}))?(?:-\d{8})?(?![\d])/i.exec(id)
  if (now?.[1] && !/^\d/.test(now[1])) return `${cap(now[1].toLowerCase())} ${now[2]}${now[3] ? `.${now[3]}` : ''}${big}`
  const old = /claude-(\d+)(?:-(\d))?-([a-z]+)/i.exec(id)
  if (old?.[3]) return `${cap(old[3].toLowerCase())} ${old[1]}${old[2] ? `.${old[2]}` : ''}${big}`
  return shorten(id, 22)
}

/**
 * Text with its control bytes taken out (ESC, the 8-bit CSI and the rest of C0 and C1), so a tool's or an
 * agent's text can't move the cursor or restyle the pane. Tab and newline stay; a carriage return becomes a
 * newline, and a vertical tab or form feed a space.
 */
export const stripControl = (s: string) =>
  s
    .replace(/\r\n?/g, '\n')
    .replace(/[\v\f]/g, ' ')
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/g, '')

export const shorten = (s: string, n: number) => {
  const one = stripControl(s).replace(/\s+/g, ' ').trim()
  return n <= 0 ? '' : one.length > n ? `${one.slice(0, Math.max(0, n - 1)).trimEnd()}…` : one
}

export const kTokens = (n: number) =>
  n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}M` : n >= 1000 ? `${Math.round(n / 1000)}k` : String(n)

export const fmtDuration = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000))
  if (s < 60) return `${s}s`
  const m = Math.floor(s / 60)
  return m < 60 ? `${m}m${String(s % 60).padStart(2, '0')}s` : `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}m`
}

/** A running clock as the live cards draw it: m:ss, or XhYY past an hour. */
export const fmtTimer = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000))
  const m = Math.floor(s / 60)
  return m < 60 ? `${m}:${String(s % 60).padStart(2, '0')}` : `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}`
}

export const fmtClock = (ms: number) => (ms > 0 ? new Date(ms).toTimeString().slice(0, 8) : '--:--:--')

/** `1 error`, `2 errors`. */
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

export const fmtUsd = (n: number) => `$${n.toFixed(2)}`

const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0

/** The kept cost, when what is stored is a cost; it can be edited by hand, so it is checked. */
export const costOf = (stored: unknown): Cost | null => {
  if (!isObject(stored) || !isCount(stored.past) || !isCount(stored.now)) return null
  return { past: stored.past, now: stored.now, ...(isCount(stored.before) ? { before: stored.before } : {}) }
}

/**
 * The cost after the counter reads `usd`. A reading lower than the last one means the program started again,
 * so the last run is added to `past`; an equal or higher one only moves `now`. What the chat cost before is kept.
 */
export const costAfter = (stored: unknown, usd: number): Cost => {
  const kept = costOf(stored)
  if (!kept) return { past: 0, now: usd }
  const past = usd < kept.now ? kept.past + kept.now : kept.past
  return { past, now: usd, ...(kept.before === undefined ? {} : { before: kept.before }) }
}

/**
 * The cost once the chat's files are counted: `billed` is what the files say in all, `usd` the counter when they were read.
 * What the files say before the counter began (`billed - usd`) replaces the kept past only when it is more; the kept
 * counter stays, as it is the exact one.
 */
export const costWith = (stored: unknown, billed: number, usd: number): Cost => {
  const kept = costOf(stored) ?? { past: 0, now: usd }
  const old = Math.max(0, billed - usd)
  return old > kept.past ? { past: old, now: kept.now, before: old } : { ...kept, before: 0 }
}

/** What the session has cost in all, or null when nothing is kept. */
export const spentOf = (stored: unknown): number | null => {
  const kept = costOf(stored)
  return kept ? kept.past + kept.now : null
}

/**
 * How soon a request began to answer: from when it was sent to its first piece of response; null when
 * none came. No output rate: the reported tokens include thinking, which may arrive unstreamed before
 * that first piece, so tokens over the visible stream read in the thousands per second.
 */
export const stepSpeed = (sentAt: number, firstAt: number | null) => (firstAt === null ? null : { ttftMs: Math.max(0, firstAt - sentAt) })

/** `ttft 0.8s`. */
export const fmtSpeed = (s: { ttftMs: number }) => `ttft ${(s.ttftMs / 1000).toFixed(1)}s`

/** The same from 0 to 1, for a drawing: half a second or less is 1. */
export const quickness = (s: { ttftMs: number }) => Math.min(1, 500 / Math.max(1, s.ttftMs))

/**
 * The compaction window a context breakdown reports: its `rawMaxTokens` when auto-compaction is on and that is
 * smaller than the model's `window`; else null.
 */
export const compactWindowOf = (b: { rawMaxTokens: number; isAutoCompactEnabled: boolean } | null | undefined, window: number): number | null =>
  b && b.isAutoCompactEnabled && b.rawMaxTokens > 0 && b.rawMaxTokens < window ? b.rawMaxTokens : null

/**
 * What the context gauge measures: the compaction window when one is set smaller than the model's,
 * else the model's window, and the fill of it from the real `tokens` reading. No gauge (null) without one.
 */
export const contextFill = (u: Pick<Usage, 'tokens' | 'window' | 'compactWindow'>): { pct: number | null; window: number } => {
  const window = u.compactWindow !== null && u.compactWindow > 0 && u.compactWindow < u.window ? u.compactWindow : u.window
  return { window, pct: u.tokens !== null && window > 0 ? (u.tokens * 100) / window : null }
}

/** Reads of the compaction window that may miss (no session bound yet) before a model window stops asking. */
export const COMPACT_TRIES = 3

/**
 * A measurement of model window `window`: whether it reads the compaction window (not read for this
 * window yet, fewer than COMPACT_TRIES misses), and the usage with that read claimed. A new window
 * starts its misses afresh.
 */
export const claimCompactRead = (u: Usage, window: number): { usage: Usage; isClaimed: boolean } => {
  const misses = u.window === window ? u.compactMisses : 0
  const isClaimed = window > 0 && u.compactFor !== window && misses < COMPACT_TRIES
  return { usage: { ...u, compactFor: isClaimed ? window : u.compactFor, compactMisses: misses }, isClaimed }
}

/**
 * The usage after a compaction-window read for model window `window`. Dropped when a newer claim took
 * its place (a model switch); a read that failed or came back with no breakdown is a miss, asked
 * again at the next measurement.
 */
export const afterCompactRead = (
  u: Usage,
  window: number,
  b: { rawMaxTokens: number; isAutoCompactEnabled: boolean } | null | undefined,
): Usage =>
  u.compactFor !== window
    ? u
    : b
      ? { ...u, compactWindow: compactWindowOf(b, window), compactMisses: 0 }
      : { ...u, compactWindow: null, compactFor: 0, compactMisses: u.compactMisses + 1 }

/** A new main-loop model may compact in another window (`modelSettings`): read afresh at the next measurement. */
export const forgetCompactRead = (u: Usage): Usage => ({ ...u, compactWindow: null, compactFor: 0, compactMisses: 0 })

/**
 * A main-loop request about to go out, and whether `$.session.usage()` reports a fill for it. Claude Code
 * reports none until the first response after a new session, a /clear or a compaction. So no fill after a
 * response came back means the context was compacted (a /clear resets `hasFill` before this). It counts as an
 * estimate, and only until session.compact reaches Flightdeck, whose count is the real one.
 */
export const afterFillRead = (u: Usage, hasFill: boolean): { usage: Usage; isCompaction: boolean } => {
  if (hasFill) return { usage: u.hasFill ? u : { ...u, hasFill: true }, isCompaction: false }
  if (!u.hasFill) return { usage: u, isCompaction: false }
  if (u.isCompactHooked) return { usage: { ...u, hasFill: false }, isCompaction: false }
  return {
    usage: { ...u, hasFill: false, compactions: u.compactions + 1, isCompactEstimate: true },
    isCompaction: true,
  }
}

/** A main-loop response came back: the context has a fill until the next compaction. */
export const afterResponse = (u: Usage): Usage => (u.hasFill ? u : { ...u, hasFill: true })

/**
 * session.compact reached Flightdeck, so the guard isn't in the way and every compaction will reach it.
 * An estimate made before it was something else (a rewind to the first prompt reads the same): dropped.
 */
export const afterCompactHooked = (u: Usage): Usage =>
  u.isCompactHooked ? u : { ...u, isCompactHooked: true, ...(u.isCompactEstimate ? { compactions: 0, isCompactEstimate: false } : {}) }

/** The compaction count as the pane marks it: `⟲2`, or `⟲~2` when estimated; empty before the first. */
export const compactMark = (u: Pick<Usage, 'compactions' | 'isCompactEstimate'>) =>
  u.compactions > 0 ? `⟲${u.isCompactEstimate ? '~' : ''}${u.compactions}` : ''

/** A gauge of `width` cells: ▰ filled, ▱ empty. */
export const gauge = (pct: number, width: number) => {
  const full = Math.max(0, Math.min(width, Math.round((pct / 100) * width)))
  return { on: '▰'.repeat(full), off: '▱'.repeat(width - full) }
}

/** A rate-limit reading as the pane keeps it, its ISO reset time turned into ms since the epoch. */
export const limitOf = (r: { kind: string; percentUsed: number; resetsAt?: string }) => {
  const at = r.resetsAt ? Date.parse(r.resetsAt) : NaN
  return { kind: r.kind, pct: r.percentUsed, resetsAt: Number.isFinite(at) ? at : null }
}

/** Time left until a window resets, its two largest units: `25m`, `3h10m`, `4d2h`; empty when unknown or past. */
export const fmtResetIn = (resetsAt: number | null | undefined, now: number) => {
  if (resetsAt === null || resetsAt === undefined || resetsAt <= now) return ''
  const m = Math.max(1, Math.floor((resetsAt - now) / 60_000))
  const d = Math.floor(m / 1440)
  const h = Math.floor((m % 1440) / 60)
  if (d > 0) return `${d}d${h}h`
  return h > 0 ? `${h}h${String(m % 60).padStart(2, '0')}m` : `${m}m`
}

/** A rate-limit window's short name: `five_hour` → `5h`, `seven_day_opus` → `7d opus`. */
export const limitLabel = (kind: string) =>
  kind
    .replace(/five[_ -]?hours?/i, '5h')
    .replace(/seven[_ -]?days?/i, '7d')
    .replace(/[_-]+/g, ' ')
    .trim()

// ---------------------------------------------------------------- redaction

// A whole word of a shell command, its quoted pieces and all: 'a'\''b', "a"b, "a\"b". A lone quote takes what follows it.
const WORD = /(?:(?:"(?:\\[\s\S]|[^"\\])*"|'[^']*'|\\[\s\S]|[^\s"'\\])+(?:["'\\]\S+)?|\S+)/.source

// Each pattern runs in time linear in its input: redact sees whole commands, prompts and answers before
// they are cut, inside hooks a tool call waits on. A pattern that can start at many points of one run of
// characters and scan to the run's end each time (`\b` before a class that holds `-` or `.`) is quadratic.
const SECRETS: [RegExp, string][] = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g, '•••'],
  // The scheme stays and the value after it is masked: `Authorization: token abc` keeps `token`.
  [/(authorization\s*[:=]\s*)((?:bearer|basic|token|apikey|api-key|digest)\s+)?\S+/gi, '$1$2•••'],
  [/\b(bearer)\s+[A-Za-z0-9._~+/-]{8,}=*/gi, '$1 •••'],
  [/\b(sk|pk|rk|ghp|gho|ghs|ghu|ghr|github_pat|xox[abprs])[-_][A-Za-z0-9_-]{8,}/g, '•••'],
  [/\bglpat-[A-Za-z0-9_-]{20,}/g, '•••'],
  [/\bnpm_[A-Za-z0-9]{30,}/g, '•••'],
  [/\bhf_[A-Za-z0-9]{30,}/g, '•••'],
  [/\bhttps:\/\/hooks\.slack\.com\/services\/[A-Za-z0-9/_-]+/g, 'https://hooks.slack.com/services/•••'],
  [/\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/g, '•••'],
  [/\bAIza[0-9A-Za-z_-]{35}/g, '•••'],
  // A JWT: three base64url parts, the first a JSON header. Not `\b`: that would start at each `eyJ` after a `-`.
  [/(?<![A-Za-z0-9_-])eyJ[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]+/g, '•••'],
  [/\bATATT[A-Za-z0-9_=-]{10,}/g, '•••'],
  // The quote a key may end on is JSON's: {"password":"x"}. An unquoted value runs to whitespace, commas and all.
  [/((?:api[_-]?key|access[_-]?token|token|secret|password|passwd|pwd)["']?\s*[=:]\s*)("[^"]*"|'[^']*'|\S+)/gi, '$1•••'],
  [/(--(?:token|password|api-key|secret)[= ])("[^"]*"|'[^']*'|\S+)/gi, '$1•••'],
  // A name that ends in one of these, snake-case or not: `aws_secret_access_key = x`. Starts only at a word's
  // start, so the scan stays linear. `max_tokens=` does not match: `token` must end the name.
  [/(\b[A-Za-z0-9_]*(?:secret|passw(?:or)?d|pwd|token|(?:access|api|private)[_-]?key)["']?\s*[=:]\s*)("[^"]*"|'[^']*'|\S+)/gi, '$1•••'],
  // `_PASS` and `_PWD` need the underscore: `COMPASS=` and `BYPASS=` are not passwords.
  [/(\b[A-Z][A-Z0-9_]*(?:KEY|TOKEN|SECRET|PASSWORD|_PASS|_PWD)=)\S+/g, '$1•••'],
  // The password in a command line: `-u user:pass` (but not docker's `-u 1000:1000`), `-pSecret` (mysql, not find's
  // `-print`), `-p secret` (sshpass, docker login). Gaps are at most 120 steps, and end where the command does.
  [new RegExp(`${/((?:^|\s)(?:-u|--user)(?:\s+|=)(["'])[^\s:"']+:)(?:\\[\s\S]|(?!\2)[^\\])+/.source}(?:\\2(?=[^\\s"'])${WORD})?`, 'g'), '$1•••'],
  [new RegExp(`${/((?:^|\s)(?:-u|--user)(?:\s+|=)(?!\d+:\d+(?:\s|$))[^\s:"']+:)/.source}${WORD}`, 'g'), '$1•••'],
  // A user name with quotes of its own: -u "$USER":secret.
  [new RegExp(`${/((?:^|\s)(?:-u|--user)(?:\s+|=)(?!\d+:\d+(?:\s|$))[^\s:]+:)(?!•••)/.source}${WORD}`, 'g'), '$1•••'],
  [new RegExp(`${/(\b(?:mysql|mysqldump|mysqladmin|mariadb)\b(?:"[^"\n]*"|'[^'\n]*'|[^\n;&|"']){0,120}?\s-p)(?!rint[0f]?(?:\s|$))/.source}${WORD}`, 'g'), '$1•••'],
  [new RegExp(`${/(\bsshpass(?:\s+-[vV]|\s+-P\s*\S+){0,4}\s+-p[ \t]*)/.source}${WORD}`, 'g'), '$1•••'],
  [new RegExp(`${/(\bdocker\s+login\b[^\n;&|]{0,120}?\s-p[ \t]*)/.source}${WORD}`, 'g'), '$1•••'],
  // A cookie header's value: up to the quote the header began with, or else to the end of the line.
  [new RegExp(`${/(["'])((?:set-)?cookie\s*:\s*)[^\s"'=;:]+=(?:\\.|(?!\1)[^\n\\])*/.source}(?:\\1(?:${WORD})?)?`, 'gi'), '$1$2•••$1'],
  [/(?<!["'](?:set-)?)(\b(?:set-)?cookie\s*:\s*)[^\s"'=;:]+=[^\n]+/gi, '$1•••'],
  // The password of a URL's user, any scheme, `/` and all (an AWS secret key has them). It ends before the
  // next `://`, so a try started at one `://` never scans past another.
  [/(:\/\/[^\s/:@]+:)(?:(?!:\/\/)[^\s@])+@/g, '$1•••@'],
  // A key in a header: `X-Auth-Key: x`, `x-api-key: x`, `X-Vault-Token: x`. The name starts at an `x-` that is not inside a word.
  // Name and value may be in quotes, escaped ones too, as in JSON.
  [/((?<![A-Za-z0-9-])x-[a-z0-9-]{0,40}?(?:key|token|secret|signature)\\?["']?\s*:\s*\\?["']?)(?:[^\s"'\\]|\\(?!["']))+/gi, '$1•••'],
  // A key in an address's query: `?key=`, `&sig=`, `&X-Amz-Signature=`. The value runs to the next `&`, quote or `#`.
  [/([?&](?:[a-z0-9_.-]{0,40}[_.-])?(?:key|sig|signature|auth|apikey)=)[^\s&"'#]+/gi, '$1•••'],
  // A token as an address's whole user, 16 characters or more, so `ssh://git@host` stays. A password may follow it.
  [/(:\/\/)[^\s/:@]{16,}(?=(?::[^\s/@]*)?@)/g, '$1•••'],
]

/** What the gate drill-down may store: credentials masked before anything is written to state. */
export const redact = (s: string) => SECRETS.reduce((t, [re, to]) => t.replace(re, to), s)

// ---------------------------------------------------------------- tools and gate

const FILE_TOOLS = new Set(['Read', 'Edit', 'Write', 'NotebookEdit', 'Glob', 'Grep'])
const SHELL_TOOLS = new Set(['Bash', 'PowerShell'])
export const EDIT_TOOLS = new Set(['Edit', 'Write', 'NotebookEdit'])

export const bucketOf = (tool: string): Bucket =>
  FILE_TOOLS.has(tool) ? 'file' : SHELL_TOOLS.has(tool) ? 'shell' : 'other'

/** One line saying what a call was about: its command, path or pattern; redacted. */
export const describeInput = (tool: string, input: unknown) => {
  const i = isObject(input) ? input : {}
  const path = typeof i.file_path === 'string' ? i.file_path.split(/[\\/]/).slice(-2).join('/') : ''
  const what =
    typeof i.command === 'string'
      ? i.command
      : path || (typeof i.pattern === 'string' ? i.pattern : typeof i.url === 'string' ? i.url : typeof i.description === 'string' ? i.description : '')
  return redact(what ? `${tool} → ${what}` : tool)
}

/** How many checks of a kind its list shows when it is opened. */
export const LISTED = 5

/** Cuts the list to `max` checks, the oldest first, but never the last few of a kind (its list shows them) or a pending ask (its settle must still find it). */
const trimRecent = (list: Check[], max: number): Check[] => {
  let extra = list.length - max
  if (extra <= 0) return list
  const later: Record<Bucket, number> = { file: 0, shell: 0, other: 0 }
  for (const c of list) later[c.bucket] += 1
  const out: Check[] = []
  for (const c of list) {
    later[c.bucket] -= 1
    if (extra > 0 && c.verdict !== 'ask' && later[c.bucket] >= LISTED) {
      extra -= 1
      continue
    }
    out.push(c)
  }
  return out.slice(-max * 2)
}

export const recordCheck = (g: Gate, c: Check): Gate => {
  const t = g.totals[c.bucket]
  return {
    recent: trimRecent([...g.recent, c], 40),
    totals: { ...g.totals, [c.bucket]: { ...t, [c.verdict]: t[c.verdict] + 1 } },
  }
}

/** An `ask` settled by the call that followed it: it ran (cleared) or was refused (deny). */
export const settleCheck = (g: Gate, id: string, didRun: boolean): Gate => {
  const c = g.recent.find(r => r.id === id && r.verdict === 'ask')
  if (!c) return g
  const verdict = didRun ? 'cleared' : 'deny'
  const t = g.totals[c.bucket]
  return {
    recent: g.recent.map(r => (r === c ? { ...r, verdict } : r)),
    totals: { ...g.totals, [c.bucket]: { ...t, ask: Math.max(0, t.ask - 1), [verdict]: t[verdict] + 1 } },
  }
}

/** A gate kept from before, coming back: a question still open is refused, since nobody can answer it now. The total stays. */
export const keptGate = (stored: unknown): Gate => {
  let g = normalizeGate(stored)
  for (const c of g.recent) if (c.verdict === 'ask') g = settleCheck(g, c.id, false)
  return g
}

/** A main kept from before, coming back: no turn is running after a restart or resume, and its steps are kept. */
export const keptMain = (stored: unknown): Main => ({ ...normalize(DEFAULT_MAIN, stored), isRunning: false, speed: null })

export const gateSummary = (g: Gate) => {
  const all = (['file', 'shell', 'other'] as const).reduce(
    (s, k) => ({
      rule: s.rule + g.totals[k].rule,
      ask: s.ask + g.totals[k].ask,
      cleared: s.cleared + g.totals[k].cleared,
      deny: s.deny + g.totals[k].deny,
    }),
    { ...ZERO },
  )
  return { ...all, total: all.rule + all.ask + all.cleared + all.deny }
}

// ---------------------------------------------------------------- turn and architect

/**
 * The turn after one tool call. Errors count in the main loop only (a subagent's failure is its
 * own); edits count from every loop, so delegated work still reaches "before done".
 */
export const afterCall = (t: Turn, c: { inSubagent: boolean; hasFailed: boolean; isEdit: boolean }): Turn => ({
  ...t,
  errorStreak: c.inSubagent ? t.errorStreak : c.hasFailed ? t.errorStreak + 1 : 0,
  errors: t.errors + (!c.inSubagent && c.hasFailed ? 1 : 0),
  edits: t.edits + (c.isEdit ? 1 : 0),
})

/** Which of the architect's three moments a consult falls at: an inference over this turn so far. */
export const momentOf = (t: Pick<Turn, 'edits' | 'errorStreak'>): Moment =>
  t.errorStreak >= 2 ? 'error repeats' : t.edits === 0 ? 'before a plan' : 'before done'

/** Opens a consult. An id whose entry is still open is already advising; a resumed agent opens a new entry. */
export const startConsult = (a: Architect, c: { id: string; at: number; moment: Moment }): Architect =>
  a.consults.some(x => x.id === c.id && x.endAt === null) ? a : { ...a, consults: [...a.consults, { ...c, endAt: null }].slice(-KEPT) }

/** Ends the open consult (the latest without an end), or the one named. */
export const endConsult = (a: Architect, at: number, advice: string | null, id?: string): Architect => {
  const open = [...a.consults].reverse().find(c => c.endAt === null && (id === undefined || c.id === id))
  return {
    ...a,
    consults: a.consults.map(c => (c === open ? { ...c, endAt: at } : c)),
    lastAdvice: advice ?? a.lastAdvice,
  }
}

export const isAdvising = (a: Architect) => a.consults.some(c => c.endAt === null)

/** A one-row timeline of consults across `width` cells: ◆ a consult, ━ while it ran. */
export const consultTimeline = (a: Architect, now: number, width: number) => {
  if (a.consults.length === 0 || width < 4) return '─'.repeat(Math.max(0, width))
  const first = a.consults[0]?.at ?? now
  const span = Math.max(1, now - first)
  const cells = Array.from({ length: width }, () => '─')
  for (const c of a.consults) {
    const from = Math.min(width - 1, Math.floor(((c.at - first) / span) * (width - 1)))
    const to = Math.min(width - 1, Math.floor((((c.endAt ?? now) - first) / span) * (width - 1)))
    for (let i = from + 1; i <= to; i += 1) cells[i] = '━'
    cells[from] = '◆'
  }
  return cells.join('')
}

export const receiptOf = (t: Turn, o: { durationMs: number; costNow: number | null; reason: string }): Receipt => ({
  durationMs: o.durationMs,
  agents: t.agents,
  edits: t.edits,
  errors: t.errors,
  costDelta: o.costNow !== null && t.costAtStart !== null && o.costNow - t.costAtStart >= 0.005 ? o.costNow - t.costAtStart : null,
  reason: o.reason,
})

// ---------------------------------------------------------------- agents and loops

type StepUsage = { input_tokens?: number; cache_read_input_tokens?: number; cache_creation_input_tokens?: number; output_tokens?: number } | null

/** A card after one of its model requests: its context is the latest step's whole input; output adds up. */
export const applyStep = (c: AgentCard, s: { model: string; usage: StepUsage; stopReason: string | null }): AgentCard => {
  const u = s.usage ?? {}
  const ctx = (u.input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0)
  return {
    ...c,
    model: c.model || s.model,
    steps: c.steps + 1,
    ctx: ctx > 0 ? ctx : c.ctx,
    out: c.out + (u.output_tokens ?? 0),
    lastStop: s.stopReason,
  }
}

export const noteTool = (c: AgentCard, n: ToolNote): AgentCard => ({ ...c, tools: [...c.tools, n].slice(-3) })

/** A surface module's fault key, `desktop:rail.tsx`, from `hooks/rail.tsx` or `hooks\rail.tsx` alike. */
export const faultKey = (surface: string, module: string) => `${surface}:${module.split(/[\\/]/).pop()}`

/** The first Claude Code release whose `Text` takes `mono`, the surface's monospaced face. */
export const MONO_SINCE = [2, 1, 299] as const

/**
 * Whether the engine a session runs on draws `Text`'s `mono`: its release (`base`, else `version`) is
 * 2.1.299 or later. False when there is no version or it is not spelled as one: the line is then drawn
 * without the face, which only a graphical surface would miss.
 */
export const knowsMono = (v: { version?: string; base?: string } | null | undefined): boolean => {
  const m = /^(\d+)\.(\d+)\.(\d+)/.exec(v?.base ?? v?.version ?? '')
  if (!m) return false
  for (let i = 0; i < MONO_SINCE.length; i += 1) {
    const part = Number(m[i + 1])
    if (part !== MONO_SINCE[i]) return part > MONO_SINCE[i]!
  }
  return true
}

/** A card whose agent was resumed after it finished (SendMessage): running again, its clock from its first spawn. */
export const resumeCard = (c: AgentCard): AgentCard => ({ ...c, status: 'running', endedAt: null })

/** How many entries the loops and the architect's consults keep: each is a few numbers, and their totals are the lengths. */
const KEPT = 1000

/** How many agents there have been, the ones whose cards are gone too. */
export const agentCount = (cards: AgentCard[]): number => Math.max(cards.length, ...cards.map(c => c.n))

/**
 * A spawned card joins the list. An id already there is that agent resumed: its card runs again
 * where it stands, with its tallies and the new task and model, so no two cards share keys.
 * At most 24 are kept: the oldest that have ended go first, a running one is never dropped.
 */
export const addCard = (cards: AgentCard[], card: AgentCard): AgentCard[] => {
  if (cards.some(c => c.id === card.id))
    return cards.map(c => (c.id === card.id ? resumeCard({ ...c, description: card.description || c.description, model: card.model || c.model }) : c))
  const all = [...cards, { ...card, n: agentCount(cards) + 1 }]
  const extra = new Set(all.filter(c => c.status !== 'running').slice(0, Math.max(0, all.length - 24)))
  return all.filter(c => !extra.has(c))
}

export const stepLoop = (loops: Loop[], id: string, at: number): Loop[] => {
  const found = loops.find(l => l.id === id)
  const next = found
    ? loops.map(l => (l === found ? { ...l, steps: l.steps + 1, lastAt: at } : l))
    : [...loops, { id, steps: 1, lastAt: at, isDone: false }]
  return next.slice(-KEPT)
}

export const LOOP_ACTIVE_MS = 15_000
export const isLoopActive = (l: Loop, now: number) => !l.isDone && now - l.lastAt < LOOP_ACTIVE_MS

/** Swimlane geometry: each agent's bar on one shared axis from the first spawn to now. */
export const lanes = (cards: AgentCard[], now: number, width: number) => {
  const start = Math.min(...cards.map(c => c.spawnedAt).filter(n => n > 0), now)
  const span = Math.max(1, now - start)
  return cards.map(c => {
    const from = Math.floor(((Math.max(c.spawnedAt, start) - start) / span) * width)
    const to = Math.max(from + 1, Math.ceil((((c.endedAt ?? now) - start) / span) * width))
    return { id: c.id, before: Math.min(from, width), bar: Math.min(to, width) - Math.min(from, width), after: width - Math.min(to, width) }
  })
}

// ---------------------------------------------------------------- layout

/**
 * How many agent cards sit side by side in `width` cells, 20 each and a gap between: at least one, at most
 * `MAX_CARDS`. More agents than that draw as swimlanes.
 */
export const cardsFit = (width: number) => Math.max(1, Math.min(MAX_CARDS, Math.floor((width + 1) / 21)))

/** How many log lines fit: what the other panels leave, never fewer than 4 nor more than 8. */
export const logRows = (bodyRows: number, used: number) => Math.max(4, Math.min(8, bodyRows - used - 3))

/** Legend items that fit on one row of `width` cells, in order; the rest are dropped. */
export const fitLegend = <T extends { label: string }>(items: T[], width: number) =>
  items.slice(0, piecesThatFit(items.map(it => ({ width: it.label.length + 4 })), width, 0))

/** The cells a string takes in a terminal: one per character. */
export const cellWidth = (s: string) => [...s].length

/**
 * How many pieces of a line fit in `room` cells, in order from the start: each piece is `lead` extra cells
 * then `width`, and pieces sit `gap` cells apart. The rest are left out, as the legend's items are.
 */
export const piecesThatFit = (pieces: readonly { width: number; lead?: number }[], room: number, gap: number) => {
  let used = 0
  for (let i = 0; i < pieces.length; i += 1) {
    const p = pieces[i]!
    const next = used + (i > 0 ? gap : 0) + (p.lead ?? 0) + p.width
    if (next > room) return i
    used = next
  }
  return pieces.length
}

/**
 * How many marks (■ ✗ ● ○ ✓) a row of `cells` columns holds. A terminal draws each mark in one
 * cell; a graphical surface draws them wider (■ measured about 1.4 cells on the desktop app), so
 * there a row holds fewer and its newest marks still show.
 */
export const marksIn = (cells: number, isTerminal: boolean) => (isTerminal ? cells : Math.floor(cells / 1.5))

/** A card's title row: the task in the agent's own words, the type only when there is none. */
export const cardTitle = (c: AgentCard) => c.description || c.type

/** A title split over two rows at a word boundary: `first` cells on row one, `rest` on row two. */
export const titleLines = (title: string, first: number, rest: number): [string, string] => {
  const t = title.replace(/\s+/g, ' ').trim()
  if (t.length <= first) return [t, '']
  const cut = t.lastIndexOf(' ', first)
  const at = cut > 0 ? cut : first
  return [t.slice(0, at).trim(), shorten(t.slice(at), rest)]
}

/**
 * What a turn's opening text was, for the log: the person's words, or for a turn the engine
 * opened with a tagged message (a subagent's hand-back, a task notification), that message's kind.
 */
export const promptLine = (text: string): { who: string; text: string } => {
  const tag = /^\s*<([a-z][\w-]*)/i.exec(text)?.[1]
  if (!tag) return { who: 'you', text: shorten(text, 70) }
  const from = /\bfrom="([^"]+)"/.exec(text)?.[1]
  return { who: 'engine', text: shorten(`${tag.replace(/[-_]/g, ' ')}${from ? ` from ${from.slice(0, 8)}` : ''}`, 70) }
}

/**
 * A subagent's hand-back message: who sent it and the first line of what it said. The report
 * follows a framing header in the message; without one, the first line after the opening tag.
 */
export const handbackOf = (text: string): { from: string; body: string } | null => {
  const from = /^\s*<agent-message\s+from="([^"]+)"/.exec(text)?.[1]
  if (!from) return null
  const afterHeader = text.split(/The report follows:\s*\n/)[1]
  const rest = afterHeader ?? text.replace(/^\s*<agent-message[^>]*>/, '')
  const body =
    rest
      .split('\n')
      .map(l => l.trim())
      .find(l => l && !l.startsWith('[') && !l.startsWith('<') && !l.startsWith('</')) ?? ''
  return body ? { from, body } : null
}

/** The advice line a pane shows for a report: its first real line, credentials masked, markdown markers stripped, cut to 160. */
export const adviceLine = (report: string) => {
  const first = report.split('\n').map(l => l.trim()).find(l => l && !l.startsWith('[') && !l.startsWith('<')) ?? ''
  return shorten(redact(first).replace(/\*\*|__/g, '').replace(/^[#>*\s-]+/, ''), 160)
}
