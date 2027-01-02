// The pixel grid the pet is drawn on: its size, its colors, and the parts a scene is made of.
import type { Win, Work } from '../../../types'

export type Trick = 'hop' | 'love' | 'wave' | 'dance' | 'backflip' | 'magic'
export type Rest = 'idle' | 'coffee' | 'football' | 'guitar' | 'nightowl'
export type Pose = Work | Win | Trick | Rest | 'cheering' | 'worried' | 'asleep' | 'dizzy' | 'grumpy' | 'finished' | 'stuck' | 'limit'
export type Pixel = { x: number; y: number; w: number; h: number; color: string }
export type At = (x: number, y: number, w: number, h: number, color?: string) => Pixel
export type Eyes = 'open' | 'shut' | 'happy' | 'wide' | 'cross' | 'swirl' | 'swirlBack'

/** Everything a pose changes about the pet; what it leaves out is the pet standing still. */
export type Body = {
  dx?: number
  lift?: number
  sink?: number
  arms?: [number, number] // how far each hand is raised from its side
  legs?: [number, number] // how far each pair of feet is off the floor
  turn?: number // quarter turns, counted backwards
  isAway?: boolean // not to be seen itself
  eyes?: Eyes | undefined
  gaze?: [number, number]
  behind?: Pixel[]
  hat?: Pixel[] // over everything it wears; a theme's outfit has its own
  front?: Pixel[]
}

export const TICK_MS = 125
export const GRID_W = 56
export const GRID_H = 44
export const PIXEL_W = 0.25 // of a character cell's width
export const PIXEL_H = 0.1 // of its height

/** Where a pixel lies on the stage, in cells. To the thousandth: the app takes a drawing of up to 100,000 characters, and long numbers fill it. */
export const placeOf = ({ x, y, w, h }: Pixel) => {
  const [left = 0, top = 0, width = 0, height = 0] = [x * PIXEL_W, y * PIXEL_H, w * PIXEL_W, h * PIXEL_H].map(value => Math.round(value * 1000) / 1000)

  return { left, top, width, height }
}
export const COLUMNS = GRID_W * PIXEL_W

export const CLAY = '#d97757'
export const LIGHT = '#e58c6e'
export const SHADE = '#bf6243'
export const BLUSH = '#ea9a86'
export const DARK = '#0a0c10'
export const HOLE = '#0a0c11' // the window seen through a gap; it turns to paper with a light window
export const WHITE = '#e6edf3'
export const GREY = '#8b949e'
export const STEEL = '#484f58'
export const EDGE = '#6e7681'
export const RED = '#f85149'
export const GREEN = '#7ee787'
export const BLUE = '#58a6ff'
export const GOLD = '#e3b341'
export const WOOD = '#b08968'
export const BRICK = '#c4594c'
export const CONFETTI = [GREEN, BLUE, GOLD, '#d2a8ff', RED]

// Cloth.
export const BLACK = '#161a20'
export const COAL = '#2b313b'
export const ASH = '#4a5260'
export const SNOW = '#c9d1d9'
export const PURPLE = '#8957e5'

export const LEFT = 14
export const FLOOR = GRID_H - 20

export const pick = <T,>(list: readonly T[], index: number): T => list[index % list.length] as T
export const beat = (tick: number, ticks: number, frames = 2) => Math.floor(tick / ticks) % frames
export const maker = (left: number, top: number): At => (x, y, w, h, color = CLAY) => ({ x: left + x, y: top + y, w, h, color })

/** Keeps a rectangle inside a box of the given size; what lies wholly outside, or is too thin to see, is not drawn. */
export function clip({ x, y, w, h, color }: Pixel, width: number, height: number): Pixel[] {
  const left = Math.max(0, x)
  const top = Math.max(0, y)
  const right = Math.min(width, x + w)
  const bottom = Math.min(height, y + h)

  return right - left > 0.01 && bottom - top > 0.01 ? [{ x: left, y: top, w: right - left, h: bottom - top, color }] : []
}
