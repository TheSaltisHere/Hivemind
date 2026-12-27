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

/** What a chat cost, reply by reply: dollars by message id, and the ids of the earlier files it was carried over from. */
export type Bill = { until: number; replies: Map<string, number>; earlier: Set<string> }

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
 * lines counts at its highest price: a line written mid-reply has fewer tokens.
 */
export function noteCost(bill: Bill, line: string): void {
  if (line.startsWith('{"type":"derived-from"')) {
    const sessions = parse(line)?.sessions
    for (const s of Array.isArray(sessions) ? sessions : []) {
      const { id, via } = (s ?? {}) as { id?: unknown; via?: unknown }
      // Only a compacted or forked file is the chat's own; a launch is another chat, and an id becomes part of a path.
      if ((via === 'compact' || via === 'fork') && typeof id === 'string' && /^[\w-]+$/.test(id)) bill.earlier.add(id)
    }
    return
  }
  // Parsing every line would be slow: only a line that could be a priced reply is read.
  if (!line.includes('"type":"assistant"') || !line.includes('"usage":{')) return
  const reply = parse(line)
  const message = reply?.message as { id?: unknown; model?: unknown; usage?: unknown } | undefined
  const at = Date.parse(String(reply?.timestamp ?? ''))
  if (reply?.type !== 'assistant' || typeof message?.id !== 'string' || typeof message.model !== 'string') return
  if (!Number.isFinite(at) || at > bill.until) return
  bill.replies.set(message.id, Math.max(bill.replies.get(message.id) ?? 0, priceOf(message.model, message.usage)))
}

// `<projects>/<folder>/<id>.jsonl`: the chat's folder, and the folders beside it under the same projects.
const CHAT_PATH = /^(.*)[\\/]([^\\/]+)[\\/]([^\\/]+)\.jsonl$/

/**
 * What the chat cost up to `until`, in dollars, from its file, its agents' files and the earlier files it was carried over
 * from; null when there is no file yet. An earlier file is looked for in the chat's own folder first, then in the others.
 * Each file is read once, and a file that cannot be read is left out.
 */
export async function readBill($: EngineInterface, path: string, until: number): Promise<number | null> {
  if (!(await $.fs.exists(path))) return null
  const bill: Bill = { until, replies: new Map(), earlier: new Set() }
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
  // The chat's own file is not left out when it cannot be read: a count that misses it would keep too little.
  const countFile = async (file: string, isOwn: boolean) => {
    const read = readFile($, file, line => noteCost(bill, line))
    await (isOwn ? read : read.catch(() => undefined))
    await readAgents($, file.replace(/\.jsonl$/, '/subagents'), line => noteCost(bill, line))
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
  await countFile(path, true)
  const done = new Set<string>(id === undefined ? [] : [id])
  for (let next = [...bill.earlier].find(e => !done.has(e)); next !== undefined; next = [...bill.earlier].find(e => !done.has(e))) {
    done.add(next)
    const file = await findEarlier(`${next}.jsonl`)
    if (file !== undefined) await countFile(file, false)
  }
  return [...bill.replies.values()].reduce((sum, usd) => sum + usd, 0)
}
