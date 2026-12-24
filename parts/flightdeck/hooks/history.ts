// What a session's own file says it did: read once, for the time before the mod counted.
import type { EngineInterface } from 'claude-code'

import type { Beat } from '../../../types'

const CHUNK = 2 * 1024 * 1024

/** The requests of the main conversation, by id, and every call that ran, its agents' too, by id. */
export type Past = { requests: Set<string>; calls: Map<string, Beat> }

/**
 * Adds what one line of a session file says. Only a real key has bare quotes around it: inside a text they are escaped,
 * so the patterns never match what a file or a reply merely quotes.
 */
export function noteLine(past: Past, line: string, isMain: boolean): void {
  const at = Date.parse(/"timestamp":"([^"]+)"/.exec(line)?.[1] ?? '')
  if (!Number.isFinite(at)) return
  const request = isMain && !line.includes('"isSidechain":true') ? /"requestId":"([^"]+)"/.exec(line)?.[1] : undefined
  if (request !== undefined) past.requests.add(request)
  if (!line.includes('"type":"tool_result"')) return
  const isError = line.includes('"is_error":true')
  // A refused call, or one that never ran, is not on the pulse.
  if (isError && /This call has not run|doesn't want to proceed|has been denied/.test(line)) return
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

/** The session's past, from its file and its agents' files; null where it keeps none. */
export async function readPast($: EngineInterface): Promise<Past | null> {
  const { transcriptPath } = await $.session.info()
  if (transcriptPath === '') return null
  const past: Past = { requests: new Set(), calls: new Map() }
  if (await $.fs.exists(transcriptPath)) await readFile($, transcriptPath, line => noteLine(past, line, true))
  const folder = transcriptPath.replace(/\.jsonl$/, '/subagents')
  for (const file of await $.fs.list(folder).catch(() => [])) {
    if (file.name.endsWith('.jsonl')) await readFile($, `${folder}/${file.name}`, line => noteLine(past, line, false))
  }
  return past
}
