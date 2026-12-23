// What the pet wears for the work. The pet is the same underneath; nothing here is drawn when it just stands there.
import { ASH, BLACK, BLUE, COAL, EDGE, GOLD, GREEN, GREY, PURPLE, RED, SNOW, STEEL, WHITE, beat, pick } from './pixels'
import type { At, Pixel, Pose } from './pixels'

type Dress = (at: At, tick: number, arms: [number, number]) => Pixel[]

/** A garment: the pet's lower half and both sleeves, lit at the top, darker at the hem. */
const garment = (at: At, [left, right]: [number, number], color: string, light: string, dark: string, top = 11.5): Pixel[] => [
  at(2, 8 - left, 3, 4, color),
  at(2, 8 - left, 3, 0.6, light),
  at(2, 11.3 - left, 3, 0.7, dark),
  at(27, 11.3 - right, 3, 0.7, dark),
  at(27, 8 - right, 3, 4, color),
  at(27, 8 - right, 3, 0.6, light),
  at(4, top, 24, 16 - top, color),
  at(4, top, 24, 0.6, light),
  at(4, 15.2, 24, 0.8, dark),
  // Folds, and a stitched hem.
  ...[7.5, 20].map(x => at(x, 13.6, 0.5, 1.6, dark)),
  ...[5, 9, 13, 17, 21, 25].map(x => at(x, 14.6, 1.5, 0.3, light)),
]

/** Dark glasses, stepped as pixels are, with a glint that wanders over them. */
const shades = (at: At, tick: number, color = BLACK): Pixel[] => [
  at(4, 3.5, 24, 1.3, color),
  ...[6, 19.5].flatMap(x =>
    [at(x, 3.5, 6.5, 3.5, color), at(x + 0.8, 7, 5, 1, color), at(x + 1 + ((tick / 4) % 3), 4.6, 1, 1, WHITE), at(x + 2 + ((tick / 4) % 3), 5.6, 1, 1, ASH)]
  ),
]

export const BEHIND: Partial<Record<Pose, Dress>> = {
  magic: (at, tick) => cape(at, tick, '#6e40c9', '#3c1e70'),
  love: (at, tick) => {
    const flap = beat(tick, 2) * 1.5

    return [-1, 1].flatMap(side => [0, 1, 2].map(i => at(side < 0 ? -6 + i * 1.5 : 28, 1 - flap + i * 2.6, 10 - i * 1.5, 2.8, i === 1 ? SNOW : WHITE)))
  },
}

function cape(at: At, tick: number, color: string, dark: string): Pixel[] {
  const sway = beat(tick, 2) * 1.5

  return [
    at(2, 1, 28, 14, color), at(0 - sway, 12, 32 + sway * 2, 5.5, color),
    at(-1 - sway, 16.5, 34 + sway * 2, 1.5, dark), at(9, 12, 1, 6, dark), at(22, 12, 1, 6, dark),
  ]
}

export const COSTUMES: Partial<Record<Pose, Dress>> = {
  /** The captain. */
  deploying: (at, _tick, arms) => [
    ...garment(at, arms, '#1b2a4a', '#3b5488', '#0d1629'),
    ...[13, 18].flatMap(x => [at(x, 12.4, 1, 1, GOLD), at(x, 14, 1, 1, GOLD)]),
    ...[2, 27].map((x, i) => at(x, 10.4 - (arms[i] ?? 0), 3, 0.6, GOLD)),
    at(5, -5.4, 22, 4, WHITE),
    at(7, -6.6, 18, 1.6, WHITE),
    at(6, -2, 20, 2, '#1b2a4a'),
    at(6, -1.3, 20, 0.5, GOLD),
    at(4, 0, 24, 1.2, BLACK),
    at(14.5, -5, 3, 3, GOLD),
    at(15.5, -4.6, 1, 2.2, '#1b2a4a'),
  ],

  /** The coder: black hoodie, black beanie with a bobble, edged with light so that it shows on a black window. */
  typing: (at, _tick, arms) => [
    ...garment(at, arms, COAL, ASH, BLACK),
    // The bobble.
    at(13.5, -10, 5, 3.6, GREY),
    at(12.7, -9.2, 6.6, 2, GREY),
    at(14, -9.6, 1.6, 1, WHITE),
    // The crown, in rounded steps.
    at(8, -7, 16, 1.2, EDGE),
    at(6, -5.8, 20, 1.2, EDGE),
    at(5, -4.6, 22, 4, EDGE),
    at(8.6, -6.4, 14.8, 1.2, COAL),
    at(6.6, -5.2, 18.8, 1.2, COAL),
    at(5.6, -4.2, 20.8, 3.6, COAL),
    ...[9, 12.4, 15.8, 19.2, 22.6].map(x => at(x, -5.4, 0.6, 4.8, BLACK)),
    // The folded edge.
    at(3, -1.2, 26, 3.2, EDGE),
    ...[4.6, 7, 9.4, 11.8, 14.2, 16.6, 19, 21.4, 23.8, 26.2].map(x => at(x, -0.7, 0.8, 2.2, ASH)),
  ],

  /** Out on a wave: dark glasses and a flowered shirt. */
  browsing: (at, tick, arms) => [
    ...garment(at, arms, '#db61a2', '#ff9bce', '#9e3670'),
    ...[[6, 12.4], [12, 13.4], [18, 12.3], [24, 13.3]].flatMap(([x = 0, y = 0]) =>
      [at(x, y + 0.7, 2.4, 0.8, GOLD), at(x + 0.8, y, 0.8, 2.2, GOLD), at(x + 0.8, y + 0.7, 0.8, 0.8, WHITE)]
    ),
    ...shades(at, tick),
  ],

  /** The lab: white coat, pens in the pocket. */
  testing: (at, _tick, arms) => [
    ...garment(at, arms, WHITE, '#ffffff', '#aab4c0', 10.5),
    at(12, 10.5, 1.4, 4, SNOW),
    at(18.6, 10.5, 1.4, 4, SNOW),
    at(22.5, 12.4, 3.6, 2.4, SNOW),
    at(23, 11, 0.8, 2, RED),
    at(24.6, 11, 0.8, 2, BLUE),
  ],

  /** The builder: a bright vest under the hard hat. */
  building: (at, _tick, arms) => [
    ...garment(at, arms, '#f0883e', '#ffb77c', '#bd561d', 11),
    at(8, 11, 1.8, 4.6, '#d8ff6b'),
    at(22.2, 11, 1.8, 4.6, '#d8ff6b'),
    at(4, 13, 24, 1.3, '#d8ff6b'),
    at(15.6, 11, 0.8, 5, '#bd561d'),
  ],

  /** The champion: cape and medal. */

  /** Back from space: a white suit and a glass helmet. */
  rocket: (at, tick, arms) => [
    ...garment(at, arms, WHITE, '#ffffff', '#aab4c0', 11),
    at(11, 12.2, 10, 3, STEEL),
    ...[12, 14.6, 17.2].map((x, i) => at(x, 13, 1.6, 1.4, pick([RED, GREEN, BLUE], i + Math.floor(tick / 4)))),
    at(3, -2.6, 26, 1.4, SNOW),
    at(2, -1.2, 1.4, 11.6, SNOW),
    at(28.6, -1.2, 1.4, 11.6, SNOW),
    at(2.6, 10, 26.8, 1.6, GREY),
    at(5, 0, 1.4, 4, WHITE),
    at(6.8, 0, 3, 1.2, WHITE),
  ],

  /** The party: a striped cone and a blower. */
  cheering: (at, tick) => [
    at(8.5, -2, 15, 2.4, PURPLE),
    at(10, -4.2, 12, 2.3, GOLD),
    at(11.5, -6.4, 9, 2.3, PURPLE),
    at(13, -8.6, 6, 2.3, GOLD),
    at(14.5, -10.4, 3, 1.9, PURPLE),
    at(14, -12.6, 4, 2.4, WHITE),
    at(15.3, 9.4, 3 + beat(tick, 3) * 9, 1.6, RED),
    at(18.3 + beat(tick, 3) * 9, 8.8, 2.4, 2.8, GOLD),
  ],

  /** Something is burning: the fire brigade is here. */
  worried: (at, _tick, arms) => [
    ...garment(at, arms, '#a8281f', '#d8453a', '#6b120c'),
    at(4, 13.3, 24, 1.1, '#d8ff6b'),
    at(2, -0.8, 28, 2, '#b62324'),
    at(6, -5, 20, 4.4, RED),
    at(9, -6.8, 14, 2, RED),
    at(15, -7.6, 2, 7, '#ff8a80'),
    at(12.8, -4.8, 6.4, 4, GOLD),
    at(14.8, -4, 2.4, 2.4, '#b62324'),
  ],

  /** Behind the bar: a green apron. */
  coffee: at => [
    at(9, 10.8, 14, 5.2, '#1a7f45'),
    at(9, 10.8, 14, 0.6, '#3fb970'),
    at(6, 9.6, 3.4, 1.4, '#1a7f45'),
    at(22.6, 9.6, 3.4, 1.4, '#1a7f45'),
    at(5, -2, 22, 2.4, '#1a7f45'),
    at(8, -4, 16, 2.1, '#1a7f45'),
    at(8, -4, 16, 0.6, '#3fb970'),
    at(13.8, -3.4, 4.4, 2.8, WHITE),
    at(15, -2.6, 2, 1.2, '#6f4e37'),
  ],

  /** The rock star: a mohawk, dark glasses, studs. */
  guitar: (at, tick, arms) => [
    ...garment(at, arms, BLACK, ASH, '#05070a'),
    ...[6, 10, 21, 25].map(x => at(x, 12.8, 1, 1, SNOW)),
    ...[0, 1, 2, 3, 4].map(i =>
      at(
        8.5 + i * 3, -5 - pick([0, 2, 3.4, 2, 0], i) - (beat(tick, 2) === i % 2 ? 0.8 : 0), 3,
        6.5 + pick([0, 2, 3.4, 2, 0], i), i % 2 === 0 ? '#ff4fa3' : '#ff8ac4',
      )
    ),
    ...shades(at, tick),
  ],

  /** White tie. */
  magic: (at, _tick, arms) => [
    ...garment(at, arms, BLACK, ASH, '#05070a'),
    at(12, 11.5, 8, 4.5, WHITE),
    at(12, 10.8, 3.4, 2.6, RED),
    at(16.6, 10.8, 3.4, 2.6, RED),
    at(15, 11.3, 2, 1.6, '#b62324'),
  ],

  /** Saturday night: big hair, star glasses, gold. */
  dance: (at, tick) => [
    at(3, -5, 26, 6, '#5b3417'),
    at(1, -3, 4, 9, '#5b3417'),
    at(27, -3, 4, 9, '#5b3417'),
    at(6, -8, 20, 3.4, '#5b3417'),
    at(9, -9.6, 14, 2, '#5b3417'),
    ...[[6, -5], [12, -8], [19, -7], [24, -4], [15, -4], [9, -2.4], [21, -2]].map(([x = 0, y = 0]) => at(x, y, 1.6, 1.2, '#7d4a24')),
    ...[7, 20.5].flatMap(x =>
      [at(x + 1.6, 2.4, 1.6, 6.6, '#ff4fa3'), at(x - 0.6, 4, 6, 2, '#ff4fa3'), at(x + 0.4, 6, 4, 2, '#ff4fa3'), at(x + 1.2, 4.4, 1, 1, WHITE)]
    ),
    at(12, 5, 8, 0.8, '#ff4fa3'),
    ...[8, 11, 14, 17, 20, 23].map((x, i) =>
      at(x, 12 + (i === 2 || i === 3 ? 1.4 : i === 1 || i === 4 ? 0.8 : 0), 1.8, 1.4, (tick + i) % 4 === 0 ? WHITE : GOLD)
    ),
  ],

  /** Cupid. */
  love: (at, tick) => [
    at(8, -5 - beat(tick, 4) * 0.6, 16, 1.3, GOLD), at(6.6, -4.2 - beat(tick, 4) * 0.6, 1.6, 1.4, GOLD),
    at(23.8, -4.2 - beat(tick, 4) * 0.6, 1.6, 1.4, GOLD), at(8, -3.2 - beat(tick, 4) * 0.6, 16, 0.9, '#bb8009'),
  ],

  /** Rabbit ears, which follow half a beat behind. */
  hop: (at, tick) => {
    const flop = beat(tick, 2)

    return [
      ...[8, 20].flatMap(x => [at(x, -9 + flop * 2, 4, 10 - flop * 2, WHITE), at(x + 1.2, -7.6 + flop * 2, 1.6, 7 - flop * 2, '#ff9bce')]),
      at(14.6, 8, 2.8, 1.6, '#ff9bce'),
      at(13.4, 10.4, 2.4, 2.2, WHITE),
      at(16.2, 10.4, 2.4, 2.2, WHITE),
    ]
  },

  /** The ninja, all but its eyes. */
  backflip: (at, tick, arms) => [
    ...garment(at, arms, BLACK, COAL, '#05070a', 9.4),
    at(4, 0, 24, 2.8, BLACK),
    at(4, 1, 24, 1.6, RED),
    at(12.6, 0.8, 6.8, 2, SNOW),
    at(15, 1.3, 2, 1, STEEL),
    at(28, 0.6 + beat(tick, 1), 5, 1.1, RED),
    at(28, 2.2 - beat(tick, 1) * 0.6, 6, 1.1, RED),
    at(4, 14, 24, 1.2, RED),
  ],

  /** Number ten. */
  football: (at, _tick, arms) => [
    ...garment(at, arms, '#1f6feb', '#79b8ff', '#0b3d91', 10.8),
    ...[6, 24].map(x => at(x, 11.4, 2, 4, WHITE)),
    at(12.6, 11.8, 1.4, 3.2, WHITE),
    at(15.4, 11.8, 4, 3.2, WHITE),
    at(16.8, 12.7, 1.2, 1.4, '#1f6feb'),
    at(2, 9.4 - arms[0], 3, 1.2, GOLD),
    at(4, 1.2, 24, 1.4, WHITE),
    ...[6, 20].map(x => at(x, 17, 6, 1.4, WHITE)),
  ],

  /** The night owl, tufts and all. */
  nightowl: (at, tick, arms) => [
    ...garment(at, arms, '#6b4a2f', '#94694a', '#3f2918'),
    at(3, -2.4, 26, 5, '#6b4a2f'),
    at(3, 2, 2.6, 10, '#6b4a2f'),
    at(26.4, 2, 2.6, 10, '#6b4a2f'),
    at(2.4, -6 + (tick % 24 < 2 ? 1 : 0), 5, 4, '#6b4a2f'),
    at(24.6, -6 + (tick % 24 < 2 ? 1 : 0), 5, 4, '#6b4a2f'),
    at(3.6, -4.8, 2.4, 2.6, '#94694a'),
    at(26, -4.8, 2.4, 2.6, '#94694a'),
    ...[7, 19.5].flatMap(x => [at(x, -1.6, 5.4, 3, WHITE), at(x + 1.8, -1.2, 1.8, 2, BLACK)]),
    at(14.6, -0.6, 2.8, 2.4, GOLD),
    ...[7, 11, 15, 19, 23].map((x, i) => at(x, 12.6 + (i % 2), 2, 0.8, '#94694a')),
  ],
  // A guard's cap.
  securing: at => [
    at(7, -5, 18, 2.4, '#1f3a5f'), at(5, -3, 22, 3.6, '#1f3a5f'), at(1, 0, 14, 1.4, BLACK), at(14.5, -4, 3, 2.6, GOLD),
  ],
  // A headset.
  playing: at => [at(3, -1.8, 26, 1.8, COAL), at(1.6, 1, 3, 7, COAL), at(27.4, 1, 3, 7, COAL), at(1.6, 2.5, 1, 4, GREEN), at(29.4, 2.5, 1, 4, GREEN)],
  // Goggles, pushed up.
  wiring: at => [
    at(4, -1, 24, 1.4, COAL), at(6.5, -3, 8.5, 4, ASH), at(17, -3, 8.5, 4, ASH), at(7.5, -2.2, 6.5, 2.4, GOLD), at(18, -2.2, 6.5, 2.4, GOLD),
  ],
  // A cap, worn backwards.
  launching: at => [at(5, -4, 22, 4.6, '#1f6feb'), at(8, -5, 16, 1.4, '#1f6feb'), at(25, -0.6, 9, 1.5, '#0d419d'), at(15, -5.8, 2, 1, WHITE)],
  // A beret.
  designing: at => [at(3, -3, 25, 3.6, PURPLE), at(6, -5, 18, 2.4, PURPLE), at(14, -6.6, 1.6, 1.8, PURPLE)],
  // An editor's eyeshade.
  publishing: at => [at(4, -1.4, 24, 1.6, COAL), at(1, 0, 20, 1.8, '#2ea043')],
  // A miner's helmet, with its lamp.
  minting: (at, tick) => [
    at(8, -5.4, 16, 1.8, GOLD), at(5, -4, 22, 4.4, GOLD), at(3, 0, 26, 1.3, '#bb8009'), at(7, -4, 5, 3.6, beat(tick, 6) === 0 ? WHITE : '#fff3bf'),
  ],
  // A kerchief, for the dust.
  tidying: at => [
    at(6, -3.4, 20, 1.6, BLUE), at(4, -2, 24, 3.4, BLUE), at(4, 0.8, 24, 0.7, '#0d419d'),
    ...[7, 12, 17, 22].map((x, i) => at(x, -2.4 + (i % 2) * 1.4, 1.2, 1.2, WHITE)),
    at(28, -0.6, 3, 1.6, BLUE), at(29, 1, 2, 2.4, '#0d419d'),
  ],
}
