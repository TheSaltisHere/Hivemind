// What a theme puts beside the pet: one still drawing behind it, in a drawing of its own so that the pet's stays small enough.
import type { Beneath, ClientSurface } from 'claude-code'

import type { ThemeName } from '../../../types'
import { put } from './figure'
import { STAGE_H, STAGE_ROWS } from './moves'
import { PIXEL_H, PIXEL_W, placeOf } from './pixels'
import { BESIDES } from './outfits'

const FROM_HOME = 72 // pixels from the stage's right end: behind the first seats of the little ones
const BACK_AFTER = 10 // seconds of rest with nothing in the way, so that it does not come and go with every short reply

/** `clear` is for how many seconds nothing has been there. */
type Shown = { clear: number }

/** Whether something this wide and high, standing at the left column, would lie over the text of the chat. That text always comes first. */
export const isOnText = (beneath: readonly Beneath[], left: number, wide: number, high: number) => beneath.some(({ kind, x, y, columns, rows }) =>
  kind === 'conversation' && y + rows > STAGE_ROWS - high && x + columns > left - 1 && x < left + wide + 1)

type Props = { theme: ThemeName; columns: number; isAside: boolean }
let latest: Props | undefined

/** `isAside` while there is work: then the pet is what counts, and its helpers sit there. */
export default function Beside(props: Props, surface: ClientSurface<Shown>) {
  latest = props
  const { theme, columns } = props
  const { inks, part, w: wide, h: high } = BESIDES[theme]
  const width = surface.columns > 0 ? surface.columns : columns
  const left = width / PIXEL_W - FROM_HOME - wide / 2
  const isInTheWay = () => latest?.isAside === true || left < 0 || isOnText(surface.beneath ?? [], left * PIXEL_W, (wide / 2) * PIXEL_W, (high / 2) * PIXEL_H)

  if (surface.state === undefined) {
    surface.setState({ clear: BACK_AFTER })
    surface.every(1000, () => {
      const was = surface.state?.clear ?? 0
      const clear = isInTheWay() ? 0 : Math.min(BACK_AFTER, was + 1)
      if (clear !== was) surface.setState({ clear })
    })
  }

  const { Box } = surface.elements
  const isShown = !isInTheWay() && (surface.state?.clear ?? BACK_AFTER) >= BACK_AFTER

  return (
    <Box width={width} height={STAGE_ROWS}>
      {(isShown ? put(inks, part, left, STAGE_H) : []).map(pixel => (
        <Box
          position="absolute"
          {...placeOf(pixel)}
          backgroundColor={pixel.color}
        />
      ))}
    </Box>
  )
}
