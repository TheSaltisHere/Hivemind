import type { EngineInterface } from 'claude-code'

import { gnomeDark, macDark, windowsDark } from '../skins/hooks/light'

// Where each system keeps its appearance, and how to read the answer.
const PROBES = [
  { argv: ['defaults', 'read', '-g', 'AppleInterfaceStyle'], dark: macDark },
  {
    argv: ['reg', 'query', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize', '/v', 'AppsUseLightTheme'],
    dark: windowsDark,
  },
  { argv: ['gsettings', 'get', 'org.gnome.desktop.interface', 'color-scheme'], dark: gnomeDark },
] as const

// The probe that answered last, so the timer asks one system rather than all three.
let answering: (typeof PROBES)[number] | undefined
// The last answer there was. A slow or missing probe then does not flip the window to dark.
let lastDark: boolean | undefined

// The system's appearance. Undefined only when no probe has answered yet.
export async function systemDark($: EngineInterface): Promise<boolean | undefined> {
  const asked = answering === undefined ? PROBES : [answering, ...PROBES.filter(probe => probe !== answering)]

  for (const probe of asked) {
    try {
      const dark = probe.dark(await $.process.run([...probe.argv], { timeoutMs: 2000 }))

      if (dark !== undefined) {
        answering = probe
        lastDark = dark
        return dark
      }
    } catch {
      // The other systems' tools are missing here; that is expected, not a failure.
    }
  }

  answering = undefined
  return lastDark
}
