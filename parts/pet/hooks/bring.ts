// Which things the pet brings while it rests, where they go, and when they have to leave.
import type { Beneath } from 'claude-code'

import type { Spot, ThemeName } from '../../../types'
import { HEAD, HOP, standFor } from './errand'
import { ELBOW } from './figure'
import { PET_W, STAGE_ROWS } from './moves'
import { OUTFITS } from './outfits'
import type { Things } from './outfits/outfit'
import { PIXEL_H, PIXEL_W } from './pixels'

const FROM_HOME = 72 // pixels from the stage's right end: clear of what the pet does in its corner
const GAP = 8
const MOST = 3

/** What it has brought in this rest: all it chose, farthest first, what it still has to fetch, and what is down. */
export type Show = {
  theme?: ThemeName | undefined
  chosen: Spot[]
  todo: Spot[]
  down: Spot[]
  last: number[] // what it brought in the rest before
  calm: number // ticks since text pushed one of them away
}

export const NOTHING: Show = { chosen: [], todo: [], down: [], last: [], calm: 0 }

type Room = { beneath: readonly Beneath[]; width: number }

/** Whether something this wide and high, standing at the left column, would lie over the text of the chat. That text always comes first. */
export const isOnText = (beneath: readonly Beneath[], left: number, wide: number, high: number) => beneath.some(({ kind, x, y, columns, rows }) =>
  kind === 'conversation' && y + rows > STAGE_ROWS - high && x + columns > left - 1 && x < left + wide + 1)

const isFree = ({ beneath, width }: Room, from: number, to: number, high: number) =>
  from >= 0 && !isOnText(beneath, from * PIXEL_W, (to - from) * PIXEL_W, high * PIXEL_H)

/** Whether a thing may stand there. */
const canStand = (room: Room, { right, w, h }: Spot) => isFree(room, room.width - right - w, room.width - right, h)

/** Whether the pet may set it down there: it has the thing over its head first. */
const canBring = (room: Room, spot: Spot) => isFree(room, room.width - spot.right - spot.w, standFor(room.width, spot) + PET_W + ELBOW, spot.h + spot.head + HOP)

/** All of it leaves for work and with its theme; for text, only what the text reaches. The same object comes back when nothing changes. */
export function kept(show: Show, theme: ThemeName | undefined, isBusy: boolean, room: Room): Show {
  if (show.theme !== theme) {
    return { ...NOTHING, theme }
  }

  if (isBusy) {
    return show.chosen.length === 0 && show.calm === 0 ? show : { ...NOTHING, theme, last: show.chosen.length > 0 ? show.chosen.map(({ thing }) => thing) : show.last }
  }

  const down = show.down.filter(spot => canStand(room, spot))
  const todo = show.todo.filter(spot => canBring(room, spot))

  return down.length === show.down.length && todo.length === show.todo.length ? show : { ...show, down, todo, calm: 0 }
}

/** What to fetch now. With some of its things down it goes only for those nearer to its corner, so it never walks through its own. */
export function planned(show: Show, things: Things, room: Room): Show {
  if (show.down.length > 0) {
    const nearest = Math.min(...show.down.map(({ right }) => right))

    return { ...show, todo: show.chosen.filter(spot => spot.right < nearest && canBring(room, spot)) }
  }

  const chosen: Spot[] = []
  const pool = things.list
    .map(({ w, h }, thing) => ({ thing, w: w / 2, h: h / 2, at: Math.random() }))
    .filter(({ thing }) => !show.last.includes(thing))
    .sort((a, b) => a.at - b.at)

  const head = HEAD + (show.theme === undefined ? 0 : OUTFITS[show.theme]?.crown ?? 0)

  // From its corner to the left, as many as there is room for.
  let right = FROM_HOME
  for (const { thing, w, h } of pool) {
    const spot = { thing, right, w, h, head }

    if (chosen.length < MOST && canBring(room, spot)) {
      chosen.unshift(spot)
      right += w + GAP
    }
  }

  return { ...show, chosen, todo: chosen }
}
