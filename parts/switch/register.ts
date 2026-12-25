import type { EngineInterface, Register, Timer } from 'claude-code'

import { PANE, openPane, wasClosed } from '../flightdeck/hooks/register'
import { repaint, unpaint } from '../window/register'
import { OFF_NOTE, isOff, mirrorOf, setMirror } from './state'

const NO_PANEL = 'The side panel is turned off in Hivemind\'s settings.'
const USAGE = 'Commands: /hivemind (open the side panel), /hivemind close, /hivemind off, /hivemind on, /hivemind reset, /hivemind layout auto|compact|wide|mini'
// How often a chat that is already open looks at the saved switch, so that a change made in another chat reaches it.
const CHECK_MS = 5000
// The panes that go when Hivemind is off: the dashboard, and the chat style's settings and gallery.
const PANES = [PANE, 'skins-settings', 'skins-gallery']

// Whether the dashboard was up when Hivemind was turned off in this load: then turning it on brings it back, even with open on start off.
// Module state, as `painted` is in the window part: a reload starts it over.
let hadPanel = false

type Options = Parameters<Register>[1]

const message = (error: unknown): string => (error instanceof Error ? error.message : String(error))

/** Runs one step of a start or a check; a step that fails is logged, and the session goes on. */
async function attempt($: EngineInterface, step: () => unknown): Promise<void> {
  try {
    await step()
  } catch (error) {
    $.ui.log(message(error), { to: 'debug' })
  }
}

/** Whether the saved switch says off. A save that cannot be read is not off. */
async function savedOff($: EngineInterface): Promise<boolean> {
  try {
    return (await $.store.get('off')) === true
  } catch {
    return false
  }
}

/** Shows the switch in this chat: colors and panes go when it is off, and come back as they were when it is on. */
async function setOff($: EngineInterface, off: boolean, options: Options): Promise<void> {
  // Set first, so that the panes closing below are not counted as closed by the person.
  await setMirror($, off)

  if (off) {
    await unpaint($)

    try {
      hadPanel ||= (await $.ui.panes()).some(pane => pane.id === PANE)
    } catch {
      // A list of panes that cannot be read leaves what was known as it was.
    }

    for (const id of PANES) {
      await $.ui.close({ id }).catch(() => undefined)
    }

    return
  }

  if (options.look !== false) {
    await repaint($).catch(() => undefined)
  }

  // A dashboard the person closed stays closed, unless it was up when Hivemind was turned off.
  if (options.dashboard !== false && (hadPanel || (options.openOnStart !== false && !(await wasClosed($))))) {
    await openPane($).catch(() => undefined)
  }

  hadPanel = false
}

/** Saves the switch and shows it here. Returns why it could not be saved, or undefined when it was. */
async function change($: EngineInterface, off: boolean, options: Options): Promise<string | undefined> {
  try {
    // A save that fails rejects.
    await $.store.set('off', off)
  } catch (error) {
    return message(error)
  }

  await setOff($, off, options)

  return undefined
}

/** Follows the saved switch, since another chat may have changed it. A save that cannot be read changes nothing. */
async function sync($: EngineInterface, options: Options): Promise<void> {
  // Read before the saved value: a command saves first, so a command typed between the two reads is not undone here.
  const mirrored = await mirrorOf($)
  let saved: boolean

  try {
    saved = (await $.store.get('off')) === true
  } catch {
    return
  }

  if (saved === mirrored) {
    return
  }

  // A chat that has not read the switch yet takes "on", which is what it already shows.
  if (mirrored === null && !saved) {
    await setMirror($, false)

    return
  }

  await setOff($, saved, options)
}

export const register: Register = (on, options) => {
  // The check that runs every few seconds in this chat, if one is running.
  let watch: Timer | undefined

  // First of the parts, so that the saved switch is read before any of them draws or starts.
  on('session.start', { cwd: /^./ }, async ($, e, next) => {
    await attempt($, () =>
      $.command.register({
        name: 'hivemind',
        description: 'Hivemind: open the side panel, or turn all of it off and on',
        argumentHint: '[off|on|open|close|reset|layout auto|compact|wide|mini]',
      }),
    )
    await attempt($, () => sync($, options))
    await attempt($, () => {
      watch?.cancel()
      watch = $.clock.every(CHECK_MS, () => {
        void attempt($, () => sync($, options))
      })
    })

    return next(e)
  })

  on('command.run', { command: 'hivemind' }, async ($, e, next) => {
    // Words are matched in lower case; the other parts get the same words.
    const args = e.args.trim().toLowerCase()
    const verb = args.split(/\s+/)[0]

    if (verb === 'off' || verb === 'on') {
      const off = verb === 'off'
      const failure = await change($, off, options)

      if (failure !== undefined) {
        return { text: `Could not turn Hivemind ${verb}: ${failure}` }
      }

      return { text: off ? OFF_NOTE : 'Hivemind is on.' }
    }

    if (verb === '' || verb === 'open') {
      // The saved switch counts too: another chat may have typed off, and this one has not read it yet.
      const wasOff = (await isOff($)) || (await savedOff($))

      if (wasOff) {
        const failure = await change($, false, options)

        if (failure !== undefined) {
          return { text: `Could not turn Hivemind on: ${failure}` }
        }
      }

      if (options.dashboard !== false) {
        return next({ ...e, args })
      }

      return { text: wasOff ? 'Hivemind is on.' : NO_PANEL }
    }

    if (verb === 'close' || verb === 'reset' || verb === 'layout') {
      if (await isOff($)) {
        return { text: OFF_NOTE }
      }

      if (options.dashboard === false) {
        return { text: NO_PANEL }
      }

      return next({ ...e, args })
    }

    return { text: USAGE }
  })
}
