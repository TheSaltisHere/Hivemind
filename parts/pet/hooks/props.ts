// Things the scenes share: hats, ropes, sparks, and the little ones.
import { LINE } from './figure'
import type { Outfit } from './outfits/outfit'
import { BLUE, BLUSH, DARK, GOLD, GREEN, GREY, LIGHT, RED, SHADE, WHITE, WOOD, beat } from './pixels'
import type { At, Pixel } from './pixels'

/** One of the little ones; in a theme with a dark line round it and the theme's own mark. */
export function little(small: At, outfit?: Outfit): Pixel[] {
  return [
    ...(outfit === undefined ? [] : [small(0.5, -0.5, 9, 8, LINE), small(-0.5, 2.5, 11, 3, LINE), small(1.5, 7, 2, 2.5, LINE), small(6.5, 7, 2, 2.5, LINE)]),
    // What it wears has the line too, or a pale horn is lost on a light window.
    ...(outfit?.mark ?? []).filter(({ h }) => h > 1).map(({ x, y, w, h }) => small(x - 0.5, y - 0.5, w + 1, h + 1, LINE)),
    small(2, 7, 1, 2, SHADE),
    small(7, 7, 1, 2, SHADE),
    small(0, 3, 10, 2),
    small(1, 0, 8, 7),
    small(1, 0, 8, 0.7, LIGHT),
    small(2.6, 2, 1, 2, DARK),
    small(6.4, 2, 1, 2, DARK),
    ...(outfit?.mark ?? []).map(({ x, y, w, h, color }) => small(x, y, w, h, color)),
  ]
}

/** The nightcap of a sleeper, its tassel at the top; `y` is the pet's own line, lower while it sinks into sleep. */
export const nightcap = (at: At, y: number): Pixel[] => [
  at(5, y - 2, 22, 2.5, WHITE),
  at(7, y - 5, 17, 3, BLUE),
  at(12, y - 7.5, 14, 2.5, BLUE),
  at(23, y - 6, 5, 4, BLUE),
  at(27, y - 5, 3, 3, WHITE),
]

export const heart = (at: At, x: number, y: number): Pixel[] => [
  at(x, y, 2, 2, RED),
  at(x + 3, y, 2, 2, RED),
  at(x, y + 1, 5, 1.5, RED),
  at(x + 1, y + 2.5, 3, 1, RED),
  at(x + 2, y + 3.5, 1, 1, RED),
]

export const snore = (at: At, x: number, y: number, size: number): Pixel[] => [
  at(x, y, 3 * size, 0.9 * size, GREY),
  at(x + size, y + 0.9 * size, size, size, GREY),
  at(x, y + 1.9 * size, 3 * size, 0.9 * size, GREY),
]

export const note = (at: At, x: number, y: number, color: string): Pixel[] => [
  at(x + 2, y, 1, 5, color),
  at(x + 3, y, 2, 1.2, color),
  at(x, y + 4, 3, 2, color),
]

export const star = (at: At, x: number, y: number, color: string): Pixel[] => [at(x + 1.2, y, 1.2, 3.6, color), at(x, y + 1.2, 3.6, 1.2, color)]

/** A broom, its brush at x. */
export const broom = (at: At, x: number): Pixel[] => [
  at(x + 3, -5, 1.4, 19, WOOD), at(x, 13, 8, 2, '#c4594c'), at(x - 0.5, 15, 9, 5, GOLD), ...[1.5, 4, 6.5].map(dx => at(x + dx, 15.6, 0.6, 4.4, '#bb8009')),
]

/** A piece of rope, so long, with its strands. */
export const rope = (at: At, x: number, long: number, y: number, color: string): Pixel[] => [
  at(x, y, long, 1.6, color),
  ...Array.from({ length: Math.max(0, Math.floor((long - 1) / 7)) }, (_, i) => at(x + 3 + i * 7, y, 1, 1.6, WHITE)),
]

/** The knot, with its two loops. */
export const bow = (at: At, x: number, y: number): Pixel[] => [
  at(x - 6, y - 2, 5, 4.6, GREEN), at(x + 1, y - 2, 5, 4.6, GREEN), at(x - 4.5, y - 0.8, 2, 2.2, '#238636'), at(x + 2.5, y - 0.8, 2, 2.2, '#238636'),
  at(x - 1.6, y - 1.2, 3.2, 3.4, '#238636'), at(x - 3.4, y + 2.4, 1.6, 3.6, GREEN), at(x + 1.8, y + 2.4, 1.6, 3.6, GREEN),
]

/** A firework, drawn from its age in ticks. */
export function burst(at: At, x: number, y: number, age: number, color: string): Pixel[] {
  if (age > 8) {
    return []
  }

  const reach = 1 + age * 0.9

  return [0, 1, 2, 3, 4, 5, 6, 7].map(i => {
    const angle = (i * Math.PI) / 4

    return at(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach, 1.4, 1.4, age > 5 ? WHITE : color)
  })
}

export const hardHat = (at: At, x: number): Pixel[] => [
  at(x + 2, -1, 28, 2, GOLD),
  at(x + 6, -5, 20, 4, GOLD),
  at(x + 9, -7, 14, 2, GOLD),
  at(x + 14.5, -8, 3, 7, '#f2cc60'),
]

export const topHat = (at: At, x: number, y: number): Pixel[] => [
  at(x + 3, y, 12, 9, '#6e40c9'), at(x + 3, y + 6.5, 12, 2, GOLD), at(x, y + 9, 18, 2, '#6e40c9'),
]

export const rabbit = (at: At, x: number, y: number, tick: number): Pixel[] => [
  at(x + 1.5, y - 5 + beat(tick, 4), 2, 6, WHITE),
  at(x + 6.5, y - 5, 2, 6, WHITE),
  at(x + 7, y - 4, 1, 4, BLUSH),
  at(x, y, 10, 8, WHITE),
  at(x + 1, y + 8, 8, 5, '#c9d1d9'),
  at(x + 2, y + 2.5, 1.4, 2, DARK),
  at(x + 6.6, y + 2.5, 1.4, 2, DARK),
  at(x + 4.2, y + 4.5, 1.6, 1, BLUSH),
]

/** Surf's up. */
export const wave = (at: At, tick: number): Pixel[] =>
  Array.from({ length: 28 }, (_, i) => {
    const x = -14 + i * 2
    const top = 17 + Math.sin((i + tick * 0.9) / 2.6) * 1.6 - Math.max(0, 9 - i) * 1.5

    return [at(x, top, 2, 24 - top, '#1f6feb'), at(x, top, 2, 1.2, i < 11 || (i + tick) % 5 === 0 ? WHITE : '#79c0ff'), at(x, top + 3, 2, 0.8, BLUE)]
  }).flat()

export const flame = (at: At, x: number, tick: number, size: number): Pixel[] => {
  const lick = beat(tick, 1)

  return [
    at(x, 20 - 6 * size, 9 * size, 6 * size, RED),
    at(x + 1 * size, 20 - (9 + lick) * size, 3 * size, 5 * size, RED),
    at(x + 5 * size, 20 - (10 - lick) * size, 2.6 * size, 5 * size, RED),
    at(x + 1.6 * size, 20 - 5 * size, 6 * size, 5 * size, '#f0883e'),
    at(x + (3 + lick) * size, 20 - 7 * size, 2 * size, 3 * size, '#f0883e'),
    at(x + 3 * size, 20 - 3 * size, 3.4 * size, 3 * size, GOLD),
  ]
}
