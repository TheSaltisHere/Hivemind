// Puts the pet together from its scene, face and costume, as plain rectangles on a small pixel grid.
import { EXTRAS } from '../../progress/score'
import { BEHIND, COSTUMES } from './costumes'
import { extras } from './extras'
import { ELBOW, figure, outlined, snap } from './figure'
import type { Outfit } from './outfits/outfit'
import { signPixels } from './sign'
import { BLUSH, CLAY, DARK, FLOOR, GRID_H, GRID_W, LEFT, LIGHT, SHADE, WHITE, beat, clip, maker } from './pixels'
import type { At, Body, Eyes, Pixel, Pose } from './pixels'
import { POSES } from './poses'
import { little } from './props'

/** `body` and `dress` put another posture and costume in place of the pose's own, for when the pet is on the move. */
// `steps` is the little ones' own ticks, which go on when the pet's own stand still.
// `level` is what the pet has earned, and `sign` the two lines of the limit sign it holds up in the limit pose.
type Look = {
  pose: Pose; tick: number; helpers: number; gaze: number; body?: Body | undefined; dress?: Pose | undefined; steps?: number | undefined
  level?: number | undefined; sign?: [string, string] | undefined
  outfit?: Outfit | undefined // what a theme dresses it in, in place of the costumes of its scenes unless it is plain
}

// The poses the earned things are worn in: the ones with no costume of their own.
const WEARS: ReadonlySet<Pose> = new Set<Pose>([
  'idle', 'thinking', 'planning', 'searching', 'reading', 'delegating', 'wave', 'finished', 'stuck', 'limit', 'commit',
])

// The level the crown comes at, from the same table the earned things are read from.
const CROWN_LEVEL = EXTRAS.find(extra => extra.name === 'crown')?.level ?? Infinity

/** What to draw at a tick, counted from when the pose began. */
export function sprite({ pose, tick, helpers, gaze, body: posture, dress = pose, steps, level, sign, outfit }: Look): Pixel[] {
  const own = POSES[pose](tick, maker(LEFT, FLOOR))
  // With a book it walks as it reads; any other posture replaces the scene's.
  const body = posture === undefined ? own : dress === 'reading' ? { ...own, ...posture } : posture
  const { arms = [0, 0], legs = [0, 0], turn = 0, behind = [], hat = [], front = [] } = body
  const [dx, lift, sink] = [body.dx ?? 0, body.lift ?? 0, body.sink ?? 0].map(value => (outfit === undefined ? value : snap(value))) as [number, number, number]
  const at = maker(LEFT + dx, FLOOR - lift + sink)
  const isBlinking = tick % 36 >= 34
  const eyes = body.eyes ?? (isBlinking ? 'shut' : 'open')
  const [gazeX, gazeY] = body.gaze ?? [gaze, 0]
  const isWorn = level !== undefined && WEARS.has(dress)
  const isCrowned = isWorn && (level ?? 0) >= CROWN_LEVEL

  if (outfit !== undefined) {
    const isHolding = dress === 'thinking' && (outfit.isBreath !== true || tick % 32 >= 16)
    // Where a scene moves the pet over to its right, it all moves back, so that a wing or a brim is not cut off at the end of the stage.
    const aside = Math.max(0, dx - 12 + ELBOW)
    const worn = level !== undefined && isWorn ? extras(at, level, outfit.crown) : []
    const isPlain = outfit.isPlain === true
    const dressed = [
      ...(isPlain ? outlined(BEHIND[dress]?.(at, tick, arms) ?? []) : []),
      ...figure(outfit, LEFT + dx + 4, FLOOR - lift + sink, body, eyes, [gazeX, gazeY], isHolding),
      ...(isPlain ? outlined(fine(COSTUMES[dress]?.(at, tick, arms) ?? [])) : []),
      ...outlined(worn),
    ]

    return [
      ...outlined(behind),
      ...(body.isAway === true ? [] : dressed.map(pixel => turned(pixel, turn, LEFT + dx + 16, FLOOR - lift + 10))),
      // An arm that a scene holds up is shaded as the pet is.
      ...outlined((isPlain ? [...hat, ...front] : front).flatMap(pixel => (pixel.color === CLAY ? fine([pixel]) : [pixel]))),
      ...(pose === 'limit' && sign !== undefined ? signPixels(at, sign) : []),
      ...friends(helpers, steps ?? tick, at, 17, outfit),
    ].map(pixel => ({ ...pixel, x: pixel.x - aside })).filter(pixel => pixel.y + pixel.h > 0)
  }

  const plain = [
    ...(BEHIND[dress]?.(at, tick, arms) ?? []),
    ...[6, 10].map(x => at(x, 15, 2, 5 - legs[0] - sink, SHADE)),
    ...[20, 24].map(x => at(x, 15, 2, 5 - legs[1] - sink, SHADE)),
    at(0, 8 - arms[0], 5, 4),
    at(27, 8 - arms[1], 5, 4),
    at(4, 0, 24, 16),
    at(4, 0, 24, 1, LIGHT),
    at(4, 14.5, 24, 1.5, SHADE),
    at(6, 9.5, 3, 1.5, BLUSH),
    at(23, 9.5, 3, 1.5, BLUSH),
    ...face(eyes, gazeX, gazeY, at),
    ...fine(COSTUMES[dress]?.(at, tick, arms) ?? []),
    ...(level !== undefined && isWorn ? extras(at, level) : []),
  ]

  return [
    ...behind,
    ...(body.isAway === true ? [] : plain.map(pixel => turned(pixel, turn, LEFT + dx + 16, FLOOR - lift + 10))),
    ...hat,
    ...front,
    ...(pose === 'limit' && sign !== undefined ? signPixels(at, sign) : []),
    ...friends(helpers, steps ?? tick, at, COSTUMES[dress] === undefined && !isCrowned ? 9 : 17),
  ].flatMap(pixel => clip(pixel, GRID_W, GRID_H))
}

/** A rectangle after so many quarter turns about a point. */
function turned(pixel: Pixel, turns: number, cx: number, cy: number): Pixel {
  const { x, y, w, h, color } = pixel

  return turns % 4 === 0 ? pixel : turned({ x: cx + (y - cy), y: cy - (x + w - cx), w: h, h: w, color }, (turns % 4) - 1, cx, cy)
}

/** A color made lighter or darker. */
const toned = (color: string, by: number) =>
  `#${[1, 3, 5].map(i => Math.max(0, Math.min(255, Math.round(Number.parseInt(color.slice(i, i + 2), 16) * by + (by > 1 ? 12 : 0)))).toString(16).padStart(2, '0')).join('')}`

/** Half-size shading on cloth: light along the top and left, shadow along the right and the hem. */
const fine = (cloth: Pixel[]): Pixel[] =>
  cloth.flatMap(pixel => {
    const { x, y, w, h, color } = pixel

    return w < 4 || h < 1.8
      ? [pixel]
      : [
        pixel, { x, y, w, h: 0.5, color: toned(color, 1.2) },
        { x: x + w - 0.5, y, w: 0.5, h, color: toned(color, 0.72) },
        { x, y: y + h - 0.5, w, h: 0.5, color: toned(color, 0.72) },
      ]
  })

function face(eyes: Eyes, x: number, y: number, at: At): Pixel[] {
  return [8, 22].flatMap(left => {
    switch (eyes) {
      case 'shut':
        return [at(left - 1, 6.5, 4, 1, DARK)]
      case 'happy':
        return [at(left, 4.5, 2, 1, DARK), at(left - 1, 5.5, 1, 1.5, DARK), at(left + 2, 5.5, 1, 1.5, DARK)]
      case 'wide':
        return [at(left - 1, 3, 4, 6, WHITE), at(left + 0.2, 4.5, 1.6, 3, DARK)]
      case 'cross': {
        const isLeft = left === 8

        return [at(left, 5, 2, 3, DARK), at(left - 1.5, isLeft ? 2.5 : 3.8, 2.5, 1.3, DARK), at(left + 1, isLeft ? 3.8 : 2.5, 2.5, 1.3, DARK)]
      }
      case 'swirl':
        return [
          at(left - 1.5, 3, 5, 1, DARK), at(left + 2.5, 3, 1, 5, DARK), at(left - 0.5, 7, 4, 1, DARK),
          at(left - 0.5, 5, 1, 3, DARK), at(left - 0.5, 5, 2, 1, DARK),
        ]
      case 'swirlBack':
        return [
          at(left - 1.5, 7, 5, 1, DARK), at(left - 1.5, 3, 1, 5, DARK), at(left - 1.5, 3, 4, 1, DARK),
          at(left + 1.5, 3, 1, 3, DARK), at(left + 0.5, 5, 2, 1, DARK),
        ]
      case 'open':
        return [at(left + x, 4 + y, 2, 4, DARK), at(left + x, 4 + y, 0.8, 1, WHITE)]
    }
  })
}

/** Little ones for the helper agents at work: one at the pet's side, one on its head. */
function friends(count: number, tick: number, at: At, above: number, outfit?: Outfit): Pixel[] {
  const spots = [
    maker(0, GRID_H - 9 - beat(tick, 3)),
    (x: number, y: number, w: number, h: number, color = CLAY) => at(11 + x, y - above + beat(tick + 2, 3), w, h, color),
  ]

  return spots.slice(0, count).flatMap(spot => little(spot, outfit))
}
