import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'

// The saved `off` in the store is the truth. This state value mirrors it, so that whatever is drawn redraws when it changes.
// null means not read yet: a new session, or after /clear, which empties the state.
const offAtom = atom({ plugin: 'hivemind', key: 'isOff' } as const, null as boolean | null)

/** Sets the mirror. The atom is written here, where it is defined, which is what the state library needs to list it. */
export async function setMirror($: EngineInterface, off: boolean): Promise<void> {
  await update($, offAtom, () => off)
}

/** The mirror as last set; null until it has been read. The atom is read here, where it is defined. */
export function mirrorOf($: EngineInterface): Promise<boolean | null> {
  return read($, offAtom)
}

export const OFF_NOTE = 'Hivemind is off. Type /hivemind to bring it back.'

/** What the saved switch says; undefined when the save cannot be read. */
export function savedOff($: EngineInterface): Promise<boolean | undefined> {
  return $.store.get('off').then(value => value === true, () => undefined)
}

/** Whether Hivemind is off here. Asks the saved value when the state has not been read yet; one that cannot be read is not off. */
export async function isOff($: EngineInterface): Promise<boolean> {
  return (await mirrorOf($)) ?? (await savedOff($)) ?? false
}
