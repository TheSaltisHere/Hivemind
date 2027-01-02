# Hivemind

**Makes Claude Code nicer to look at and easier to follow.**

- **See what Claude is doing.** A side panel shows what's running, what it costs and how full the chat's memory is.
- **Pick your look.** 19 themes, each light and dark, from Classic and Dragon to Night hero and Iron king.
- **Meet the pet.** It acts out what Claude is doing, like jumping hurdles while your tests run. You can throw it, too.

Free, for the Claude desktop app. Made on Mac. Automated tests also run on Windows and Linux.

![A short film about Hivemind, built from 3D blocks. Orange blocks fly together, and the pet hops along as the name HIVEMIND appears. A message asks Claude to fix the login test, and the pet acts out the work: editing, searching, hammering the bug, jumping the test hurdle and riding the deploy rocket. It shows a question mark when Claude needs you, then runs through a green city of bars with the limit, the cost and the agents above it. The camera flies down the dashboard, all 19 themes appear one by one with their pets and then together on shelves, dark and light, followed by 16 chat styles and 46 scenes. At the end the pet wears a crown above the install command.](https://raw.githubusercontent.com/TheSaltisHere/Hivemind/b3a43ac3fb3f0b67680e0bd60756500fb24d08a3/docs/demo.webp)

*Everything is in 3D here; in the app the pet is pixel art and the dashboard is flat. The numbers are examples.*

## What you get

- **The dashboard** is a panel beside the chat. It shows the agents that are running, how full the chat's memory is,
  cost and usage, what Claude was and wasn't allowed to do, and a log. It opens with every session, unless you turned
  Hivemind off; `/hivemind` opens it again. Its panels:
  - **Waiting for you:** a blinking line on top when Claude needs your answer.
  - **Fuel:** your usage limits, and about when the 5-hour one runs out at your pace.
  - **Level:** passed tests, commits, pushes and merges earn points, and the points make up levels.
  - **Pulse:** how much Claude did in this session over the last hour, 24 hours, week or month, and how much of it
    failed (red).
  - **Spent:** what this chat has cost since its first message, every restart included, and what the last turn cost.
    What came before Hivemind is worked out once from the chat's own files at Claude's list prices; the rest is Claude
    Code's own counter. On a monthly plan it is only an estimate.
- **The themes** change the dashboard, the pet, and the bubbles and step icons in the chat. In Dragon a limit is a
  flame, in Tape deck a slider, in Noodle bar a tray of noodles. Pick one in the menu at the top of the dashboard, or
  type `/hivemind theme dragon`. Classic is the default, and
  leaves the chat as your chat style has it.
- **The colors** of the window are GitHub's in every theme: light, dark, or the same as your computer. Switch them with
  the buttons beside the theme menu.
- **The chat style** gives each step Claude takes, such as reading a file or running a command, its own icon and color,
  and makes code and tables easier to read. `/skin` changes the style, or ask Claude to make you one.
- **The pet** stands on the message box and acts out the work. It jumps hurdles for tests, chases bugs with a net,
  drives a truck for deploys, sweeps up when code is linted, and ties two ropes together in a merge conflict. There
  are [46 scenes](docs/scenes.md), from training models to security scans and games. Click it for a
  trick, or pick it up and throw it. When Claude asks you a question, it stands on the question with a bubble until you answer. When a turn ends while
  you're in another window, it holds up a flag until you're back: green for finished (not while helpers are still
  working), red for trouble. The red one also goes up when the same kind of run, such as the tests, fails 3 times in
  a row. At 80% of the 5-hour or weekly limit it holds up a sign with the time until that limit resets, once per limit.
  When a command still runs in the background after Claude has replied, it acts that out too, for up to half an hour.
  When a limit is used up it sleeps until the limit resets or you carry on. It earns a scarf at level 2, a medal at
  level 4 and a crown at level 7.
  After 15 quiet seconds it fetches a few things from its theme, such as an old computer or a campfire kettle, and sets
  them down beside it. Each theme has 12; Classic shares Retro's. They go away as soon as there is work again.
- **The helpers:** each running agent gets a little one of its own, up to four, which acts out what that agent is doing.
  If they work on after Claude's own turn has ended, the pet directs them until the last one is done.

<table>
<tr>
<td width="50%" align="center" valign="top"><img src="docs/scenes/testing-along.webp" width="350" alt="The pet in a lab coat jumping over hurdles"><br><b>Testing</b></td>
<td width="50%" align="center" valign="top"><img src="docs/scenes/debugging-along.webp" width="350" alt="The pet running after a red bug with a net"><br><b>Debugging</b></td>
</tr>
<tr>
<td width="50%" align="center" valign="top"><img src="docs/scenes/deploying-along.webp" width="350" alt="The pet in a captain's cap driving a truck"><br><b>Deploying</b></td>
<td width="50%" align="center" valign="top"><img src="docs/scenes/untangling-along.webp" width="350" alt="The pet pulled between a red and a blue rope"><br><b>Merge conflict</b></td>
</tr>
<tr>
<td width="50%" align="center" valign="top"><img src="docs/scenes/typing-along.webp" width="350" alt="The pet with a laptop, leaving lines of code behind it"><br><b>Writing code</b></td>
<td width="50%" align="center" valign="top"><img src="docs/scenes/building-along.webp" width="350" alt="The pet climbing a stair of bricks"><br><b>Building</b></td>
</tr>
</table>

<table>
<tr>
<td width="25%" align="center" valign="top"><img src="docs/scenes/trophy.webp" width="165" alt="The pet holding up a golden cup"><br><b>Tests pass</b></td>
<td width="25%" align="center" valign="top"><img src="docs/scenes/asking.webp" width="165" alt="The pet with a question mark in a speech bubble"><br><b>A question for you</b></td>
<td width="25%" align="center" valign="top"><img src="docs/scenes/limit.webp" width="165" alt="The pet holding a sign that says 5h 84%, 42m"><br><b>Limit nearly used up</b></td>
<td width="25%" align="center" valign="top"><img src="docs/scenes/football.webp" width="165" alt="The pet in a blue shirt playing football"><br><b>Football</b></td>
</tr>
</table>

**[See all 46 scenes](docs/scenes.md)**

![The pet with four helpers, each acting out what its agent does](docs/helpers.webp)

*Claude writes code while four agents work, each with its helper: one builds, one searches, one reads and one tests.*

## The themes

![The top of the dashboard and the resting pet in all 19 themes, some dark and some light](docs/themes.webp)

*Every theme has a light and a dark side. The numbers are examples.*

![The dashboard in Classic, dark on the left and light on the right, with example data](docs/dashboard.webp)

*The whole dashboard in Classic, the default, with example data.*

**The pet needs the Claude desktop app:** it appears in the app's Code tab, not in a terminal. Hivemind was made
in the desktop app on macOS with Claude Code 2.1.358, and the automated tests run on Mac, Windows and Linux with every
change. The other parts are not tested in a terminal.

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

To turn it off, type `/hivemind off`: what you see goes back to how it was, in every chat, until you type
`/hivemind`. Chats that are already open follow within 5 seconds. To remove it:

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
| `/hivemind` | open the dashboard; brings Hivemind back when it is off |
| `/hivemind off` and `/hivemind on` | turn everything off (dashboard, look and pet) in every chat, or back on |
| `/hivemind close` | close the dashboard only |
| `/hivemind reset` | clear what it has counted: requests, compactions, pulse, agents, loops, architect, log, gate, turn and receipt, and the layout choice |
| `/hivemind theme` | list the themes |
| `/hivemind theme <name>` | switch theme, for example `/hivemind theme star map`; `classic` is the default |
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
the default. A theme draws the chat in its own colors only while `github` is chosen, so a style you picked yourself stays.

## Settings

These are the plugin's options. Change them in Claude Code's plugin settings.

| Setting | Default | What it does |
| --- | --- | --- |
| Pet | on | Show the pixel pet |
| Dashboard | on | Show the dashboard and its buttons |
| GitHub look | on | Color the window and style the chat; the themes need it |
| Panels | `main,fuel,spend,agents,loops,architect,receipt,pulse,gate,level,log` | Comma-separated panels in display order: main, fuel, spend, agents, loops, architect, receipt, pulse, gate, level, log. Leave one out to hide it. |
| Open on start | on | Open the pane when a session starts |

The theme and Auto, Light or Dark are chosen at the top of the dashboard.

The layout is set with `/hivemind layout`. An agent or server tool whose name contains
`advisor` or `architect` counts as the architect.

## What it reads and saves

- It asks the system whether it is in light or dark mode when a session starts, and every 5 seconds after that
  (`APPEARANCE_MS` in `parts/skins/hooks/register.tsx`). It uses macOS `defaults`, Windows `reg` and Linux
  `gsettings` (`parts/window/system.ts`). It also checks every 5 seconds whether you turned Hivemind off or on, or
  picked another theme, in another chat (`parts/switch/register.ts`).
- It reads the session's own events: prompts, tool calls and their results, permission decisions, turns, usage
  and agents, to draw the pet and the dashboard. It shows permission decisions and never changes them. The
  dashboard tries to mask things that look like keys or passwords before it shows them in its log (`redact` in
  `parts/flightdeck/hooks/core.ts`).
- It reads Claude Code's theme setting, the session's folder and a few environment variables about the
  terminal.
- The Copy buttons and `/skin copy` write to the clipboard.
- The usage bar (`/skin band`, off by default) has a button that runs `/compact` when you press it.
- It saves only its settings on your computer through Claude Code's plugin storage: the look, the theme, the chat style,
  styles you made, styles pinned to folders (with the folder's path), your points, which usage limit it already
  warned about and whether Hivemind is off.
- It keeps the requests, the permission checks, the pulse, the cost, the last turn and the log with the conversation, in the
  session file that Claude Code saves on your computer, so they are still there when you open the session again.
- When you open a session that began before Hivemind was counting, it reads that session's file, and its agents'
  files, once, on your computer, to count the requests and tool calls already made. It keeps only the counts and
  their times.
- To work out what the chat cost before Hivemind was counting, it reads the chat's own file, the earlier files the chat
  was carried over from, and their agents' files, once, on your computer. It keeps only the amount.
- The mod makes no network requests of its own.
- In the desktop app, the chat style can also draw charts, and this is on by default. While it is on, Hivemind adds a short note about it to
  Claude's instructions. `/skin hints off` stops it (`prompt.compose` in `parts/skins/hooks/register.tsx`). It also
  gives Claude one tool, `design`, for making skins. Claude gets that tool in every session, whatever the charts setting
  is.

## If something is wrong

- **You want the default look back:** type `/hivemind theme classic`.
- **The look did not change:** quit Claude Code and open it again.
- **The dashboard is gone:** type `/hivemind`, or click its button in the bottom bar.
- **The chat looks odd:** `/skin off` turns off the chat style only, and the window keeps its colors. `/hivemind off`
  turns everything off.
- **Anything else:** [open an issue](https://github.com/TheSaltisHere/Hivemind/issues). For a security problem,
  [report it privately](SECURITY.md) instead.

## Build on it

To send in a change, see [CONTRIBUTING.md](CONTRIBUTING.md).

| Part | What is in it |
| --- | --- |
| `parts/pet/hooks/work.ts` | which command, tool or sentence brings which scene |
| `parts/pet/hooks/poses.ts` | every scene, tick by tick |
| `parts/pet/hooks/costumes.ts` | what the pet wears |
| `parts/pet/hooks/sprite.ts` | puts the pet together from its scene, face and costume |
| `parts/pet/hooks/moves.ts` | how the pet gets about on the message box |
| `parts/pet/hooks/crew.ts` | the little helpers of the running agents |
| `parts/pet/hooks/outfits`, `parts/pet/hooks/things` | what the pet wears in each theme, and what it brings when it rests |
| `parts/themes` | the themes: colors, bubbles and the dashboard's drawings |
| `parts/progress` | the points, the levels and what is saved of them |
| `parts/window/register.tsx` | the window's colors |
| `parts/skins` | the chat style |
| `parts/flightdeck` | the dashboard |
| `parts/switch` | turns all of Hivemind off and on |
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
