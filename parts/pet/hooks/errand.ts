// How the pet fetches one thing: it ducks behind the message box, comes up with the thing over its head, and sets it down.
import type { Spot } from '../../../types'
import { ELBOW, put, snap } from './figure'
import type { Things } from './outfits/outfit'
import type { Pixel } from './pixels'

/** The thing it is out for; `since` counts the frames since it got to where the thing goes. */
export type Errand = Spot & { since: number }

const DUCK = 7
const RISE = DUCK + 5
const HOLD = RISE + 14
const SWING = HOLD + 6
/** From this frame on the thing stands on the floor. */
export const DOWN_AT = SWING + 11
export const DONE_AT = DOWN_AT + 16

const HIDDEN = 46 // so far down nothing of the pet shows
/** Where a thing rests on its bare head. */
export const HEAD = 21
/** A thing goes this much higher on its way down. */
export const HOP = 4

const easeOut = (part: number) => 1 - (1 - part) ** 2

/** Where the pet stands to set a thing down: on the side of its corner. */
export const standFor = (width: number, { right }: Spot) => width - right + ELBOW + 1

/** How high the pet is above the box. */
export function heightAt({ since, h, head }: Errand): number {
  const deep = Math.max(HIDDEN, head + h)

  return since < DUCK
    ? -HIDDEN * (since / DUCK) ** 2
    : since < RISE
      ? -deep
      : since < HOLD
        ? -deep * (1 - easeOut((since - RISE) / (HOLD - RISE)))
        : 0
}

/** Where the thing is while the pet has it: how far its right end is from the stage's, and how high it is. */
export function heldAt(errand: Errand): { right: number; up: number } | undefined {
  const { since, right, w, head } = errand

  if (since < RISE) {
    return undefined
  }

  const over = right - ELBOW - 1 - 16 - w / 2 // over the middle of the pet
  const part = Math.max(0, Math.min(1, (since - SWING) / (DOWN_AT - SWING)))

  return { right: snap(over + (right - over) * easeOut(part)), up: snap(part === 0 ? heightAt(errand) + head : head * (1 - part ** 2) + Math.sin(part * Math.PI) * HOP) }
}

/** One of the things, its right end so far from the stage's and so high above the floor. */
export function drawn(things: Things, { thing, w }: Spot, right: number, up: number, width: number, floor: number): Pixel[] {
  const found = things.list[thing]

  return found === undefined ? [] : put(things.inks, found.part, width - right - w, floor - up)
}
