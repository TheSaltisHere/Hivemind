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

// The system's appearance, Undefined when no probe answers.
export async function systemDark($: EngineInterface): Promise<boolean | undefined> {
  for (const probe of answering === undefined ? PROBES : [answering, ...PROBES]) {
    try {
      const dark = probe.dark(await $.process.run([...probe.argv], { timeoutMs: 2000 }))

      if (dark !== undefined) {
        answering = probe
        return dark
      }
    } catch {
      // The other systems' tools are missing here; that is expected, not a failure.
    }
  }

  answering = undefined
  return undefined
}
