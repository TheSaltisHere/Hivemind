import { actedOut, commandOf, draftOf, isBrokenAfter, winOf, workOf } from '../parts/pet/hooks/work'
import { expect, test } from 'claude-code/testing'

const bash = (command: string, isBroken = false) => workOf('Bash', { command }, isBroken)

const COMMANDS: [string, string][] = [
  ['python train.py --epochs 3 --eval_steps 100', 'training'],
  ['CUDA_VISIBLE_DEVICES=0 uv run python -m scripts.train_lora', 'training'],
  ['accelerate launch src/run.py', 'training'],
  ['torchrun --nproc_per_node=2 train.py', 'training'],
  ['python3 eval.py --split train', 'evaluating'],
  ['lm_eval --model hf', 'evaluating'],
  ['tensorboard --logdir runs', 'evaluating'],
  ['python scripts/prepare_dataset.py', 'sorting'],
  ['huggingface-cli download meta/llama', 'installing'],
  ['curl -L -o model.bin https://example.com/m', 'installing'],
  ['curl -s https://example.com/api', 'browsing'],
  ['curl -s -o /dev/null -w "%{http_code}" https://example.com', 'browsing'],
  ['nvidia-smi -l 1', 'running'],
  ['ollama run llama3 "hi"', 'chatting'],
  ['python inference.py', 'chatting'],
  ['jupyter nbconvert --execute a.ipynb', 'running'],
  ['pytest tests/test_train.py -q | tail -3', 'testing'],
  ['uv run pytest', 'testing'],
  ['npm run test:unit', 'testing'],
  ['uv pip install torch', 'installing'],
  ['pip install -r requirements.txt', 'installing'],
  ['python3 -m pip install torch', 'installing'],
  ['git merge feature', 'reviewing'],
  ['git merge-base main HEAD', 'reviewing'],
  ['git diff main...HEAD', 'reviewing'],
  ['gh pr view 12', 'reviewing'],
  ['vercel --prod', 'deploying'],
  ['terraform apply', 'deploying'],
  ['docker compose up -d', 'deploying'],
  ['psql -c "select 1"', 'querying'],
  ['npm run dev', 'running'],
  ['uvicorn app:app --reload', 'running'],
  ['npm run build', 'building'],
  ['ruff check .', 'tidying'],
  ['sleep 30', 'thinking'],
  ['cd app && rg -n "npm test"', 'searching'],
  ['cat train.py', 'reading'],
  ['echo "docker is nice"', 'running'],
  ['./go.sh', 'running'],
  ["python3 - <<'EOF'\ndocker run x\nEOF", 'running'],
]

test('the pet knows a command by what the command does, not by what the text mentions', () => {
  for (const [command, work] of COMMANDS) {
    expect([command, bash(command)]).toEqual([command, work])
  }
})

test('platformio is the same tool as pio: its package install is installing, its build is wiring', () => {
  for (const command of ['platformio pkg install', 'pio pkg install']) expect([command, bash(command)]).toEqual([command, 'installing'])
  for (const command of ['platformio run', 'pio run']) expect([command, bash(command)]).toEqual([command, 'wiring'])
})

const TOOLS: [string, object, string][] = [
  ['Write', { file_path: '/a/README.md' }, 'typing'],
  ['Edit', { file_path: '/a/site.css' }, 'typing'],
  ['Edit', { file_path: '/a/model.py' }, 'typing'],
  ['Read', { file_path: '/a/attention.pdf' }, 'studying'],
  ['Read', { file_path: '/a/model.py' }, 'reading'],
  ['Read', { file_path: '/a/train.csv' }, 'sorting'],
  ['WebFetch', { url: 'https://arxiv.org/abs/1706.03762' }, 'studying'],
  ['WebSearch', { query: 'best keyboard' }, 'browsing'],
  ['Agent', {}, 'delegating'],
  ['AskUserQuestion', {}, 'asking'],
  ['TodoWrite', {}, 'planning'],
  ['mcp__ccd_turn__update_plan', {}, 'planning'],
  ['NotebookEdit', {}, 'typing'],
  ['mcp__db__execute_sql', {}, 'querying'],
  ['mcp__slack__send_message', {}, 'thinking'],
  ['mcp__Claude_Browser__navigate', {}, 'browsing'],
  ['SomethingNew', {}, 'thinking'],
]

test('it knows the other tools, and files by their kind', () => {
  for (const [tool, call, work] of TOOLS) {
    expect([tool, workOf(tool, call)]).toEqual([tool, work])
  }
})

test('after a failed run it debugs, until one passes', () => {
  expect(isBrokenAfter('testing', { isError: true, result: 'Exit code 1' }, false)).toBe(true)
  expect(isBrokenAfter('testing', { result: { stdout: '1 failed, 3 passed' } }, false)).toBe(true)
  expect(isBrokenAfter('training', { result: { stdout: '', stderr: 'Traceback (most recent call last)\nValueError: x' } }, false)).toBe(true)
  expect(isBrokenAfter('searching', { isError: true, result: 'Exit code 1' }, false)).toBe(false)
  expect(isBrokenAfter('searching', { result: 'ok' }, true)).toBe(true)
  expect(isBrokenAfter('testing', { result: { stdout: '4 passed' } }, true)).toBe(false)
  // A run the person stopped or refused says nothing about the code: what was known stays.
  expect(isBrokenAfter('testing', { isError: true, result: '[Request interrupted by user for tool use]' }, false)).toBe(false)
  expect(isBrokenAfter('testing', { isError: true, result: "The user doesn't want to proceed with this tool use" }, true)).toBe(true)
  expect(workOf('Edit', { file_path: '/a/model.py' }, true)).toBe('debugging')
  expect(workOf('Edit', { file_path: '/a/data.csv' }, true)).toBe('sorting')
})

test('a flag written inside quoted text is not a flag', () => {
  const ok = { result: { stdout: '[main 1a2b3c] add help', stderr: '' } }
  expect(winOf('git commit -m "add --help text"', ok)).toBe('commit')
  expect(winOf("git commit -m 'drop -n here'", ok)).toBe('commit')
  expect(winOf('gh pr merge 5 --body "drops the --auto flag"', { result: { stdout: '✓ Merged pull request #5' } })).toBe('merged')
  // A real --auto outside the quotes still queues the merge.
  expect(winOf('gh pr merge 5 --auto --body "ship it"', { result: { stdout: '✓ Merged pull request #5' } })).toBe(undefined)
})

test('npm t, pnpm t, yarn t and cargo t are test runs, npm tag is not', () => {
  const ok = { result: 'ok' }
  for (const command of ['npm t', 'pnpm t', 'yarn t', 'cargo t']) {
    expect([command, winOf(command, ok)]).toEqual([command, 'trophy'])
  }
  expect(winOf('npm tag v1.2.0', ok)).toBe(undefined)
})

test('a commit is a win, a clash is not, and a push outdoes a commit', () => {
  const ok = { result: { stdout: '[main 1a2b3c] fix 3 errors', stderr: '' } }
  expect(winOf('git add -A && git commit -m "fix 3 errors"', ok)).toBe('commit')
  expect(winOf('git commit -m x', { isError: true, result: 'nothing to commit' })).toBe(undefined)
  expect(winOf('git commit -m x && git push', { result: { stdout: 'main -> main' } })).toBe('rocket')
  expect(winOf('git merge a', { isError: true, result: 'Auto-merging a\nCONFLICT (content): Merge conflict in a' })).toBe(undefined)
  expect(winOf('cat log.txt', { result: 'CONFLICT (content)' })).toBe(undefined)
  expect(winOf(commandOf('Bash', { command: "cat > a.sh <<'EOF'\ngit push\nEOF" }), { result: 'ok' })).toBe(undefined)
  // `-n` is a dry run for a push, but --no-verify for a commit, which is a real commit.
  expect(winOf('git push -n origin main', { result: { stdout: 'To github.com:a/b.git\n * [new branch]      main -> main' } })).toBe(undefined)
  expect(winOf('git push -nu origin main', { result: { stdout: 'To github.com:a/b.git\n * [new branch]      main -> main' } })).toBe(undefined)
  expect(winOf('git push -fn origin main', { result: { stdout: 'To github.com:a/b.git\n * [new branch]      main -> main' } })).toBe(undefined)
  expect(winOf('git commit -n -m fix', { result: { stdout: '[main 1a2b3c] fix' } })).toBe('commit')
  // `--no-run` compiles the tests and runs none: no trophy.
  expect(winOf('cargo test --no-run', { result: { stdout: 'Executable unittests src/lib.rs (target/debug/deps/x)' } })).toBe(undefined)
})

test('a push that deletes a branch is no win, and a command sent to the background has no result yet', () => {
  const ok = { result: { stdout: 'main -> main' } }
  for (const command of ['git push origin --delete old', 'git push -d origin old', 'git push origin :old', 'git push --force origin :old', 'npm test > test.log 2>&1 &', 'npm test & echo started', 'cd app && npm test &', '(npm test &)', 'nohup npm test > x.log 2>&1 &\necho $!', 'git push origin :old 2>&1', 'git push origin :old --quiet', 'git push origin :old > /dev/null', 'npm test && git push &', 'npm test | tee x.log &', '(npm test) &', 'npm test \\\n  > t.log 2>&1 &', 'bash -c "npm test &"', 'bash -c "npm test" &']) {
    expect([command, winOf(command, ok)]).toEqual([command, undefined])
  }
  for (const command of ['git push origin main', 'git push origin main :old', 'git push --follow-tags origin dev', 'git push -u origin feature/a-d', 'git push origin main # build & deploy', 'git push origin :old main', 'git push origin main 2>&1', 'npm start & git push']) {
    expect([command, winOf(command, ok)]).toEqual([command, 'rocket'])
  }
  for (const command of ['npm test', 'npm test 2>&1', 'npm test &> out.log', 'npm start & npm test', 'npm test &\nwait', 'npm test && echo "a & b"', '& npm test', 'npm test # unit & integration', 'npm start & bash -c "npm test"', 'cd app; & "npm" test', 'cd app; & "C:/tools/pytest.exe" -q', 'npm test |& tee x.log', 'npm run build && npm test', 'npm start &\nsleep 2\nnpm test']) {
    expect([command, winOf(command, { result: 'ok' })]).toEqual([command, 'trophy'])
  }
})

// The sentence of a Bash call says what the pet acts out; the command still says what the run is.
const ACTS: [string, string, string][] = [
  ['Run the tests on Mac, Windows and Linux', 'git merge x && git push -q origin y; gh run watch 1', 'testing'],
  ['Look for saved session costs', "cd x; git log -1; python3 -c 'print(1)'", 'searching'],
  ['Read the README and version details', 'git status; cat README.md', 'reading'],
  ['Clone it, run all tests on it', 'git clone x && cd x && npm i', 'testing'],
  ['Fix the README lines', 'git status; sed -n 1p README.md', 'typing'],
  ['Show working tree status', 'git status', 'reviewing'],
  ['Read the change and its tests', 'git diff', 'reviewing'],
  ['Check the commit history', 'git log', 'reviewing'],
  ['Check the API', 'curl https://x.dev', 'browsing'],
  ['Check for vulnerabilities', 'npm audit', 'securing'],
  ['Show the tables', 'psql -c x', 'querying'],
  ['Update dependencies', 'npm update', 'installing'],
  ['Deploy and test the site', 'vercel deploy', 'deploying'],
  ['Check types', 'mypy .', 'running'],
  ['Read how to run the tests', 'cat README.md', 'reading'],
  ['Add test files', 'git status; ls', 'typing'],
  ['Find the tests that run slowly', 'grep -rn slow tests', 'searching'],
  ['Run prettier on the test files', 'git status; npx prettier -w tests', 'reviewing'],
  ['Run lint on the specs', 'git status; eslint specs', 'reviewing'],
  ['Run the script that generates the test data', 'python3 gen.py', 'running'],
  ['Run the build without tests', 'git status; ./build.sh', 'reviewing'],
  ['Run the test suite', 'git status; ./all.sh', 'testing'],
  ['Test the API endpoint', 'curl -s localhost:3000', 'browsing'],
  ['Test if jq is installed', 'which jq', 'searching'],
  ['Add remote origin', 'git remote add origin x', 'reviewing'],
  ['Change to the project directory', 'cd x; ls', 'reading'],
  ['Check out main', 'git checkout main; ls', 'reviewing'],
  ['Führe die Tests aus', 'git status; ls', 'reviewing'],
  ['', 'git status; ls', 'reviewing'],
]

test('the sentence of a call says what the pet acts out, and the command alone says what the run is', () => {
  for (const [description, command, work] of ACTS) {
    expect([description, actedOut('Bash', { command, description })]).toEqual([description, work])
  }
  expect(actedOut('Bash', { command: 'git status; ls', description: 42 })).toBe('reviewing')
  expect(actedOut('Bash', { command: 'git status; ls' })).toBe('reviewing')
  expect(actedOut('Bash', { command: 'git status; sed -n 1p README.md', description: 'Fix the README lines' }, true)).toBe('debugging')
  expect(actedOut('Edit', { file_path: '/a/model.py', description: 'Run the tests' })).toBe('typing')
})

test('a perl alarm is a timeout of the Mac: the command under it is what runs', () => {
  const alarm = "perl -e 'alarm 90; exec @ARGV' npm test"
  expect(workOf('Bash', { command: alarm })).toBe('testing')
  expect(actedOut('Bash', { command: alarm, description: '' })).toBe('testing')
  expect(winOf(alarm, { result: { stdout: '3 pass' } })).toBe('trophy')
  expect(workOf('Bash', { command: "perl -e 'alarm 90; exec @ARGV' -- npm test" })).toBe('testing')
  expect(workOf('Bash', { command: "perl -e 'alarm shift; exec @ARGV' 90 npm test" })).toBe('testing')
  expect(workOf('Bash', { command: "perl -e 'while(<>){print if /exec/}' deploy.sh" })).toBe('running')
})

test('gh release list and view only look; a release that is created is a deploy', () => {
  expect(bash('gh release list')).toBe('reviewing')
  expect(bash('gh release view v1.2.0')).toBe('reviewing')
  expect(bash('gh release create v1.2.0')).toBe('deploying')
})

test('a draft takes the sentence once it is whole, and a cut-off sentence is not used yet', () => {
  expect(draftOf('Bash', '{"command": "git status; ls -la src"}')).toBe('reviewing')
  expect(draftOf('Bash', '{"description": "Run the tests", "command": "git status; ls -la src"}')).toBe('testing')
  expect(draftOf('Bash', '{"command": "git status; git log -3 --oneline; ls -la src/x", "description": "Run the te')).toBe('reviewing')
})

const SITE = { maxColumns: 10, floatRows: 10, floatColumns: 80, view: {} }
type Ui = { findAll: (query: object) => Promise<unknown[]>; advance: (ms: number) => Promise<void>; unmount: () => Promise<void> }

test('on screen: training, and a question that stays up', async ($, on) => {
  let answer: unknown = { result: 'ok' }
  on('clock.now', () => ({ value: 1 }) as never) // the dashboard asks for it once a call has failed
  on('tool.call', () => answer as never)
  const busy = (await $.ui.mount({
    plugin: 'hivemind', surface: 'desktop', component: 'BesidePrompt', props: { ...SITE, floatColumns: 30, isWorking: true },
  } as never)) as unknown as Ui // no room to run
  const now = async () => JSON.stringify(await busy.findAll({ type: 'Box', in: 'pet' }))

  await $.tool.call({ tool: 'Bash', command: 'python train.py' } as never)
  await busy.advance(500)
  expect(await now()).toContain('#21262d') // the chart's grid

  await busy.unmount()

  let finish = () => {}
  answer = new Promise(resolve => {
    finish = () => resolve({ result: 'ok' })
  })
  const idle = (await $.ui.mount({ plugin: 'hivemind', surface: 'desktop', component: 'BesidePrompt', props: { ...SITE, isWorking: false } } as never)) as unknown as Ui
  const SIGN = '#1f6feb'
  const sign = async () => JSON.stringify(await idle.findAll({ type: 'Box', in: 'pet' })).includes(SIGN)
  await idle.advance(5000)
  expect(await sign()).toBe(false)

  const call = $.tool.call({ tool: 'AskUserQuestion', questions: [] } as never)
  // The question is up once the call has reached the bottom.
  for (let i = 0; i < 50 && !(await sign()); i += 1) {
    await idle.advance(125)
  }
  for (let i = 0; i < 5; i += 1) {
    expect(await sign()).toBe(true)
    await idle.advance(60_000)
  }
  finish()
  await call
  await idle.advance(3000)
  expect(await sign()).toBe(false)
  await idle.unmount()
})

// Testing draws hurdles in green, debugging a bug with a red net: the pet is seen by its colors.
const HURDLES = '#7ee787'
const BUG = '#f85149'

/** Mounts the pet beside the message box, and lets each tool call end when the test says so. */
const watchPet = async ($: { ui: { mount: (spec: object) => Promise<unknown> } }, on: (name: string, handle: (...args: never[]) => unknown) => void, failure: string) => {
  const ends: (() => void)[] = []
  on('clock.now', () => ({ value: 1 }) as never)
  on('tool.call', (_$: unknown, e: { tool: string }) => new Promise(done => ends.push(() => done((e.tool === 'Bash' ? { result: { stdout: failure, stderr: '' } } : { result: 'ok' }) as never))))
  const busy = (await $.ui.mount({
    plugin: 'hivemind', surface: 'desktop', component: 'BesidePrompt', props: { ...SITE, isWorking: true },
  } as never)) as unknown as Run
  const colours = async () => JSON.stringify(await busy.findAll({ type: 'Box', in: 'pet' }))
  const shows = async (colour: string) => {
    for (let i = 0; i < 20 && !(await colours()).includes(colour); i += 1) await busy.advance(125)
    return (await colours()).includes(colour)
  }
  // The call's end waits in line until the call has started; then it ends.
  const endNext = async () => {
    for (let i = 0; i < 20 && ends.length === 0; i += 1) await busy.advance(125)
    ends.shift()?.()
  }
  return { busy, shows, colours, endNext }
}
type Run = { advance: (ms: number) => Promise<void>; findAll: (query: object) => Promise<unknown[]>; unmount: () => Promise<void> }

test('a run the sentence calls tests is shown as testing; a failed run that only looks leaves nothing broken', async ($, on) => {
  const { busy, shows, colours, endNext } = await watchPet($ as never, on as never, '2 failed')
  const run = $.tool.call({ tool: 'Bash', command: 'git status; ls', description: 'Run the tests' } as never)
  expect(await shows(HURDLES)).toBe(true)
  await endNext()
  await run
  const edit = $.tool.call({ tool: 'Edit', file_path: '/a/model.py' } as never)
  // Step by step: the bug would show for a moment only.
  for (let i = 0; i < 16; i += 1) {
    await busy.advance(125)
    expect((await colours()).includes(BUG)).toBe(false)
  }
  await endNext()
  await edit
  await busy.unmount()
})

test('control: a failed test run leaves the pet debugging after the next edit', async ($, on) => {
  const { busy, colours, endNext } = await watchPet($ as never, on as never, '2 failed')
  const run = $.tool.call({ tool: 'Bash', command: 'npm test', description: 'Run the tests' } as never)
  await endNext()
  await run
  const edit = $.tool.call({ tool: 'Edit', file_path: '/a/model.py' } as never)
  await busy.advance(1000)
  expect((await colours()).includes(BUG)).toBe(true)
  await endNext()
  await edit
  await busy.unmount()
})

test('a PowerShell call is read the way a Bash call is', () => {
  const call = { command: 'npm test' }
  const ran = { result: { stdout: '12 passed', stderr: '' } }
  expect(workOf('PowerShell', call)).toBe('testing')
  expect(winOf(commandOf('PowerShell', call), ran)).toBe('trophy')
  expect(actedOut('PowerShell', { command: 'ls', description: 'Run the tests' })).toBe(actedOut('Bash', { command: 'ls', description: 'Run the tests' }))
  expect(draftOf('PowerShell', '{"command":"npm test"')).toBe('testing')
})
