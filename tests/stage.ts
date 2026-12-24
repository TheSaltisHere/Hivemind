// Every box drawn on the stage with its place, size and color; a box is listed in its parent too.
export type Box = { left: number; top: number | null; width: number | null; height: number | null; backgroundColor: string }

export const boxesOf = (found: unknown): Box[] => {
  const out: Box[] = []
  const walk = (node: unknown): void => {
    if (typeof node !== 'object' || node === null) {
      return
    }

    const { left, top, width, height, backgroundColor } = node as Record<string, unknown>

    if (typeof left === 'number' && typeof backgroundColor === 'string') {
      out.push({
        left,
        top: typeof top === 'number' ? top : null,
        width: typeof width === 'number' ? width : null,
        height: typeof height === 'number' ? height : null,
        backgroundColor,
      })
    }

    Object.values(node).forEach(walk)
  }

  walk(found)

  return out
}
