import { expect, test } from 'claude-code/testing'
import Blink from '../parts/flightdeck/hooks/blink'

// A surface that keeps the state and runs the blink's timer by hand.
function surfaceWith() {
  let state: { ref: { on: boolean } } | undefined
  const ticks: Array<() => void> = []
  const surface = {
    elements: { Text: (p: { color: string; children?: unknown }) => ({ color: p.color, text: [p.children].flat().join('') }) },
    get state() {
      return state
    },
    setState: (s: { ref: { on: boolean } }) => {
      state = s
    },
    every: (_ms: number, fn: () => void) => {
      ticks.push(fn)
    },
    isMotionReduced: false,
  }
  return { surface, tick: () => ticks.forEach(fn => fn()) }
}

test('the waiting marker is a ▶ in both phases, and the off phase takes the off color', () => {
  const { surface, tick } = surfaceWith()
  const props = { color: '#lit', off: '#dim' } as never
  const lit = Blink(props, surface as never) as unknown as { color: string; text: string }
  expect(lit).toEqual({ color: '#lit', text: '▶' } as never)

  tick()
  const dark = Blink(props, surface as never) as unknown as { color: string; text: string }
  expect(dark).toEqual({ color: '#dim', text: '▶' } as never)
})
