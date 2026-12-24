import { commandOf, isBrokenAfter, winOf, workOf } from '../parts/pet/hooks/work'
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
