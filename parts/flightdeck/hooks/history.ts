// What a session's own file says it did: read once, for the time before the mod counted.
import type { EngineInterface } from 'claude-code'

import type { Beat } from '../../../types'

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
async function readAgents($: EngineInterface, folder: string, past: Past): Promise<void> {
  for (const entry of await $.fs.list(folder).catch(() => [])) {
    const path = `${folder}/${entry.name}`
    if (entry.kind === 'dir') await readAgents($, path, past)
    else if (/^agent-.*\.jsonl$/.test(entry.name)) await readFile($, path, line => noteLine(past, line, false)).catch(() => undefined)
  }
}

/** The session's past up to `until`, from its file and its agents' files. */
export async function readPast($: EngineInterface, path: string, until: number): Promise<Past> {
  const past: Past = { until, requests: new Set(), calls: new Map() }
  if (await $.fs.exists(path)) await readFile($, path, line => noteLine(past, line, true))
  await readAgents($, path.replace(/\.jsonl$/, '/subagents'), past)
  return past
}
