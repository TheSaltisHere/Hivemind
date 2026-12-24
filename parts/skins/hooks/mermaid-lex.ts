// The reading every Mermaid parser here shares: statements, quoted labels, number lists,
// and the frontmatter block a diagram may open with.

// Lines that carry no meaning for the drawing, kept out of the statement list.
export const IGNORED = /^(%%|classDef\s|accTitle|accDescr)/

// The styling lines of a flowchart or a block diagram, which the drawing has no use for. Only their whole form
// counts: `style guide` is a label, and `click --> submit` an edge.
const STYLING = /^(?:class\s+\w[\w-]*(?:\s*,\s*\w[\w-]*)*\s+\w[\w-]*$|style\s+\w[\w,-]*\s+[\w-]+\s*:|linkStyle\s+(?:default|\d)|click\s+\w[\w-]*\s+\S)/

// An edge: `-->`, `---`, `-.->`, `==>`, its label between pipes or between the dashes. An end in a cross or a circle
// (`--x`, `--o`) is not one this draws, and must not be read as a label that swallows the next box.
// A label may start with a dash after a space: `-- -1 -->`, `-- --verbose -->`.
export const EDGE =
  /^(?:(-->|---(?![xo])|-\.->|-\.-(?![xo])|==>|===(?![xo]))\s*(?:\|([^|]*)\|)?|(--|-\.|==)(?![xo])\s*("[^"]*"|(?:[^|>\-=\s"]|(?<=\s)[-=](?![-=>])|(?<=\s)--(?=\w))(?:(?!--[xo]|==[xo]|\.-[xo])[^>])*?)\s*(-->|---|\.->|\.-|==>|===))\s*/

export const lineOf = (op: string): 'solid' | 'dotted' | 'thick' => (op.includes('.') ? 'dotted' : op.includes('=') ? 'thick' : 'solid')

export const unquote = (text: string): string =>
  text
    .trim()
    .replace(/^"(.*)"$/s, '$1')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()

// The pieces of a line split at each `;` outside double quotes. With an odd number of quotes
// none of them pair up, so every `;` splits.
function splitOutsideQuotes(line: string): string[] {
  const odd = (line.split('"').length - 1) % 2 === 1
  const pieces: string[] = []
  let quoted = false
  let start = 0

  for (let i = 0; i < line.length; i++) {
    if (line[i] === '"') {
      quoted = !quoted
    } else if (line[i] === ';' && (odd || !quoted)) {
      pieces.push(line.slice(start, i))
      start = i + 1
    }
  }

  return [...pieces, line.slice(start)]
}

export function statementsOf(body: readonly string[]): string[] {
  return body
    .flatMap(splitOutsideQuotes)
    .map(line => line.trim())
    .filter(line => line !== '' && !IGNORED.test(line))
}

// The statements of a flowchart or a block diagram, with its styling lines left out.
export const graphStatementsOf = (body: readonly string[]): string[] => statementsOf(body).filter(line => !STYLING.test(line))

// The source lines with trailing whitespace off, for the kinds whose meaning lives in
// indentation. Blank and comment lines are removed.
export const linesOf = (body: readonly string[]): string[] =>
  body.map(line => line.replace(/\s+$/, '')).filter(line => line.trim() !== '' && !IGNORED.test(line.trim()))

export const NUMBER = /^-?\d+(?:\.\d+)?$/

export function numbersOf(list: string): number[] | null {
  const values = list
    .split(',')
    .map(value => value.trim())
    .filter(value => value !== '')

  return values.every(value => NUMBER.test(value)) ? values.map(Number) : null
}

// A comma inside quotes belongs to its label, so `"Jan, 2024"` is one item.
export const listOf = (list: string): string[] =>
  (list.match(/(?:"[^"]*"|[^,])+/g) ?? []).map(unquote).filter(item => item !== '')

export const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 's'}`

// `---\ntitle: x\n---` before the header: its title, and the source without it.
export function frontmatterOf(source: string): { title: string; lines: string[] } {
  const lines = source.replace(/\r/g, '').split('\n')
  const start = lines.findIndex(line => line.trim() !== '')

  if (lines[start]?.trim() !== '---') {
    return { title: '', lines }
  }

  const end = lines.findIndex((line, i) => i > start && line.trim() === '---')

  if (end === -1) {
    return { title: '', lines }
  }

  const titled = lines.slice(start + 1, end).map(line => /^\s*title\s*:\s*(.*)$/.exec(line)?.[1]).find(title => title !== undefined)

  return { title: unquote(titled ?? ''), lines: lines.slice(end + 1) }
}
