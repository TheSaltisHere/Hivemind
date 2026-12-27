// What one reply of a chat cost at Claude's list prices. Pure: nothing here touches `$`.
// Prices from https://platform.claude.com/docs/en/about-claude/pricing, read December 27, 2026.

/** A model's prices in dollars per million tokens. `surge` is set where a long input costs more. */
type Row = { names: string[]; input: number; read: number; output: number; surge?: true }

// First match wins: a newer or more exact name comes before the one it contains.
const ROWS: Row[] = [
  { names: ['fable-5-2', 'mythos-5-2'], input: 8, read: 0.2, output: 40 },
  { names: ['fable-5-1', 'mythos-5-1'], input: 10, read: 0.25, output: 50 },
  { names: ['fable-5', 'mythos-5'], input: 10, read: 1, output: 50 },
  { names: ['opus-5-6', 'opus-5-5'], input: 4, read: 0.2, output: 20 },
  { names: ['opus-5', 'opus-4-5', 'opus-4-6', 'opus-4-7', 'opus-4-8'], input: 5, read: 0.5, output: 25 },
  { names: ['opus-4', 'opus-4-0', 'opus-4-1'], input: 15, read: 1.5, output: 75 },
  { names: ['sonnet-5-6', 'sonnet-5-5'], input: 2, read: 0.1, output: 10 },
  { names: ['sonnet-5'], input: 2, read: 0.2, output: 10 },
  { names: ['sonnet-4', 'sonnet-4-0', 'sonnet-4-5', 'sonnet-4-6'], input: 3, read: 0.3, output: 15 },
  { names: ['haiku-5-5'], input: 0.1, read: 0.01, output: 0.5, surge: true },
  { names: ['haiku-4-5'], input: 1, read: 0.1, output: 5 },
]

// A name matches only when no other version number follows it: `opus-5` is not `claude-opus-5-7`.
const MATCHES: Array<[RegExp, Row]> = ROWS.flatMap(row =>
  row.names.map(name => [new RegExp(`${name}(?!\\d)(?!-\\d{1,2}(?!\\d))`), row] as [RegExp, Row]),
)

// A name the table does not know costs as its family's newest row, by the first word it contains.
const NEWEST: Array<[string, Row]> = [
  ['fable', ROWS[0]!],
  ['mythos', ROWS[0]!],
  ['opus', ROWS[3]!],
  ['sonnet', ROWS[6]!],
  ['haiku', ROWS[9]!],
]

const SEARCH_USD = 0.01
const SURGE_TOKENS = 100_000

/** A token count as read: a missing, negative or non-finite one is 0. */
const count = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0)

const rowFor = (model: string): Row | undefined => {
  const name = model.toLowerCase()
  return MATCHES.find(([re]) => re.test(name))?.[1] ?? NEWEST.find(([word]) => name.includes(word))?.[1]
}

/** US dollars of one reply of `model` with `usage` (its `message.usage`); 0 for what has no price. */
export const priceOf = (model: string, usage: unknown): number => {
  const row = rowFor(model)
  if (!row || typeof usage !== 'object' || usage === null) return 0
  const u = usage as Record<string, unknown>
  const cache = typeof u.cache_creation === 'object' && u.cache_creation !== null ? (u.cache_creation as Record<string, unknown>) : null
  // Without the split, every cache write is a 5-minute one.
  const write5 = cache ? count(cache.ephemeral_5m_input_tokens) : count(u.cache_creation_input_tokens)
  const write1h = cache ? count(cache.ephemeral_1h_input_tokens) : 0
  const input = count(u.input_tokens)
  const read = count(u.cache_read_input_tokens)
  const searches = typeof u.server_tool_use === 'object' && u.server_tool_use !== null ? count((u.server_tool_use as Record<string, unknown>).web_search_requests) : 0
  const surge = row.surge && input + read + write5 + write1h > SURGE_TOKENS ? 5 : 1
  const fast = u.speed === 'fast' ? 2 : 1
  const tokens = (input * row.input + read * row.read + write5 * row.input * 1.25 + write1h * row.input * 2 + count(u.output_tokens) * row.output) / 1_000_000
  return tokens * surge * fast + searches * SEARCH_USD
}
