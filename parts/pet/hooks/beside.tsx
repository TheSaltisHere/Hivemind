// What the pet has set down beside it, in a drawing of its own so that the pet's stays small enough.
import type { ClientSurface } from 'claude-code'

import type { Brought, Spot, ThemeName } from '../../../types'
import { drawn } from './errand'
import { FRAME_MS, STAGE_H, STAGE_ROWS } from './moves'
import { PIXEL_W, clip, placeOf } from './pixels'
import { THINGS } from './things'

const SINKS = 7 // pixels a frame: gone behind the message box in a third of a second

/** `up` is how far a thing is above the floor; below it, the message box hides it. */
type Leaving = Spot & { up: number }
type Shown = { id: number | undefined; things: Spot[]; leaving: Leaving[] }
type Props = { theme: ThemeName; columns: number; brought: Brought | null }

let latest: Props | undefined

/** One frame on. What the pet no longer lists leaves; so does what it dropped. The same object comes back when nothing moves. */
export function next(last: Shown, brought: Brought | null, isStill: boolean): Shown {
  const isNews = brought !== null && brought.id !== last.id
  if (!isNews && last.leaving.length === 0) return last

  const things = isNews ? brought.things : last.things
  const gone = last.things.filter(({ thing }) => !things.some(spot => spot.thing === thing)).map(spot => ({ ...spot, up: 0 }))
  const leaving = [...last.leaving, ...gone, ...(isNews && brought.drop !== undefined ? [brought.drop] : [])]
    .map(spot => ({ ...spot, up: spot.up - SINKS }))
    .filter(({ up, h }) => !isStill && up > -h)

  return { id: isNews ? brought.id : last.id, things, leaving }
}

export default function Beside(props: Props, surface: ClientSurface<Shown>) {
  latest = props
  // What was brought before this drawing began is not here any more.
  const state = surface.state ?? { id: props.brought?.id, things: [], leaving: [] }

  if (surface.state === undefined) {
    surface.setState(state)
    surface.every(FRAME_MS, () => {
      const last = surface.state ?? state
      const now = next(last, latest?.brought ?? null, surface.isMotionReduced)
      if (now !== last) surface.setState(now)
    })
  }

  const { Box } = surface.elements
  const columns = surface.columns > 0 ? surface.columns : props.columns
  const width = columns / PIXEL_W
  const things = THINGS[props.theme]
  const pixels = things === undefined ? [] : [...state.leaving, ...state.things.map(spot => ({ ...spot, up: 0 }))]
    .flatMap(spot => drawn(things, spot, spot.right, spot.up, width, STAGE_H))
    .flatMap(pixel => clip(pixel, width, STAGE_H))

  return (
    <Box width={columns} height={STAGE_ROWS}>
      {pixels.map(pixel => (
        <Box
          position="absolute"
          {...placeOf(pixel)}
          backgroundColor={pixel.color}
        />
      ))}
    </Box>
  )
}
