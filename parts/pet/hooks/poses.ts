// Every scene: what a pose changes about the pet, tick by tick.
import {
  ASH, BLACK, BLUE, BRICK, CLAY, COAL, CONFETTI, DARK, EDGE, GOLD, GREEN, GREY, HOLE, LIGHT, RED, SHADE, SNOW, STEEL, WHITE, WOOD, beat, pick,
} from './pixels'
import type { At, Body, Pixel, Pose } from './pixels'
import { bow, broom, burst, flame, hardHat, heart, little, note, rabbit, rope, snore, star, topHat, wave } from './props'

/** Blockchain: the chain's blocks, each color with its shade: purple, blue, green. */
const PAIRS: [string, string][] = [
  ['#6e40c9', '#4c2889'],
  ['#1f6feb', '#0d419d'],
  ['#238636', '#0f5323'],
]

const HOP = [0, 3, 6, 8, 8, 6, 3, 0]

/** A flag on a pole, its cloth waving in the wind: the cloth is the color, the pole grey. */
const flag = (tick: number, at: At, cloth: string): Pixel[] => [
  at(31, -16, 1.6, 36, GREY),
  at(32.6, -16, 4.5, 7, cloth),
  at(37.1, -16 + beat(tick, 4) * 0.6, 4.5, 7, cloth),
]

export const POSES: Record<Pose, (tick: number, at: At) => Body> = {
  idle: () => ({}),

  coffee: (tick, at) => {
    const isSipping = beat(tick, 8) === 1
    const y = isSipping ? 8 : 11
    const steam = beat(tick, 3)

    return {
      arms: [0, isSipping ? 1 : -2],
      eyes: isSipping ? 'happy' : 'open',
      front: [
        at(20, y, 6, 5.5, WHITE),
        at(26, y + 1, 1.5, 3, WHITE),
        at(20, y, 6, 1, '#6f4e37'),
        ...(isSipping ? [] : [at(21.5 + steam, y - 3, 0.8, 2, GREY), at(24 - steam, y - 4, 0.8, 2, GREY)]),
      ],
    }
  },

  thinking: (tick, at) => ({
    arms: [0, 2 + beat(tick, 8)],
    gaze: [1.5, -1.5],
    front: [at(30, -3, 1.5, 1.5, GREY), at(32, -7, 2.5, 2.5, GREY), at(28, -17, 13, 7.5, STEEL), at(27, -16, 15, 5.5, STEEL)].concat(
      [30, 33.5, 37].slice(0, beat(tick, 4, 4)).map(x => at(x, -14, 2, 2, WHITE)),
    ),
  }),

  reading: (tick, at) => {
    const across = pick([-1.5, -0.5, 0.5, 1.5], beat(tick, 3, 4))
    const isTurning = tick % 24 >= 21

    return {
      arms: [-2, -2],
      gaze: [across, 2],
      front: [
        at(4, 9.5, 24, 9.5, '#1f6feb'),
        at(5, 9, 10.5, 9, WHITE),
        at(16.5, 9, 10.5, 9, WHITE),
        at(15.5, 9.5, 1, 9.5, '#1158c7'),
        ...[11, 13, 15].flatMap(y => [at(6.5, y, 7, 0.8, GREY), at(18, y, y === 15 ? 4 : 7, 0.8, GREY)]),
        ...(isTurning ? [at(13, 7, 5, 10, '#c9d1d9')] : []),
      ],
    }
  },

  searching: (tick, at) => {
    const sweep = pick([0, 2, 4, 6, 8, 6, 4, 2], beat(tick, 3, 8))
    const x = 4 + sweep

    return {
      dx: 0,
      arms: [-1, 0],
      gaze: [sweep / 4 - 1, 0.5],
      front: [
        at(x - 1, 1.5, 11, 10, GOLD), at(x + 0.5, 3, 8, 7, '#a5d6ff'), at(x + 3.2 + sweep / 8, 4.5, 3, 4.5, DARK),
        at(x + 1.5, 4, 1.5, 1.5, WHITE), at(x - 3, 11, 3, 3, GOLD), at(x - 5, 13, 3, 3, GOLD),
      ],
    }
  },

  typing: (tick, at) => {
    const hand = beat(tick, 1)

    return {
      arms: [-1 - hand, -2 + hand],
      gaze: [pick([-1, 0, 1, 0], beat(tick, 4, 4)), 1],
      front: [
        at(5, 10, 22, 9, STEEL),
        at(5, 10, 22, 0.8, GREY),
        at(3, 19, 26, 1, GREY),
        // On the lid, what the pet is at: </>
        ...[0, 1, 2, 3, 4].flatMap(i => [
          at(10 - (2 - Math.abs(2 - i)) * 1.2, 11.8 + i * 1.2, 1.5, 1.2, GREEN),
          at(16.9 - i * 0.7, 11.8 + i * 1.2, 1.4, 1.2, WHITE),
          at(20.6 + (2 - Math.abs(2 - i)) * 1.2, 11.8 + i * 1.2, 1.5, 1.2, GREEN),
        ]),
        // Lines of code come off the screen, clear of the hat.
        ...[0, 1, 2].flatMap(i => {
          const up = 9 - ((tick / 2 + i * 7) % 21)

          return [
            at(-9 - (i % 2) * 3, up, pick([6, 4, 5], i), 1.2, pick([BLUE, GREEN, '#d2a8ff'], i)),
            at(35 + (i % 2) * 2, up - 3, pick([4, 5, 3], i), 1.2, pick(['#d2a8ff', GOLD, BLUE], i)),
          ]
        }),
      ],
    }
  },

  running: (tick, at) => {
    const step = beat(tick, 1)

    return {
      lift: 1 + step,
      legs: step === 0 ? [3, 0] : [0, 3],
      arms: step === 0 ? [2, -2] : [-2, 2],
      gaze: [1.5, 0],
      behind: [3, 9, 15].map((y, i) => at(-5 - ((tick + i * 2) % 5) * 1.6, y, 4, 0.9, EDGE)),
      front: [at(27, 0.5 + step, 2, 3, BLUE)],
    }
  },

  /** Surfing, as one does. */
  browsing: (tick, at) => {
    const rise = Math.sin(tick / 3) * 1.6

    return {
      dx: 4,
      lift: 5 + rise,
      arms: [3 + beat(tick, 3) * 2, 5 - beat(tick, 3) * 2],
      gaze: [0, 0],
      front: [
        ...wave(at, tick),
        at(4, 14.6 - rise, 32, 1.8, GOLD),
        at(1.6, 13.6 - rise, 4, 1.8, GOLD),
        at(4, 15.2 - rise, 32, 0.6, RED),
        ...[0, 1, 2, 3].map(i => at(-10 + ((i * 9 + tick * 2) % 34), 8 - ((tick + i * 4) % 9), 1.2, 1.2, i % 2 === 0 ? WHITE : '#79c0ff')),
      ],
    }
  },

  cheering: (tick, at) => ({
    lift: pick(HOP, tick),
    arms: [7, 7],
    eyes: 'happy',
    front: Array.from({ length: 12 }, (_, i) => {
      const fall = (tick * (0.8 + (i % 3) * 0.3) + i * 5) % 36

      return at(((i * 17) % 50) - 11, fall - 22, 1.5, 1.5, pick(CONFETTI, i))
    }),
  }),

  /** It is on fire. The pet is on it. */
  worried: (tick, at) => {
    const size = Math.max(0.5, 1.15 - tick / 40)

    return {
      dx: 9 + (tick < 6 ? beat(tick, 1) : 0),
      arms: [1, 2],
      eyes: 'wide',
      front: [
        ...flame(at, -14, tick, size),
        at(3, 8.4, 8, 3.2, '#c9d1d9'),
        at(1.4, 7.8, 2, 4.4, GOLD),
        ...Array.from({ length: 9 }, (_, i) => {
          const far = (i * 1.6 + tick * 1.5) % 13

          return at(0 - far, 9 + (far * far) / 24 + (i % 3) - 1, 1.6, 1.4, i % 3 === 0 ? WHITE : i % 3 === 1 ? '#79c0ff' : BLUE)
        }),
        ...[0, 1, 2].map(i => at(-11 + i * 3, 4 - ((tick + i * 5) % 16), 2.6, 2.2, i % 2 === 0 ? STEEL : EDGE)),
      ],
    }
  },

  asleep: (tick, at) => {
    const sink = 4 + pick([0, 0.4, 0.8, 0.8, 0.4, 0], beat(tick, 4, 6))
    const drift = (tick / 3) % 10

    return {
      sink,
      arms: [-3, -3],
      eyes: 'shut',
      front: [
        at(5, sink - 2, 22, 2.5, WHITE),
        at(7, sink - 5, 17, 3, BLUE),
        at(12, sink - 7.5, 14, 2.5, BLUE),
        at(23, sink - 6, 5, 4, BLUE),
        at(27, sink - 5, 3, 3, WHITE),
        ...snore(at, 31 + drift / 4, -3 - drift, 1),
        ...snore(at, 34 + drift / 4, -9 - drift, 1.3),
      ],
    }
  },

  hop: tick => ({ lift: pick(HOP, tick), arms: [7, 7], eyes: 'happy' }),

  love: (tick, at) => ({
    arms: [2, 2],
    eyes: 'happy',
    front: [...heart(at, 4, -6 - ((tick / 2) % 9)), ...heart(at, 13, -9 - ((tick / 2 + 4) % 9)), ...heart(at, 22, -6 - ((tick / 2 + 7) % 9))],
  }),

  wave: tick => ({ arms: [0, 7 + beat(tick, 2) * 3], eyes: tick % 16 < 12 ? 'happy' : 'open' }),

  dance: (tick, at) => {
    const side = beat(tick, 3)

    return {
      dx: side === 0 ? -2 : 2,
      lift: tick % 3 === 1 ? 1.5 : 0,
      arms: side === 0 ? [7, -1] : [-1, 7],
      eyes: 'happy',
      front: [...note(at, -6, -4 - (tick % 12) / 2, GREEN), ...note(at, 33, -6 - ((tick + 6) % 12) / 2, '#d2a8ff')],
    }
  },

  // At work.

  /** A test run: goggles on, a flask on the bubble. */
  testing: (tick, at) => {
    const brew = pick([GREEN, BLUE, '#d2a8ff', GOLD], beat(tick, 12, 4))
    const slosh = beat(tick, 3) * 0.8

    return {
      arms: [0, 2 + beat(tick, 4)],
      gaze: [0, 1.5],
      front: [
        at(4, 3, 24, 1.2, STEEL),
        ...[6, 20].flatMap(x => [at(x, 2.5, 6, 1, EDGE), at(x, 9, 6, 1, EDGE), at(x - 1, 3, 1, 6.5, EDGE), at(x + 6, 3, 1, 6.5, EDGE)]),
        at(14, 7, 5, 1, WHITE),
        at(14.5, 8, 4, 4, '#30363d'),
        at(12.5, 11, 8, 3, '#30363d'),
        at(10.5, 14, 12, 5.5, '#30363d'),
        at(12.5, 12 + slosh, 8, 2.5 - slosh, brew),
        at(11.2, 14, 10.6, 4.8, brew),
        at(12, 15, 1.2, 3, WHITE),
        ...[0, 1, 2, 3].map(i => at(14 + ((i * 7 + tick) % 4), 5 - ((tick * 0.8 + i * 6) % 24), 1 + (i % 2), 1 + (i % 2), brew)),
        // The tube in its other hand.
        at(30.5, 0 - beat(tick, 4), 3, 8, STEEL),
        at(31, 3 - beat(tick, 4), 2, 4.5, RED),
      ],
    }
  },

  /** An install: parts drop into an open box, which is then taped shut. */
  installing: (tick, at) => {
    const round = tick % 40
    const isShut = round >= 32

    return {
      arms: isShut ? [-4, -4] : [3, 3],
      gaze: [pick([-1, 0, 1, 0], beat(tick, 4, 4)), isShut ? 2 : -1.5],
      eyes: isShut && round >= 35 ? 'happy' : undefined,
      front: [
        ...(isShut
          ? []
          : [0, 1, 2, 3].flatMap(i => {
              const fall = round * 1.6 - i * 9
              const color = pick([BLUE, GREEN, '#d2a8ff', GOLD], i)

              return fall < 0 || fall > 33 ? [] : [at(7 + ((i * 11) % 15), fall - 24, 4, 4, color), at(8 + ((i * 11) % 15), fall - 23, 1, 1, WHITE)]
            })),
        at(5, 10, 22, 10, WOOD),
        at(5, 10, 22, 1, '#d4a373'),
        at(5, 18.5, 22, 1.5, '#7f5539'),
        ...(isShut ? [at(14, 10, 4, 10, '#e6ccb2')] : [at(1, 8.5, 5, 2, '#d4a373'), at(26, 8.5, 5, 2, '#d4a373'), at(6, 10, 20, 1.5, '#582f0e')]),
        at(20, 14, 4, 2.5, WHITE),
      ],
    }
  },

  /** A command that takes its time: hard hat on, a wall goes up brick by brick. */
  building: (tick, at) => {
    const swing = tick % 6
    const isHit = swing >= 4
    const bricks = Math.floor(tick / 6) % 17
    const x = 8

    return {
      dx: x,
      arms: [isHit ? 1 : 7, 0],
      gaze: [-2, isHit ? 1 : 0],
      front: [
        ...Array.from({ length: bricks }, (_, i) => {
          const row = Math.floor(i / 2)

          return at(-13 + (i % 2) * 6.5 + (row % 2), 17.2 - row * 2.8, 6, 2.4, row % 2 === 0 ? BRICK : '#a44a3f')
        }),
        ...hardHat(at, x),
        ...(isHit
          ? [at(-1, 7.5, 10, 1.6, WOOD), at(-3, 5.5, 3, 5.5, GREY), at(-5, 4, 1.2, 1.2, GOLD), at(-6, 8, 1.2, 1.2, GOLD), at(-4, 12, 1.2, 1.2, GOLD)]
          : [at(9, -7, 1.6, 9, WOOD), at(7, -9.5, 5.6, 3, GREY)]),
      ],
    }
  },

  // Something went well.

  /** Tests passed: the cup goes up, with fireworks. */
  trophy: (tick, at) => {
    const lift = pick([0, 2, 4, 5, 4, 2, 0, 0], tick)
    // It brings the cup up, then jumps with it.
    const foot = 0 - lift + Math.max(0, 6 - tick * 2)
    const dark = '#bb8009'
    const shine = 10 + ((tick * 1.5) % 18)

    return {
      lift,
      arms: [10, 10],
      eyes: 'happy',
      front: [
        // Handles.
        ...[5, 25.5].map(x => at(x, foot - 14.5, 1.5, 6, dark)),
        ...[5, 23].flatMap(x => [at(x, foot - 14.5, 4, 1.5, dark), at(x, foot - 9.8, 4, 1.5, dark)]),
        // The cup, narrowing to its foot.
        at(9, foot - 15, 14, 7, GOLD),
        at(10.5, foot - 8, 11, 1.6, GOLD),
        at(12.5, foot - 6.4, 7, 1.4, GOLD),
        at(20.5, foot - 15, 2.5, 7, dark),
        at(8, foot - 16.6, 16, 1.8, '#f2cc60'),
        at(14.7, foot - 5, 2.6, 3, dark),
        at(10, foot - 2, 12, 2, GOLD),
        // Its number 1, and a gleam passing over.
        at(15, foot - 13.8, 1.8, 5, WHITE),
        at(13.8, foot - 12.8, 1.4, 1.2, WHITE),
        at(13.8, foot - 9.4, 4.2, 1.2, WHITE),
        ...(shine < 20 ? [at(shine, foot - 15, 1, 7, '#ffe9a8')] : []),
        // A little confetti, to its sides only.
        ...Array.from({ length: 8 }, (_, i) => {
          const fall = (tick * (0.7 + (i % 3) * 0.2) + i * 9) % 36

          return at(i % 2 === 0 ? -11 + (i % 4) * 2.5 : 35 + (i % 4) * 1.6, fall - 20, 1.6, 1.6, pick(CONFETTI, i))
        }),
      ],
    }
  },

  /** Code pushed: up it goes, and back down by parachute. */
  rocket: (tick, at) => {
    if (tick < 28) {
      const flown = Math.max(0, tick - 9)
      const lift = (flown * flown) / 4
      const shake = tick < 12 ? beat(tick, 1) * 0.8 : 0
      const y = -lift
      const flame = 3 + beat(tick, 1) * 3

      return {
        isAway: true,
        behind: [0, 1, 2, 3, 4, 5].map(i => {
          const spread = Math.min(tick, 20) * (0.4 + (i % 3) * 0.35)

          return at(i % 2 === 0 ? 11 - spread : 17 + spread, 16.5 - (i % 3) * 1.5, 5, 3.5 + (i % 3), pick([GREY, EDGE, '#c9d1d9'], i))
        }),
        front: [
          at(13, y + 15, 6, flame + (flown > 0 ? 5 : 0), GOLD),
          at(14.5, y + 15, 3, flame + (flown > 0 ? 2 : 0), WHITE),
          at(5 + shake, y + 6, 4, 9, RED),
          at(23 + shake, y + 6, 4, 9, RED),
          at(8 + shake, y - 8, 16, 22, WHITE),
          at(8 + shake, y - 8, 3, 22, '#c9d1d9'),
          at(10 + shake, y - 11, 12, 3, RED),
          at(12 + shake, y - 14, 8, 3, RED),
          at(14.5 + shake, y - 16, 3, 2, RED),
          at(8 + shake, y + 10, 16, 1.5, RED),
          at(10 + shake, y - 5, 12, 11, STEEL),
          at(11 + shake, y - 4, 10, 9, '#a5d6ff'),
          ...little((x, ly, w, h, color) => at(11 + shake + x, y - 2.5 + ly, w, h, color)),
        ],
      }
    }

    const lift = Math.max(0, 44 - (tick - 28) * 1.3)
    const sway = lift > 0 ? Math.round(Math.sin(tick / 3) * 3) : 0

    return {
      dx: sway,
      lift,
      arms: lift > 0 ? [5, 5] : [7, 7],
      legs: lift > 0 ? [beat(tick, 2), 1 - beat(tick, 2)] : [0, 0],
      eyes: 'happy',
      front:
        lift > 0
          ? [
              ...[3, 28].map(x => at(sway + x, -7 - lift, 0.8, 11, GREY)),
              at(sway, -10 - lift, 32, 4, RED),
              at(sway + 3, -13 - lift, 26, 3, RED),
              at(sway + 8, -15 - lift, 16, 2, RED),
              at(sway + 6, -10 - lift, 7, 4, WHITE),
              at(sway + 19, -10 - lift, 7, 4, WHITE),
            ]
          : [],
    }
  },

  // When the pet is clicked.

  /** One full turn through the air, then ta-da. */
  backflip: tick => {
    if (tick < 3) {
      return { sink: 2, arms: [-3, -3], eyes: 'shut' }
    }

    const air = tick - 3

    if (air < 12) {
      return { lift: pick([5, 9, 11, 12, 12, 12, 12, 12, 12, 11, 9, 5], air), turn: Math.floor(air / 3), arms: [5, 5], eyes: 'wide' }
    }

    return { sink: air < 14 ? 2 : 0, arms: [8, 8], eyes: 'happy' }
  },

  /** A wave of the wand, and a rabbit under the hat. */
  magic: (tick, at) => {
    const isOut = tick >= 14
    const rise = Math.min(Math.max(0, tick - 14) * 2, 12)
    const wand = beat(tick, 2) * 3

    return {
      arms: [isOut ? 8 : 0, 5 + (isOut ? 0 : wand)],
      eyes: isOut ? 'happy' : 'open',
      gaze: [2, -1],
      behind: isOut ? rabbit(at, 11, -rise, tick) : [],
      front: [
        ...(isOut ? topHat(at, -11, -12) : topHat(at, 7, -11)),
        at(31, -5 - (isOut ? 0 : wand), 1.5, 9, STEEL),
        at(31, -7 - (isOut ? 0 : wand), 1.5, 2, WHITE),
        ...[0, 1, 2, 3, 4].map(i => at(25 + ((i * 7 + tick) % 15), -10 - ((i * 5 + tick) % 12), 1.2, 1.2, (tick + i) % 3 === 0 ? WHITE : pick(CONFETTI, i))),
      ],
    }
  },

  /** Clicked too often: the stars go round. */
  dizzy: (tick, at) => {
    const dx = Math.round(Math.sin(tick / 2.5) * 3)
    const stars = [0, 1, 2, 3].map(i => {
      const angle = tick / 3 + (i * Math.PI) / 2

      return { isNear: Math.sin(angle) > 0, pixels: star(at, 14.5 + dx + Math.cos(angle) * 17, -5 + Math.sin(angle) * 4, i % 2 === 0 ? GOLD : WHITE) }
    })

    return {
      dx,
      arms: [Math.sin(tick / 2.5) * 3, -Math.sin(tick / 2.5) * 3],
      eyes: beat(tick, 2) === 0 ? 'swirl' : 'swirlBack',
      behind: stars.flatMap(({ isNear, pixels }) => (isNear ? [] : pixels)),
      front: [at(14 + dx, 10.5, 4, 2, DARK), ...stars.flatMap(({ isNear, pixels }) => (isNear ? pixels : []))],
    }
  },

  /** Woken from a nap. */
  grumpy: (tick, at) => ({
    dx: tick < 5 ? beat(tick, 1) : 0,
    arms: [1, 1],
    legs: [0, beat(tick, 2) * 2],
    eyes: 'cross',
    front: [
      at(13, 11.5, 6, 1, DARK),
      at(12, 12.5, 1, 1, DARK),
      at(19, 12.5, 1, 1, DARK),
      at(5, -2, 22, 2.5, WHITE),
      at(7, -5, 17, 3, BLUE),
      at(12, -7.5, 14, 2.5, BLUE),
      at(23, -6, 5, 4, BLUE),
      at(27, -5, 3, 3, WHITE),
      ...[0, 1].flatMap(i => {
        const puff = (tick + i * 4) % 8

        return [at(-1 - puff * 0.8, -2 - puff, 2 + puff / 4, 2 + puff / 4, GREY), at(31 + puff * 0.8, -2 - puff, 2 + puff / 4, 2 + puff / 4, GREY)]
      }),
    ],
  }),

  // With time on its hands.

  guitar: (tick, at) => {
    const strum = beat(tick, 2)

    return {
      lift: tick % 8 === 0 ? 1 : 0,
      arms: [-2 - strum * 2, 1],
      eyes: tick % 40 < 28 ? 'happy' : 'open',
      front: [
        ...[0, 1, 2, 3, 4].map(i => at(18 + i * 3.2, 9.5 - i * 1.7, 3.8, 2.2, WOOD)),
        at(33.5, 0, 4, 3.4, '#7f5539'),
        at(5, 10, 7, 8, RED),
        at(11, 9, 8, 7, RED),
        at(5, 10, 14, 1, '#ff7b72'),
        at(12, 11, 3.6, 3.6, DARK),
        at(6.5, 13, 2, 3, WHITE),
        at(9 + strum, 11.5 + strum * 2, 4, 3.4, LIGHT),
        ...note(at, -8 + beat(tick, 4) * 2, -1 - (tick % 20), GREEN),
        ...note(at, 24 - beat(tick, 4) * 2, -5 - ((tick + 7) % 20), BLUE),
        ...note(at, 6 + beat(tick, 4) * 2, -5 - ((tick + 13) % 20), GOLD),
      ],
    }
  },

  // Its person's own habits and hobbies.

  /** Keep-ups, then a shot into the net. */
  football: (tick, at) => {
    const round = tick % 60
    const isShot = round >= 36
    const isIn = round >= 42
    const up = (round % 12) / 12
    const kick = !isShot && (round % 12 < 2 || round % 12 >= 10)
    const flight = Math.min(1, (round - 36) / 6)
    const ball = isShot ? { x: 1 - flight * 10, y: 14 - Math.sin(flight * Math.PI) * 5 + (isIn ? 1.4 : -flight * 1) } : { x: 1.5, y: 13 - 72 * up * (1 - up) }
    const spin = beat(tick, 2)

    return {
      dx: 9,
      lift: isIn ? pick(HOP, round) : 0,
      arms: isIn ? [8, 8] : [3, 3],
      legs: kick || (isShot && !isIn) ? [3, 0] : [0, 0],
      eyes: isIn ? 'happy' : undefined,
      gaze: [-2, isShot ? 1.5 : ball.y < 2 ? -1.5 : 1],
      behind: [
        at(-14, 1, 11, 1.4, WHITE),
        at(-4.4, 1, 1.4, 19, WHITE),
        ...[-12, -9, -6].map(x => at(x - (isIn && round < 46 ? 1 : 0), 2.4, 0.6, 17.6, STEEL)),
        ...[5, 9, 13, 17].map(y => at(-14, y, 9.6, 0.6, STEEL)),
      ],
      front: [
        at(ball.x + 1, ball.y, 4, 6, WHITE),
        at(ball.x, ball.y + 1, 6, 4, WHITE),
        at(ball.x + 2, ball.y + 2, 2, 2, DARK),
        ...(spin === 0
          ? [at(ball.x + 0.4, ball.y + 1, 1.2, 1.2, DARK), at(ball.x + 4.4, ball.y + 3.8, 1.2, 1.2, DARK)]
          : [at(ball.x + 4.4, ball.y + 1, 1.2, 1.2, DARK), at(ball.x + 0.4, ball.y + 3.8, 1.2, 1.2, DARK)]),
        ...(isIn ? [0, 1, 2, 3, 4, 5].map(i => at(8 + ((i * 13) % 33), -20 + ((tick + i * 5) % 18), 1.5, 1.5, pick(CONFETTI, i))) : []),
      ],
    }
  },

  /** Past midnight, by the light of the screen. */
  nightowl: (tick, at) => {
    const isYawning = tick % 64 >= 52
    const glow = beat(tick, 5) === 0 ? '#a5d6ff' : '#79c0ff'

    return {
      arms: isYawning ? [5, -2] : [-2 - beat(tick, 1), -3 + beat(tick, 1)],
      eyes: isYawning ? 'shut' : undefined,
      gaze: [pick([-1, 0, 1, 0], beat(tick, 4, 4)), 1],
      behind: [
        at(33, -20, 6, 8, '#f2cc60'),
        at(32, -19, 8, 6, '#f2cc60'),
        at(31.5, -20, 5, 5, HOLE),
        ...[[-10, -18], [-3, -12], [6, -21], [24, -19], [-11, -5], [38, -5]].map(([x = 0, y = 0], i) =>
          at(x, y, beat(tick + i * 3, 6) === 0 ? 1.4 : 0.8, beat(tick + i * 3, 6) === 0 ? 1.4 : 0.8, WHITE)
        ),
      ],
      front: [
        ...(isYawning ? [at(14, 9, 4, 3, DARK)] : []),
        at(7, 11.5, 18, 0.8, glow),
        at(7, 12, 18, 7.5, STEEL),
        at(15, 14.5, 2, 2, glow),
        at(4, 19, 24, 1, EDGE),
      ],
    }
  },

  // Work on models.

  /** A training run: the network lights up, the loss comes down. */
  training: (tick, at) => {
    const seen = Math.min(28, Math.floor((tick % 72) / 2))
    const isDone = seen === 28
    const pulse = beat(tick, 2, 9)
    const layers = [3, 4, 2].map((count, layer) => ({ x: 13 + layer * 11, ys: Array.from({ length: count }, (_, i) => -13 + (i - (count - 1) / 2) * 5) }))

    return {
      dx: 10,
      arms: isDone ? [7, 7] : [2, 0],
      eyes: isDone ? 'happy' : undefined,
      gaze: [-2, isDone ? 0 : -1 + seen / 14],
      front: [
        at(-10, 7, 1.5, 13, EDGE),
        at(3, 7, 1.5, 13, EDGE),
        at(-14, -9, 22, 17, STEEL),
        at(-13.5, -8.5, 21, 16, '#010409'),
        ...[-4.5, -0.5, 3.5].map(y => at(-12, y, 19, 0.3, '#21262d')),
        at(-12, -7.5, 0.5, 14, GREY),
        at(-12, 6, 19, 0.5, GREY),
        ...Array.from(
          { length: seen },
          (_, i) => at(
            -11.3 + i * 0.64,
            -7 + 11.5 * (1 - Math.exp(-i / 7)) + pick([0, 0.9, -0.5, 0.4, -0.8], i) * Math.exp(-i / 14), 0.8, 1,
            i === seen - 1 ? WHITE : isDone ? GREEN : GOLD,
          ),
        ),
        ...(isDone ? [at(0, -6.5, 1, 2, GREEN), at(1, -5, 1, 1.5, GREEN), at(2, -6.5, 1, 2, GREEN), at(3, -8, 1, 2, GREEN)] : []),
        ...layers.flatMap(({ x, ys }, layer) => {
          const isLit = isDone || Math.floor(pulse / 3) === layer

          return ys.flatMap((y, i) => [
            at(x, y, 3, 3, isLit ? pick([BLUE, '#d2a8ff', GREEN], layer) : STEEL),
            at(x + 0.5, y + 0.5, 1, 1, isLit ? WHITE : EDGE),
            // Signals on their way to the next layer.
            ...(layer < 2 && !isDone
              ? [0, 1, 2].map(step => {
                  const next = layers[layer + 1]?.ys ?? [0]
                  const goal = pick(next, i + Math.floor(tick / 9))
                  const way = (step * 3 + (tick % 9)) / 9 % 1

                  return at(x + 3.5 + way * 6.5, y + 1 + (goal - y) * way, 0.8, 0.8, isLit ? WHITE : EDGE)
                })
              : []),
          ])
        }),
      ],
    }
  },

  /** An evaluation: three models race, one gets the crown. */
  evaluating: (tick, at) => {
    const round = tick % 60
    const isOver = round >= 40
    const tall = [15, 21, 27].map((full, i) => Math.min(1, round / pick([40, 34, 38], i)) * full)

    return {
      dx: 10,
      arms: isOver ? [6, 6] : [3 + beat(tick, 4), 0],
      eyes: isOver ? 'happy' : undefined,
      gaze: [-2, round < 24 ? 0.5 : -1.5],
      front: [
        at(-14, 19, 23, 1, EDGE),
        ...tall.flatMap((h, i) => {
          const x = -13 + i * 7.3
          const color = pick([BLUE, '#d2a8ff', GREEN], i)

          return [
            at(x, 19 - h, 6, h, color),
            at(x, 19 - h, 6, 0.5, WHITE),
            at(x + 5.4, 19 - h, 0.6, h, STEEL),
            ...(h > 7
              ? [
                at(x + 1.2, 21.5 - h, 1, 1.7, DARK), at(x + 3.4, 21.5 - h, 1, 1.7, DARK),
                ...(isOver && i === 2 ? [at(x + 1.7, 24.2 - h, 2.2, 0.6, DARK)] : []),
              ]
              : []),
          ]
        }),
        ...(isOver
          ? [
            at(1.8, -11.5, 5.4, 2, GOLD), at(1.8, -13.5, 1, 2, GOLD), at(4, -14, 1, 2.5, GOLD),
            at(6.2, -13.5, 1, 2, GOLD), at(4, -11, 1, 1, RED),
            ...[0, 1, 2].map(i => at(-2 + i * 5.5, -17 - ((tick + i) % 3), 1, 1, pick(CONFETTI, i))),
          ]
          : []),
      ],
    }
  },

  /** Data to prepare: a mess on one side, neat stacks on the other. */
  sorting: (tick, at) => {
    const round = tick % 54
    const colors = [BLUE, GREEN, GOLD]
    const done = Math.min(9, Math.floor(round / 6))
    const way = (round % 6) / 6
    const hand = beat(tick, 3)
    const place = (i: number): [number, number] => [32.6 + (i % 3) * 3.2, 17 - Math.floor(i / 3) * 3.2]
    const heap = [[-13, 17], [-9.5, 17], [-6, 17], [-2.5, 17], [-12, 13.8], [-8, 14], [-4.4, 13.8], [-10, 10.8], [-6, 10.6]] as const
    const cube = (x: number, y: number, i: number) => [at(x, y, 3, 3, pick(colors, i)), at(x, y, 3, 0.5, WHITE), at(x + 2.5, y + 0.5, 0.5, 2.5, STEEL)]
    const from = heap[8 - done] ?? [-6, 10.6]
    const goal = place(done)

    return {
      arms: hand === 0 ? [3, 1] : [1, 3],
      gaze: [done === 9 ? 0 : -2 + way * 4, -1],
      eyes: done === 9 ? 'happy' : undefined,
      front: [
        ...heap.slice(0, Math.max(0, 8 - done)).flatMap(([x, y], i) => cube(x, y, 8 - i)),
        ...Array.from({ length: done }, (_, i) => cube(...place(i), i)).flat(),
        ...(done < 9 ? cube(from[0] + (goal[0] - from[0]) * way, from[1] + (goal[1] - from[1]) * way - 80 * way * (1 - way), done) : []),
      ],
    }
  },

  /** A model runs: a small robot answers, word by word. */
  chatting: (tick, at) => {
    const words = Math.min(14, Math.floor((tick % 52) / 3))
    const isTalking = words < 14
    const y = 8 - beat(tick, 4) * 0.5

    return {
      dx: 10,
      arms: [isTalking ? 0 : 4, 0],
      gaze: [-2, -1],
      eyes: isTalking ? undefined : 'happy',
      front: [
        at(-7.5, y - 3, 1, 3, GREY),
        at(-8, y - 4, 2, 1.5, beat(tick, 2) === 0 ? RED : GOLD),
        at(-13, y, 12, 8, SNOW),
        at(-13, y, 12, 0.6, WHITE),
        at(-13, y + 7.2, 12, 0.8, GREY),
        at(-14, y + 2, 1, 3, GREY),
        at(-1, y + 2, 1, 3, GREY),
        at(-12, y + 1.2, 10, 5.4, '#0d1117'),
        at(-10.5, y + 2, 1.5, 1.7, BLUE),
        at(-5, y + 2, 1.5, 1.7, BLUE),
        at(-8.8, y + 4.6, 3.5, isTalking && beat(tick, 1) === 0 ? 1.4 : 0.6, BLUE),
        at(-11, y + 8, 8, 20 - y - 8 - 1, EDGE),
        at(-12, 19, 3.5, 1, GREY),
        at(-5.5, 19, 3.5, 1, GREY),
        at(-13, -19, 38, 15, '#21262d'),
        at(-14, -18, 40, 13, '#21262d'),
        at(-9, -4, 4, 2, '#21262d'),
        at(-8, -2, 2, 1.5, '#21262d'),
        ...Array.from({ length: words }, (_, i) => {
          const row = Math.floor(i / 5)
          const starts = [0, 6, 11.5, 19, 24.5]

          return at(
            -11 + pick(starts, i) + (row % 2) * 1.5, -16 + row * 4, pick([5, 4.5, 6.5, 4.5, 7], i), 1.8,
            i === words - 1 ? WHITE : pick([BLUE, '#d2a8ff', GREY, GREEN, GREY], i + row),
          )
        }),
      ],
    }
  },

  /** A paper, read with a marker in hand. */
  studying: (tick, at) => {
    const line = Math.floor((tick % 60) / 10)
    const along = ((tick % 60) % 10) / 10
    const rows = [-3, -1, 1, 8, 10, 12]
    const top = rows[line] ?? 0

    return {
      dx: 11,
      arms: [Math.max(-3, Math.min(9, 8 - top)), 0],
      gaze: [-2, line < 3 ? 0 : 1.5],
      front: [
        at(-13, -13, 21, 32, GREY),
        at(-14, -14, 21, 32, WHITE),
        at(-11.5, -12, 16, 1.2, DARK),
        at(-9, -10, 11, 1.2, DARK),
        at(-8, -7.5, 9, 0.6, GREY),
        ...rows.slice(0, line).map((y, i) => at(-12.5, y - 0.6, i % 3 === 2 ? 12 : 18, 1.8, '#f2e36b')),
        at(-12.5, top - 0.6, (line % 3 === 2 ? 12 : 18) * along, 1.8, '#f2e36b'),
        ...rows.map((y, i) => at(-12, y, i % 3 === 2 ? 11 : 17, 0.6, STEEL)),
        // Figure 1.
        at(-12, 3, 17, 3.6, '#c9d1d9'),
        ...[1, 2.4, 1.6, 3].map((h, i) => at(-10.5 + i * 4, 6.6 - h, 2.4, h, pick([BLUE, RED, GREEN, GOLD], i))),
        at(-12, 14.5, 14, 0.6, STEEL),
        at(-12.5 + (line % 3 === 2 ? 12 : 18) * along, top - 1, 5, 2, '#d4a72c'),
        at(-13.5 + (line % 3 === 2 ? 12 : 18) * along, top - 0.4, 1.2, 1, '#f2e36b'),
      ],
    }
  },

  /** Work handed out: it conducts, the little ones play along. */
  delegating: (tick, at) => {
    const side = beat(tick, 4)
    const up = side === 0 ? 7 : 2

    return {
      dx: 0,
      lift: side * 0.5,
      arms: [9 - up, up],
      eyes: tick % 32 < 10 ? 'shut' : 'happy',
      front: [
        at(31, 7 - up - 6, 0.8, 7, WHITE),
        at(30.6, 7 - up, 1.6, 2, WOOD),
        ...[0, 1].flatMap(i => {
          const x = i === 0 ? -14 : 32
          const hop = beat(tick + i * 4, 4) * 2

          return [at(x, 17, 10, 3, STEEL), at(x, 17, 10, 0.5, EDGE), ...little((lx, ly, w, h, color) => at(x + lx, 8 - hop + ly, w, h, color))]
        }),
        ...[0, 1, 2].flatMap(i => {
          const age = (tick + i * 9) % 27

          return age > 20 ? [] : note(at, (i % 2 === 0 ? -9 : 33) + Math.sin(age / 3) * 1.5, 1 - age, pick([BLUE, GREEN, GOLD], i))
        }),
      ],
    }
  },

  // The rest of the job.

  /** Changes to look over: red out, green in, and a stamp. */
  reviewing: (tick, at) => {
    const round = tick % 56
    const isOk = round >= 42
    const row = Math.min(8, Math.floor(round / 5))
    const kinds = [0, 1, 2, 0, 2, 2, 1, 2, 0]

    return {
      dx: 10,
      arms: [isOk ? (round < 45 ? 8 : 1) : 2, 0],
      gaze: [-2, isOk ? 0 : -1.5 + row * 0.4],
      eyes: isOk && round > 45 ? 'happy' : undefined,
      front: [
        at(-14, -15, 22, 33, '#161b22'),
        at(-14, -15, 22, 2.5, STEEL),
        at(-12.5, -14.3, 9, 1, SNOW),
        ...kinds.flatMap((kind, i) => {
          const y = -11.5 + i * 3.2
          const wide = pick([13, 9, 12, 15, 8, 14, 11], i)

          return [
            ...(kind === 0
              ? []
              : [
                at(-14, y, 22, 2.8, kind === 1 ? '#5a1e1e' : '#17452a'),
                at(-13.2, y + 1.1, 1.6, 0.6, kind === 1 ? RED : GREEN),
                ...(kind === 2 ? [at(-12.7, y + 0.6, 0.6, 1.6, GREEN)] : []),
              ]),
            at(-10.5, y + 1, wide, 0.8, kind === 0 ? GREY : kind === 1 ? '#ffa198' : GREEN),
          ]
        }),
        ...(isOk
          ? [
            at(-9, -4, 13, 11, GREEN), at(-8, -3, 11, 9, '#0f5323'), at(-6.5, 1, 2, 2, WHITE),
            at(-5, 2.5, 2, 2, WHITE), at(-3.5, 1, 2, 2, WHITE), at(-2, -0.7, 2, 2, WHITE),
            at(-0.5, -2.2, 2, 2, WHITE),
          ]
          : [at(-14, -11.7 + row * 3.2, 22, 0.4, GOLD), at(-14, -8.7 + row * 3.2, 22, 0.4, GOLD)]),
      ],
    }
  },

  /** Something broke, and the pet is after it: a bug in the code, a mallet in its hand. */
  debugging: (tick, at) => {
    const round = tick % 32
    const isHit = round >= 22
    const bugX = -13 + Math.min(round, 22) * 0.62
    const legs = beat(tick, 1) * 0.6

    return {
      dx: 11,
      arms: [isHit ? 1 : round >= 17 ? 9 : 5, 0],
      gaze: [-2, 1],
      eyes: isHit && round > 24 ? 'happy' : undefined,
      front: [
        at(-14, -12, 23, 29, STEEL),
        at(-13.2, -11.2, 21.4, 27.4, '#010409'),
        ...[0, 1, 2, 3, 4, 5].map(i =>
          at(-12 + (i % 3) * 1.8, -9.5 + i * 2.4, pick([9, 13, 7, 11, 14, 6], i), 0.9, i === 3 ? RED : pick([BLUE, '#d2a8ff', GREEN, GREY], i))
        ),
        at(-13.2, 13.4, 21.4, 2.8, '#21262d'),
        ...(isHit
          ? [
              at(-1.5, 12, 7, 1.5, '#7ee787'),
              ...[0, 1, 2, 3].map(i =>
                at(
                  1.5 + pick([-6, 5, -4, 3], i) * Math.min(1, (round - 21) / 3),
                  9 - pick([2, 3, 6, 7], i) * Math.min(1, (round - 21) / 3), 1.2, 1.2, i % 2 === 0 ? GREEN : GOLD,
                )
              ),
              ...(round < 26
                ? [
                  at(4, 8.6, 9, 1.6, WOOD), at(-1, 5.4, 6, 6.6, RED), at(-1, 5.4, 6, 0.8, '#ff9b94'),
                  at(-1, 7.6, 6, 0.6, WHITE), at(-1, 9.6, 6, 0.6, WHITE),
                ]
                : [at(11, -1, 1.6, 11, WOOD), at(8.8, -6, 6, 6, RED), at(8.8, -6, 6, 0.8, '#ff9b94')]),
            ]
          : [
              at(bugX, 9.2, 6, 4, '#2ea043'),
              at(bugX, 9.2, 6, 0.6, GREEN),
              at(bugX + 2.7, 9.2, 0.6, 4, '#0f5323'),
              at(bugX + 6, 10, 2, 2.6, '#30363d'),
              at(bugX + 7, 10.4, 0.7, 0.8, WHITE),
              ...[0.6, 2.6, 4.6].map((x, i) => at(bugX + x + (i % 2 === 0 ? legs : -legs), 13, 0.7, 1.4, GREY)),
              at(12, -7 + (round >= 17 ? -4 : 0), 1.6, 11, WOOD),
              at(9.8, -11 + (round >= 17 ? -4 : 0), 6, 6, RED),
              at(9.8, -11 + (round >= 17 ? -4 : 0), 6, 0.8, '#ff9b94'),
            ]),
      ],
    }
  },

  /** A release: the ship leaves with the pet at the wheel. */
  deploying: (tick, at) => {
    const rock = Math.sin(tick / 4)

    return {
      dx: 7,
      lift: 5 + rock,
      arms: [3 + beat(tick, 5) * 2, 0],
      gaze: [-2, -0.5],
      front: [
        at(-13, 13 - rock, 54, 3, '#b62324'),
        at(-13, 13 - rock, 54, 0.6, '#ff9b94'),
        at(-11, 16 - rock, 50, 6, '#30363d'),
        ...[-7, 1, 9, 17, 25, 33].map(x => at(x, 16.8 - rock, 2, 1.6, GOLD)),
        at(-0.7, 8 - rock, 1.4, 6, '#7f5539'),
        ...(beat(tick, 5) === 0
          ? [at(-0.6, -8 - rock, 1.2, 17, WOOD), at(-8.5, -0.1 - rock, 17, 1.2, WOOD)]
          : [-6.4, -4.4, -2.4, 1.2, 3.2, 5.2].flatMap(d => [at(d, d + 0.5 - rock, 1.4, 1.4, WOOD), at(d, -d - 0.7 - rock, 1.4, 1.4, WOOD)])),
        ...[-6, 5].flatMap(y => [at(-3, y - rock, 6, 1.4, '#c8a27a')]),
        ...[-6.2, 4.8].flatMap(x => [at(x, -2.6 - rock, 1.4, 6, '#c8a27a')]),
        ...[-4.8, 3].flatMap(x => [at(x, -4.6 - rock, 1.8, 2, '#c8a27a'), at(x, 3.4 - rock, 1.8, 1.8, '#c8a27a')]),
        at(-1.2, -0.8 - rock, 2.4, 2.4, GOLD),
        at(-12.4, -14 - rock, 0.8, 27, GREY),
        ...[0, 1, 2].map(i => at(-11.6 + i * 2, -14 - rock + Math.sin(tick / 2 + i) * 0.7, 2, 4.5, i === 1 ? WHITE : GREEN)),
        ...Array.from({ length: 14 }, (_, i) => {
          const y = 18 + Math.sin(i * 1.3 - tick / 2) * 0.8

          return [at(-14 + i * 4, y, 4, 3, '#1f6feb'), at(-14 + i * 4, y, 4, 0.6, (i + Math.floor(tick / 2)) % 3 === 0 ? WHITE : '#79c0ff')]
        }).flat(),
      ],
    }
  },

  /** A database: it pulls a row out of the stack. */
  querying: (tick, at) => {
    const round = tick % 36
    const shelf = Math.floor(tick / 36) % 3
    const out = Math.min(8, Math.max(0, round - 6)) - Math.min(8, Math.max(0, round - 28))

    return {
      dx: 12,
      arms: [2 - shelf * 1.5 + (shelf === 0 ? 3 : 0), 0],
      gaze: [-2, -1 + shelf],
      front: [
        ...[0, 1, 2].flatMap(i => {
          const y = -9 + i * 9.5
          const isOpen = i === shelf

          return [
            at(-13, y, 18, 8, isOpen ? '#1f6feb' : STEEL),
            at(-14, y + 1, 20, 6, isOpen ? '#1f6feb' : STEEL),
            at(-12, y, 16, 1.6, isOpen ? '#79c0ff' : EDGE),
            at(-14, y + 6, 20, 0.6, '#21262d'),
            ...[0, 1].map(led => at(-12 + led * 2, y + 3.6, 1, 1, (tick + i * 3 + led * 5) % 8 < 4 ? GREEN : DARK)),
          ]
        }),
        ...(out > 0
          ? [
            at(-7 + out, -6 + shelf * 9.5, 13, 3.2, WHITE), at(-7 + out, -6 + shelf * 9.5, 13, 0.5, SNOW),
            ...[0, 1, 2].map(i => at(-6 + out + i * 4, -4.9 + shelf * 9.5, 3, 1, pick([BLUE, GREEN, GOLD], i + shelf))),
          ]
          : []),
      ],
    }
  },

  /** A plan: cards move across the board. */
  planning: (tick, at) => {
    const round = tick % 48
    const card = Math.floor(round / 16)
    const way = Math.min(1, (round % 16) / 10)
    const lanes = [-5, 9.7, 24.4]
    const note1 = (x: number, y: number, color: string) => [at(x, y, 11, 3.4, color), at(x, y, 11, 0.4, WHITE), at(x + 1, y + 1.4, 6, 0.7, STEEL)]
    const colors = [GOLD, BLUE, '#d2a8ff']

    return {
      arms: [0, 6 + beat(tick, 4) * 2],
      gaze: [-2 + way * 4, -1.5],
      front: [
        at(-7, -23.5, 46, 19, '#21262d'),
        at(-7, -23.5, 46, 0.5, EDGE),
        ...lanes.flatMap((x, i) => [at(x, -22.4, 7, 1, pick([GREY, GOLD, GREEN], i)), ...(i < 2 ? [at(x + 12.6, -22.4, 0.4, 17, STEEL)] : [])]),
        ...colors.flatMap((color, i) => {
          const y = -20.2 + i * 4.9
          const x = i < card ? 24.4 : i > card ? -5 : -5 + way * 29.4

          return [
            ...note1(x, y, color),
            ...(i < card || (i === card && way === 1) ? [at(x + 8, y + 1.6, 1, 1, '#0f5323'), at(x + 9, y + 0.8, 1, 1.4, '#0f5323')] : []),
          ]
        }),
      ],
    }
  },

  /** It needs an answer from you: it waves, and asks. */
  asking: (tick, at) => {
    const y = -22 + pick([0, 0.6, 1.2, 0.6], beat(tick, 2, 4))

    return {
      dx: -7,
      arms: [0, 4 + beat(tick, 2) * 4],
      gaze: [1, -0.5],
      front: [
        at(19, y, 20, 17, WHITE),
        at(18, y + 1, 22, 15, WHITE),
        at(20, y + 17, 4, 1.6, WHITE),
        at(19, y + 18.6, 3, 1.4, WHITE),
        at(18, y + 20, 1.6, 1.2, WHITE),
        // ?
        ...[
          [26, 2.6, 6, 2.2], [24.4, 3.8, 2.4, 2.6], [31.2, 3.8, 2.4, 3.6], [29.6, 6.8, 2.8, 1.8], [28, 8, 2.4, 2.6],
          [28, 12.2, 2.4, 2.4],
        ].map(([x = 0, up = 0, w = 0, h = 0]) => at(x, y + up, w, h, '#1f6feb')),
      ],
    }
  },

  /** A commit: the work goes in the chest, and the chest gets locked. */
  commit: (tick, at) => {
    const isShut = tick >= 13
    const y = 9.5

    return {
      lift: isShut ? 7 : 4,
      arms: isShut ? [7, 7] : [1 + beat(tick, 2) * 2, 3 - beat(tick, 2) * 2],
      gaze: [0, 1.5],
      eyes: isShut ? 'happy' : undefined,
      front: [
        ...(isShut
          ? [at(3, y - 3.5, 26, 5, WOOD), at(5, y - 5, 22, 1.6, WOOD), at(5, y - 5, 22, 0.5, '#d4a373')]
          : [0, 1, 2].flatMap(i => {
              const fall = tick * 2 - i * 6

              return fall < 0 || fall > 19 ? [] : [at(8 + i * 6, -9 + fall, 4, 4, pick([BLUE, GREEN, '#d2a8ff'], i)), at(8 + i * 6, -9 + fall, 4, 0.5, WHITE)]
            })),
        at(3, y, 26, 10.5, '#7f5539'),
        at(3, y, 26, 1.4, isShut ? GOLD : '#2d1a0b'),
        ...[13, 16].map(row => at(3, row, 26, 0.4, '#582f0e')),
        ...[5, 25].flatMap(x =>
          [at(x, isShut ? y - 4.6 : y, 2, isShut ? 15 : 10.5, GOLD), at(x + 0.5, 12, 0.8, 0.8, '#bb8009'), at(x + 0.5, 17, 0.8, 0.8, '#bb8009')]
        ),
        ...(isShut
          ? [
            at(13.5, y - 0.5, 5, 5, GOLD), at(13.5, y - 0.5, 5, 0.6, '#f2cc60'), at(15.5, y + 1, 1, 2, '#582f0e'),
            ...(tick < 17 ? burst(at, 16, y + 1.5, tick - 11, GOLD) : []),
          ]
          : []),
        ...(isShut ? [-8, 0, 32, 38].flatMap((x, i) => ((tick + i * 2) % 6 < 3 ? star(at, x, -8 - (i % 2) * 7, GOLD) : [])) : []),
      ],
    }
  },

  // Work that belongs to one field.

  /** Security: a shield, looked over from top to bottom, until every spot on it is green. */
  securing: (tick, at) => {
    const round = tick % 52
    const line = Math.min(26, round * 0.8)
    const isSafe = round >= 34
    const widths = [18, 18, 18, 18, 16, 13, 9, 4]
    const spots = [[-10, -5], [-1, -1], [-8, 4], [0, 8], [-5, 12]] as const

    return {
      dx: 11,
      arms: [isSafe ? 7 : 3 + beat(tick, 3), 0],
      gaze: [-2, isSafe ? -1 : -2 + line * 0.15],
      eyes: isSafe ? 'happy' : undefined,
      front: [
        ...widths.map((w, i) => at(-4 - w / 2 - 1, -10 + i * 3.4, w + 2, 3.4, SNOW)),
        at(-14, -11, 20, 1, WHITE),
        ...widths.flatMap((w, i) => [at(-4 - w / 2, -9 + i * 3.2, w, 3.2, '#1f6feb'), at(-4 - w / 2, -9 + i * 3.2, w / 2, 3.2, '#388bfd')]),
        ...(isSafe
          ? [[-10, 1], [-8, 3], [-6, 5], [-4, 3], [-2, 1], [0, -1], [2, -3]].map(([x = 0, y = 0]) => at(x, y, 2.6, 3, WHITE))
          : [
            ...spots.map(([x, y]) => at(x, y, 2, 2, y + 9 < line ? GREEN : RED)),
            at(-14, -10 + line, 20, 0.8, GREEN),
          ]),
        ...(isSafe ? [[-14, -17], [4, -16]].flatMap(([x = 0, y = 0], i) => ((tick + i * 3) % 6 < 3 ? star(at, x, y, GOLD) : [])) : []),
      ],
    }
  },

  /** Games: it plays what was built, on a screen of its own. */
  playing: (tick, at) => {
    const round = tick % 24
    const jump = pick([0, 0, 0, 0, 0, 0, 0, 0, 3, 5, 6, 6, 5, 4, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0], round)
    const block = 5 - round * 1.1
    const isPressed = jump > 0

    return {
      dx: 12,
      arms: [isPressed ? -1 : -2, isPressed ? -2 : -1],
      gaze: [-2, -1],
      eyes: jump === 6 ? 'happy' : undefined,
      front: [
        at(-14, -17, 23, 19, COAL),
        at(-14, -17, 23, 0.6, ASH),
        at(-13, -16, 21, 16, '#1b3a6b'),
        at(-10, -14, 5, 1.6, SNOW),
        at(0, -12.5, 4, 1.4, SNOW),
        ...[0, 1, 2].map(i => at(2 + i * 2, -15.2, 1.4, 1.4, i <= Math.floor(tick / 24) % 3 ? GOLD : ASH)),
        at(-13, -3, 21, 3, '#238636'),
        at(-13, -3, 21, 0.8, GREEN),
        ...(block > -13 && block < 5.5 ? [at(block, -6, 2.6, 3, BRICK), at(block, -6, 2.6, 0.5, '#ffa198')] : []),
        at(-8, -6.5 - jump, 3.6, 3.5, CLAY),
        at(-7.2, -5.7 - jump, 0.7, 1.2, DARK),
        at(-5.8, -5.7 - jump, 0.7, 1.2, DARK),
        ...(round % 24 < 10 ? [at(-6.8, -12.5, 1.6, 1.8, GOLD)] : []),
        at(-7, 2, 9, 2, ASH),
        at(-11, 4, 17, 15, WOOD),
        at(-11, 4, 17, 0.8, '#d4a373'),
        // The pad in its hands.
        at(19, 9.5, 18, 6, COAL),
        at(18, 11, 20, 4, COAL),
        at(21, 12, 3.6, 1.2, SNOW),
        at(22.2, 10.8, 1.2, 3.6, SNOW),
        at(31, isPressed ? 12.4 : 11.8, 1.8, 1.8, RED),
        at(33.8, 11, 1.8, 1.8, GREEN),
      ],
    }
  },

  /** Hardware: it solders a board, and its lights come on one by one. */
  wiring: (tick, at) => {
    const round = tick % 60
    const lit = Math.min(5, Math.floor(round / 10))
    const isDone = round >= 50
    const joints = [[-11, -7], [-1, -7], [4, 1], [-1, 9], [-11, 9]] as const
    const [x, y] = pick(joints, lit)
    const pulse = (tick % 12) * 1.6

    return {
      dx: 11,
      arms: [isDone ? 6 : Math.max(-2, Math.min(9, 7 - y)), 0],
      gaze: [-2, isDone ? 0 : y * 0.15],
      eyes: isDone ? 'happy' : undefined,
      front: [
        at(-11, 15, 2, 4, EDGE),
        at(3, 15, 2, 4, EDGE),
        at(-13, 18.4, 20, 1.6, STEEL),
        at(-14, -11, 22, 26, '#0f5323'),
        at(-14, -11, 22, 0.7, '#238636'),
        ...[[-13, -10], [5.5, -10], [-13, 12.5], [5.5, 12.5]].map(([hx = 0, hy = 0]) => at(hx, hy, 1.5, 1.5, GOLD)),
        ...[-4, 0, 4, 8].flatMap(row => [at(-12, row + 0.5, 4, 0.7, GOLD), at(1, row + 0.5, 5, 0.7, GOLD)]),
        at(-8, -4, 9, 14, BLACK),
        at(-8, -4, 9, 0.7, ASH),
        at(-6, 1, 5, 0.7, GREY),
        at(-6, 3, 3.5, 0.7, GREY),
        ...joints.map(([jx, jy], i) => at(jx, jy, 2.4, 2.4, i < lit || isDone ? pick([GREEN, RED, BLUE, GOLD, GREEN], i) : STEEL)),
        ...(isDone ? [at(-12 + pulse, 11.8, 2, 0.8, GREEN)] : [
          at(x + 2.2, y + 0.4, 3, 1, SNOW),
          at(x + 5, y - 0.4, 6, 2.4, BLUE),
          ...(beat(tick, 1) === 0 ? [at(x - 0.6, y - 1.6, 1, 1, GOLD), at(x + 2.4, y - 2.2, 0.8, 0.8, WHITE)] : [at(x + 1, y - 2.4, 1, 1, GOLD)]),
          at(x + 0.6 + beat(tick, 4) * 0.8, y - 5 - (tick % 8) * 0.5, 1.4, 1.4, GREY),
        ]),
      ],
    }
  },

  /** A mobile app: it lands on the phone, and opens. */
  launching: (tick, at) => {
    const round = tick % 56
    const icons = Math.min(8, Math.floor(round / 3))
    const drop = Math.min(1, Math.max(0, round - 24) / 6)
    const isOpen = round >= 36
    const filled = Math.min(1, Math.max(0, round - 36) / 12)
    const colors = [BLUE, GREEN, RED, GOLD, '#d2a8ff', GREY, GREEN, BLUE]

    return {
      dx: 10,
      arms: [round >= 31 && round < 36 ? 6 : 3, 0],
      gaze: [-2, isOpen ? 0 : -1],
      eyes: round > 48 ? 'happy' : undefined,
      front: [
        at(-13, -16, 19, 35, COAL),
        at(-14, -15, 21, 33, COAL),
        at(-14, -15, 0.6, 33, ASH),
        at(-12.5, -13.5, 18, 29, isOpen ? CLAY : '#0d1f3c'),
        at(-6, -15, 5, 0.9, BLACK),
        at(-6, 16.4, 5, 0.9, ASH),
        ...(isOpen
          ? [
            at(-8.5, -8, 10, 8, WHITE), at(-6.5, -5.5, 1.6, 2.4, DARK), at(-2.1, -5.5, 1.6, 2.4, DARK),
            at(-10, 5, 13, 1.8, SHADE), at(-10, 5, 13 * filled, 1.8, WHITE),
          ]
          : [
            ...Array.from({ length: icons }, (_, i) => at(-11 + (i % 3) * 5.6, -11 + Math.floor(i / 3) * 6, 3.8, 3.8, pick(colors, i))),
            ...(round >= 24
              ? [at(0.2, -22 + drop * 23, 3.8, 3.8, CLAY), at(1, -20.9 + drop * 23, 0.7, 1.2, DARK), at(2.6, -20.9 + drop * 23, 0.7, 1.2, DARK)]
              : []),
          ]),
      ],
    }
  },

  /** Design: a picture grows on the easel, stroke by stroke. */
  designing: (tick, at) => {
    const round = tick % 64
    const strokes = [
      [-12, -13, 18, 7, '#58a6ff'], [-12, -6, 18, 3, '#79c0ff'], [1, -12, 3.6, 3.6, '#f2cc60'], [-12, -3, 7, 6, '#238636'],
      [-7, -5, 7, 8, '#2ea043'], [-1, -2, 7, 5, '#238636'], [-12, 2, 18, 3, '#7ee787'],
    ] as const
    const done = Math.min(strokes.length, Math.floor(round / 8))
    const along = (round % 8) / 8
    const [x, y, w, h, color] = pick(strokes, Math.min(done, strokes.length - 1))
    const isDone = done === strokes.length

    return {
      dx: 12,
      arms: [isDone ? 2 : Math.max(0, Math.min(10, 6 - y * 0.6)), -2],
      gaze: [-2, isDone ? -1 : y * 0.12],
      eyes: isDone ? 'happy' : undefined,
      front: [
        at(-10, 7, 1.6, 12, WOOD),
        at(3, 7, 1.6, 12, WOOD),
        at(-4, -18, 1.6, 4, WOOD),
        at(-13, -14, 20, 20, WHITE),
        at(-14, 6, 22, 1.6, WOOD),
        ...strokes.slice(0, done).map(([sx, sy, sw, sh, paint]) => at(sx, sy, sw, sh, paint)),
        ...(isDone ? [] : [
          at(x, y, w * along, h, color),
          at(x + w * along, y + h / 2 - 0.8, 2, 1.8, color),
          at(x + w * along + 2, y + h / 2 - 0.5, 1.4, 1.2, GREY),
          at(x + w * along + 3.4, y + h / 2 - 0.4, 5, 1, WOOD),
        ]),
        // The palette.
        at(32, 11, 9, 4.5, '#d4a373'),
        ...[RED, BLUE, GOLD, GREEN].map((dab, i) => at(33 + (i % 2) * 4, 11.8 + Math.floor(i / 2) * 1.9, 1.8, 1.3, dab)),
      ],
    }
  },

  /** Documents: the press runs, and page after page comes out. */
  publishing: (tick, at) => {
    const round = tick % 24
    const pages = Math.floor(tick / 24) % 5
    const out = Math.min(12, round * 0.8)
    const isStamp = round >= 18
    const shake = beat(tick, 1) * 0.4

    return {
      dx: 11,
      arms: [isStamp ? 0 : 3 + beat(tick, 4) * 2, 0],
      gaze: [-2, 0.5],
      front: [
        at(-10, -14 + round * 0.3, 14, 9, SNOW),
        at(-13, 1, 1.4, 18, EDGE),
        at(5.6, 1, 1.4, 18, EDGE),
        at(-14, -7 + shake, 22, 9, STEEL),
        at(-14, -7 + shake, 22, 0.8, EDGE),
        at(-12, -4.5 + shake, 8, 3.5, '#0d1117'),
        ...[0, 1, 2].map(i => at(-11 + i * 2.2, -3.6 + shake, 1.4, 1.6, (tick + i) % 3 === 0 ? GREEN : ASH)),
        at(4, -4 + shake, 2, 2, isStamp ? GREEN : RED),
        at(-11, 1 + shake, 16, 1.4, BLACK),
        at(-10, 2, 14, out, WHITE),
        ...[0, 1, 2, 3].flatMap(i => (out > 2 + i * 2.4 ? [at(-8.5, 1 + out - i * 2.4 - 1, i === 0 ? 7 : 11 - (i % 2) * 3, 0.8, i === 0 ? BLUE : GREY)] : [])),
        ...Array.from({ length: pages + 1 }, (_, i) => at(-11 + (i % 2), 18 - i * 0.9, 15, 0.8, i % 2 === 0 ? SNOW : WHITE)),
        at(-13, 19, 20, 1, WOOD),
      ],
    }
  },

  /** Blockchain: a new block comes down, and the chain takes it. */
  minting: (tick, at) => {
    const round = tick % 40
    const fall = Math.min(1, round / 14)
    const isLinked = round >= 16
    const slide = Math.max(0, round - 32) * 1.5
    // Each loop the three colors move on one place: bottom, middle, top.
    const loop = Math.floor(tick / 40)
    const [bottom, middle, top] = [pick(PAIRS, loop), pick(PAIRS, loop + 1), pick(PAIRS, loop + 2)] as const
    const block = (x: number, y: number, color: string, dark: string) => [
      at(x, y, 9, 9, color), at(x, y, 9, 1, WHITE), at(x + 8, y + 1, 1, 8, dark), at(x, y + 8, 9, 1, dark),
      at(x + 2.6, y + 3, 3.8, 0.9, WHITE), at(x + 2.6, y + 5, 3.8, 0.9, WHITE),
    ]
    const link = (y: number, color: string) => [
      at(-4.6, y, 1.2, 3, color), at(-1.6, y, 1.2, 3, color), at(-4.6, y, 4, 0.8, color), at(-4.6, y + 2.2, 4, 0.8, color),
    ]

    return {
      dx: 9,
      arms: [isLinked && round < 24 ? 8 : 3, isLinked && round < 24 ? 8 : 0],
      gaze: [-2, fall < 1 ? -2 + fall * 2 : 0],
      eyes: isLinked ? 'happy' : undefined,
      front: [
        ...block(-7, 10 + slide, ...bottom),
        ...link(8 + slide, GOLD),
        ...block(-7, -2 + slide, ...middle),
        ...(isLinked ? link(-4 + slide, beat(tick, 2) === 0 && round < 24 ? WHITE : GOLD) : []),
        ...block(-7, -24 + fall * 10 + slide, ...top),
        ...(isLinked && round < 22 ? burst(at, -2.5, -4, round - 15, GOLD) : []),
      ],
    }
  },

  // The upkeep of any project.

  /** Linting and formatting: it sweeps the box with a broom. */
  tidying: (tick, at) => {
    const swing = pick([0, 1.5, 3, 4, 3, 1.5], beat(tick, 2, 6))

    return {
      dx: -4,
      arms: [0, 1],
      gaze: [1.5, 1.5],
      front: [
        ...broom(at, 25 + swing),
        ...[0, 1, 2].map(i => at(35 + ((tick * 0.7 + i * 3) % 8), 18 - ((tick + i * 4) % 8) * 0.7, 1.4, 1.4, i === 1 ? EDGE : GREY)),
      ],
    }
  },

  /** Removing files: it crumples a sheet and throws the ball into the bin. */
  deleting: (tick, at) => {
    const round = tick % 28
    const part = (round - 11) / 8
    const isThrown = part >= 0
    const isIn = part > 1
    const size = Math.max(4, 9 - round * 0.6)
    const shake = isIn && round < 23 ? beat(tick, 1) : 0

    return {
      dx: 9,
      arms: isThrown ? [7, 0] : [1 + beat(tick, 1) * 1.5, -1],
      gaze: [-1.5, isThrown ? 0 : 1],
      eyes: isIn ? 'happy' : undefined,
      front: [
        ...(isIn
          ? []
          : isThrown
            ? [at(8 - part * 18, 3 + part * 4 - Math.sin(part * Math.PI) * 13, 4, 4, WHITE), at(9 - part * 18, 4.5 + part * 4 - Math.sin(part * Math.PI) * 13,
              1.5, 1, GREY)]
            : [at(12 - size, 10 - size / 2, size, size, WHITE), ...(size > 6 ? [at(13 - size, 9, size - 2, 0.8, GREY), at(13 - size, 11, size - 3, 0.8,
              GREY)] : [at(12.5 - size, 9.5, 2, 0.8, GREY)])]),
        at(-13 + shake, 9, 12, 11, STEEL),
        ...[-10.6, -7.6, -4.6].map(x => at(x + shake, 11.5, 1, 7, EDGE)),
        at(-14 + shake, 7.6, 14, 1.8, GREY),
      ],
    }
  },

  /** A merge conflict: two ropes pull it both ways, until it ties them together. */
  untangling: (tick, at) => {
    const round = tick % 60
    const isTied = round >= 40
    const pull = isTied ? 0 : Math.sin(round / 2.4) * 4
    const y = isTied ? 11 : 9.4

    return {
      dx: pull,
      arms: isTied ? [-2, -2] : [1, 1],
      legs: isTied ? [0, 0] : pull > 0 ? [2, 0] : [0, 2],
      gaze: isTied ? [0, 1.5] : [pull > 0 ? 1.5 : -1.5, 0],
      eyes: isTied ? 'happy' : beat(tick, 8) === 1 ? 'cross' : 'wide',
      front: isTied
        ? [...rope(at, -14, 14, y, RED), ...rope(at, 18, 24, y, BLUE), ...bow(at, 16, y)]
        : [...rope(at, -14, 15 + pull, y, RED), ...rope(at, 31 + pull, 11 - pull, y, BLUE), at(29 + pull, -1 + (tick % 6), 1.6, 2.2, '#79c0ff')],
    }
  },

  /** The chat is compacted: it squashes a tall pile of papers into one small box. */
  packing: (tick, at) => {
    const round = tick % 48
    const press = Math.max(0, Math.min(1, (round - 12) / 12))
    const isBoxed = round >= 28
    const thick = 2.4 - press * 1.7
    const top = 20 - 9 * thick

    return {
      dx: 9,
      arms: isBoxed ? [5 + beat(tick, 3) * 2, 7 - beat(tick, 3) * 2] : [10 - top, 0],
      gaze: [-1.5, isBoxed ? 1.5 : press * 1.5],
      eyes: isBoxed ? 'happy' : press > 0 && press < 1 ? 'cross' : undefined,
      front: isBoxed
        ? [
          at(-10, 11, 16, 9, WOOD), at(-11, 9.4, 18, 2.6, '#d4a373'), at(-3.4, 9.4, 2.8, 10.6, GOLD),
          ...(round < 34 ? burst(at, -2, 12, round - 27, GOLD) : []),
        ]
        : [
          ...Array.from({ length: 9 }, (_, i) => at(-12 + pick([0, 1.5, -0.5, 1, 0.5], i) * (1 - press), 20 - (i + 1) * thick, 18, thick - 0.3,
            i % 2 === 0 ? WHITE : '#c9d1d9')),
          ...(press < 0.5 ? [1, 3, 5, 7].map(i => at(-9, 20 - i * thick - thick / 2, 9, 0.6, GREY)) : []),
          at(-13, top - 1.8, 24, 1.8, WOOD),
        ],
    }
  },

  /** A pull request is merged: two paths join, and it plants a flag where they meet. */
  merged: (tick, at) => {
    const isPlanted = tick >= 13
    const drop = Math.max(0, 16 - tick) * 5
    const flutter = beat(tick, 3)

    return {
      dx: 10,
      arms: isPlanted ? [5, 5 + beat(tick, 2) * 3] : [1, 1],
      gaze: [-1.5, isPlanted ? -1 : 1.5],
      eyes: tick >= 16 ? 'happy' : undefined,
      front: [
        ...Array.from({ length: Math.min(11, tick) }, (_, i) => {
          const x = -14 + i * 2

          return [at(x, 17.4, 2, 1.6, BLUE), at(x, 7 + Math.max(0, Math.min(10.4, (x + 6) * 1.04)), 2, 2.4, '#a371f7')]
        }).flat(),
        ...(tick > 3 ? [at(-11, 5.8, 4, 4, '#a371f7'), at(-10, 6.8, 2, 2, WHITE), at(-11, 16, 4, 4, BLUE), at(-10, 17, 2, 2, WHITE)] : []),
        ...(isPlanted
          ? [
            at(6.4, 14.6, 5.4, 5.4, GREEN),
            at(8.5, -13 - drop, 1.4, 28, WOOD),
            at(4.5, -13 - drop, 4, 7, '#a371f7'), at(0.5, -13 - drop + flutter * 0.6, 4, 7, '#a371f7'), at(-3.5, -13 - drop + (1 - flutter) * 0.6, 4, 7,
              '#a371f7'),
            ...[[-1.6, 0], [-0.3, 1.3], [1, 0], [2.3, -1.3], [3.6, -2.6]].map(([x = 0, y = 0]) => at(x, -9.6 - drop + y, 1.4, 1.4, WHITE)),
          ]
          : []),
        ...(tick >= 17 && tick < 23 ? burst(at, 9, 15, tick - 16, GOLD) : []),
      ],
    }
  },

  /** A step was refused: hands up, and a step back from the sign. */
  refused: (tick, at) => {
    const back = Math.min(9, tick * 1.5)

    return {
      dx: back,
      arms: [9, 9],
      legs: back < 9 ? (beat(tick, 1) === 1 ? [2, 0] : [0, 2]) : [0, 0],
      gaze: [-1.5, 0],
      eyes: tick < 14 ? 'wide' : undefined,
      front: [
        // Both arms straight up.
        at(back + 0.5, -6, 4, 6), at(back + 27.5, -6, 4, 6),
        at(-7.8, 6, 1.6, 14, GREY),
        at(-10.5, -6, 7, 13, RED), at(-13.5, -3, 13, 7, RED), at(-12, -4.5, 10, 10, RED),
        at(-11.5, -0.8, 9, 2.6, WHITE),
        ...(back >= 9 ? [at(36, 1 + (tick % 8) * 0.8, 1.6, 2.4, '#79c0ff')] : []),
      ],
    }
  },

  /** Turn over with the work done in good order: it holds up a green flag with a check on it. */
  finished: (tick, at) => ({
    arms: [0, 6],
    eyes: 'happy',
    front: [
      ...flag(tick, at, GREEN),
      at(34.5, -12.5, 1.5, 1.5, '#0f5323'), at(36, -11.4, 1.5, 1.5, '#0f5323'), at(37.5, -13.2, 1.5, 1.8, '#0f5323'),
    ],
  }),

  /** Turn over in trouble, or stuck on the same failure: it holds up a red flag with a "!" on it. */
  stuck: (tick, at) => ({
    arms: [0, 6],
    eyes: 'wide',
    front: [
      ...flag(tick, at, RED),
      at(36.4, -14.7, 1.4, 2.8, WHITE), at(36.4, -11.2, 1.4, 1.2, WHITE),
    ],
  }),

  /** A usage limit nearly spent: it holds up a sign, its eyes wide at first. The sign itself is drawn by the sprite. */
  limit: tick => ({ arms: [0, 8], eyes: tick < 12 ? 'wide' : undefined }),
}
