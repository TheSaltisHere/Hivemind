# Hivemind

A mod for Claude Code: a small pixel pet that acts out what Claude is doing, a live agent dashboard, and a
GitHub look, light or dark, for the window and the chat.

![Eight of the pet's scenes](docs/pet.svg)

## What you get

- **The pet** stands on the message box. He tells kinds of commands apart, so tests, deploys, model training and
  database work each get their own scene. In 13 kinds of work he also moves along the box: he jumps hurdles for
  tests, chases bugs with a net, drives a truck for deploys. Click him for a trick, or pick him up and throw him.
- **The dashboard** shows your session and its agents. It opens when a session starts; `/hivemind` opens it again.
- **The look**: GitHub Light on warm paper, or GitHub Dark, for the window, and a GitHub style for the chat. The buttons at the top of
  the dashboard choose Auto (follows the computer), Light or Dark. `/skin` changes the chat's style.

It was made for the Code tab of the Claude desktop app on macOS, and tested with Claude Code 2.1.354.
The terminal and other systems are not tested.

## Install

At the prompt of a terminal session:

```
/plugin install hivemind --marketplace TheSaltisHere/Hivemind
```

From a shell:

```
claude plugin install hivemind --marketplace TheSaltisHere/Hivemind
```

In the desktop app: click + next to the prompt box, then Plugins, Add marketplace with `TheSaltisHere/Hivemind`,
then Add plugin. Restart the app if the look does not change at once.

To turn it off, disable the plugin. Everything goes back to how it was.

## Build on it

| Part | What is in it |
| --- | --- |
| `parts/pet/hooks/work.ts` | which command or tool brings which scene |
| `parts/pet/hooks/sprite.ts` | how he looks in each scene |
| `parts/pet/hooks/moves.ts` | how he gets about on the message box |
| `parts/window/register.tsx` | the window's colors |
| `parts/skins` | the chat style |
| `parts/flightdeck` | the dashboard |
| `hooks/register.tsx` | puts the parts together; take a line out to leave a part out |

Check your changes with:

```
claude plugin test .
claude plugin validate .
```

## Credits

- `parts/skins` and `skills/skin-designer` come from [claude-skins](https://github.com/hellosverre/claude-skins) 0.5.16 by hellosverre (MIT).
- `parts/flightdeck` comes from [claude-flightdeck](https://github.com/scasella/claude-flightdeck) 0.6.2 by Stephen Casella (MIT).
- `parts/skins/hooks/vendor/mermaid-ascii.js` bundles beautiful-mermaid 1.1.3, copyright Craft Docs (MIT).
- `parts/window/make-colors.js` is the color helper that Claude Code provides for mods. It is not covered by this
  repository's license.

Changed from the originals: the GitHub style is the default and the usage bar is off, tool rows open with `Show` and
`Hide`, a closed dashboard can be reopened with a click, and the skin no longer checks for updates or asks for a star.
Updates to the originals do not arrive here.

## License

The code is under the [MIT license](LICENSE); the borrowed parts keep their own license files.

This is an unofficial fan project, not made or endorsed by Anthropic. The pet is modeled on Claude's pixel character,
which belongs to Anthropic, and the license here gives no rights to that character.
