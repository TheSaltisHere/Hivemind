// What a session's own file says it did: read once, for the time before the mod counted.
import type { EngineInterface } from 'claude-code'

import type { Beat } from '../../../types'
import { priceOf } from './prices'

const CHUNK = 2 * 1024 * 1024
/** How the result of a call begins that was refused or never ran: it is not on the pulse. A command's own output may hold such words too, further on. */
const NEVER_RAN = /"(?:content|text)":"(?:<tool_use_error>)?(?:This call has not run|The user doesn't want to proceed|Permission to use )/

/** The requests of the main conversation, by id, and every call that ran, its agents' too, by id. */
export type Past = {
  /** What is dated later (milliseconds) is counted live, and left out here. */
  until: number
  requests: Set<string>
  calls: Map<string, Beat>
}

/**
 * Adds what one line of a session file says. Only a real key has bare quotes around it: inside a text they are escaped,
 * so the patterns never match what a file or a reply merely quotes.
 */
export function noteLine(past: Past, line: string, isMain: boolean): void {
  const at = Date.parse(/"timestamp":"([^"]+)"/.exec(line)?.[1] ?? '')
  if (!Number.isFinite(at) || at > past.until) return
  // Only an assistant line carries its request, and a tool's input may hold a `requestId` of its own before it: the last one is the line's.
  const isAssistant = isMain && !line.includes('"isSidechain":true') && line.includes('"type":"assistant"')
  const request = isAssistant ? [...line.matchAll(/"requestId":"([^"]+)"/g)].at(-1)?.[1] : undefined
  if (request !== undefined) past.requests.add(request)
  if (!line.includes('"type":"tool_result"')) return
  const isError = line.includes('"is_error":true')
  if (isError && NEVER_RAN.test(line)) return
  // A web search's result holds the id of the search inside it as well (`srvtoolu_`), which is no call of its own.
  for (const [, id] of line.matchAll(/"tool_use_id":"(?!srvtoolu_)([^"]+)"/g)) {
    if (id !== undefined && !past.calls.has(id)) past.calls.set(id, { at: Math.floor(at / 60_000), calls: 1, errors: isError ? 1 : 0 })
  }
}

async function readFile($: EngineInterface, path: string, note: (line: string) => void): Promise<void> {
  const { size } = await $.fs.stat(path)
  let rest = ''
  for (let offset = 0; offset < size; offset += CHUNK) {
    const lines = (rest + (await $.fs.read(path, { offset, length: CHUNK }))).split('\n')
    rest = lines.pop() ?? ''
    for (const line of lines) note(line)
  }
  note(rest)
}

/** The agents' files of a folder and of those within it: a workflow keeps its own in one of them. One that cannot be read is left out. */
async function readAgents($: EngineInterface, folder: string, note: (line: string) => void): Promise<void> {
  for (const entry of await $.fs.list(folder).catch(() => [])) {
    const path = `${folder}/${entry.name}`
    if (entry.kind === 'dir') await readAgents($, path, note)
    else if (/^agent-.*\.jsonl$/.test(entry.name)) await readFile($, path, note).catch(() => undefined)
  }
}

/** The session's past up to `until`, from its file and its agents' files. */
export async function readPast($: EngineInterface, path: string, until: number): Promise<Past> {
  const past: Past = { until, requests: new Set(), calls: new Map() }
  if (await $.fs.exists(path)) await readFile($, path, line => noteLine(past, line, true))
  await readAgents($, path.replace(/\.jsonl$/, '/subagents'), line => noteLine(past, line, false))
  return past
}

/** A file's replies by message id: its highest price and its earliest date. */
export type Replies = Map<string, { usd: number; at: number }>

const parse = (line: string): Record<string, unknown> | null => {
  try {
    const v: unknown = JSON.parse(line)
    return typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : null
  } catch {
    return null
  }
}

/**
 * Adds what one line of a chat's file says. Only an assistant reply with a price is read, and a reply written on several
 * lines counts at its highest price: a line written mid-reply has fewer tokens. In the chat's own file (`earlier` given),
 * a `derived-from` line names the earlier files, in the order they were carried over.
 */
export function noteCost(replies: Replies, until: number, line: string, earlier: Set<string> | null): void {
  if (line.startsWith('{"type":"derived-from"')) {
    const sessions = parse(line)?.sessions
    for (const s of Array.isArray(sessions) ? sessions : []) {
      const { id, via } = (s ?? {}) as { id?: unknown; via?: unknown }
      // Only a compacted or forked file is the chat's own; a launch is another chat, and an id becomes part of a path.
      if (earlier && (via === 'compact' || via === 'fork') && typeof id === 'string' && /^[\w-]+$/.test(id)) earlier.add(id)
    }
    return
  }
  // Parsing every line would be slow: only a line that could be a priced reply is read.
  if (!line.includes('"type":"assistant"') || !line.includes('"usage":{')) return
  const reply = parse(line)
  const message = reply?.message as { id?: unknown; model?: unknown; usage?: unknown } | undefined
  const at = Date.parse(String(reply?.timestamp ?? ''))
  if (reply?.type !== 'assistant' || typeof message?.id !== 'string' || typeof message.model !== 'string') return
  if (!Number.isFinite(at) || at > until) return
  const prev = replies.get(message.id)
  replies.set(message.id, { usd: Math.max(prev?.usd ?? 0, priceOf(message.model, message.usage)), at: Math.min(prev?.at ?? at, at) })
}

// `<projects>/<folder>/<id>.jsonl`: the chat's folder, and the folders beside it under the same projects.
const CHAT_PATH = /^(.*)[\\/]([^\\/]+)[\\/]([^\\/]+)\.jsonl$/

/**
 * What the chat cost up to `until`, in dollars; null when there is no file yet, or when the chat's own file holds no reply of
 * its own that is not in an earlier file while those files have replies: where it split from them is not known yet, and a later
 * turn counts it.
 *
 * The files are gone through in the order they were carried over: the earlier ones as the chat's own file lists them, then the
 * own file. Each file's replies are merged into what the chat has so far. A restart and a branch look the same in the files, and
 * what the original spent after a branch split off is not the branch's; after a restart nothing is dated later than the first
 * new reply. So a file's first reply that was not in an earlier one marks the split, and the replies dated later than it that
 * this file does not hold are dropped.
 *
 * With `since`, when this window began, a chat whose every reply came later is 0: the counter has seen them all, and at other
 * prices than the list's the two would not match.
 */
export async function readBill($: EngineInterface, path: string, until: number, since?: number): Promise<number | null> {
  if (!(await $.fs.exists(path))) return null
  const chat = CHAT_PATH.exec(path)
  const projects = chat?.[1]
  const folder = chat?.[2]
  const id = chat?.[3]
  const listings = new Map<string, Awaited<ReturnType<EngineInterface['fs']['list']>>>()
  const entriesOf = async (dir: string) => {
    const known = listings.get(dir)
    if (known) return known
    const entries = await $.fs.list(dir).catch(() => [])
    listings.set(dir, entries)
    return entries
  }
  // The chat's own folder, then each other folder under the same projects; a folder is listed once.
  const findEarlier = async (name: string): Promise<string | undefined> => {
    if (projects === undefined || folder === undefined) return undefined
    const own = `${projects}/${folder}`
    if ((await entriesOf(own)).some(e => e.name === name)) return `${own}/${name}`
    for (const entry of await entriesOf(projects)) {
      if (entry.kind !== 'dir' || entry.name === folder) continue
      const dir = `${projects}/${entry.name}`
      if ((await entriesOf(dir)).some(e => e.name === name)) return `${dir}/${name}`
    }
    return undefined
  }
  // A file with its agents' files. The chat's own file is not left out when it cannot be read: a count that misses it would keep too little.
  const repliesOf = async (file: string, earlier: Set<string> | null): Promise<Replies> => {
    const replies: Replies = new Map()
    const note = (line: string, names: Set<string> | null) => noteCost(replies, until, line, names)
    const read = readFile($, file, line => note(line, earlier))
    await (earlier ? read : read.catch(() => undefined))
    await readAgents($, file.replace(/\.jsonl$/, '/subagents'), line => note(line, null))
    return replies
  }
  const earlier = new Set<string>()
  const own = await repliesOf(path, earlier)
  // The earlier files, each once and not the chat's own id, then the own file.
  const files: Replies[] = []
  for (const name of earlier) {
    if (name === id) continue
    const file = await findEarlier(`${name}.jsonl`)
    if (file !== undefined) files.push(await repliesOf(file, null))
  }
  const hasEarlier = files.some(f => f.size > 0)
  files.push(own)
  const seen = new Set<string>()
  const kept: Replies = new Map()
  for (const file of files) {
    const fresh = [...file.keys()].filter(rid => !seen.has(rid))
    if (file === own && fresh.length === 0 && hasEarlier) return null
    if (fresh.length > 0) {
      const split = Math.min(...fresh.map(rid => file.get(rid)!.at))
      for (const [rid, reply] of kept) if (!file.has(rid) && reply.at > split) kept.delete(rid)
    }
    for (const [rid, reply] of file) {
      const prev = kept.get(rid)
      kept.set(rid, { usd: Math.max(prev?.usd ?? 0, reply.usd), at: Math.min(prev?.at ?? reply.at, reply.at) })
      seen.add(rid)
    }
  }
  if (since !== undefined && !hasEarlier && [...kept.values()].every(reply => reply.at >= since)) return 0
  return [...kept.values()].reduce((sum, reply) => sum + reply.usd, 0)
}
