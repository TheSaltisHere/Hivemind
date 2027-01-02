// What the pet wears from a level on: a scarf, a medal and a crown, drawn on its own figure.
import { EXTRAS } from '../../progress/score'
import { BLUE, GOLD, RED, WHITE } from './pixels'
import type { At, Pixel } from './pixels'

const HEM = '#b62324'

const WORN: Record<(typeof EXTRAS)[number]['name'], (at: At) => Pixel[]> = {
  scarf: at => [at(4, 11.6, 24, 2, RED), at(4, 13, 24, 0.6, HEM), at(22, 13.4, 3, 4.4, RED), at(22, 17, 3, 0.8, HEM)],
  medal: at => [at(9, 12, 2.4, 2.6, BLUE), at(8.2, 14.4, 4, 3.2, GOLD), at(9, 14.9, 1, 1, WHITE)],
  crown: at => [
    at(8, -3, 16, 3, GOLD),
    at(8, -5.6, 3, 2.6, GOLD), at(14.5, -6.4, 3, 3.4, GOLD), at(21, -5.6, 3, 2.6, GOLD),
    at(15.2, -2.2, 1.6, 1.6, RED), at(10, -2.2, 1.2, 1.2, BLUE), at(20.8, -2.2, 1.2, 1.2, BLUE),
  ],
}

/** The things worn at this level, in the order they are earned; `crownUp` is how much higher the crown sits on an outfit. */
export function extras(at: At, level: number, crownUp = 0): Pixel[] {
  return EXTRAS.filter(extra => level >= extra.level)
    .flatMap(extra => WORN[extra.name](extra.name === 'crown' ? (x, y, w, h, color) => at(x, y - crownUp, w, h, color) : at))
}
