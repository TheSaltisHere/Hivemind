import { expect, test } from 'claude-code/testing'
import Rail from '../parts/flightdeck/hooks/rail'

// A surface whose system asks for reduced motion: the connector is drawn still, and no timer runs.
function surfaceWith(isMotionReduced: boolean) {
  let state: { ref: { phase: number; active: boolean } } | undefined
  const ticks: Array<() => void> = []
  const surface = {
    columns: 20,
    elements: {
      Box: (p: { children?: unknown }) => ({ box: [p.children].flat() }),
      Text: (p: { children?: unknown }) => ({ text: [p.children].flat().join('') }),
    },
    get state() {
      return state
    },
    setState: (s: { ref: { phase: number; active: boolean } }) => {
      state = s
    },
    every: (_ms: number, fn: () => void) => {
      ticks.push(fn)
    },
    isMotionReduced,
  }
  return { surface, ticks }
}

const props = { active: true, width: 20, color: '#lit', dim: '#dim', marks: [], isMerge: false, mono: false } as never

test('with reduced motion a live connector is drawn still, with no packets and no timer', () => {
  const { surface, ticks } = surfaceWith(true)
  const drawn = JSON.stringify(Rail(props, surface as never))

  expect(ticks.length).toBe(0)
  expect(drawn.includes('●')).toBe(false)
})

test('when the system stops asking for reduced motion, the drawn connector starts to move, on one timer', () => {
  const { surface, ticks } = surfaceWith(true)
  Rail(props, surface as never)
  surface.isMotionReduced = false
  Rail(props, surface as never)
  Rail(props, surface as never)

  expect(ticks.length).toBe(1)
})
