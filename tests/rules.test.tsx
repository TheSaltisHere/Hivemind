import { isBrokenAfter, winOf, workOf } from '../parts/pet/hooks/work'
import { expect, test } from 'claude-code/testing'

// Rules found by review: a bare `--`, a Windows extension, pretend lists, counts that name a failure, and the order of the rules.
const won = (command: string, stdout: string) => winOf(command, { result: { stdout } })

test('a bare -- after the options is skipped', () => {
  for (const command of ['npx -- jest', 'bundle exec -- rspec', 'sudo -- npm test']) {
    expect([command, workOf('Bash', { command })]).toEqual([command, 'testing'])
    expect([command, won(command, 'ok')]).toEqual([command, 'trophy'])
  }
})

test('a Windows program is known by its name, not its extension', () => {
  const cases: [string, string][] = [
    ['pytest.exe -q', 'testing'], ['docker.exe ps', 'deploying'], ['psql.exe -c x', 'querying'],
    ['git.exe status', 'reviewing'], ['npm.cmd test', 'testing'],
  ]
  for (const [command, work] of cases) expect([command, workOf('Bash', { command })]).toEqual([command, work])
  for (const command of ['pytest.exe -q', 'npm.cmd test']) expect([command, won(command, 'ok')]).toEqual([command, 'trophy'])
})

test('set-up, listing and dry runs win nothing, and real runs still do', () => {
  for (const command of ['karma stop', 'bats --count tests', 'testcafe --list-browsers', 'vitest list', 'swift test list', 'cargo nextest list', 'dotnet test --list-tests']) {
    expect([command, won(command, '')]).toEqual([command, undefined])
  }
  for (const command of ['pytest --count 5', 'bats tests', 'karma start']) expect([command, won(command, 'ok')]).toEqual([command, 'trophy'])
})

test('a count inside a test name, a TODO or a skip is not a failure', () => {
  for (const out of ['not ok 2 - later # TODO not done\n# fail 0', 'not ok 2 - x # SKIP', '✓ handles failure: 404\n5 passed', '✓ shows [Failed] badge\n5 passed']) {
    expect([out, won('npm test', out)]).toEqual([out, 'trophy'])
    expect([out, isBrokenAfter('testing', { result: { stdout: out } }, false)]).toEqual([out, false])
  }
  for (const out of ['not ok 2 - x', 'Tests run: 5, Failures: 1, Errors: 0', 'Tests: 5, Assertions: 9, Failures: 2.', 'Failed: 3', 'Tests failed: 2', '[Failed] Login flow (12s)']) {
    expect([out, won('npm test', out)]).toEqual([out, undefined])
    expect([out, isBrokenAfter('testing', { result: { stdout: out } }, false)]).toEqual([out, true])
  }
})

test('colcon names its failed packages, and a clean summary still wins', () => {
  expect(won('colcon test', 'Summary: 1 package finished [1.5s]\n  1 package had test failures: foo')).toBeUndefined()
  expect(won('colcon test', 'Summary: 1 package finished [1.5s]')).toBe('trophy')
})

test('an interpreter at the end of a pipe says less than what stands before it', () => {
  const cases: [string, string][] = [
    ['curl -s localhost:3000/api | python3 -m json.tool', 'browsing'],
    ['grep -rn foo . | perl -pe s/a/b/', 'searching'],
    ['cat package.json | python3 -c "import json"', 'reading'],
    ['git status && python3 x.py', 'running'],
    ['python3 x.py', 'running'],
    ['node a.js', 'running'],
  ]
  for (const [command, work] of cases) expect([command, workOf('Bash', { command })]).toEqual([command, work])
})

test('a product tool keeps its own scene, and documentation is looked up', () => {
  const cases: [string, string][] = [
    ['mcp__azure-devops__list_pull_requests', 'reviewing'],
    ['mcp__aws-docs__search_documentation', 'searching'],
    ['mcp__aws-docs__read_documentation', 'reading'],
    ['mcp__cloudflare__search_docs', 'searching'],
    ['mcp__docker__run_container', 'deploying'],
    ['mcp__docker__list_containers', 'deploying'],
    ['mcp__kubernetes__get_pods', 'deploying'],
    ['mcp__vercel__deploy_to_vercel', 'deploying'],
  ]
  for (const [tool, work] of cases) expect([tool, workOf(tool, {})]).toEqual([tool, work])
})

test('asking for a version says nothing of the work, unless it is all there is', () => {
  const cases: [string, string][] = [
    ['brew install ffmpeg && ffmpeg -version', 'installing'],
    ['brew install ffmpeg && ffmpeg -version 2>&1 | head -1', 'installing'],
    ['brew install imagemagick && magick -version', 'installing'],
    ['ffmpeg -version', 'designing'],
    ['cd x && ffmpeg -version', 'designing'],
    ['ffmpeg -i a.mp4 b.gif', 'designing'],
  ]
  for (const [command, work] of cases) expect([command, workOf('Bash', { command })]).toEqual([command, work])
})

test('a script that is run is the work, whatever a pipe does after it', () => {
  for (const command of ['python3 x.py 2>&1 | tail -20', 'node script.js 2>&1 | grep Error', 'python3 -u scripts/x.py | head', 'mkdir -p out && python3 x.py', 'python3 -m mypkg.run | tail -5']) {
    expect([command, workOf('Bash', { command })]).toEqual([command, 'running'])
  }
  for (const command of ['curl -s localhost:3000/api | python3 -m json.tool', 'grep -rn foo . | perl -pe s/a/b/', 'cat package.json | python3 -c "import json"']) {
    expect([command, workOf('Bash', { command })]).not.toEqual([command, 'running'])
  }
  const traceback = { result: { stdout: 'Traceback (most recent call last)\n  x\nValueError: no', stderr: '' } }
  expect(isBrokenAfter(workOf('Bash', { command: 'python3 x.py 2>&1 | tail -20' }), traceback, false)).toBe(true)
})

test('a failure count in a summary breaks the run, however it is laid out', () => {
  const broken = ['Total: 10 Passed: 8 Failed: 2', 'Passed: 4 / Failed: 1', 'Passed: 4 - Failed: 1', '✖ Failed: 1', 'Results: Failed: 2', '[info] Failed: 2', 'Assertions failed: 2', 'Number of failures: 2']
  for (const out of broken) {
    expect([out, won('npm test', out)]).toEqual([out, undefined])
    expect([out, isBrokenAfter('testing', { result: { stdout: out } }, false)]).toEqual([out, true])
  }
})

test('a long output with many lines is read in time', () => {
  const started = performance.now()
  expect(isBrokenAfter('testing', { result: { stdout: 'ok\n' + '\n'.repeat(80000) + 'done', stderr: '' } }, false)).toBe(false)
  expect(performance.now() - started < 200).toBe(true)
})

test('a version asked for with a long line of redirections is read in time', () => {
  const started = performance.now()
  workOf('Bash', { command: 'node --version' + ' 2>>a'.repeat(400) + ' x' })
  expect(performance.now() - started < 200).toBe(true)
})

test('a script named in quotes is run too, and code given in quotes is not a script', () => {
  const QUOTED: [string, string][] = [
    ['python3 "$DIR/x.py" 2>&1 | tail -20', 'running'], ["python3 'my tools/x.py' | head", 'running'],
    ['node "$ROOT/build.js" 2>&1 | grep -i error', 'running'], ['cat a.txt | python3 -c "open(\'a.py\')"', 'reading'],
  ]
  for (const [command, work] of QUOTED) expect([command, workOf('Bash', { command })]).toEqual([command, work])
})
