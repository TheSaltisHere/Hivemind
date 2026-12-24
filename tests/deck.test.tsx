import { DEFAULT_ARCHITECT, endConsult, redact, startConsult } from '../parts/flightdeck/hooks/core'
import { expect, mock, test } from 'claude-code/testing'

// Fake secrets are joined from pieces, so no scanner takes them for real.
const NPM = 'npm' + '_' + 'a'.repeat(36)
const HF = 'hf' + '_' + 'a'.repeat(34)
const GLPAT = 'glpat' + '-' + 'a'.repeat(20)
const AWS = 'wJalr' + 'XUtnFEMI/K7MDENG/' + 'bPxRfiCYEXAMPLEKEY'
const SLACK = 'https://hooks.slack.com/' + 'services/' + 'T000/B000/XXXXXXXX'

// Credentials are masked; the name or flag in front of them stays readable.
test('secrets in a command or a line are masked, keeping the name', () => {
  const cases: [string, string][] = [
    ['aws_secret_access_key = ' + AWS, 'aws_secret_access_key = •••'],
    ['Authorization: token abc123def456', 'Authorization: token •••'],
    ['Authorization: ApiKey abc123def456', 'Authorization: ApiKey •••'],
    ['curl -u admin:' + 'hunter' + '22 https://x', 'curl -u admin:••• https://x'],
    [GLPAT, '•••'],
    [NPM, '•••'],
    [HF, '•••'],
    ['X-Api-Key: abc123', 'X-Api-Key: •••'],
    ['access-token=abc123', 'access-token=•••'],
    ['DB_PASS=abc', 'DB_PASS=•••'],
    ['MYSQL_PWD=abc', 'MYSQL_PWD=•••'],
    ['sshpass -p secret', 'sshpass -p •••'],
    ['mysql -pSecret', 'mysql -p•••'],
    ['docker login -u me -p secret', 'docker login -u me -p •••'],
    [SLACK, 'https://hooks.slack.com/services/•••'],
    ['Cookie: session=abc123', 'Cookie: •••'],
    ['curl -H "Cookie: a=b" https://example.com/x -o out.json', 'curl -H "Cookie: •••" https://example.com/x -o out.json'],
    ['curl -s https://x --user me:' + 'hunter' + '22', 'curl -s https://x --user me:•••'],
    ['curl https://x \\\n  -u me:' + 'hunter' + '22', 'curl https://x \\\n  -u me:•••'],
    ['mysql -e "select 1; select 2" -pSecret', 'mysql -e "select 1; select 2" -p•••'],
    ['mysql -p"my secret" db', 'mysql -p••• db'],
    ['mysql -print' + 'er9', 'mysql -p•••'],
    ['sshpass -v -P prompt -p secret ssh -p 22 h', 'sshpass -v -P prompt -p ••• ssh -p 22 h'],
    ["curl -H 'Cookie: a=\"b c\"; d=e' https://x", "curl -H 'Cookie: •••' https://x"],
    ['Cookie: a="b"; c=d', 'Cookie: •••'],
    ['"Set-Cookie: a=b" x', '"Set-Cookie: •••" x'],
    ["mysql -p'a'\\''b' db", 'mysql -p••• db'],
    ['sshpass -p "a"b h', 'sshpass -p ••• h'],
    ['docker login -p "a\\"b c" h', 'docker login -p ••• h'],
    ['curl -u "me:my secret" https://x', 'curl -u "me:•••" https://x'],
    ['curl -u me:"my secret" https://x', 'curl -u me:••• https://x'],
    [`curl -H 'Cookie: s='"abc123" https://x`, `curl -H 'Cookie: •••' https://x`],
    ['curl -H "Cookie: t="dark"; sid=abc123" https://x', 'curl -H "Cookie: •••" https://x'],
    ['curl -u "$USER":abc123 https://x', 'curl -u "$USER":••• https://x'],
    ['curl -u "me":"abc123" https://x', 'curl -u "me":••• https://x'],
    ['mysql -pab"cd db', 'mysql -p••• db'],
    ["bash -c 'mysql -pabc'", "bash -c 'mysql -p•••'"],
    ['curl -u "$USER":"my abc123" https://x', 'curl -u "$USER":••• https://x'],
    ['curl -u "${USER:-me}":abc123 https://x', 'curl -u "${USER:••• https://x'],
    ['Set-Cookie: id=xyz; Path=/', 'Set-Cookie: •••'],
  ]
  for (const [input, masked] of cases) expect([input, redact(input)]).toEqual([input, masked])
})

test('text that only looks like a secret stays readable', () => {
  const plain = [
    'mkdir -p src/app', 'ssh -p 2222 host', 'docker run -p 8080:80 x', 'npm_config_cache=/tmp/x npm ci',
    'git push -u origin main', 'python -u main.py', 'tar -xpf a.tar', 'cp -p a b', 'BYPASS=1', 'COMPASS=x',
    'find . -name mysql -print', 'systemctl restart mysql && ls -pa', 'mysqldump db | ssh -p22 host', 'sshpass -e ssh -p 2222 host',
    'docker login ghcr.io && docker run -p8080:80 x', 'docker run -u 1000:1000 img make',
    'grep -rn "cookie:" src/ | head -5', 'git commit -m "fix cookie: expire sooner"',
    'pass: 12 fail: 0', 'hf_hub_download(...)', 'max_tokens=100',
  ]
  for (const input of plain) expect([input, redact(input)]).toEqual([input, input])
})

// Each pattern must stay linear: a 200000-character input made of its own building block, under 100 ms.
test('each secret pattern runs in linear time on long inputs', () => {
  const blocks = [
    'a', 'aws_secret_access_key ', 'key = ', 'a-', 'Authorization: ', 'authorization: token ', 'curl -u ', 'curl -u admin',
    'mysql ', 'mysql -h db ', 'sshpass ', 'sshpass -p ', 'docker login ', 'Cookie:', 'curl ', 'Cookie:a', 'Cookie: a=', '"Cookie: a=', 'mysql "', 'mysql "a" ', 'sshpass -v ', 'sshpass -P ', '-u a', 'Set-Cookie:', 'npm_', 'hf_', 'glpat-',
    'https://hooks.slack.com/services/', 'DB_PASS', 'MYSQL_PWD=', '-p ', 'token', 'x:',
  ]
  // The first call compiles the patterns: the timed calls below run warm.
  redact('warm up')
  for (const block of blocks) {
    const input = block.repeat(Math.ceil(200_000 / block.length)).slice(0, 200_000)
    // The best of three: a slow pattern is slow each time, a busy computer is not.
    let took = Infinity
    for (let i = 0; i < 3 && took >= 100; i += 1) {
      const started = performance.now()
      redact(input)
      took = Math.min(took, performance.now() - started)
    }
    expect([block, took < 100]).toEqual([block, true])
  }
})

// A resumed agent starts its consult again under the same id: the panel shows it advising again.
test('a consult whose agent is resumed opens again, and ends the newest open entry', () => {
  let a = startConsult(DEFAULT_ARCHITECT, { id: 'arch1', at: 1, moment: 'before a plan' })
  a = endConsult(a, 5, 'first advice', 'arch1')
  a = startConsult(a, { id: 'arch1', at: 9, moment: 'before done' })
  expect(a.consults.map(c => [c.at, c.endAt])).toEqual([
    [1, 5],
    [9, null],
  ])
  // Already open: a second start for the same id changes nothing.
  expect(startConsult(a, { id: 'arch1', at: 12, moment: 'error repeats' })).toEqual(a)
  a = endConsult(a, 14, 'second advice', 'arch1')
  expect(a.consults.map(c => [c.at, c.endAt])).toEqual([
    [1, 5],
    [9, 14],
  ])
  expect(a.lastAdvice).toBe('second advice')
})

// `/hivemind reset` clears the context gauge and the pre-clear fill, but the compaction count stays as it was.
test('/hivemind reset sets the compaction count and its estimate flag back to their defaults', async ($, on) => {
  mock.clock(on, { now: 10_000 })
  const store = new Map<string, unknown>([
    ['deckUsage', { tokens: 1000, window: 200000, compactions: 3, isCompactEstimate: true, isCompactHooked: false, hasFill: true }],
  ])
  on('state.get', (_$, e) => ({ value: { value: store.get(e.key) } }) as never)
  on('state.set', (_$, e) => (store.set(e.key, e.value), { value: { isSet: true, value: e.value } }) as never)
  on('ui.status', () => ({ value: undefined }) as never)
  await $.command.run({ command: 'hivemind', args: 'reset' } as never)
  const usage = store.get('deckUsage') as { compactions: number; isCompactEstimate: boolean; tokens: number | null }
  expect([usage.compactions, usage.isCompactEstimate, usage.tokens]).toEqual([0, false, null])
})
