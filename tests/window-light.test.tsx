import github from '../parts/skins/hooks/themes/github'
import { theme } from '../parts/window/register'
import { expect, test } from 'claude-code/testing'

const light = (hex: string) => {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map(i => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255

    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })

  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a: string, b: string) => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05)

const inputs = (theme as unknown as { inputs: { light: Record<string, string>; dark: Record<string, string> } }).inputs
const ROLES = ['accent', 'danger', 'success', 'pro'] as const

test('in light, the role colors are the chat\'s own shades', () => {
  const pale = github.light as NonNullable<typeof github.light>

  expect([
    inputs.light['role-accent-600'],
    inputs.light['role-danger-600'],
    inputs.light['role-success-600'],
    inputs.light['role-warning-600'],
    inputs.light['role-pro-600'],
  ]).toEqual([pale.read, pale.err, pale.ok, pale.warn, pale.search])
})

test('in light, buttons are filled with the chat\'s deep color and carry lighter text that reads on it', () => {
  for (const role of ROLES) {
    const fill = inputs.light[`role-${role}-fill`] ?? ''
    const on = inputs.light[`role-${role}-on`] ?? ''

    expect(fill).toBe(inputs.light[`role-${role}-600`])
    expect([role, on, light(on) > light(fill)]).toEqual([role, on, true])

    for (const key of ['fill', 'fill-hover']) {
      const color = inputs.light[`role-${role}-${key}`] ?? ''

      expect([role, key, contrast(on, color) >= 4.5]).toEqual([role, key, true])
    }
  }
})

test('in dark, the button fills and their text are unchanged', () => {
  expect({
    accent: inputs.dark['role-accent-fill'],
    danger: inputs.dark['role-danger-fill'],
    success: inputs.dark['role-success-fill'],
    pro: inputs.dark['role-pro-fill'],
  }).toEqual({ accent: '#1f6feb', danger: '#da3633', success: '#238636', pro: '#8957e5' })

  for (const role of ROLES) {
    expect(inputs.dark[`role-${role}-on`]).toBe('#f9fdff')
  }
})
