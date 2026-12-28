import type { Eyes, Pixel } from '../pixels'

/** Rectangles back to front, each as x, y, width, height and ink, in half pixels from the body's top left corner. */
export type Part = readonly number[]
/** Every kind of eyes, the same in every outfit. */
export type Face = { inks: readonly string[] } & Record<Eyes, Part>

/** The pet dressed for a theme, in the parts that move apart from each other. */
export type Outfit = {
  inks: readonly string[]
  behind: Part
  armLeft: Part
  armRight: Part
  leg: Part // the first of the four
  front: Part // the body, and what is worn on it and over the head
  hold: Part // what it has in its hand while it thinks
  mark: readonly Pixel[] // what the little ones wear, on their own pixels
  crown: number // how much higher an earned crown sits, in pixels
  isBreath?: true // what it holds comes and goes, as fire does
  isPlain?: true // the pet as it is: it puts on the costumes of its scenes
}

/** What the pet may bring in a theme, each as one part: from its left end, the floor at 0; `w` and `h` in half pixels. */
export type Things = { inks: readonly string[]; list: readonly { w: number; h: number; part: Part }[] }
