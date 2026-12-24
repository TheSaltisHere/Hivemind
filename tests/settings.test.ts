import { expect, test } from 'claude-code/testing'
import { parseConfig } from '../parts/flightdeck/hooks/core'

// Only two settings are read. A value saved under a removed setting is ignored.
test('the config has only panels and openOnStart', () => {
  expect(Object.keys(parseConfig({})).sort()).toEqual(['openOnStart', 'panels'])
})

test('a removed setting saved with an old value changes nothing', () => {
  const old = { palette: 'pastel', maxCards: 1, gateLabel: 'X', statusLine: true, layout: 'mini' }
  expect(parseConfig(old)).toEqual(parseConfig({}))
})

test('the boxes come in this order by default: numbers, live work, history', () => {
  expect(parseConfig({}).panels.join(',')).toBe('main,fuel,spend,agents,loops,architect,receipt,pulse,gate,level,log')
})
