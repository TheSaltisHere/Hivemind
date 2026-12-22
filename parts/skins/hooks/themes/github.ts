import type { Skin } from '../skin'

const skin: Skin = {
  name: 'github',
  label: 'GitHub',
  palette: {
    read: '#79c0ff',
    write: '#ffa657',
    run: '#d29922',
    search: '#d2a8ff',
    web: '#58a6ff',
    mcp: '#56d4dd',
    other: '#c9d1d9',
    user: '#58a6ff',
    fg: '#e6edf3',
    muted: '#8d96a0',
    surface: '#13171d',
    zebra: '#0f1216',
    ok: '#3fb950',
    err: '#f85149',
    warn: '#d29922',
  },
  light: {
    read: '#085ec3',
    write: '#a54200',
    run: '#855900',
    search: '#7343c8',
    web: '#0550ae',
    mcp: '#17696f',
    other: '#57606a',
    user: '#085ec3',
    fg: '#2d3138',
    muted: '#5b636b',
    surface: '#e9dfcc',
    zebra: '#eee5d4',
    ok: '#187231',
    err: '#bf1f2a',
    warn: '#855900',
  },
  spinner: ['Committing', 'Rebasing', 'Forking', 'Pushing', 'Cherry-picking', 'Stashing'],
  done: ['Merged', 'Pushed', 'Committed', 'Tagged'],
}

export default skin
