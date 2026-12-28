import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import { makeColors } from './make-colors.js'
import { isOff } from '../switch/state'
import { systemDark } from './system'
import { DEFAULT, THEMES, choiceOf, inForce } from '../themes'
import type { Choice } from '../themes'
import { GROUND } from '../themes/theme'

// GitHub Light on warm paper, since pure white glares, and GitHub Dark with a slightly darker ground. One solid color sits behind the whole window so the
// sidebar and the chat match.
export const { theme, problems } = makeColors({
  label: 'GitHub',
  // GitHub's own shades, the same as in the chat (`parts/skins/hooks/themes/github.ts`). Text in a role's color takes a
  // lighter stop than its buttons do.
  roles: {
    accent: { seed: '#1f6feb', stops: { 300: '#58a6ff', 450: '#1f6feb' } },
    danger: { seed: '#f85149', stops: { 250: '#ff7b72', 300: '#ff7b72', 400: '#f85149', 450: '#da3633' } },
    success: { seed: '#3fb950', stops: { 250: '#56d364', 400: '#3fb950', 450: '#238636' } },
    warning: { seed: '#d29922', stops: { 300: '#d29922' } },
    pro: { seed: '#a371f7', stops: { 250: '#d2a8ff', 300: '#bc8cff', 400: '#a371f7', 450: '#8957e5' } },
  },
  light: {
    roles: {
      // Stop 600 is what the app draws text with in light mode, and fillShade makes buttons use it too, so their text is light.
      // warning has no fillShade: it is left out because its fill stays yellow with dark text.
      accent: { seed: '#085ec3', stops: { 600: '#085ec3' }, fillShade: 600 },
      danger: { seed: '#bf1f2a', stops: { 600: '#bf1f2a' }, fillShade: 600 },
      success: { seed: '#187231', stops: { 600: '#187231' }, fillShade: 600 },
      warning: { seed: '#855900', stops: { 600: '#855900' } },
      pro: { seed: '#7343c8', stops: { 600: '#7343c8' }, fillShade: 600 },
    },
    gray: {
      anchors: {
        'surface-0': '#f4ecdd',
        'surface-1': '#f4ecdd',
        'surface-2': '#faf5ea',
        'surface-3': '#faf5ea',
        'text-primary': '#2d3138',
        'text-secondary': '#474d55',
        'text-muted': '#5b636b',
      },
    },
    git: {
      added: '#187231',
      removed: '#bf1f2a',
      modified: '#855900',
      merged: '#7343c8',
      closed: '#bf1f2a',
      conflicting: '#a54200',
      draft: '#57606a',
    },
  },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#0a0c10',
        'surface-1': '#0a0c10',
        'surface-2': '#13171d',
        'surface-3': '#191e25',
        'text-primary': '#e6edf3',
        'text-secondary': '#b7bfc8',
        'text-muted': '#8d96a0',
      },
    },
    git: {
      added: '#3fb950',
      removed: '#f85149',
      modified: '#d29922',
      merged: '#bc8cff',
      closed: '#ff7b72',
      conflicting: '#f0883e',
      draft: '#a2aab4',
    },
  },
})

export const LOOKS = ['auto', 'light', 'dark'] as const
export type Look = (typeof LOOKS)[number]

const lookAtom = atom({ plugin: 'hivemind', key: 'look' } as const, 'auto')
// What was painted. Whatever is drawn on the window reads it, so that nothing is light on dark or dark on light.
const windowMode = atom({ plugin: 'hivemind', key: 'windowMode' } as const, null)
const themeAtom = atom({ plugin: 'hivemind', key: 'theme' } as const, null)

const isLook = (value: unknown): value is Look => LOOKS.some(look => look === value)

// What the system said last. Dark until it says otherwise.
let isSystemDark = true
// What this load of the mod painted. A reload drops the mod's theme but keeps `$.state`, so the state alone cannot say
// whether the window is painted: this starts over with the mod.
let painted: string | undefined
// What is being painted right now: two checks may come at the same moment, and one paints for both.
let painting: string | undefined
// The theme choice read last: a save that cannot be read changes nothing.
let choice: Choice = choiceOf(undefined)

/** Clears the colors this load painted. Nothing is cleared when it painted nothing, so another mod's theme stays. */
export async function unpaint($: EngineInterface): Promise<void> {
  if (painted !== undefined) {
    try {
      await $.theme.clear()
    } catch (error) {
      $.ui.log(`colors: ${error instanceof Error ? error.message : String(error)}`, { to: 'debug' })
    }
  }

  painted = undefined

  if ((await read($, windowMode)) !== null) {
    await update($, windowMode, () => null)
  }

  if ((await read($, themeAtom)) !== null) {
    await update($, themeAtom, () => null)
  }

  $.ui.status(undefined)
}

/** Says once how to get the first look back, to a person who had it and never chose one. Saving the default is what remembers it. */
async function tellWayBack($: EngineInterface): Promise<void> {
  const saved = await $.store.keys()

  // Saved only while nothing is, so one chat alone says it, and a choice made in another chat meanwhile stays.
  // With nothing saved at all the person is new here, and has seen no other look.
  if (!saved.includes('theme') && (await $.store.set('theme', DEFAULT, { ifVersion: 0 })).isSet && saved.length > 0) {
    $.ui.toast('New look. For the old one: /hivemind theme classic', { timeoutMs: 12_000 })
  }
}

async function dress($: EngineInterface, look: Look): Promise<void> {
  // Off: no colors at all, and the window is left as the app has it.
  if (await isOff($)) {
    return unpaint($)
  }

  const mode = look === 'auto' ? (isSystemDark ? 'dark' : 'light') : look
  choice = await $.store.get('theme').then(choiceOf, () => choice)
  const name = inForce(choice)
  const paint = `${name ?? 'classic'} ${mode}`

  if ((await read($, lookAtom)) !== look) {
    await update($, lookAtom, () => look)
  }

  // Asked every few seconds: a window is left alone only when this load painted it this way and the state says so too.
  // Both have to agree: a reload starts `painted` over, and /clear starts the state over.
  if (painted === paint && (await read($, windowMode)) === mode && (await read($, themeAtom)) === name) {
    return
  }

  if (painting === paint) {
    return
  }

  painting = paint
  let isPainted = false

  // Whatever goes wrong with the colors stays here: the other parts start all the same.
  try {
    // The same colors in every theme, so that the chat and the sidebar stay plain: a theme adds the style of a few rows.
    const plain = { colors: theme, backdrop: { color: GROUND[mode] }, overrideColorScheme: mode }
    // A style the app refuses is left out: the colors stand without it.
    const set = await (name === null ? $.theme.set(plain) : $.theme.set({ ...plain, style: THEMES[name](mode).style }).catch(() => $.theme.set(plain)))
    // One that no window draws yet still stands for the window that comes.
    const refusal = set.isDrawn || set.requestId !== undefined ? undefined : set.reason
    isPainted = refusal === undefined
    $.ui.status(refusal)

    if (name !== null && set.isDrawn) {
      await tellWayBack($).catch((error: unknown) => {
        $.ui.log(`theme: ${error instanceof Error ? error.message : String(error)}`, { to: 'debug' })
      })
    }
  } catch (error) {
    $.ui.log(`colors: ${error instanceof Error ? error.message : String(error)}`, { to: 'debug' })
  }

  painting = undefined
  painted = isPainted ? paint : undefined
  await update($, windowMode, () => (isPainted ? mode : null))

  if ((await read($, themeAtom)) !== (isPainted ? name : null)) {
    await update($, themeAtom, () => (isPainted ? name : null))
  }

  // It was switched off while the colors were being set: they go again.
  if (await isOff($)) {
    await unpaint($)
  }
}

// The choice is kept across sessions, and read again each time so that a session left open follows it too.
async function savedLook($: EngineInterface): Promise<Look> {
  const saved = await $.store.get('look').catch(() => undefined)

  return isLook(saved) ? saved : 'auto'
}

/** `dark` is what the system just answered; undefined where it cannot be asked. */
export async function followSystem($: EngineInterface, dark: boolean | undefined): Promise<void> {
  isSystemDark = dark ?? true
  await dress($, await savedLook($))
}

// A system that does not answer at start is asked again after a second and after five: a later answer repaints the window.
const ASK_AGAIN_MS = [1000, 5000]

/** Asks the system again after a while, once it has not answered at start. Stops at the first answer. */
function askAgain($: EngineInterface): void {
  let isAnswered = false

  for (const ms of ASK_AGAIN_MS) {
    $.clock.after(ms, () => {
      if (isAnswered) {
        return
      }

      void systemDark($)
        .then(async dark => {
          if (dark !== undefined && !isAnswered) {
            isAnswered = true
            await followSystem($, dark)
          }
        })
        .catch((error: unknown) => {
          $.ui.log(`look: ${error instanceof Error ? error.message : String(error)}`, { to: 'debug' })
        })
    })
  }
}

/** Paints the saved look again, whatever stands on the window now. */
export async function repaint($: EngineInterface): Promise<void> {
  painted = undefined
  await dress($, await savedLook($))
}

/** Paints again only if what is saved is not what stands there: another chat may have changed it. */
export async function followSaved($: EngineInterface): Promise<void> {
  await dress($, await savedLook($))
}

/** The person's own theme, or Classic. Rejects when it cannot be saved. */
export async function chooseTheme($: EngineInterface, name: Choice): Promise<void> {
  await $.store.set('theme', name)
  await repaint($)
  // The menu shows the choice too: Auto and Dragon may be the same colors.
  $.ui.invalidate('ui.render')
}

/** What is chosen, as last read. */
export const chosenTheme = (): Choice => choice

/** The person's own choice, from the dashboard. */
export async function chooseLook($: EngineInterface, look: Look): Promise<void> {
  await $.store.set('look', look)
  // A press paints whatever stands there, so the buttons also bring the colors back if something else replaced them.
  painted = undefined
  await dress($, look)
}

export const register: Register = on => {
  on('session.start', { cwd: /$/ }, async ($, e, next) => {
    // A start is also what follows a reload, so the window is painted again whatever the state says.
    painted = undefined
    const dark = await systemDark($)
    await followSystem($, dark).catch((error: unknown) => {
      $.ui.log(`look: ${error instanceof Error ? error.message : String(error)}`, { to: 'debug' })
    })

    if (dark === undefined) {
      askAgain($)
    }

    return next(e)
  })
}
