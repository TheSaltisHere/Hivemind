// The waiting marker: a ▶ that blinks on the surface's frame clock. Off, it is a space of the same width, so nothing moves.
import type { ClientModule } from 'claude-code'

type Props = { color: string }
type Ref = { on: boolean }
type State = { ref: Ref }

const PERIOD_MS = 700

const Blink: ClientModule<Props, State> = (props, surface) => {
  const { Text } = surface.elements
  const ref = surface.state?.ref ?? { on: true }
  if (surface.state === undefined) {
    surface.setState({ ref })
    // Reduced motion keeps it lit: a marker that never blinks still says the session waits.
    if (!surface.isMotionReduced) {
      surface.every(PERIOD_MS, () => {
        ref.on = !ref.on
        surface.setState({ ref })
      })
    }
  }
  return <Text color={props.color}>{ref.on ? '▶' : ' '}</Text>
}

export default Blink
