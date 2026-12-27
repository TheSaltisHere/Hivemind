import type { CustomSkin, Prefs } from '../../../types'
import { DEFAULT_PREFS, TABLE_MODES, TOGGLES, tablesOr } from './command'
import type { ToggleWord } from './command'
import { buildCustom, resolveSkin, SLOT_HELP, skinNames } from './custom'
import { SKINS } from './themes'

// Every setting "settings" takes, by the word the /skin command uses for it.
const SETTING_WORDS = [...Object.keys(TOGGLES), 'tables', 'icons']
const BOOLEAN_SETTINGS = Object.fromEntries(Object.keys(TOGGLES).map(word => [word, { type: 'boolean' }]))

// What a setting takes: tables a boolean or a mode, icons a set, every switch a boolean.
const takes = (name: string, value: unknown): boolean =>
  name === 'tables'
    ? typeof value === 'boolean' || TABLE_MODES.some(mode => mode === value)
    : name === 'icons'
      ? value === 'unicode' || value === 'ascii'
      : typeof value === 'boolean'

const takesText = (name: string): string =>
  name === 'tables'
    ? '"tables" takes "on", "text" or "off"'
    : name === 'icons'
      ? '"icons" takes "unicode" or "ascii"'
      : `"${name}" takes true or false`

// The tool the person's own agent calls to design a skin with them.
export const DESIGN_TOOL = {
  name: 'design',
  description: [
    'Design, change and apply chat skins for Hivemind, which restyles this Claude Code transcript:',
    'tool rows on a timeline rail, tables, the spinner, the turn footer. Changes show at once.',
    'Call {"action":"show"} first: it returns the current skin, every slot with what it paints, and the names in use.',
    '"save" makes or updates a skin: name (lowercase, hyphens), base (a built-in skin it starts from),',
    'palette ({slot: "#rrggbb"}, only the slots to change), spinner (gerunds, like "Brewing"),',
    'done (past tense, like "Brewed"), apply (default true).',
    '"apply" switches to a skin by name, "delete" removes a made one,',
    `"settings" switches ${Object.keys(TOGGLES).join(', ')} (booleans), tables ("on", "text" or "off") and icons ("unicode" or "ascii").`,
    'Good skins keep fg and muted readable on a dark background, and surface and zebra one small step off it.',
  ].join(' '),
  inputSchema: {
    type: 'object',
    properties: {
      action: { type: 'string', enum: ['show', 'save', 'apply', 'delete', 'settings'] },
      name: { type: 'string' },
      label: { type: 'string' },
      base: { type: 'string', enum: SKINS.map(skin => skin.name) },
      palette: { type: 'object', additionalProperties: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$' } },
      spinner: { type: 'array', items: { type: 'string' }, maxItems: 12 },
      done: { type: 'array', items: { type: 'string' }, maxItems: 12 },
      apply: { type: 'boolean' },
      settings: {
        type: 'object',
        properties: {
          ...BOOLEAN_SETTINGS,
          tables: { enum: [true, false, 'on', 'text', 'off'] },
          icons: { type: 'string', enum: ['unicode', 'ascii'] },
        },
      },
    },
    required: ['action'],
  },
} as const

export type DesignState = { prefs: Prefs; custom: Record<string, CustomSkin> }

export type DesignOutcome = { text: string; state: DesignState; isError: boolean }

type Input = Record<string, unknown>

const fail = (state: DesignState, text: string): DesignOutcome => ({ text, state, isError: true })

const ok = (state: DesignState, text: string): DesignOutcome => ({ text, state, isError: false })

function show(state: DesignState): DesignOutcome {
  const skin = resolveSkin(state.prefs.skin, state.custom)

  return ok(
    state,
    JSON.stringify({
      current: state.prefs.skin,
      palette: skin?.palette ?? null,
      spinner: skin?.spinner ?? [],
      done: skin?.done ?? [],
      builtIn: SKINS.map(one => one.name),
      made: Object.keys(state.custom),
      slots: SLOT_HELP,
      settings: state.prefs,
    }),
  )
}

function save(input: Input, state: DesignState): DesignOutcome {
  const name = typeof input.name === 'string' ? input.name.trim().toLowerCase() : ''
  const skin = buildCustom(input, state.custom[name])

  if (typeof skin === 'string') {
    return fail(state, skin)
  }

  const custom = { ...state.custom, [skin.name]: skin }
  const prefs = input.apply === false ? state.prefs : { ...state.prefs, skin: skin.name }

  return ok({ prefs, custom }, `saved ${skin.name}${input.apply === false ? '' : ' and applied it'}`)
}

function settings(input: Input, state: DesignState): DesignOutcome {
  const asked = input.settings ?? {}

  if (typeof asked !== 'object' || Array.isArray(asked)) {
    return fail(state, 'settings must be an object, like {"rail": false}')
  }

  const values = asked as Input
  // A name the tool does not know must not pass as done.
  const unknown = Object.keys(values).find(name => !SETTING_WORDS.includes(name))

  if (unknown !== undefined) {
    return fail(state, `unknown setting "${unknown}"; the settings are ${SETTING_WORDS.join(', ')}`)
  }

  // A value the setting does not take is refused too, not passed over.
  const wrong = Object.keys(values).find(name => !takes(name, values[name]))

  if (wrong !== undefined) {
    return fail(state, takesText(wrong))
  }

  // Every value is checked above, so a missing one keeps the setting and a given one is the one to take.
  const icons = (values.icons ?? state.prefs.icons) as Prefs['icons']
  const flags = Object.fromEntries(
    (Object.keys(TOGGLES) as ToggleWord[]).map(word => [TOGGLES[word], (values[word] ?? state.prefs[TOGGLES[word]]) as boolean]),
  )
  const prefs: Prefs = {
    ...state.prefs,
    ...flags,
    tables: tablesOr(values.tables, state.prefs.tables),
    icons,
  }

  return ok({ ...state, prefs }, `settings: ${JSON.stringify(prefs)}`)
}

export function runDesign(raw: unknown, state: DesignState): DesignOutcome {
  const input = (typeof raw === 'object' && raw !== null ? raw : {}) as Input
  const name = typeof input.name === 'string' ? input.name.trim().toLowerCase() : ''

  switch (input.action) {
    case 'show':
      return show(state)
    case 'save':
      return save(input, state)
    case 'apply':
      return skinNames(state.custom).includes(name)
        ? ok({ ...state, prefs: { ...state.prefs, skin: name } }, `applied ${name}`)
        : fail(state, `no skin named "${name}"; show lists them`)
    case 'delete': {
      if (state.custom[name] === undefined) {
        return fail(state, `"${name}" is not a made skin; built-in skins cannot be deleted`)
      }

      const custom = Object.fromEntries(Object.entries(state.custom).filter(([key]) => key !== name))
      const prefs = state.prefs.skin === name ? { ...state.prefs, skin: DEFAULT_PREFS.skin } : state.prefs

      return ok({ prefs, custom }, `deleted ${name}`)
    }
    case 'settings':
      return settings(input, state)
    default:
      return fail(state, 'action must be show, save, apply, delete or settings')
  }
}
