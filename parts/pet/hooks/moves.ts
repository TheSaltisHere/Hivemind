// How the pet gets about on the message box: each kind of work has its own way of going along it.
import { DOWN_AT, heightAt, standFor } from './errand'
import type { Errand } from './errand'
import { outlined, snap } from './figure'
import type { Outfit } from './outfits/outfit'
import type { Beneath } from 'claude-code'

import type { PetProps, Spot } from '../../../types'
import { BLUE, BRICK, CONFETTI, DARK, EDGE, FLOOR, GOLD, GREEN, GREY, LEFT, PIXEL_H, PIXEL_W, RED, STEEL, WHITE, WOOD, beat, clip, maker, pick } from './pixels'
import type { Body, Pixel, Pose } from './pixels'
import { bow, broom, rope } from './props'
import { sprite } from './sprite'

export const FRAME_MS = 62.5 // two to a tick: on the move the pet is drawn twice as often
export const STAGE_ROWS = 7.2
export const STAGE_H = STAGE_ROWS / PIXEL_H
export const PET_W = 32 // the pet's width
const HOME_INSET = 42 // from the stage's right edge to the pet's left side, in its corner
const EDGE_ROOM = 14 // so that a scene played at the left end is not cut
const LEAST_WAY = 70 // with less room than this it stays where it is
const TEXT_GAP = 8
const STROLL = 2.2 // pixels a frame, with nothing to do
const FASTEST = 7 // pixels a frame, when it has to make way
const TIRED_AFTER = 2880 // frames of one turn: three minutes

type Gait = 'walk' | 'jog' | 'jump' | 'ride' | 'push' | 'drive' | 'net' | 'bookwalk' | 'sweaty' | 'held' | 'dazed' | 'sweep' | 'tugged' | 'tied' | 'carry' | 'pleased'
type Way =
  | 'typing' | 'reading' | 'searching' | 'running' | 'testing' | 'debugging' | 'installing' | 'building' | 'browsing'
  | 'deploying' | 'training' | 'delegating' | 'thinking' | 'long' | 'goal' | 'tidying' | 'untangling' | 'home' | 'fetch'

/** Where the pet is, and how it goes. */
export type Going = {
  x: number // of its left side, from the stage's left edge
  y: number // above the box
  end: number // its corner
  frame: number
  worked: number // frames of this turn
  seen: number // the call it set out for
  way?: Way | undefined
  low: number // how far to the left this way may go
  from: number // where it began
  air?: { vx: number; vy: number; rest: number } | undefined // thrown
  hand?: { x: number; y: number } | undefined // held by the pointer
  errand?: Errand | undefined // out for one of its things
}

/** One moment of a way: where the pet should be, how it looks, and what is around it. */
type Moment = {
  x: number
  y?: number
  dir?: 1 | -1
  pose?: Pose
  gait?: Gait
  dress?: Pose
  things?: Pixel[] // where they are on the way
  own?: Pixel[] // what goes with it
  isJump?: boolean // nobody sees it get there
  isOver?: boolean // from here it begins again
}

const at0 = maker(LEFT, FLOOR)
const legs = (tick: number): [number, number] => (beat(tick, 1) === 1 ? [3, 0] : [0, 3])
const swing = (tick: number, far: number): [number, number] => (beat(tick, 1) === 1 ? [far, -far] : [-far, far])

const GAITS: Record<Gait, (tick: number) => Body> = {
  walk: tick => ({ legs: legs(tick), lift: beat(tick, 1) * 0.6, arms: swing(tick, 1), gaze: [1.5, 0] }),
  jog: tick => ({ legs: legs(tick), lift: 1 + beat(tick, 1), arms: swing(tick, 2), gaze: [1.5, 0] }),
  jump: () => ({ legs: [2, 2], arms: [6, 6], eyes: 'happy' }),
  ride: tick => ({ arms: [3 + beat(tick, 3), 4 - beat(tick, 3)], gaze: [1.5, 0] }),
  push: tick => ({ legs: legs(tick), arms: [1, 1], gaze: [1.5, 0] }),
  drive: tick => ({ arms: [-2, -2], gaze: [1.5, 0], eyes: tick % 60 > 50 ? 'happy' : 'open' }),
  net: tick => ({
    legs: legs(tick),
    lift: beat(tick, 1),
    arms: [0, 3],
    gaze: [1.5, 0.5],
    eyes: 'cross',
    front: [at0(30, -8, 1.4, 16, WOOD), at0(30, -10, 11, 1.4, GREY), at0(31, -8.6, 9, 7, STEEL), at0(33, -7, 0.6, 5, GREY), at0(36, -7, 0.6, 5, GREY)],
  }),
  bookwalk: tick => ({ legs: legs(tick) }), // the book comes from the scene
  sweaty: tick => ({
    legs: legs(tick >> 1),
    arms: [-2, -2],
    eyes: beat(tick, 6) === 1 ? 'shut' : 'open',
    gaze: [1, 1.5],
    front: [at0(28, 1 + (tick % 8) * 0.8, 1.6, 2.4, BLUE)],
  }),
  held: tick => ({ arms: beat(tick, 1) === 1 ? [6, 3] : [3, 6], legs: beat(tick, 1) === 1 ? [2, 0] : [0, 2], eyes: 'wide' }),
  dazed: tick => ({ arms: [-1, -1], eyes: beat(tick, 2) === 1 ? 'swirl' : 'swirlBack' }),
  sweep: tick => ({ legs: legs(tick >> 1), arms: [0, 1], gaze: [1.5, 1.5], front: broom(at0, 29 + pick([0, 1.5, 3, 1.5], tick >> 1)) }),
  tugged: tick => ({ arms: [1, 1], legs: legs(tick), lift: beat(tick, 1) * 0.6, eyes: beat(tick, 10) === 1 ? 'cross' : 'wide', front: [at0(29, -1 + (tick % 6),
    1.6, 2.2, '#79c0ff')] }),
  tied: () => ({ arms: [-2, -2], eyes: 'happy', gaze: [0, 1.5], front: [...rope(at0, 0, 14, 9.4, RED), ...rope(at0, 18, 14, 9.4, BLUE), ...bow(at0, 16,
    9.4)] }),
  carry: tick => ({ arms: [6, 6], eyes: tick % 24 > 21 ? 'shut' : 'open' }),
  pleased: tick => ({ eyes: beat(tick, 5) === 1 ? 'open' : 'happy', gaze: [1.5, 0.5] }),
}

const box = (x: number, y: number, w: number, h: number, color: string): Pixel => ({ x, y, w, h, color })
const arc = (part: number, height: number) => (part > 0 && part < 1 ? Math.sin(part * Math.PI) * height : 0)

/** To one end and back, so far along from where it began: to the end with more room first. */
function trip(gone: number, end: number, from: number): { x: number; dir: 1 | -1 } {
  const start = from > end / 3 ? end - from : end + from
  const on = (start + gone) % (2 * end)

  return on < end ? { x: end - on, dir: -1 } : { x: on - end, dir: 1 }
}

/** Going and standing by turns, standing first. */
function byTurns(frame: number, stand: number, go: number, speed: number) {
  const now = frame % (stand + go)

  return { gone: (Math.floor(frame / (stand + go)) * go + Math.max(0, now - stand)) * speed, isStanding: now < stand }
}

const crate = (x: number, up = 0) => [
  box(x, -15 - up, 15, 15, WOOD), box(x, -15 - up, 15, 1.5, '#d4ab84'), box(x, -1.5 - up, 15, 1.5, '#582f0e'),
  box(x + 6.5, -15 - up, 2, 15, GOLD),
]

const tickMark = (x: number, y: number) => [[0, 1.3], [1.3, 2.6], [2.6, 1.3], [3.9, 0]].map(([dx = 0, dy = 0]) => box(x + dx, y + dy, 1.5, 1.5, GREEN))

const confetti = (x: number, frame: number) => Array.from(
  { length: 14 },
  (_, i) => box(x + ((i * 17) % 60) - 14, -52 + ((frame * (0.5 + (i % 3) * 0.2) + i * 5) % 50), 1.6, 1.6, pick(CONFETTI, i)),
)

/** Each way at a frame. `end` is the far right of it, `from` where it began; 0 is as far left as it may go. */
export const WAYS: Record<Exclude<Way, 'home' | 'fetch'>, (frame: number, end: number, from: number) => Moment> = {
  /** Types its way along, leaves the code behind it, then runs back for the next line. */
  typing: (frame, end, from) => {
    const start = from < 40 ? end : from
    const back = from < 40 ? Math.ceil((end - from) / 5) : 0

    if (frame < back) {
      return { x: from + frame * 5, dir: 1, gait: 'jog', dress: 'typing' }
    }

    const x = start - (frame - back) * 0.9
    const code: Pixel[] = []

    for (let i = 0, right = start + PET_W - 4; right > x + PET_W + 2; i += 1) {
      const long = Math.min(pick([9, 5, 13, 7, 10], i), right - x - PET_W)
      code.push(box(right - long, -2.6, long, 1.8, pick([BLUE, GREEN, '#d2a8ff', GOLD, GREY], i)))
      right -= long + 3
    }

    return x > 0 ? { x, pose: 'typing', things: code } : { x: 0, pose: 'typing', things: code, isOver: true }
  },

  /** The pet, with its nose in a book, stumbles now and then. */
  reading: (frame, end, from) => {
    const { gone, isStanding } = byTurns(frame, 40, 110, 0.8)

    return isStanding
      ? { x: trip(gone, end, from).x, pose: 'reading' }
      : {
        ...trip(gone, end, from),
        pose: 'reading',
        gait: 'bookwalk',
        y: arc((gone % 60) / 8, 5),
      }
  },

  /** Ducks behind the box and comes up somewhere else. */
  searching: (frame, end, from) => {
    const round = Math.floor(frame / 76)
    const now = frame % 76
    const x = round === 0 ? from : (from + round * 137) % end
    const up = now < 8 && round > 0 ? now / 8 : now < 52 ? 1 : now < 61 ? 1 - (now - 52) / 9 : 0

    return { x, pose: 'searching', dir: round % 2 === 0 ? 1 : -1, y: -46 * (1 - up), isJump: up < 1 }
  },

  /** On a skateboard, with a jump here and there. */
  running: (frame, end, from) => {
    const up = arc(((frame % 56) - 40) / 14, 13)

    return {
      ...trip(frame * 2.6, end, from),
      gait: 'ride',
      y: 4 + up,
      own: [
        box(1, -4 - up + (up > 9 ? 1 : 0), 30, 1.6, '#a371f7'),
        ...[-1, 30].map(x => box(x, -5 - up, 3, 1.4, '#a371f7')),
        ...[5, 24].map(x => box(x, -2.4 - up, 2.6, 2.4, WHITE)),
        ...(up > 0 ? [] : [3, 8].map(i => box(-8 - ((frame * 2 + i) % 9), -i, 5, 0.9, EDGE))),
      ],
    }
  },

  /** Over the hurdles: each one behind the pet is passed. */
  testing: (frame, end, from) => {
    const where = trip(frame * 1.9, end, from)
    const things: Pixel[] = []
    let y = 0

    for (let hurdle = end - 30; hurdle > 14; hurdle -= 62) {
      const past = (where.x + PET_W / 2 - hurdle) * where.dir
      const color = past > 0 ? GREEN : EDGE
      y = Math.max(y, arc((past + 30) / 60, 19))
      things.push(
        box(hurdle - 5, -10, 1.4, 10, color), box(hurdle + 4, -10, 1.4, 10, color),
        box(hurdle - 6, -11, 12.5, 2, color), box(hurdle - 6, -7, 12.5, 1, color),
        ...(past > 0 ? tickMark(hurdle - 3, -18) : []),
      )
    }

    return { ...where, gait: y > 1 ? 'jump' : 'jog', dress: 'testing', y, things }
  },

  /** After the bug with a net. */
  debugging: (frame, end, from) => {
    const me = trip(frame * 2, end, from)
    const bug = trip(frame * 2 + 50, end, from)
    const apart = Math.abs(bug.x - me.x)
    // At the ends the bug turns first, and leaps over the pet.
    const up = bug.dir !== me.dir && apart < 30 ? 34 * (1 - apart / 30) + 4 : 0
    const x = bug.x + 12

    return {
      ...me,
      gait: 'net',
      things: [
        box(x, -6 - up, 9, 4.5, RED), box(x + (bug.dir > 0 ? 8 : -2), -5.4 - up, 3, 3, '#8e1519'),
        ...[1, 4, 7].map((leg, i) => box(x + leg, -1.6 - up, 1, (i + beat(frame, 2)) % 2 === 1 ? 1.6 : 1, RED)),
      ],
    }
  },

  /** A crate drops in at the pet's side; it pushes the crate to the far end, lines it up and comes back for the next. */
  installing: (frame, end, from) => {
    const SPEED = 2.2
    const DROP = 10
    const count = Math.min(3, Math.floor((end - 50) / 17))
    const stack = (done: number) => Array.from({ length: done }, (_, i) => crate(i * 17)).flat()
    let start = from
    let now = frame

    for (let i = 0; i < count; i += 1) {
      const stop = (i + 1) * 17 + 2

      // Too close to the far end already: first back for one.
      if (start < stop + 30) {
        const back = (end - start) / 4

        if (now < back) {
          return { x: start + now * 4, dir: 1, gait: 'jog', dress: 'installing', things: stack(i) }
        }

        now -= back
        start = end
      }

      if (now < DROP) {
        return { x: start, dir: -1, pose: 'idle', dress: 'installing', things: [...stack(i), ...crate(start - 17, (DROP - now) * 4)] }
      }

      now -= DROP

      if (now < (start - stop) / SPEED) {
        const x = start - now * SPEED

        return { x, dir: -1, gait: 'push', dress: 'installing', things: [...stack(i), ...crate(x - 17)] }
      }

      now -= (start - stop) / SPEED
      start = stop
    }

    return { x: start, pose: 'cheering', things: stack(count), isOver: now > 24 }
  },

  /** Lays the bricks of a stair, and climbs it. */
  building: (frame, end, from) => {
    const STEP = 24
    const EACH = 22
    const RISE = 3.4
    const side = from > end / 2 ? -1 : 1
    const steps = Math.min(6, Math.floor((side < 0 ? from : end - from) / STEP))
    const laid = Math.min(steps, Math.floor(frame / EACH))
    const now = frame - laid * EACH
    const column = (k: number, above = 0) =>
      Array.from({ length: k + 1 }, (_, row) => {
        const x = from + 4 + side * STEP * (k + 1)
        const y = -RISE * (row + 1) - (row === k ? above : 0)

        return [box(x, y, STEP, RISE, row % 2 === 1 ? BRICK : '#a94b40'), box(x + (row % 2 === 1 ? 6 : 14), y, 0.8, RISE, '#7d352d')]
      }).flat()
    const things = Array.from({ length: laid }, (_, k) => column(k)).flat()

    if (laid === steps) {
      return { x: from + side * STEP * steps, y: RISE * steps, pose: 'cheering', things, isOver: now > 40 }
    }

    const on = Math.max(0, (now - 11) / 11)

    return {
      x: from + side * STEP * (laid + on),
      dir: side,
      y: RISE * (laid + on) + arc(on, 4),
      ...(on > 0 ? { gait: 'walk' as const } : { pose: 'idle' as const }),
      dress: 'building',
      things: [...things, ...column(laid, Math.max(0, 10 - now) * 1.5)],
    }
  },

  browsing: (frame, end, from) => ({ ...trip(frame * 2, end, from), pose: 'browsing', y: Math.sin(frame / 9) - 1.5 }),

  /** At the wheel of a container truck. */
  deploying: (frame, end, from) => {
    const shake = beat(frame, 2) * 0.7
    const smoke = [0, 1, 2].map(i => (frame + i * 5) % 15)

    return {
      ...trip(frame * 2.3, end, from),
      gait: 'drive',
      dress: 'deploying',
      y: 7 + shake,
      own: [
        box(-30, -19 - shake, 29, 14, '#1f6feb'),
        ...[0, 1, 2, 3].map(i => box(-27 + i * 6.5, -17 - shake, 1, 10, '#1158c7')),
        box(-31, -5 - shake, 66, 2.4, STEEL),
        box(-1, -11 - shake, 36, 8, RED),
        box(-1, -11 - shake, 36, 1.2, '#ff8a84'),
        box(33, -9 - shake, 2.4, 3, GOLD),
        ...[-25, -8, 24].flatMap(x => [box(x, -5, 6, 5, '#21262d'), box(x + 2, -3.5, 2, 2, GREY)]),
        ...smoke.map(age => box(-36 - age, -5 - age / 2, 2.6, 2.6, EDGE)),
      ],
    }
  },

  /** Each lap is an epoch: the loss falls behind the pet. */
  training: (frame, end, from) => {
    const start = from < end / 2 ? end : from
    const back = from < end / 2 ? Math.ceil((end - from) / 5) : 0

    if (frame < back) {
      return { x: from + frame * 5, dir: 1, gait: 'jog', dress: 'training' }
    }

    const x = Math.max(0, start - (frame - back) * 2)
    const loss: Pixel[] = []

    for (let gone = 0; start - gone > x; gone += 6) {
      const part = gone / start
      const y = -4 - 34 * Math.exp(-part * 3.4) - pick([0, 3, -1, 2, -2, 1], gone / 6) * Math.exp(-part * 1.6)
      loss.push(box(start + PET_W - gone, y, 3, 1.8, pick([RED, GOLD, GREEN], Math.min(2, Math.floor(part * 3)))))
    }

    return {
      x,
      dir: -1,
      ...(x > 0 ? { gait: 'jog' as const, dress: 'training' as const } : { pose: 'training' as const }),
      things: loss,
      isOver: frame - back > start / 2 + 32,
    }
  },

  /** It walks off to hand out work; each little one goes to its own spot. */
  delegating: (frame, end, from) => ({
    ...trip(frame * 1.4, end, from),
    gait: 'walk',
    dress: 'delegating',
  }),

  /** Paces, stops, thinks. */
  thinking: (frame, end, from) => {
    const { gone, isStanding } = byTurns(frame, 40, 46, 1.1)
    const where = trip(gone, end, from)

    return isStanding ? { x: where.x, pose: 'thinking' } : { ...where, gait: 'walk' }
  },

  /** A long day: it drags itself along, and has a coffee. */
  long: (frame, end, from) => {
    const { gone, isStanding } = byTurns(frame, 64, 64, 0.6)
    const where = trip(gone, end, from)

    return isStanding ? { x: where.x, pose: 'coffee' } : { ...where, gait: 'sweaty' }
  },

  /** It works at last: down the wing, and in. */
  goal: (frame, end, from) => {
    const RUN = 40
    const side = from > end / 2 ? -1 : 1
    const far = Math.min(170, side < 0 ? from : end - from)
    const x = from + (side * Math.max(0, far - 60) * Math.min(frame, RUN)) / RUN
    const post = from + side * far + (side < 0 ? 0 : 6)
    const foot = side < 0 ? x - 9 : x + PET_W + 2
    const kick = Math.max(0, Math.min(1, (frame - RUN) / 12))
    const ball = foot + (post + 9 - foot) * kick
    const up = arc(kick, 14)
    const isIn = frame > RUN + 12

    return {
      x,
      dir: side,
      ...(isIn ? { pose: 'trophy' as const } : { gait: 'jog' as const }),
      things: [
        ...[0, 23].map(dx => box(post + dx, -30, 1.8, 30, WHITE)),
        box(post, -30, 24, 1.8, WHITE),
        ...[6, 12, 18].map(dx => box(post + dx, -28, 0.6, 28, STEEL)),
        ...[-22, -15, -8].map(y => box(post + 2, y, 21, 0.6, STEEL)),
        box(ball, -7 - up, 7, 7, WHITE),
        box(ball + 2.5, -5 - up, 2, 2, DARK),
        box(ball + (frame % 4), -7 - up, 1.5, 1.5, DARK),
        ...(isIn ? confetti(post, frame) : []),
      ],
    }
  },

  /** Sweeps its way along: dust ahead, a shine behind. */
  tidying: (frame, end, from) => {
    const where = trip(frame * 1.5, end, from)
    const things: Pixel[] = []

    for (let spot = 8, i = 0; spot < end + PET_W; spot += 23, i += 1) {
      const isAhead = (spot - where.x - PET_W / 2) * where.dir > 18

      if (isAhead) {
        things.push(box(spot, -2, 3, 2, EDGE), box(spot + 4, -1.4, 1.6, 1.4, GREY), box(spot + 1, -3, 1.4, 1, GREY))
      } else if ((frame + i * 9) % 40 < 14) {
        things.push(box(spot + 1, -7, 1, 4, WHITE), box(spot - 0.5, -5.5, 4, 1, WHITE))
      }
    }

    return { ...where, gait: 'sweep', dress: 'tidying', things }
  },

  /** Two ropes drag it to and fro, until it ties them together. */
  untangling: (frame, end, from) => {
    const TUG = 176
    const far = Math.min(60, end / 2)
    const middle = Math.max(far, Math.min(end - far, from))
    const isTied = frame >= TUG
    const x = isTied ? middle : middle + far * Math.sin((frame * Math.PI) / 44)
    const at = maker(0, 0)
    const y = -10.6

    return {
      x,
      gait: isTied ? 'tied' : 'tugged',
      things: [...rope(at, 0, x + 2, y, RED), ...rope(at, x + PET_W - 2, end + 10 - x, y, BLUE)],
      isOver: frame >= TUG + 44,
    }
  },
}

// These need more height clear of text.
const TALL: ReadonlySet<Way> = new Set<Way>(['building', 'training', 'goal'])

const WING = 3 // an outfit reaches further than the pet: so far from its corner it stands, or the window's edge cuts it

export const setOut = (width: number): Going => ({ x: width - HOME_INSET, y: 0, end: width - HOME_INSET, frame: 0, worked: 0, seen: -1, low: 0, from: 0 })

/** How far left the pet may go: past the end of every line of text it would walk into. */
export function clearOf(beneath: readonly Beneath[], width: number, isTall: boolean): number {
  const top = STAGE_ROWS - (isTall ? 4.8 : 2.8)
  const texts = beneath.filter(shape => shape.kind === 'conversation' && shape.y + shape.rows > top && shape.x / PIXEL_W < width * 0.6)
  const last = Math.max(0, ...texts.map(shape => (shape.x + shape.columns) / PIXEL_W + TEXT_GAP))

  // In strides, so that a line still being written does not turn the pet at every word.
  return last === 0 ? EDGE_ROOM : Math.max(EDGE_ROOM, Math.ceil(last / 24) * 24)
}

type Now = { pose: Pose; props: PetProps; width: number; beneath: readonly Beneath[]; isStill: boolean; hand?: { x: number; y: number } | undefined; errand?: Spot | undefined }

/** The way that goes with what it does, if it has one. */
function wayOf(going: Going, { pose, props, isStill }: Now): Way | undefined {
  if (isStill) {
    return undefined
  }

  if (pose === 'trophy' && props.won.isComeback === true) {
    return 'goal'
  }

  // Holding up a sign it stands still.
  if (pose === 'limit') {
    return undefined
  }

  if (!props.isWorking) {
    return going.x < going.end && (pose === 'idle' || pose === props.background || going.way === 'home') ? 'home' : undefined
  }

  if (pose === 'thinking' && going.worked > TIRED_AFTER) {
    return 'long'
  }

  return pose in WAYS ? (pose as Way) : undefined
}

const nearer = (from: number, to: number, most: number) => from + Math.max(-most, Math.min(most, to - from))

/** One frame on. The same object comes back when nothing moves. */
export function go(last: Going, now: Now): Going {
  const end = now.width - HOME_INSET
  const { isWorking } = now.props
  // A window made wider or narrower takes the pet's corner along.
  const kept: Going = last.end === end ? last : { ...last, x: Math.max(0, last.x + end - last.end), end, way: undefined }
  // Called away from an errand, it begins anew.
  const going: Going = now.errand === undefined && kept.errand !== undefined ? { ...kept, errand: undefined, way: undefined } : kept
  const worked = isWorking ? going.worked + 1 : 0

  if (now.hand !== undefined) {
    const x = now.hand.x - PET_W / 2
    const y = Math.max(0, Math.min(STAGE_H - 24, now.hand.y - 12))
    const vx = going.hand ? (going.air?.vx ?? 0) * 0.4 + (x - going.x) * 0.6 : 0
    const vy = going.hand ? (going.air?.vy ?? 0) * 0.4 + (y - going.y) * 0.6 : 0

    return {
      ...going,
      x: Math.max(0, Math.min(now.width - PET_W, x)),
      y,
      worked,
      frame: going.frame + 1,
      way: undefined,
      hand: now.hand,
      air: { vx, vy, rest: 0 },
    }
  }

  if (going.air !== undefined) {
    return { ...fall({ ...going, hand: undefined }, going.air), worked, frame: going.frame + 1 }
  }

  if (now.errand !== undefined) {
    return fetching(going, now.errand, now.width)
  }

  const way = wayOf(going, now)
  const low = clearOf(now.beneath, now.width, way !== undefined && TALL.has(way))
  // The helpers' seats are where it would walk: with some at work it stays in its corner, and acts there.
  const hasRoom = end - low >= LEAST_WAY && !now.props.helpers.some(helper => helper.end === undefined)

  if (way === undefined || way === 'home' || !hasRoom) {
    // Where the pet stands, unless text comes there.
    const to = !hasRoom ? end : way === 'home' ? going.x + STROLL : Math.max(going.x, Math.min(low, end))
    const x = now.isStill ? end : nearer(going.x, Math.min(end, to), hasRoom && way === 'home' ? STROLL : FASTEST)
    const y = nearer(going.y, 0, 9)
    const isMoving = x !== going.x || y !== going.y
    const next: Way | undefined = isMoving && x !== going.x ? 'home' : undefined

    return !isMoving && going.way === undefined && worked === going.worked && going === last
      ? last
      : {
        ...going,
        x,
        y,
        worked,
        way: next,
        frame: isMoving ? going.frame + 1 : 0,
        low,
      }
  }

  // A new way begins where it is; so does the same one when text comes closer, or makes much more room.
  const isSame = going.way === way && low <= going.low && low > going.low - 80
  const set = isSame ? { ...going, frame: going.frame + 1 } : { ...going, way, low, frame: 0, from: Math.max(0, going.x - low) }
  const moment = momentOf(set)

  if (moment === undefined) {
    return { ...set, worked }
  }

  const to = moment.x + set.low
  const x = moment.isJump === true && going.y < -30 ? to : nearer(going.x, to, FASTEST)
  const y = nearer(going.y, moment.y ?? 0, 9)

  return moment.isOver === true ? { ...set, x, y, worked, frame: 0, from: Math.max(0, x - set.low) } : { ...set, x, y, worked }
}

/** One frame of an errand: over to where the thing goes, and there all the rest. */
function fetching(going: Going, spot: Spot, width: number): Going {
  const since = going.errand?.thing === spot.thing ? going.errand.since : 0
  const x = nearer(going.x, standFor(width, spot), STROLL)
  const isThere = x === going.x && (since > 0 || going.y === 0)
  const errand = { ...spot, since: isThere ? since + 1 : 0 }

  return { ...going, x, y: isThere ? heightAt(errand) : nearer(going.y, 0, 9), worked: 0, way: 'fetch', frame: going.frame + 1, errand }
}

/** Thrown: it bounces, and sits there dizzy for a moment. */
function fall(going: Going, { vx, vy, rest }: { vx: number; vy: number; rest: number }): Going {
  if (rest > 0) {
    return rest > 28 ? { ...going, air: undefined, frame: 0 } : { ...going, air: { vx: 0, vy: 0, rest: rest + 1 } }
  }

  const speed = Math.max(-12, Math.min(12, vx))
  const down = Math.max(-12, Math.min(9, vy)) - 0.9
  const x = going.x + speed
  const y = going.y + down
  const right = going.end + HOME_INSET - PET_W
  const isAtWall = x < 0 || x > right
  const kept = { ...going, x: Math.max(0, Math.min(right, x)), y: Math.max(0, y) }

  return y > 0
    ? { ...kept, air: { vx: isAtWall ? -speed * 0.7 : speed, vy: down, rest: 0 } }
    : {
      ...kept,
      air: Math.abs(down) < 2.4
        ? { vx: 0, vy: 0, rest: 1 }
        : { vx: (isAtWall ? -speed : speed) * 0.7, vy: Math.abs(down) * 0.5 + 0.9, rest: 0 },
    }
}

/** Whether there is anything to draw between two ticks. */
export const isOnTheMove = (going: Going) => going.way !== undefined || going.air !== undefined

function momentOf(going: Going): Moment | undefined {
  if (going.errand !== undefined) {
    const { x, end, errand } = going
    const { since } = errand
    const isLeft = since > 0 || standFor(end + HOME_INSET, errand) < x

    return { x, dir: isLeft ? -1 : 1, gait: since === 0 ? 'walk' : since < DOWN_AT ? 'carry' : 'pleased' }
  }

  return going.way === undefined || going.way === 'home' || going.way === 'fetch' ? undefined : WAYS[going.way](going.frame, going.end - going.low, going.from)
}

/** All there is to draw on the stage: the little ones first, behind the pet and its things. */
export function scene(
  going: Going,
  look: { pose: Pose; tick: number; helpers: number; gaze: number; steps?: number | undefined; level?: number | undefined; sign?: [string, string] | undefined; outfit?: Outfit | undefined },
  crew: Pixel[] = [],
): Pixel[] {
  const isDressed = look.outfit !== undefined
  const width = going.end + HOME_INSET
  const moment: Partial<Moment> =
    going.hand !== undefined || (going.air !== undefined && going.air.rest === 0)
      ? { gait: 'held' }
      : going.air !== undefined
        ? { gait: 'dazed' }
        : going.way === 'home'
          ? { gait: 'walk', dir: 1 }
          : (momentOf(going) ?? {})
  const { gait, dir } = moment
  const [things = [], own = []] = isDressed ? [outlined(moment.things ?? []), outlined(moment.own ?? [])] : [moment.things, moment.own]
  const [x, y] = isDressed ? [snap(Math.min(going.x, going.end - WING)), snap(going.y)] : [going.x, going.y]
  const pose = moment.pose ?? look.pose
  const steps = going.frame >> 1
  const body = gait === undefined ? undefined : GAITS[gait](steps)
  const isParade = going.way === 'delegating'
  const figure = sprite({
    ...look,
    pose,
    tick: moment.pose === undefined || moment.pose === look.pose ? look.tick : steps,
    helpers: isParade ? 0 : look.helpers,
    body,
    dress: gait === undefined ? moment.dress : (moment.dress ?? (gait === 'bookwalk' ? 'reading' : 'idle')),
  })
  // Facing left it is drawn mirrored, about its own middle.
  const facing = (pixel: Pixel, across: number) => (dir === -1 ? { ...pixel, x: across - pixel.x - pixel.w } : pixel)

  return [
    ...crew,
    ...things.map(pixel => ({ ...pixel, x: pixel.x + going.low, y: pixel.y + STAGE_H })),
    ...figure.map(pixel => facing(pixel, 2 * LEFT + PET_W)).map(pixel => ({ ...pixel, x: pixel.x + x - LEFT, y: pixel.y + STAGE_H - 44 - y })),
    ...own.map(pixel => facing(pixel, PET_W)).map(pixel => ({ ...pixel, x: pixel.x + x, y: pixel.y + STAGE_H })),
  ].flatMap(pixel => clip(pixel, width, STAGE_H))
}

/** Whether a point of the stage, counted up from the box, is on the pet. */
export const isOnPet = (going: Going, x: number, y: number) => x > going.x - 3 && x < going.x + PET_W + 3 && y > going.y - 3 && y < going.y + 28
