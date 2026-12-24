import type { EngineInterface } from 'claude-code'

/**
 * Changes one saved value and answers what it became. Sessions share what is saved, so it is written only if no other
 * session changed it in between; else it is read again. Throws when that keeps happening or nothing can be saved.
 */
export async function changeSaved<T>($: EngineInterface, key: string, from: (stored: unknown) => T, edit: (value: T) => T): Promise<T> {
  for (let tries = 0; tries < 3; tries += 1) {
    const held = await $.store.get(key, { isVersioned: true })
    const next = edit(from(held.value))
    const { isSet } = await $.store.set(key, next, { ifVersion: held.version })

    if (isSet) {
      return next
    }
  }

  throw new Error(`could not save ${key}`)
}
