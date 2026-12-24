# Hivemind

**Makes Claude Code nicer to look at and easier to follow.**

- **See what Claude is doing.** A side panel shows what's running, what it costs and how full the chat's memory is.
- **Pick your look.** Light or dark, with 16 chat styles.
- **Meet the pet.** It acts out what Claude is doing, like jumping hurdles while your tests run. You can throw it, too.

Free, for the Claude desktop app. Tested on Mac.

![A recording of Hivemind in the Claude desktop app: Claude finds and fixes a failing test while the pet jumps hurdles and lifts a trophy next to the live dashboard, then the pet is thrown; after that, animated scenes: it hunts a bug, drives a deploy truck, skates, builds stairs, works in eight fields, gets four helpers, asks a question, holds up a green and a red flag, cleans up and solves a merge conflict, and runs in light mode](docs/demo-real.gif)

*First a real session, partly sped up, then a few animated extras.*

## What you get

- **The dashboard** is a panel beside the chat. It shows the agents that are running, how full the chat's memory is,
  cost and usage, what Claude was and wasn't allowed to do, and a log. It opens with every session; `/hivemind` opens it
  again. Its panels:
  - **Waiting for you:** a blinking line on top when Claude needs your answer.
  - **Fuel:** your usage limits, and about when the 5-hour one runs out at your pace.
  - **Level:** passed tests, commits, pushes and merges earn points, and the points make up levels.
  - **Pulse:** up to the last 30 minutes, red where something failed.
  - **Spent:** cost per day over the last 7 days, counted from the day you install it. On a monthly plan it is only an
    estimate.
- **The look** is GitHub's colors for the whole window: light, dark, or the same as your computer. Switch it with the
  buttons at the top of the dashboard.
- **The chat style** gives each step Claude takes, such as reading a file or running a command, its own icon and color,
  and makes code and tables easier to read. `/skin` changes the style, or ask Claude to make you one.
- **The pet** stands on the message box and acts out the work. It jumps hurdles for tests, chases bugs with a net,
  drives a truck for deploys, sweeps up when code is linted, and ties two ropes together in a merge conflict. There
  are 45 scenes, from training models to security scans and games. Click it for a trick, or pick it up and throw it.
  When Claude asks you a question, it stands on the question with a bubble until you answer. When a turn ends while
  you're in another window, it holds up a flag until you're back: green for finished (not while helpers are still
  working), red for trouble. The red one also goes up when the same kind of run, such as the tests, fails 3 times in
  a row. At 80% of the 5-hour or weekly limit it holds up a sign with the time until that limit resets, once per limit. It earns a
  scarf at level 2, a medal at level 4 and a crown at level 7.
- **The helpers:** each running agent gets a little one of its own, up to four, which acts out what that agent is doing.
  If they work on after Claude's own turn has ended, the pet directs them until the last one is done.

![Sixteen of the pet's scenes](docs/pet.svg)

![The pet with four helpers, each acting out what its agent does](docs/helpers.svg)

*Four agents at work, each with its helper: one builds, one searches, one reads and one tests.*

![A simplified drawing of the dashboard in Dark and in Light, with example data](docs/dashboard.svg)

*A simplified drawing of the dashboard, with example data.*

**The pet needs the Claude desktop app:** it appears in the app's Code tab, not in a terminal. Hivemind was made for
the desktop app on macOS and tested there with Claude Code 2.1.354. The other parts are not tested in a terminal. On
Windows and Linux the automated tests pass, but nobody has tried it in the app there.

## Install

Paste this in a terminal window (it needs the `claude` command), then restart the Claude desktop app:

```
claude plugin install hivemind --marketplace TheSaltisHere/Hivemind
```

The desktop app and the terminal share their plugins, so Hivemind is then on in every new local session on the Code tab.

Without a terminal: on the Code tab, click + next to the prompt box and open the plugin browser (Add plugins, or Plugins
and then Browse plugins). Add the marketplace `TheSaltisHere/Hivemind`, pick Hivemind and install it for your user account.

In a terminal session of Claude Code, this does the same:

```
/plugin install hivemind --marketplace TheSaltisHere/Hivemind
```

To turn it off, disable the plugin. Everything goes back to how it was. To remove it:

```
claude plugin uninstall hivemind@hivemind-mods
```

## Update

From a shell, update the marketplace and then the plugin, and restart Claude Code:

```
claude plugin marketplace update hivemind-mods
claude plugin update hivemind@hivemind-mods
```

## Try it

Type these to Claude in a session:

- "Run the tests." The pet puts on a lab coat while they run, and holds up a trophy when they pass.
- "Use three agents at once: one to read the docs, one to search for TODOs and one to run the tests." Each agent gets
  a helper, and the dashboard lists all three.
- "Make me a skin that feels like a sunset." Claude designs a chat style and switches to it.

## Commands

| Command | What it does |
| --- | --- |
| `/hivemind` | open the dashboard |
| `/hivemind close` | close the dashboard |
| `/hivemind reset` | clear what it has counted: agents, loops, log, gate, turn and receipt, and the layout choice |
| `/hivemind layout auto`, `compact`, `wide` or `mini` | set the dashboard's layout |
| `/skin` | open the chat style settings |
| `/skin <name>` | switch style; the built-in names are listed below the table |
| `/skin list` | every style and setting |
| `/skin help` | every command |
| `/skin off` and `/skin on` | turn the chat style off, or back on with the default style |
| `/skin gallery` | every element the style draws |
| `/skin calm` and `/skin calm off` | no motion in the chat and one line per tool row, or back to your settings |
| `/skin pin` | give this folder its own style; `/skin unpin` drops it, and `/skin share` makes this look the default |

The built-in styles are `noir`, `tokyo-night`, `dracula`, `nord`, `gruvbox`, `catppuccin`, `rose-pine`,
`everforest`, `one-dark`, `solarized`, `github`, `kanagawa`, `ayu`, `night-owl`, `mono` and `terminal`. `github` is
the default.

## Settings

These are the plugin's options. Change them in Claude Code's plugin settings.

| Setting | Default | What it does |
| --- | --- | --- |
| Pet | on | Show the pixel pet |
| Dashboard | on | Show the dashboard, its buttons and the `/hivemind` command |
| GitHub look | on | Color the window and style the chat like GitHub |
| Architect pattern | `advisor\|architect` | Regular expression (case-insensitive) for the agent types and server tools that count as the on-call architect, e.g. advisor\|architect\|reviewer |
| Architect label | `ARCHITECT` | Name shown for the architect role |
| Gate label | `GATE` | Name shown for the permission panel |
| Panels | `main,fuel,architect,gate,agents,loops,receipt,level,pulse,spend,log` | Comma-separated panels in display order: main, fuel, architect, gate, agents, loops, receipt, level, pulse, spend, log. Leave one out to hide it. |
| Motion | `while-active` | Animate the connectors while real work flows (`while-active`), or keep them still (`off`) |
| Architect moments | on | Show the inferred moment of each consult (before a plan, error repeats, before done) |
| Match agent descriptions | off | Also count an agent type as the architect when its description (not just its name) matches the pattern |
| Cards before swimlanes | `3` | Agent cards drawn side by side; more agents than this switch to swimlanes (1-6) |
| Pane width | `66` | Columns the pane asks for when docked beside a fullscreen transcript, 40 or more. Claude Code caps the dock at 45% of the terminal, and a width you dragged it to wins. |
| Layout | `auto` | `auto`: a summary of at most 8 rows when the pane sits inline above the prompt, two columns from 110 columns when docked, one column otherwise. Or `compact`, `wide` or `mini`. |
| Palette | `theme` | `theme` uses the chat's GitHub colors on the window this mod paints, and your Claude Code theme (light, dark, color-blind) in a terminal. `pastel` is fixed colors tuned for dark terminals. |
| Open on start | on | Open the pane when a session starts |
| Status line | off | Show context, agents, consults and denials in the status line |

Auto, Light and Dark are chosen with the buttons in the dashboard.

## What it reads and saves

- It asks the system whether it is in light or dark mode when a session starts, and every 5 seconds after that
  (`APPEARANCE_MS` in `parts/skins/hooks/register.tsx`). It uses macOS `defaults`, Windows `reg` and Linux
  `gsettings` (`parts/window/system.ts`).
- It reads the session's own events: prompts, tool calls and their results, permission decisions, turns, usage
  and agents, to draw the pet and the dashboard. It shows permission decisions and never changes them. The
  dashboard tries to mask things that look like keys or passwords before it shows them in its log (`redact` in
  `parts/flightdeck/hooks/core.ts`).
- It reads Claude Code's theme setting, the session's folder and a few environment variables about the
  terminal.
- The Copy buttons and `/skin copy` write to the clipboard.
- The usage bar (`/skin band`, off by default) has a button that runs `/compact` when you press it.
- If you also have a mod called `skin-code`, it is given a reply's text and asked whether it draws that reply.
- It saves only its settings on your computer through Claude Code's plugin storage: the look, the chat style,
  styles you made, styles pinned to folders (with the folder's path), your points, the cost per day (last 7 days)
  and which usage limit it already warned about.
- The mod makes no network requests of its own.
- In the desktop app, the chat style can also draw charts, and this is on by default. While it is on, Hivemind adds a short note about it to
  Claude's instructions. `/skin hints off` stops it (`prompt.compose` in `parts/skins/hooks/register.tsx`). It also
  gives Claude one tool, `design`, for making skins. Claude gets that tool in every session, whatever the charts setting
  is.

## If something is wrong

- **The look did not change:** quit Claude Code and open it again.
- **The dashboard is gone:** type `/hivemind`, or click its button in the bottom bar.
- **The chat looks odd:** `/skin off` turns the chat style off. The window keeps its colors; disabling the plugin brings
  everything back to how it was.
- **Anything else:** [open an issue](https://github.com/TheSaltisHere/Hivemind/issues). For a security problem, open one
  that only asks for a private contact, without the details.

## Build on it

| Part | What is in it |
| --- | --- |
| `parts/pet/hooks/work.ts` | which command or tool brings which scene |
| `parts/pet/hooks/poses.ts` | every scene, tick by tick |
| `parts/pet/hooks/costumes.ts` | what the pet wears |
| `parts/pet/hooks/sprite.ts` | puts the pet together from its scene, face and costume |
| `parts/pet/hooks/moves.ts` | how the pet gets about on the message box |
| `parts/pet/hooks/crew.ts` | the little helpers of the running agents |
| `parts/window/register.tsx` | the window's colors |
| `parts/skins` | the chat style |
| `parts/flightdeck` | the dashboard |
| `hooks/register.tsx` | puts the parts together; take a line out to leave a part out |
| `skills/skin-designer` | teaches Claude to make a skin |
| `types/index.d.ts` | the types every part shares |
| `tests` | the tests, one file per topic |

Check your changes with:

```
claude plugin test .
claude plugin validate .
```

## Credits

- `parts/skins` and `skills/skin-designer` come from [claude-skins](https://github.com/hellosverre/claude-skins) 0.5.16 by hellosverre (MIT).
- `parts/flightdeck` comes from [claude-flightdeck](https://github.com/scasella/claude-flightdeck) 0.6.2 by Stephen Casella (MIT).
- `parts/window/make-colors.js` is the color helper that Claude Code provides for mods. It is not covered by this
  repository's license.

Changed from the originals: the GitHub style is the default and the usage bar is off, tool rows open with `Show` and
`Hide`, a closed dashboard can be reopened with a click, and the skin no longer checks for updates or asks for a star.
Updates to the originals do not arrive here.

## License

The code is under the [MIT license](LICENSE); the borrowed parts keep their own license files.

This is an unofficial fan project, not made or endorsed by Anthropic. The pet is modeled on Claude's pixel character,
which belongs to Anthropic, and the license here gives no rights to that character.
