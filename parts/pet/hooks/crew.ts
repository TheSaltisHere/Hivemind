// The little ones: each running agent has one at its own seat beside the pet, acting out what that agent is doing.
import type { Outfit } from './outfits/outfit'
import type { Helper, Work } from '../../../types'
import { BLUE, BRICK, CLAY, DARK, EDGE, GOLD, GREEN, GREY, RED, STEEL, WHITE, WOOD, beat, maker, pick } from './pixels'
import type { Pixel } from './pixels'
import { STAGE_H } from './moves'
import { little } from './props'

export type Mate = {
  id: string
  seat: number
  x: number
  work: Work
  since: number // ticks of the present act, for its drawing
  phase: 'in' | 'at' | 'good' | 'bad' | 'off'
  tick: number
  seen: number // the agent's call count last taken
  held: number // ticks since a call was last taken
}
/** `home` is where the pet's corner was when they last took their places. */
export type Crew = { mates: Mate[]; more: number; home?: number }

export const SEATS = 4
export const PITCH = 32 // from one seat to the next, at least
const WIDE = 56 // and at most, where the window has the room
const STEP = 8 // in steps, so that they do not shift with every bit of text
export const INSET = 28 // from the pet's corner to the first seat
const RUN = 6 // pixels a tick
const HOLD = 16 // ticks an act stays: 2 s
const BODY_REACH = 9 // a prop reaches this far to the left of the body
const BESIDE = 11 // where a new one appears: just right of the pet's left side
const DONE_FOR = 16 // ticks the check or the droop stays
const LEAVING_FOR = 40 // ticks at most before a leaving one is removed anyway
const GOOD_HOP = [0, 2, 4, 5, 4, 2, 0, 0, 2, 3, 2, 0, 0, 0, 0, 0] // how high the body jumps, tick by tick
const TALKING: ReadonlySet<Work> = new Set<Work>(['thinking', 'asking', 'chatting'])

/** How far left the seats may go, and for how long the text has asked for less room than that, or left more. */
export type Room = { low: number; less: number; more: number }
const GIVES_WAY = 12 // ticks the text must be in the way before the seats make room: 1.5 s
const TAKES_BACK = 24 // ticks it must be clear before they spread again: 3 s

/** One tick on, with the text ending at `low` now. A room saved before it held `low` starts anew. */
export function settled(room: Room | undefined, low: number): Room {
  if (room?.low === undefined) return { low, less: 0, more: 0 }

  const less = low > room.low ? room.less + 1 : 0
  const more = low < room.low ? room.more + 1 : 0

  return less >= GIVES_WAY || more >= TAKES_BACK ? { low, less: 0, more: 0 } : { low: room.low, less, more }
}

type Setting = { home: number; pet: number; seats: number; pitch: number; isStill: boolean }

/** Where a seat stands: its left side, from the stage's left edge. */
const seatX = (n: number, home: number, pitch: number) => home - INSET - n * pitch

/** Towards a place by one tick's run, and there. */
const nearer = (from: number, to: number) => from + Math.max(-RUN, Math.min(RUN, to - from))

/** How many seats fit between the pet's corner and the text: each one's prop must clear it. */
export function seatsFor(home: number, low: number): number {
  let n = 0
  while (n < SEATS && seatX(n, home, PITCH) - BODY_REACH >= low) n += 1

  return n
}

/** How far apart the seats stand: spread over the room there is, rather than crowded beside the pet. */
export const pitchFor = (home: number, low: number) =>
  Math.max(PITCH, Math.min(WIDE, Math.floor((home - INSET - BODY_REACH - low) / (SEATS - 1) / STEP) * STEP))

/** One tick on: who comes, who goes, and what each one acts out. The same object comes back when nothing changed. */
export function muster(crew: Crew, helpers: Helper[], setting: Setting): Crew {
  const mates: Mate[] = []
  // A window made wider or narrower takes them along with the pet's corner, or they would run after it in a heap.
  const shift = setting.home - (crew.home ?? setting.home)

  for (const was of crew.mates) {
    const mate = advance({ ...was, x: was.x + shift }, helpers.find(helper => helper.id === was.id), setting)

    if (mate !== undefined) {
      mates.push(mate)
    }
  }

  // Each one without a mate takes the lowest free seat, in the order of the list; with none free it waits.
  let more = 0

  for (const helper of helpers) {
    if (helper.end !== undefined || mates.some(mate => mate.id === helper.id)) {
      continue
    }

    const free = Array.from({ length: setting.seats }, (_, n) => n).find(n => !mates.some(mate => mate.seat === n))

    if (free === undefined) {
      more += 1
    } else {
      mates.push(arrive(helper, free, setting))
    }
  }

  const next = { mates, more, home: setting.home }

  return JSON.stringify(next) === JSON.stringify(crew) ? crew : next
}

/** A new one: it runs out from the pet to its seat, or stands there at once when the pet is still. */
function arrive(helper: Helper, n: number, { home, pet, pitch, isStill }: Setting): Mate {
  const seat = seatX(n, home, pitch)

  // Still, it stands at its seat; otherwise it runs out from beside the pet.
  return { id: helper.id, seat: n, x: isStill ? seat : pet + BESIDE, work: helper.work, since: 0, phase: isStill ? 'at' : 'in', tick: 0, seen: helper.count, held: 0 }
}

/** One tick of a mate that was on the stage already. Undefined once it is gone. */
function advance(was: Mate, helper: Helper | undefined, setting: Setting): Mate | undefined {
  const { home, pet, seats, pitch, isStill } = setting
  // A mate saved before the last two fields came has none: it takes the agent's newest call.
  // Where the window has narrowed past it, it comes back to its side at once.
  let mate: Mate = { ...was, x: Math.min(was.x, home + BESIDE), seen: was.seen ?? 0, held: was.held ?? 0 }

  // Agent starts again while it leaves or has finished: it comes back from where it stands, if it still has a seat.
  const isBack = helper !== undefined && helper.end === undefined && mate.seat < seats
  if (isBack && (mate.phase === 'good' || mate.phase === 'bad' || mate.phase === 'off')) {
    mate = { ...mate, phase: 'in', tick: 0, since: 0, work: helper.work, seen: helper.count, held: 0 }
  }

  if (mate.phase === 'off') {
    const there = nearer(mate.x, pet + BESIDE)
    const tick = mate.tick + 1

    return isStill || there === pet + BESIDE || tick >= LEAVING_FOR ? undefined : { ...mate, x: there, tick }
  }

  // Gone from the list while it was at work, or its seat taken away: it leaves at once.
  if ((helper === undefined && (mate.phase === 'in' || mate.phase === 'at')) || mate.seat >= seats) {
    return isStill ? undefined : { ...mate, phase: 'off', tick: 0 }
  }

  if (helper !== undefined && helper.end !== undefined && (mate.phase === 'in' || mate.phase === 'at')) {
    mate = { ...mate, phase: helper.end === 'good' ? 'good' : 'bad', tick: 0 }
  }

  const seat = seatX(mate.seat, home, pitch)

  if (mate.phase === 'in') {
    const x = isStill ? seat : nearer(mate.x, seat)

    return {
      ...mate,
      x,
      work: helper?.work ?? mate.work,
      seen: helper?.count ?? mate.seen,
      held: 0,
      phase: x === seat ? 'at' : 'in',
      since: 0,
    }
  }

  if (mate.phase === 'at') {
    const x = isStill ? seat : nearer(mate.x, seat)
    const moved: Mate = { ...mate, x, since: mate.since + 1, held: mate.held + 1 }

    if (helper === undefined) {
      return moved
    }

    // A new call is taken at once when it is the same kind, or when the dots are up; otherwise once the act has had its two seconds.
    if (helper.count !== mate.seen) {
      if (helper.work === mate.work) {
        return { ...moved, seen: helper.count, held: 0 }
      }

      if (mate.work === 'thinking' || moved.held >= HOLD) {
        return { ...moved, work: helper.work, seen: helper.count, held: 0, since: 0 }
      }

      return moved
    }

    // The newest call is over, and its act has had its two seconds: back to the dots.
    if (helper.isOver && mate.work !== 'thinking' && moved.held >= HOLD) {
      return { ...moved, work: 'thinking', since: 0, held: 0 }
    }

    return moved
  }

  // Done or failed: the show, then off.
  const x = isStill ? seat : nearer(mate.x, seat)
  const tick = mate.tick + 1

  if (tick < DONE_FOR) {
    return { ...mate, x, tick }
  }

  return isStill ? undefined : { ...mate, x, phase: 'off', tick: 0 }
}

/** The stage's pixels for the little ones, y counted down from the stage's top. `floor` is where they stand. */
export function crewPixels(crew: Crew, tick: number, isStill: boolean, outfit?: Outfit): Pixel[] {
  const pixels = crew.mates.flatMap(mate => pixelsOf(mate, tick, isStill, STAGE_H, outfit))
  const top = crew.mates.reduce<Mate | undefined>((most, mate) => (most === undefined || mate.seat > most.seat ? mate : most), undefined)

  // A check or a puff stands where the count would go, so the count waits until it has passed.
  if (crew.more > 0 && top !== undefined && top.phase !== 'good' && top.phase !== 'bad') {
    const isTalking = top.phase === 'at' && TALKING.has(top.work)
    pixels.push(...written(`+${Math.min(9, crew.more)}`, maker(top.x, STAGE_H - 9 - (isTalking ? 11 : 9))))
  }

  return pixels
}

/** Where a part of a little one moves to: its body raised or moved aside; the props stay where the act puts them. */
const moved = (put: Put, dx: number, dy: number): Put => (x, y, w, h, color) => put(x + dx, y + dy, w, h, color)

function pixelsOf(mate: Mate, tick: number, isStill: boolean, floor: number, outfit: Outfit | undefined): Pixel[] {
  const put = maker(mate.x, floor - 9)

  if (mate.phase === 'at') {
    const act = ACTS[mate.work](isStill ? 14 : mate.since, put)

    return [...little(moved(put, act.aside ?? 0, -(act.up ?? 0)), outfit), ...act.things]
  }

  if (mate.phase === 'in' || mate.phase === 'off') {
    return little(moved(put, 0, isStill ? 0 : -beat(tick, 1) * 0.8), outfit)
  }

  if (mate.phase === 'good') {
    const body = moved(put, 0, isStill ? 0 : -(GOOD_HOP[Math.min(mate.tick, GOOD_HOP.length - 1)] ?? 0))

    return [...little(body, outfit), ...CHECK.map(([dx, dy]) => body(1 + dx, -6 + dy, 1.4, 1.4, GREEN))]
  }

  // Failed: sunk, with its eyes shut, and a puff that rises.
  const body = moved(put, 0, 1.4)
  const shut = [2.6, 6.4].flatMap(x => [body(x - 0.2, 1.8, 1.4, 2.4, CLAY), body(x - 0.5, 3, 2, 0.7, DARK)])

  return [...little(body, outfit), ...shut, put(9, -3 - (isStill ? 0 : mate.tick * 0.4), 1.6, 1.6, GREY)]
}

type Put = (x: number, y: number, w: number, h: number, color?: string) => Pixel
/** What a little one does: how far off the floor, how far aside, and the tiny things around it. */
type Act = { up?: number; aside?: number; things: Pixel[] }

const INK = '#0d1117'
const hop = (tick: number) => beat(tick, 2) * 0.6
const screen = (p: Put, inside: Pixel[]): Pixel[] => [p(-9, 0, 9, 6, STEEL), p(-8.2, 0.8, 7.4, 4.4, INK), ...inside, p(-5.5, 6, 2, 2, EDGE), p(-8, 8, 7, 1,
  GREY)]
const page = (p: Put, color: string = WHITE): Pixel[] => [p(-7.5, 1, 6, 7.5, color)]
const lines = (p: Put, colors: string[], tick: number): Pixel[] =>
  colors.map((color, i) => p(-7.6, 1.4 + i * 1.3, Math.max(0.6, ((tick + i * 3) % 10) * 0.6), 0.7, color))

/** One for each kind of work, in a space 9 wide to its left. It is 10 wide and 9 high itself, its feet at 9. */
const ACTS: Record<Work, (tick: number, p: Put) => Act> = {
  thinking: (tick, p) => ({ things: [0, 1, 2].flatMap(i => (beat(tick, 4, 4) > i ? [p(2 + i * 2.4, -3.4, 1.4, 1.4, GREY)] : [])) }),
  planning: (tick, p) => ({ things: [...page(p, GOLD), ...[0, 1, 2].map(i => p(-6.4, 2.4 + i * 1.9, beat(tick, 6, 4) > i ? 3.8 : 1, 0.8, INK))] }),
  reading: (tick, p) => ({
    up: hop(tick),
    things: [p(-8, 2, 3.6, 6, WHITE), p(-4, 2, 3.6, 6, WHITE), p(-4.4, 2, 0.4, 6, STEEL), ...[0, 1, 2].flatMap(i => [p(-7.4, 3 + i * 1.6, 2.4, 0.5, STEEL),
      p(-3.4, 3 + i * 1.6, beat(tick, 5, 3) >= i ? 2.4 : 1, 0.5, '#1158c7')])],
  }),
  studying: (tick, p) => ({ things: [...page(p), p(-6.6, 2, 4.2, 0.8, DARK), ...[0, 1, 2].map(i => p(-6.6, 3.8 + i * 1.5, 4.2, 0.9, beat(tick, 5,
    4) > i ? '#9a6700' : STEEL))] }),
  searching: (tick, p) => ({
    aside: Math.sin(tick / 6) * 2.5,
    things: [p(-6, 1, 4.6, 4.6, GREY), p(-5, 2, 2.6, 2.6, '#1f6feb'), p(-4.6, 2.3, 0.9, 0.9, WHITE), p(-2, 5.4, 1.4, 1.4, WOOD), p(-0.9, 6.5, 1.4, 1.4, WOOD)],
  }),
  browsing: (tick, p) => ({
    things: [p(-7, 1.4, 6, 5, BLUE), p(-8, 2.4, 8, 3, BLUE), p(-6.4 + beat(tick, 4, 4), 2.2, 2.4, 1.6, GREEN), p(-6.8 + beat(tick, 4, 4), 4.4, 1.8, 1.2,
      GREEN), p(-4.6, 6.4, 1.2, 1.6, EDGE), p(-6.4, 8, 4.8, 1, EDGE)],
  }),
  typing: (tick, p) => ({ up: hop(tick), things: screen(p, lines(p, [GREEN, BLUE, GOLD], tick)) }),
  debugging: (tick, p) => {
    const x = -7.4 + beat(tick, 2, 5)

    return { things: screen(p, [p(x, 2.2, 2.4, 1.8, RED), p(x + 0.8, 1.6, 0.8, 0.6, RED), p(x - 0.4, 4, 0.6, 0.6, RED), p(x + 2.2, 4, 0.6, 0.6, RED)]) }
  },
  running: (tick, p) => ({ up: beat(tick, 1) * 0.8, things: [p(-1, 9 - 0.8, 12, 0.8, STEEL), ...[0, 1, 2].map(i => p(10 - ((tick * 1.5 + i * 4) % 12), 8.2,
    1.4, 0.8, GREY)), p(-3, 2, 1, 7, EDGE), p(-3, 2, 2.6, 0.8, EDGE)] }),
  testing: (tick, p) => ({ things: [...page(p), ...[0, 1, 2].flatMap(i => [p(-6.8, 2 + i * 2, 1.2, 1.2, beat(tick, 5, 4) > i ? '#1a6b2c' : STEEL), p(-5,
    2.3 + i * 2, 2.8, 0.6, STEEL)])] }),
  evaluating: (tick, p) => ({ things: [p(-8.4, 8, 8, 0.8, GREY), ...[2, 4, 3, 6].map((h, i) => p(-8 + i * 2, 8 - h * (0.5 + beat(tick + i * 2, 3, 3) * 0.25),
    1.4, h * (0.5 + beat(tick + i * 2, 3, 3) * 0.25), [BLUE, GREEN, GOLD, RED][i]))] }),
  installing: (tick, p) => {
    const down = (tick % 12) * 0.5

    return { things: [p(-8, 5, 7, 4, WOOD), p(-8, 5, 7, 0.7, '#d4a373'), p(-5.2, down - 3, 1.4, 3.4, GREEN), p(-6.4, down, 3.8, 1, GREEN), p(-5.4, down + 1,
      1.8, 0.8, GREEN)] }
  },
  building: (tick, p) => ({
    up: hop(tick),
    things: Array.from({ length: beat(tick, 5, 7) }, (_, i) => p(-8.6 + (i % 2) * 4.2 + (Math.floor(i / 2) % 2) * 0.8, 6.8 - Math.floor(i / 2) * 2.4, 3.8, 2,
      BRICK)),
  }),
  reviewing: (tick, p) => ({ things: [...page(p, INK), ...[RED, GREEN, GREEN, RED].map((color, i) => p(-6.8, 2 + i * 1.5, beat(tick, 4, 5) > i ? 4.4 : 1, 0.8,
    color))] }),
  deploying: (tick, p) => {
    const lift = Math.max(0, (tick % 24) - 10) * 0.7

    return { things: [p(-5.4, 2 - lift, 3, 5, WHITE), p(-4.8, 0.8 - lift, 1.8, 1.4, RED), p(-6.2, 5.4 - lift, 0.9, 2, RED), p(-2.5, 5.4 - lift, 0.9, 2, RED),
      ...(lift > 0 ? [p(-4.7, 7 - lift, 1.6, 1 + beat(tick, 1), GOLD)] : []), p(-7.4, 8.4, 7, 0.6, STEEL)] }
  },
  querying: (tick, p) => ({ things: [0, 1, 2].flatMap(i => [p(-8, 0.4 + i * 2.9, 7, 2.5, beat(tick, 5, 3) === i ? '#1f6feb' : STEEL), p(-7.2, 1.3 + i * 2.9,
    0.8, 0.8, beat(tick + i, 2) === 0 ? GREEN : DARK), p(-8, 0.4 + i * 2.9, 7, 0.4, EDGE)]) }),
  asking: (tick, p) => ({ up: hop(tick), things: [p(-7, -4, 7, 7, WHITE), p(-2, 3, 1.4, 1.2, WHITE), p(-5, -3, 3, 0.9, '#1158c7'), p(-2.8, -2.4, 0.9, 1.6,
    '#1158c7'), p(-3.9, -0.9, 0.9, 1.2, '#1158c7'), p(-3.9, 1, 0.9, 0.9, '#1158c7')] }),
  training: (tick, p) => {
    const y = beat(tick, 4) === 0 ? 5 : -2.6

    return { things: [p(-1, y + 0.8, 12, 0.8, GREY), p(-2.6, y - 0.6, 1.8, 3.6, STEEL), p(10.8, y - 0.6, 1.8, 3.6, STEEL)] }
  },
  sorting: (tick, p) => ({ things: [BLUE, GREEN, GOLD].flatMap((color, i) => [p(-8.6 + i * 2.9, 6.4, 2.5, 2.6, STEEL), p(-8.2 + i * 2.9,
    5 - ((tick + i * 4) % 12 < 6 ? 6 - ((tick + i * 4) % 12) : 0), 1.7, 1.7, color)]) }),
  chatting: (tick, p) => ({ things: [p(-9, -3, 8, 5, '#1f6feb'), p(-2.4, 2, 1.4, 1.2, '#1f6feb'), ...[0, 1, 2].map(i => p(-7.8 + i * 2.2, -1.2 - (beat(tick, 2,
    3) === i ? 0.8 : 0), 1.2, 1.2, WHITE))] }),
  delegating: (tick, p) => ({ up: hop(tick), things: [p(-1.6, 2 - beat(tick, 4) * 3, 0.7, 4, WHITE), p(-7 - beat(tick, 4), 0, 1, 3.4, BLUE), p(-6 - beat(tick,
    4), 0, 1.6, 0.9, BLUE), p(-8.6 - beat(tick, 4) * 0.4, 2.8, 2.4, 1.6, BLUE)] }),
  securing: (tick, p) => ({ things: [p(-8, 1, 7, 4, BLUE), p(-7.2, 5, 5.4, 1.8, BLUE), p(-5.8, 6.8, 2.6, 1.4, BLUE), ...(beat(tick, 12) === 0 ? [p(-8,
    1 + (tick % 12) * 0.5, 7, 0.7, GREEN)] : [p(-6.4, 3.2, 1.2, 1.2, WHITE), p(-5.2, 4.4, 1.2, 1.2, WHITE), p(-4, 3.2, 1.2, 1.2, WHITE), p(-2.8, 2, 1.2, 1.2,
      WHITE)])] }),
  playing: (tick, p) => ({ up: hop(tick), things: [p(-9, 3, 8.4, 4.4, STEEL), p(-7.8, 4.7, 2.6, 0.9, WHITE), p(-6.95, 3.85, 0.9, 2.6, WHITE), p(-3.8,
    beat(tick, 2) === 0 ? 5 : 5.4, 1.1, 1.1, RED), p(-2.3, beat(tick, 2) === 0 ? 4.4 : 4, 1.1, 1.1, GREEN)] }),
  wiring: (tick, p) => ({ things: [p(-8.6, 1.4, 7.6, 7, '#0f5323'), p(-6.4, 3.4, 3.2, 3, DARK), ...[0, 1, 2, 3].map(i => p(i % 2 === 0 ? -8 : -2.6,
    i < 2 ? 2 : 6.8, 1.1, 1.1, beat(tick, 4, 5) > i ? pick([GREEN, RED, GOLD, BLUE], i) : STEEL)), ...(beat(tick, 1) === 0 ? [p(-1.4, 0.4, 0.8, 0.8,
      GOLD)] : [])] }),
  launching: (tick, p) => ({ things: [p(-7, -0.6, 5.4, 9.4, STEEL), p(-6.4, 0.4, 4.2, 7, '#0d1f3c'), ...Array.from({ length: beat(tick, 4, 5) }, (_,
    i) => p(-6 + (i % 2) * 2, 1.2 + Math.floor(i / 2) * 2.2, 1.4, 1.4, pick([CLAY, GREEN, BLUE, GOLD], i)))] }),
  designing: (tick, p) => ({ things: [p(-8.6, 0, 7.4, 6, WHITE), p(-8, 0.6, Math.min(6.2, (tick % 24) * 0.5), 2.2, '#1158c7'), ...(tick % 24 > 11 ? [p(-8, 2.8,
    Math.min(6.2, ((tick % 24) - 11) * 0.6), 2.4, '#1a6b2c')] : []), p(-8, 6, 0.8, 3, WOOD), p(-2.6, 6, 0.8, 3, WOOD)] }),
  publishing: (tick, p) => ({ things: [p(-7.4, 3, 5.2, Math.min(5.4, (tick % 14) * 0.45) + 0.2, WHITE), p(-8.6, 0.6, 7.6, 3, STEEL), p(-8.6, 0.6, 7.6, 0.5,
    EDGE), p(-7.6, 1.6, 1, 1, beat(tick, 2) === 0 ? GREEN : DARK)] }),
  minting: (tick, p) => ({ things: [p(-7, 5, 4.4, 4, '#6e40c9'), p(-7, 5, 4.4, 0.6, WHITE), p(-7, Math.min(0.4, -5 + (tick % 20) * 0.5), 4.4, 4, '#238636'),
    p(-7, Math.min(0.4, -5 + (tick % 20) * 0.5), 4.4, 0.6, WHITE), ...(tick % 20 > 11 ? [p(-5.4, 4, 1.2, 1.6, GOLD)] : [])] }),
  tidying: (tick, p) => {
    const x = -7 + beat(tick, 2) * 2

    return { things: [p(x + 1.6, -1, 0.8, 7, WOOD), p(x, 6, 4, 3, GOLD), p(x, 5.4, 4, 0.8, BRICK), p(-8.8 + beat(tick, 3), 8, 1, 1, GREY)] }
  },
  deleting: (tick, p) => {
    const part = Math.min(1, (tick % 18) / 10)

    return { things: [...(part < 1 ? [p(-1 - part * 5, 1 + part * 3 - Math.sin(part * Math.PI) * 6, 2, 2, WHITE)] : []), p(-8.6, 4.6, 5.6, 4.4, STEEL), p(-9,
      4, 6.4, 0.9, GREY),
      p(-7.4, 5.6, 0.6, 2.8, EDGE), p(-5.2, 5.6, 0.6, 2.8, EDGE)] }
  },
  untangling: (tick, p) => {
    const pull = beat(tick, 3) * 0.8

    return { things: [p(-9, 4 + pull, 9.5, 0.9, RED), p(9.5, 4.8 - pull, 3.5, 0.9, BLUE), p(3.6, 5.4, 2.8, 2, GREEN)] }
  },
  packing: (tick, p) => {
    const tall = Math.max(3, 9 - (tick % 24) * 0.5)

    return { things: [...[0, 1, 2, 3, 4].map(i => p(-8, 9 - (i + 1) * (tall / 5), 6, tall / 5 - 0.2, i % 2 === 0 ? WHITE : GREY)), p(-8.6, 9 - tall - 0.9, 7.4,
      0.9, WOOD)] }
  },
}

// A plus and the digits, 3 wide and 5 high, row by row.
const SIGNS: Record<string, string> = {
  '+': '000010111010000', '1': '010110010010111', '2': '111001111100111', '3': '111001111001111', '4': '101101111001001',
  '5': '111100111001111', '6': '111100111101111', '7': '111001010010010', '8': '111101111101111', '9': '111101111001111',
}
const written = (text: string, p: Put): Pixel[] =>
  [...text].flatMap((sign, n) => [...(SIGNS[sign] ?? '')].flatMap((dot, i) => (dot === '1' ? [p(n * 4 + (i % 3), Math.floor(i / 3), 1, 1, GREY)] : [])))
const CHECK = [[1, 1.4], [2.2, 2.6], [3.4, 1.4], [4.6, 0.2], [5.8, -1]] as const
