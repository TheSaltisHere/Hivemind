import type { Colors } from './core'
import type { Bar } from './stats'

const ROWS = 8
const WIDTH = 600
const ROW = 6.5
const GAP = 3
/** How tall the drawing is, in CSS pixels. */
export const BLOCKS_HEIGHT = 56

/** One column a bar. Blocks over its level are faint, and the top lit one is red where a call failed. It stretches to the width of the box it is in, and is as tall in any. */
export function blocksSvg(list: readonly Bar[], colors: Colors): string {
  const column = WIDTH / list.length
  const blocks = list.flatMap((bar, i) =>
    Array.from({ length: ROWS }, (_, row) => {
      const isLit = row < bar.level
      const isRed = isLit && bar.errors > 0 && row === bar.level - 1
      const color = !isLit ? colors.dim : isRed ? colors.warn : colors.gate
      const opacity = !isLit ? 0.14 : isRed ? 1 : 0.55 + (0.45 * (row + 1)) / ROWS
      const x = (i * column + GAP / 2).toFixed(1)
      const y = ((ROWS - 1 - row) * ROW).toFixed(1)
      return `<rect x="${x}" y="${y}" width="${(column - GAP).toFixed(1)}" height="5" rx="1" fill="${color}" opacity="${opacity.toFixed(2)}"/>`
    }),
  )
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} 50.5" width="4000" height="${BLOCKS_HEIGHT}" preserveAspectRatio="none">${blocks.join('')}</svg>`
}
