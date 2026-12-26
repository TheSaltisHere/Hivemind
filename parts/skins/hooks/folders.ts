import type { Prefs } from '../../../types'
import { parsePrefs } from './command'

// Folders that keep their own look, by the session's directory. A folder not named
// here follows the default prefs.
export type Folders = Record<string, Prefs>

// What the store holds, unchecked: every reader checks it, so an edit must not drop what this chat does not know yet.
export type Stored = Record<string, unknown>
export const storedOf = (raw: unknown): Stored => (typeof raw === 'object' && raw !== null ? (raw as Stored) : {})

export function parseFolders(raw: unknown, names: readonly string[]): Folders {
  return Object.fromEntries(Object.entries(storedOf(raw)).map(([folder, prefs]) => [folder, parsePrefs(prefs, names)]))
}

export const prefsFor = (folder: string, folders: Folders, fallback: Prefs): Prefs =>
  (Object.hasOwn(folders, folder) ? folders[folder] : undefined) ?? fallback

export const withoutFolder = (folders: Stored, folder: string): Stored =>
  Object.fromEntries(Object.entries(folders).filter(([name]) => name !== folder))
