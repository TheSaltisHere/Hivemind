// The pet as a theme dresses it: prepared parts, moved to where the scene wants them.
import { FACE } from './outfits/face'
import type { Outfit, Part } from './outfits/outfit'
import { HOLE } from './pixels'
import type { Body, Eyes, Pixel } from './pixels'

/** The dark line round everything that is drawn for a theme. */
export const LINE = '#33161f'
const LEGS = [0, 4, 14, 18] // where the four stand, from the first
/** An outfit may be wider than the pet: this many pixels are kept free on each side of it. */
export const ELBOW = 9
/** Parts lie on half pixels: anything between them would leave gaps. */
export const snap = (value: number) => Math.round(value * 2) / 2

export const put = (inks: readonly string[], part: Part, x: number, y: number): Pixel[] =>
  Array.from({ length: part.length / 5 }, (_, i) => {
    const [px = 0, py = 0, w = 0, h = 0, ink = 0] = part.slice(i * 5, i * 5 + 5)

    return { x: x + px / 2, y: y + py / 2, w: w / 2, h: h / 2, color: inks[ink] ?? LINE }
  })

/** The pet, its body's top left corner at x and y. */
export function figure(outfit: Outfit, x: number, y: number, body: Body, eyes: Eyes, gaze: readonly [number, number], isHolding: boolean): Pixel[] {
  const { arms = [0, 0], legs = [0, 0], sink = 0 } = body
  const { inks } = outfit
  const [left, top] = [snap(x), snap(y)]
  const part = (which: Part, dx = 0, dy = 0) => put(inks, which, left + dx, top + dy)
  const looks = eyes === 'open' || eyes === 'wide' ? gaze : [0, 0]

  return [
    ...part(outfit.behind),
    ...LEGS.flatMap((dx, i) => part(outfit.leg, dx, -snap((legs[i >> 1] ?? 0) + sink))),
    ...part(outfit.armLeft, 0, -snap(arms[0])),
    ...part(outfit.armRight, 0, -snap(arms[1])),
    ...part(outfit.front),
    ...put(FACE.inks, FACE[eyes], left + snap(looks[0] ?? 0), top + snap(looks[1] ?? 0)),
    ...(isHolding ? part(outfit.hold) : []),
  ]
}

/** The things of a scene with the same dark line round them; the smallest stay as they are, or a busy scene would grow too big to be drawn. */
export const outlined = (things: readonly Pixel[]): Pixel[] => [
  ...things.filter(({ w, h, color }) => w > 1 && h > 1 && w * h >= 6 && color !== HOLE).map(({ x, y, w, h }) => ({ x: x - 0.5, y: y - 0.5, w: w + 1, h: h + 1, color: LINE })),
  ...things,
]
