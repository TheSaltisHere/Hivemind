// What a tool call is about, so that he can act it out.
import type { Win, Work } from '../../../types'

// What may stand in front of the command itself, and says nothing about it.
const OPTIONS = String.raw`(?:\s+-{1,2}[\w-]+(?:=\S+)?)*`
const IN_FRONT = [
  String.raw`(?:!|if|then|else|elif|do|while|until|time|exec|command|nohup|env|sudo${OPTIONS}|caffeinate${OPTIONS}|nice(?: -n \S+)?)\s+`,
  String.raw`\w+=(?:"[^"]*"|'[^']*'|[^\s"'])*\s+`,
  String.raw`g?timeout${OPTIONS}\s+\d\S*\s+`,
  String.raw`xargs(?:\s+-\w+(?:\s+(?:\d+|\{\}))?)*\s+`,
  String.raw`(?:npx|bunx|uvx|pnpm (?:dlx|exec)|yarn dlx|pipx run|bundle exec)${OPTIONS}\s+`,
  String.raw`(?:uv|poetry|pipenv|pdm|hatch|rye) run(?:\s+--(?:with|python|group|extra|package|env-file|directory|project)\s+\S+|\s+-{1,2}[\w-]+(?:=\S+)?)*\s+`,
  String.raw`(?:conda|mamba) run(?:\s+-[np]\s+\S+)?${OPTIONS}\s+`,
  String.raw`docker(?:-|\s+)compose(?:\s+(?:-f|-p|--profile|--env-file)\s+\S+)*\s+(?:exec|run)(?:\s+(?:-[eu]\s+\S+|-\S+))*\s+[\w.-]+\s+`,
  String.raw`(?:docker|podman) exec(?:\s+(?:-[euw]\s+\S+|-\S+))*\s+\S+\s+`,
  String.raw`kubectl exec\s[^\n]*?\s--\s+`,
].map(words => new RegExp(`^(?:${words})(?=\\S)`))

/** The simple commands of a line, in order, each without what stands in front of it. Quoted text stays in one piece. */
function commandsIn(line: string): string[] {
  const parts: string[] = []
  let part = ''
  let quote = ''

  for (let i = 0; i < line.length; i += 1) {
    const char = line[i] ?? ''
    const last = part.at(-1) ?? ' '

    if (char === '\\' && quote !== "'") {
      i += 1
      part += line[i] === '\n' ? ' ' : char + (line[i] ?? '')
    } else if (quote !== '') {
      quote = char === quote ? '' : quote
      part += char
    } else if (char === '"' || char === "'") {
      quote = char
      part += char
    } else if (char === '#' && /\s/.test(last)) {
      while (i + 1 < line.length && line[i + 1] !== '\n') {
        i += 1
      }
    } else if (/[;|\n(){}`]/.test(char) || (char === '&' && last !== '>' && last !== '<' && line[i + 1] !== '>')) {
      // `${NAME}` is a word, not a group.
      if (char === '{' && last === '$') {
        const end = line.indexOf('}', i)
        part += line.slice(i, end < 0 ? line.length : end + 1)
        i = end < 0 ? line.length : end
      } else {
        parts.push(part)
        part = ''
      }
    } else {
      part += char
    }
  }

  return [...parts, part].flatMap(bare).filter(text => text !== '')
}

function bare(text: string): string[] {
  let rest = text.trim()

  for (let before = ''; before !== rest; ) {
    before = rest
    // A program is known by its own name, wherever it lies.
    rest = rest.replace(/^(?:"([^"\n]*)"|'([^'\n]*)')(?=\s|$)/, (_all, a, b) => String(a ?? b).replace(/^.*\//, ''))
    rest = rest.replace(/^[^\s"'=<>]*\/(?=[^\s/])/, '')
    rest = rest.replace(/^(?:python[\d.]+|\$\{?\w*py(?:thon)?\w*\}?)(?=\s)/i, 'python')
    rest = rest.replace(/^coverage run(?=\s)/, 'python')
    rest = rest.replace(/^git(?:\s+(?:-[cC]\s+(?:"[^"]*"|'[^']*'|\S+)|--no-pager|--git-dir\S*))+/, 'git')
    rest = IN_FRONT.reduce((words, front) => words.replace(front, ''), rest)
  }

  const inner = /^(?:ba|z)?sh\s+-\w*c\s+(["'])([\s\S]*)\1/.exec(rest)?.[2]

  return inner === undefined ? [rest] : commandsIn(inner)
}

type Sign = (command: string) => boolean
const RUN_OPTIONS = String.raw`(?: --?(?:prefix|filter|cwd|dir)[ =]\S+| -[Cw] \S+| -\w+)*`
const RUN = String.raw`(?:npm|pnpm|yarn|bun|deno)${RUN_OPTIONS}(?: workspace \S+)?(?: run${RUN_OPTIONS})?`

/** A command by its first words, called straight or as a Python module. */
const command = (words: string): Sign => {
  const known = new RegExp(`^(?:python(?:\\s+-(?!m\\b)\\S+)* -m )?(?:${words})(?![\\w-])`)

  return text => known.test(text)
}

const SCRIPT = /^(?:(?:python|bash|sh|zsh|node|tsx|ts-node|bun|deno run|go run|accelerate launch|torchrun|deepspeed|modal run|sbatch|make|source|\.)(?:\s+-{1,2}[\w-]+(?:=\S+|\s+\d+)?)*\s+(?:"([^"]+)"|'([^']+)'|([^\s"'<>]+))|([\w.-]+\.(?:sh|py))(?=\s|$))/

/** A script known by a word in its own name, or in its folder's. */
const script = (words: string): Sign => {
  const known = new RegExp(`(?<![a-z])(?:${words})`, 'i')

  return text => {
    const [, a, b, c, d] = SCRIPT.exec(text) ?? []
    const path = a ?? b ?? c ?? d

    return path !== undefined && !/^-/.test(path) && known.test(path.replace(/\.(?=\w+\.)|\.(?!\w+$)/g, '/').split('/').slice(-2).join('/'))
  }
}

const TESTS = command(
  String.raw`${RUN} (?:test|e2e)\S*|(?:cargo|go|swift|dotnet|mix|make|gradle|gradlew|mvn|claude plugin|rails|deno|bun|artisan|forge|deepeval) test|(?:cargo )?nextest|(?:mvn|gradle|gradlew|mvnw)(?: -\S+)* (?:test|verify|check)|mvnw test|php artisan test|node (?:-\S+ )*--test|python (?:\S*/)?manage\.py test|jest|vitest|py\.?test|unittest|tox|nox|mocha|ava|rspec|phpunit|pest|playwright test|cypress run|ctest|newman run|schemathesis|hurl|behave|cucumber`,
)
const LOADS = command(String.raw`k6|locust`)
const PRETENDS = /\s(?:--(?:dry-run|collect-only|co|version|help|list\w*|fixtures|markers|setup-plan)|-h|-V)(?=\s|$)/
const isPush: Sign = text => /^git push\b/.test(text) && !PRETENDS.test(text)
const isCommit: Sign = text => /^git commit\b/.test(text) && !PRETENDS.test(text)
const isTest: Sign = text => TESTS(text) && !PRETENDS.test(text)

// Commands that say what the work is. In a line of several the first of these that fits wins, so what says most comes first.
const COMMANDS: [Sign, Work][] = [
  [script('eval|bench|scor(?:e|ing)|judge'), 'evaluating'],
  [command(String.raw`deepeval|lm_eval|lm-eval|lighteval|inspect eval|promptfoo|ragas|claude plugin eval|tensorboard|wandb|mlflow|wrk|ab|hey|vegeta|hyperfine|py-spy|cProfile|pyinstrument|scalene|memray`), 'evaluating'],
  [TESTS, 'testing'],
  [LOADS, 'testing'],
  [script('train|fine_?-?tun|sft|dpo|grpo|lora(?![a-z])'), 'training'],
  [command(String.raw`accelerate launch|torchrun|deepspeed|torch\.distributed\S*|axolotl|llamafactory-cli train|mlx_lm\.lora`), 'training'],
  [script('migrat|seed|backfill|init_?-?db|create_?tables|(?:reset|setup)_?db'), 'querying'],
  [script('preprocess|dataset|prepare|tokeni[sz]e|embed|ingest|etl(?![a-z])|clean_|chunk|re_?index|index_|scrap(?:e|ing)|crawl'), 'sorting'],
  [command(String.raw`dvc|airflow|dagster|prefect|spark-submit|kafka-\w+\S*|luigi`), 'sorting'],
  [script('tests?(?![a-z])|smoke'), 'testing'],
  [command(String.raw`(?:hf|huggingface-cli|kaggle [\w-]+) download|ollama pull|git (?:lfs pull|clone|submodule)|gh repo clone|wget|aria2c|aws s3 (?:cp|sync)|gsutil|curl(?!.*\s(?:-X|-w|-d|--data\S*|--write-out)\s)(?=.*\s(?:-(?!-)\w*O|--remote-name|(?:-(?!-)\w*o|--output)\s+(?!/dev/null|-(?:\s|$))))`), 'installing'],
  [script('infer|generat|predict|chat|agent|prompt'), 'chatting'],
  [command(String.raw`ollama run|llama-cli|llama-server|vllm|mlx_lm\.generate|llm|claude (?:-p|--print)`), 'chatting'],
  [command(String.raw`python (?:\S*/)?manage\.py (?:\w*migrat\w*|loaddata|dumpdata|dbshell|flush|inspectdb)|(?:rails|rake|php artisan) (?:db|migrate)\S*|flask db|alembic|prisma|drizzle-kit|knex|typeorm|sequelize|flyway|liquibase|goose|dbmate|sqlx|diesel|dbt|psql|pg_\w+|createdb|dropdb|mysql\w*|sqlite3|mongosh?|mongodump|mongorestore|redis-cli|duckdb|clickhouse\S*|bq|snowsql|supabase (?:db|migration)`), 'querying'],
  [command(String.raw`${RUN} (?:\S*:)?(?:migrat\w*|db|seed)(?::\S+)?`), 'querying'],
  [command(String.raw`${RUN} (?:install|add|ci|sync|i|update|upgrade|remove|uninstall)|yarn(?=\s*$)|(?:brew|pip3?|pipx|uv pip|uv|poetry|cargo|gem|bundle|pod|apt|apt-get|conda|mamba|composer|mise|asdf|nvm) (?:install|add|sync|update|upgrade|lock|remove|uninstall|require)|(?:conda|mamba)(?: env)? create|(?:uv |virtual)?venv|go (?:mod|get|install)|dotnet restore|corepack`), 'installing'],
  [command(String.raw`git (?:merge|rebase|cherry-pick|mergetool)`), 'reviewing'],
  [command(String.raw`${RUN} (?:deploy|release)\S*|npm publish|vercel|netlify|fly(?:ctl)?|wrangler|firebase deploy|modal deploy|railway|render|cdk|serverless|sls|supabase functions deploy|terraform|tofu|terragrunt|pulumi|helm|helmfile|kubectl|minikube|kind|k9s|kustomize|skaffold|argocd|eksctl|gcloud|aws|az|heroku|ansible\S*|sam deploy|systemctl|service|nginx|caddy|ssh|scp|rsync(?=.*\s\S+:)|pm2|docker|docker-compose|podman|gh (?:workflow|release)`), 'deploying'],
  [script('deploy|release|provision'), 'deploying'],
  [command(String.raw`git (?:diff|show|log|blame)|gh pr`), 'reviewing'],
  [command(String.raw`(?:gradlew?|mvnw?) (?:\S+:)?(?:bootRun|run)`), 'running'],
  [command(String.raw`${RUN} (?:\S*:)?(?:build|compile|typecheck|type-check|tsc)\S*|make(?! -n)|cmake|ninja|meson|bazel|tsc|xcodebuild|gradle|gradlew|mvn|mvnw|(?:cargo|go|swift|next|vite|uv|poetry|hatch|dotnet|sam|turbo|nx) (?:build|run-many)|python setup\.py|build|cargo check|go (?:vet|generate)|protoc|buf|webpack|esbuild|tsup|rollup|maturin|pyinstaller|cython|gcc|clang|g\+\+|rustc|javac`), 'building'],
]

// Commands that come along with nearly any work, so these count only when a line holds none of the above and writes no file.
const ALONG: [Sign, Work][] = [
  [command(String.raw`${RUN} (?:\S*:)?(?:dev|start|serve|preview)\S*|uvicorn|gunicorn|hypercorn|celery|rq|flask run|fastapi (?:dev|run)|streamlit run|langgraph dev|next (?:dev|start)|vite|http\.server|rails s\w*|jupyter\S*|papermill|marimo|nvidia-smi|nvtop|gpustat|rocm-smi|asitop`), 'running'],
  [command(String.raw`git (?:mv|rm|apply|am)|patch`), 'typing'],
  [command('git grep'), 'searching'],
  [command('git|gh|hub|glab'), 'reviewing'],
  [command(String.raw`${RUN} (?:lint|format|fmt)\S*|eslint|prettier|ruff|black|isort|biome|mypy|pyright|cargo (?:fmt|clippy|clean)|gofmt|rm|trash`), 'running'],
  [command(String.raw`curl|https?|xh|grpcurl|wscat|websocat|open https?:\S*`), 'browsing'],
  [command('cp|mv'), 'typing'],
  [command('sleep|wait'), 'thinking'],
  [command('screencapture'), 'browsing'],
  [command('grep|egrep|rg|find|fd|ag|ack|which|whereis|locate|mdfind|graphify query'), 'searching'],
  [command('cat|bat|head|tail|less|more|sed|awk|jq|yq|nl|cut|sort|uniq|column|ls|tree|wc|du|df|stat|file|diff|cmp|journalctl'), 'reading'],
  [command('touch|mkdir'), 'typing'],
]

// Files he knows, by their names: when written, and when only read.
const WRITES: [RegExp, Work][] = [
  [/\.(?:csv|tsv|jsonl|parquet)$/i, 'sorting'],
  [/\.(?:sql|prisma)$|(?:^|\/)(?:migrations?|alembic)\/.*\.\w+$/i, 'querying'],
  [
    /(?:^|\/)(?:Dockerfile[\w.-]*|[\w.-]+\.dockerfile|(?:docker-)?compose[\w.-]*\.ya?ml|Procfile|Caddyfile|Jenkinsfile|nginx[\w.-]*\.conf|fly\.toml|vercel\.json|netlify\.toml|render\.yaml|railway\.\w+|wrangler\.\w+|serverless\.ya?ml|\.gitlab-ci\.yml)$|(?:^|\/)\.github\/workflows\/|(?:^|\/)(?:k8s|kubernetes|helm|charts)\/.*\.(?:ya?ml|tpl)$|\.(?:tf|tfvars)$/i,
    'deploying',
  ],
]
const READS: [RegExp, Work][] = [
  [/\.pdf$/i, 'studying'],
  [/\.(?:csv|tsv|jsonl|parquet)$/i, 'sorting'],
]
const PAPERS = /arxiv|openreview|aclanthology|semantic_?scholar|papers?\b|\.pdf\b/i

// Files written from a command: a text sent into one, an edit in place, a script that saves what it changed.
const INTO_FILE = /(?:\bcat\b(?=[^\n]*<<)[^\n]*?>>?|\btee(?: -a)?(?=[^\n]*<<))\s*["']?([^\s"'<>|;&]+)/
const IN_PLACE = /(?:^|[;&|(\n])\s*(?:sed|perl)\s[^\n;|]*-\w*i\b/
const SAVES = /<<[\s\S]*(?:\.write_text\(|writeFile(?:Sync)?\(|open\([^)\n]*,\s*['"][wa]b?['"])/
const PRINTS = /^(?:echo|printf)\s.*[^\d&>]>>?\s*["']?(?!\/dev\/|&)([^\s"'<>|;&]+)["']?$/

/** The kind of file a command writes: its name, or nothing to tell it by, or undefined if it writes none. */
function writtenBy(raw: string, commands: string[]): string | undefined {
  const target = INTO_FILE.exec(raw)?.[1] ?? commands.map(text => PRINTS.exec(text)?.[1]).find(name => name !== undefined)

  return target ?? (IN_PLACE.test(raw) || SAVES.test(raw) ? '' : undefined)
}

// Other tools, by name. Again the first that fits. A word counts where it begins: `list_files`, not `playlist`.
const word = (words: string) => new RegExp(`(?<![a-zA-Z])(?:${words})|(?<=[a-z])(?:${words.replace(/(^|\|)([a-z])/g, (_all, bar, letter) => bar + letter.toUpperCase())})`)
const TOOLS: [RegExp, Work][] = [
  [/^AskUserQuestion$/, 'asking'],
  [/^(?:Agent|Task|Workflow)$|start_session/, 'delegating'],
  [/^(?:Todo|Task(?:Create|Update|List|Get)|EnterPlan|ExitPlan)|update_plan|plan_mode/, 'planning'],
  [/^(?:Monitor|TaskOutput|ScheduleWakeup|Cron)|scheduled_task|wait_for|wrap_up/, 'thinking'],
  [/screenshot|computer-use/i, 'browsing'],
  [/browser|chrome|playwright|^Web/i, 'browsing'],
  [/deploy/i, 'deploying'],
  [/github|gitlab|pull_request|merge_request|ccd_pr__/i, 'reviewing'],
  [/^SendMessage$|(?:send|reply|post|draft)_\w*|_send|_reply/i, 'thinking'],
  [/context7.*docs|_docs?__(?:get|read)|^Skill$/i, 'reading'],
  [/sql|database|migration|list_tables|query_logs|__db_/i, 'querying'],
  [/^(?:Grep|Glob|ToolSearch)$|resolve-library/, 'searching'],
  [word('search|find'), 'searching'],
  [/show_widget/, 'typing'],
  [word('edit|replace|insert|write|create_text'), 'typing'],
  [word('read|get|list|query'), 'reading'],
  [word('run|stop|exec\\w*'), 'running'],
]

const textOf = (call: object, key: string): string => {
  const value = (call as Record<string, unknown>)[key]

  return typeof value === 'string' ? value : ''
}
const first = (table: [RegExp, Work][], text: string) => table.find(([about]) => about.test(text))?.[1]
const firstOf = (table: [Sign, Work][], commands: string[]) => table.find(([fits]) => commands.some(fits))?.[1]

const LONG = 8000 // characters: more than anyone needs to tell what a command is about

/** A long text's beginning and end, which say what it does. */
const ends = (text: string) => (text.length <= LONG ? text : `${text.slice(0, LONG * 0.75)}\n${text.slice(-LONG * 0.25)}`)

/** A shell call's command, without the texts fed to it, which may name any command. */
export function commandOf(tool: string, call: object): string {
  if (tool !== 'Bash') {
    return ''
  }

  const lines: string[] = []
  const waiting: string[] = [] // the marks that end the texts now being fed
  const isEnd = (line: string) => line.trim().replace(/[)"'`;]+$/, '') === waiting[0]
  const all = textOf(call, 'command').split('\n')
  const left = new Set(all.map(line => line.trim().replace(/[)"'`;]+$/, '')))

  for (const line of all) {
    if (waiting.length > 0) {
      if (isEnd(line)) {
        waiting.shift()
        lines.push(line.trim().replace(/^\w+/, ''))
      }
      continue
    }

    lines.push(line)

    if (line.length < LONG) {
      // A text whose end never comes is still being written: it is left as it is.
      waiting.push(...[...line.matchAll(/(?<!<)<<-?\s*(['"]?)(\w+)\1/g)].map(([, , mark = '']) => mark).filter(mark => left.has(mark)))
    }
  }

  return ends(lines.join('\n'))
}

/** What he does while a tool runs. After a failure, going through the code is debugging. */
export function workOf(tool: string, call: object, isBroken = false): Work {
  const file = textOf(call, 'file_path') || textOf(call, 'notebook_path')

  switch (tool) {
    case 'Bash': {
      const commands = commandsIn(commandOf(tool, call))
      const work = firstOf(COMMANDS, commands)

      if (work !== undefined) {
        return work
      }

      const written = writtenBy(ends(textOf(call, 'command')), commands)

      return written === undefined ? (firstOf(ALONG, commands) ?? 'running') : (first(WRITES, written) ?? (isBroken ? 'debugging' : 'typing'))
    }
    case 'Edit':
    case 'Write':
      return first(WRITES, file) ?? (isBroken ? 'debugging' : 'typing')
    case 'NotebookEdit':
      return isBroken ? 'debugging' : 'typing'
    case 'Read':
      return first(READS, file) ?? (isBroken ? 'debugging' : 'reading')
    case 'WebFetch':
    case 'WebSearch':
      return PAPERS.test(`${textOf(call, 'url')} ${textOf(call, 'query')}`) ? 'studying' : 'browsing'
    default:
      return first(TOOLS, tool) ?? 'thinking'
  }
}

const DRAFT_ENOUGH = 40 // characters of a command, before it says much

/** What is known of a call while Claude still writes it, from the start of its arguments: undefined if too little. */
export function draftOf(tool: string, json: string, isBroken = false): Work | undefined {
  // The sign with the question mark is for a question you can answer.
  if (tool === 'AskUserQuestion') {
    return undefined
  }

  const call: Record<string, string> = {}
  let isWhole = true

  for (const [, key = '', text = '', end] of json.matchAll(/"(\w+)"\s*:\s*"((?:[^"\\]|\\.)*)("?)/g)) {
    isWhole = end !== ''
    // Half a path names the wrong file; half a command already tells.
    if (isWhole || key === 'command') {
      try {
        call[key] = JSON.parse(`"${text}"`) as string
      } catch {
        // Cut in the middle of a sign: the next look has more.
      }
    }
  }

  if (tool !== 'Bash') {
    return workOf(tool, call, isBroken)
  }

  const { command = '' } = call

  if (command === '' || (command.length < DRAFT_ENOUGH && isWhole === false)) {
    return undefined
  }

  // A text being fed to a command, with its end still to come.
  const line = commandOf('Bash', { command })
  const open = /<<-?\s*(['"]?)\w+\1[^\n]*\n/.exec(line)
  const isFeeding = open !== null && !isWhole
  const work = workOf('Bash', { command: isFeeding ? line.slice(0, open.index + open[0].length) : command }, isBroken)

  if (isFeeding && ['running', 'reading', 'searching', 'thinking'].includes(work)) {
    return isBroken ? 'debugging' : 'typing'
  }

  return work === 'running' ? undefined : work
}

type Ran = { deny?: string; isError?: boolean; result?: unknown; text?: string }
const FAILED = /\b[1-9]\d* (?:fail(?:ed|ures?|ing)?|errors?)\b|\bFAIL(?:ED)?\b|\[rejected\]|^(?:error|fatal):/m
// It went well, but nothing was done.
const NO_TESTS = /no tests? (?:ran|found|to run)|collected 0 items|\bRan 0 tests/i
const NO_PUSH = /Everything up-to-date/
const NO_COMMIT = /nothing (?:added )?to commit|no changes added to commit/
const CRASHED = /^Traceback \(most recent call last\)|^\w*(?:Error|Exception): /m

/** What it printed: a command that failed says it in `text` alone. */
function outputOf({ result, text }: Ran): { text: string; isUnfinished: boolean } {
  const { stdout, stderr, backgroundTaskId, interrupted } = (typeof result === 'object' && result !== null
    ? result
    : { stdout: result }) as Record<string, unknown>

  return { text: `${String(stdout ?? '')}\n${String(stderr ?? '')}\n${text ?? ''}`, isUnfinished: backgroundTaskId !== undefined || interrupted === true }
}

/** What a finished command is worth: nothing if it failed, or still runs in the background. */
export function winOf(line: string, ran: object): Win | undefined {
  const { deny, isError } = ran as Ran
  const { text, isUnfinished } = outputOf(ran as Ran)

  if (deny !== undefined || isUnfinished || isError === true) {
    return undefined
  }

  const commands = commandsIn(line)
  const win = commands.some(isPush) ? 'rocket' : commands.some(isTest) ? 'trophy' : undefined

  if (win !== undefined && !FAILED.test(text) && !(win === 'rocket' ? NO_PUSH : NO_TESTS).test(text)) {
    return win
  }

  // A commit's own message may speak of errors, so its output is not searched for them.
  return win === undefined && commands.some(isCommit) && !NO_COMMIT.test(text) ? 'commit' : undefined
}

// The runs that say whether the code works.
const PROOFS: ReadonlySet<Work> = new Set<Work>(['testing', 'building', 'training', 'evaluating', 'sorting', 'chatting', 'running'])

/** Whether the code is broken after a command, or what was known before if the command does not tell. */
export function isBrokenAfter(work: Work, ran: object, wasBroken: boolean): boolean {
  const { deny, isError } = ran as Ran
  const { text, isUnfinished } = outputOf(ran as Ran)

  if (!PROOFS.has(work) || deny !== undefined || isUnfinished) {
    return wasBroken
  }

  const isCrash = CRASHED.test(text)

  // Any plain command may end badly for reasons of its own; a crash is what counts there.
  if (work === 'running') {
    return isCrash || wasBroken
  }

  return isError === true || isCrash || (work === 'testing' && FAILED.test(text))
}
