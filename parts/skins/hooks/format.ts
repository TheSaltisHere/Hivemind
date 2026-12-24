// Plain string helpers behind the row builders.

export const oneLine = (text: string): string =>
  (text.split('\n', 1)[0] ?? '').replace(/\s+/g, ' ').trim()

export const slashed = (path: string): string => path.replace(/\\/g, '/')

// A path under the session's directory shows relative to it; any other stays as given.
export function shortenPath(path: string, cwd: string): string {
  const full = slashed(path)
  const root = slashed(cwd).replace(/\/+$/, '')

  if (root === '' || !full.toLowerCase().startsWith(`${root.toLowerCase()}/`)) {
    return path
  }

  return full.slice(root.length + 1)
}

export function formatDuration(ms: number): string {
  const seconds = Math.round(ms / 1000)

  if (seconds < 1) {
    return '<1s'
  }

  return seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${seconds % 60}s`
}

// A tool call's own time: `340ms`, `2.1s`, `1m 4s`.
export function formatMs(ms: number): string {
  if (ms < 1000) {
    return `${Math.round(ms)}ms`
  }

  return ms < 60_000 ? `${(ms / 1000).toFixed(1)}s` : formatDuration(ms)
}

// The lines of a new file. A last newline ends the last line; it does not start another.
export function newFileLines(content: string): string[] {
  const lines = content.split('\n')

  return lines[lines.length - 1] === '' ? lines.slice(0, -1) : lines
}

// Lines added and removed, read from an Edit or Write record's patch.
export function diffstat(output: unknown): { added: number; removed: number } | null {
  const record = output as { structuredPatch?: unknown; type?: unknown; content?: unknown } | null
  const patch = record?.structuredPatch

  if (!Array.isArray(patch)) {
    return null
  }

  if (patch.length === 0 && record?.type === 'create' && typeof record.content === 'string') {
    return { added: newFileLines(record.content).length, removed: 0 }
  }

  const lines = patch.flatMap(hunk => {
    const hunkLines = (hunk as { lines?: unknown } | null)?.lines

    return Array.isArray(hunkLines) ? hunkLines.filter(line => typeof line === 'string') : []
  }) as string[]

  return {
    added: lines.filter(line => line.startsWith('+')).length,
    removed: lines.filter(line => line.startsWith('-')).length,
  }
}

// The same seed always picks the same item, so a row keeps its word when it redraws.
export function pick<T>(items: readonly T[], seed: string): T | undefined {
  let hash = 5381

  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 33 + seed.charCodeAt(i)) >>> 0
  }

  return items[hash % items.length]
}

// Keeps the first `head` and last `tail` lines of a long text and names how many it hid.
export function clipLines(text: string, head: number, tail: number): string {
  const lines = text.split('\n')
  const hidden = lines.length - head - tail

  if (hidden <= 1) {
    return text
  }

  return [
    ...lines.slice(0, head),
    `… ${hidden} lines hidden`,
    ...lines.slice(lines.length - tail),
  ].join('\n')
}
