// What a tool call is about, so that the pet can act it out.
import type { Win, Work } from '../../../types'
import { SHELLS } from '../../skins/hooks/shell'

// What may stand in front of the command itself, and says nothing about it.
// A bare `--` ends the options, and is skipped too.
const OPTIONS = String.raw`(?:\s+-{1,2}\w[\w-]*(?:=\S+)?)*(?:\s+--(?=\s))?`
const IN_FRONT = [
  String.raw`(?:!|if|then|else|elif|do|while|until|time|exec|command|nohup|env|sudo${OPTIONS}|caffeinate${OPTIONS}|nice(?: -n \S+)?)\s+`,
  String.raw`\w+=(?:"[^"]*"|'[^']*'|[^\s"'])*\s+`,
  String.raw`g?timeout${OPTIONS}\s+\d\S*\s+`,
  String.raw`xargs(?:\s+-\w+(?:\s+(?:\d+|\{\}))?)*\s+`,
  String.raw`(?:npx|bunx|uvx|pnpm (?:dlx|exec)|yarn dlx|pipx run|bundle exec|fvm)${OPTIONS}\s+`,
  String.raw`(?:uv|poetry|pipenv|pdm|hatch|rye) run(?:\s+--(?:with|python|group|extra|package|env-file|directory|project)\s+\S+|\s+-{1,2}[\w-]+(?:=\S+)?)*\s+`,
  String.raw`(?:conda|mamba) run(?:\s+-[np]\s+\S+)?${OPTIONS}\s+`,
  String.raw`docker(?:-|\s+)compose(?:\s+(?:-f|-p|--profile|--env-file)\s+\S+)*\s+(?:exec|run)(?:\s+(?:-[eu]\s+\S+|-\S+))*\s+[\w.-]+\s+`,
  String.raw`(?:docker|podman) exec(?:\s+(?:-[euw]\s+\S+|-\S+))*\s+\S+\s+`,
  String.raw`kubectl exec\s[^\n]*?\s--\s+`,
  // perl's alarm is the timeout of a Mac, where there is no timeout command.
  String.raw`perl\s+-e\s+(?:'[^']*\bexec\s+@ARGV\b[^']*'|"[^"]*\bexec\s+\\?@ARGV\b[^"]*")(?:\s+(?:--|\d+))*\s+`,
].map(words => new RegExp(`^(?:${words})(?=\\S)`))

/**
 * The simple commands of a line, in order, each without what stands in front of it. Quoted text stays in one piece.
 * With `isFront`, what a lone `&` sends to the background is left out.
 */
function commandsIn(line: string, isFront = false): string[] {
  const parts: string[] = []
  let part = ''
  let quote = ''
  // Where the list a lone `&` would send to the background begins.
  let start = 0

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
        // `&&` and `|&` go on with the list.
        const isLone = char === '&' && line[i - 1] !== '&' && line[i - 1] !== '|' && line[i + 1] !== '&'

        if (isFront && isLone) {
          parts.length = start
        } else {
          parts.push(part)
        }

        part = ''
        start = /[;\n({]/.test(char) || isLone ? parts.length : start
      }
    } else {
      part += char
    }
  }

  return [...parts, part].flatMap(text => bare(text, isFront)).filter(text => text !== '')
}

function bare(text: string, isFront: boolean): string[] {
  let rest = text.trim()

  for (let before = ''; before !== rest; ) {
    before = rest
    // A program is known by its own name, wherever it lies.
    rest = rest.replace(/^(?:"([^"\n]*)"|'([^'\n]*)')(?=\s|$)/, (_all, a, b) => String(a ?? b).replace(/^.*\//, ''))
    rest = rest.replace(/^[^\s"'=<>]*\/(?=[^\s/])/, '')
    // Windows names a program with its extension: `pytest.exe` is `pytest`.
    rest = rest.replace(/^([\w+-]+)\.(?:exe|cmd|bat)(?=\s|$)/i, '$1')
    rest = rest.replace(/^(?:python[\d.]+|\$\{?\w*py(?:thon)?\w*\}?)(?=\s)/i, 'python')
    rest = rest.replace(/^coverage run(?=\s)/, 'python')
    rest = rest.replace(/^git(?:\s+(?:-[cC]\s+(?:"[^"]*"|'[^']*'|\S+)|--no-pager|--git-dir\S*))+/, 'git')
    rest = IN_FRONT.reduce((words, front) => words.replace(front, ''), rest)
  }

  const inner = /^(?:ba|z)?sh\s+-\w*c\s+(["'])([\s\S]*)\1/.exec(rest)?.[2]

  return inner === undefined ? [rest] : commandsIn(inner, isFront)
}

type Sign = (command: string) => boolean
const RUN_OPTIONS = String.raw`(?: --?(?:prefix|filter|cwd|dir)[ =][^-\s]\S*| -[Cw] [^-\s]\S*| -\w+)*`
const RUN = String.raw`(?:npm|pnpm|yarn|bun|deno)${RUN_OPTIONS}(?: workspace \S+)?(?: run${RUN_OPTIONS})?`

/** A command by its first words, called straight or as a Python module. */
const command = (words: string): Sign => {
  const known = new RegExp(`^(?:python(?:\\s+-(?!m\\b)\\S+)* -m )?(?:${words})(?![\\w.=-])`)

  return text => known.test(text)
}

// Either of several commands.
const either = (...signs: Sign[]): Sign => text => signs.some(sign => sign(text))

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

// Some tools run their tests as a script, or a game engine with a flag.
const runsTests = either(
  (text: string) => /^(?!.*install\.packages)Rscript\b.*\s-e\s.*(?:testthat|devtools::test)/.test(text),
  (text: string) => /^julia\b.*Pkg\.test/.test(text),
  (text: string) => /^godot\S*\b.*(?:-s\s+\S*addons\/gut|--test)/.test(text),
  (text: string) => /^(?:unity|Unity)\b.*-runTests|^UnrealEditor\S*\b.*Automation/.test(text),
)

const TESTS = either(
  command(String.raw`${RUN} (?:test|e2e)\S*|(?:npm|pnpm|yarn) t|cargo t|(?:cargo|go|swift|dotnet|mix|make|gradle|gradlew|mvn|claude plugin|rails|deno|bun|artisan|forge|deepeval) test`),
  command(String.raw`(?:cargo )?nextest|(?:mvn|gradle|gradlew|mvnw)(?: -\S+)* (?:test|verify|check)|mvnw test|php artisan test|node (?:-\S+ )*--test`),
  command(String.raw`python (?:\S*/)?manage\.py test|jest|vitest|py\.?test|unittest|tox|nox|mocha|ava|rspec|phpunit|pest|playwright test`),
  command(String.raw`cypress run|ctest|newman run|schemathesis|hurl|behave|cucumber`),
  command(String.raw`(?:flutter|dart|sbt|lein|mill|zig|elixir|stack|cabal|dune|bazel|bazelisk|buck2|crystal|nim|truffle|hardhat|zig build) test`),
  command(String.raw`(?:anchor|brownie|ape|pio|platformio|catkin|molecule|terraform|tofu|helm|dbt|nx|turbo|lerna|moon) test`),
  command(String.raw`colcon test(?:-result)?|aptos move test|sui move test|xcodebuild\b(?:\s+\S+)*?\s+(?:test|test-without-building)(?=\s|$)`),
  command(String.raw`detox test|maestro test|patrol test|bats|busted|robot|pabot|wdio|testcafe|karma|jasmine|tap|web-test-runner|wtr`),
  command(String.raw`stryker|mutmut|pytest-watch|ptw|nosetests|prove`),
  command(String.raw`gradlew? (?:\S+:)?(?:connected\w*Test|test\w*Test)`),
  command(String.raw`kitchen (?:test|verify)|inspec exec|conftest test|opa test|(?:west )?twister|R CMD check|echidna|medusa fuzz|codecept|paratest`),
  runsTests,
)
const LOADS = command(String.raw`k6|locust|artillery|gatling|jmeter|siege|h2load|oha|bombardier|autocannon`)
const PRETENDS = /\s(?:--(?:dry-run|collect-only|co|version|help|list[\w-]*|fixtures|markers|setup-plan)|-h|-V)(?=\s|$)/
// Quoted text, such as a commit message, is what the command says, not a flag of it: it is emptied before the flags are read.
const unquoted = (text: string): string =>
  text.replace(/\\.|"(?:\\.|[^"\\])*"|'[^']*'|\$\([^()]*\)/g, part => (part.startsWith('\\') ? part : '""'))
// `--delete`, `-d`, or only `:name` after the remote: the push takes a branch away and sends nothing.
const DELETES = /\s(?:--delete|-[a-zA-Z]*d[a-zA-Z]*)(?=\s|$)|^git push(?:\s+-\S+)*\s+[^-\s]\S*(?:\s+(?:-\S+|[\d&]*>+\s*[^\s>]\S*))*\s+:\S+(?:\s+(?::\S+|-\S+|[\d&]*>+\s*[^\s>]\S*))*\s*$/
// `-n` is a dry run for a push, though for a commit it is --no-verify and a real commit.
const isPush: Sign = text => {
  const bare = unquoted(text)

  return /^git push\b/.test(bare) && !PRETENDS.test(bare) && !DELETES.test(bare) && !/\s-[a-zA-Z]*n[a-zA-Z]*(?=\s|$)/.test(bare)
}
const isCommit: Sign = text => /^git commit\b/.test(text) && !PRETENDS.test(unquoted(text))
// A merge that is only queued for later (`--auto`) has not merged anything yet.
const isMerge: Sign = text => {
  const bare = unquoted(text)

  return /^(?:gh pr|glab mr) merge\b/.test(bare) && !PRETENDS.test(bare) && !/\s--(?:auto|disable-auto)\b/.test(bare)
}
const NO_MERGE = /not mergeable|already merged|merge queue|^GraphQL:|HTTP [45]\d\d|^X /m
// Set-up and dry runs: they run no test, whatever the words say.
const SET_UP = /^(?:tap|karma|jasmine|codecept|stryker|wdio|mutmut|vitest|tox) (?:init|config|report|results|show|install|help|stop|list)(?=\s|$)/
const TESTS_NOTHING = /\s(?:-{1,2}dump-config|-?-dry(?:-?run)?(?:=\S+)?|--build-only|--cmake-only|--no-run|--without-testing|-help|-showTestPlans)(?=\s|$)/
// A bats count, and a list of tests, run none.
const SETUP = either(
  text => SET_UP.test(text),
  text => TESTS_NOTHING.test(text),
  text => /^(?:colcon test-result\b|robot$)/.test(text),
  text => /^bats\b.*\s(?:--count|-c)(?=\s|$)/.test(text),
  text => /^(?:swift test|(?:cargo )?nextest) list(?=\s|$)/.test(text),
)
const isTest: Sign = text => TESTS(text) && !PRETENDS.test(text) && !SETUP(text)

// ImageMagick's convert and identify, only when an image or a PDF is named.
const IMAGE_TOOL: Sign = text =>
  /^(?:convert|identify)(?![\w.=-])/.test(text) && /\.(?:png|jpe?g|gif|svg|webp|tiff?|ico|heic|avif|bmp|pdf)(?!\w)/i.test(text)

// Commands that say what the work is. In a line of several the first of these that fits wins, so what says most comes first.
const COMMANDS: [Sign, Work][] = [
  [script('eval|bench|scor(?:e|ing)|judge'), 'evaluating'],
  [command(String.raw`deepeval|lm_eval|lm-eval|lighteval|inspect eval|promptfoo|ragas|claude plugin eval|tensorboard|wandb|mlflow|wrk|ab|hey|vegeta|hyperfine|py-spy|cProfile|pyinstrument|scalene|memray`), 'evaluating'],
  [command(String.raw`lighthouse|lhci|${RUN} (?:\S*:)?bench\S*|${RUN} analyze\S*|cargo bench|go tool (?:pprof|trace)|perf|valgrind`), 'evaluating'],
  [command(String.raw`heaptrack|flamegraph|samply|instruments|xcrun xctrace|clinic|0x`), 'evaluating'],
  [command(String.raw`source-map-explorer|promtool|logcli|datadog\S*|sentry-cli`), 'evaluating'],
  [TESTS, 'testing'],
  [LOADS, 'testing'],
  [script('train|fine_?-?tun|sft|dpo|grpo|lora(?![a-z])'), 'training'],
  [command(String.raw`accelerate launch|torchrun|deepspeed|torch\.distributed\S*|axolotl|llamafactory-cli train|mlx_lm\.lora`), 'training'],
  [command(String.raw`sbatch|srun|yolo train|nemo|kohya\S*|autotrain|ludwig train`), 'training'],
  [script('migrat|seed|backfill|init_?-?db|create_?tables|(?:reset|setup)_?db'), 'querying'],
  [script('preprocess|dataset|prepare|tokeni[sz]e|embed|ingest|etl(?![a-z])|clean_|chunk|re_?index|index_|scrap(?:e|ing)|crawl'), 'sorting'],
  [command(String.raw`dvc|airflow|dagster|prefect|spark-submit|kafka-\w+\S*|luigi`), 'sorting'],
  [command(String.raw`snakemake|nextflow|cwltool|meltano|singer|great_expectations|soda scan|beam|flink|nifi|kedro|metaflow|samtools`), 'sorting'],
  [command(String.raw`bcftools|bedtools|bwa|bowtie2|STAR|gatk|fastqc|multiqc|blastn|blastp|ogr2ogr|ogrinfo|gdal\S*|tippecanoe`), 'sorting'],
  [command(String.raw`spark-shell|spark-sql|pyspark|csv\w+|xsv|qsv|mlr`), 'sorting'],
  [script('tests?(?![a-z])|smoke'), 'testing'],
  // The new kinds: before installing and deploying, so that a security scan is not a download.
  [command(String.raw`godot\S*(?:\s+\S+)*?\s--export\S*`), 'building'],
  [command(String.raw`semgrep|trivy|grype|syft|snyk|gitleaks|trufflehog|detect-secrets|git-secrets|bandit|safety (?:check|scan)`), 'securing'],
  [command(String.raw`pip-audit|(?:npm|pnpm|yarn|bun)(?: run)? audit|cargo (?:audit|deny|vet)|bundle audit|bundler-audit|brakeman|gosec`), 'securing'],
  [command(String.raw`govulncheck|checkov|tfsec|terrascan|kics|kube-bench|kube-hunter|kubescape|kubesec|docker scout|dockle|cosign`), 'securing'],
  [command(String.raw`osv-scanner|dependency-check|codeql|sonar-scanner|zap(?:\.sh|-\S+)?|zaproxy|nikto|nuclei|nmap|masscan|sqlmap|ffuf|gobuster|dirb`), 'securing'],
  [command(String.raw`wfuzz|hydra|john|hashcat|msfconsole|msfvenom|burpsuite|testssl\S*|sslyze|sslscan|lynis`), 'securing'],
  [command(String.raw`slither|mythril|myth|wireshark|tshark|tcpdump|yara`), 'securing'],
  [command(String.raw`volatility\S*|vol|radare2|r2|ghidra\S*|analyzeHeadless|binwalk|objdump|claude-security`), 'securing'],
  [command(String.raw`godot\S*|unity|Unity|unity-editor|unityhub|UnrealEditor\S*|UE4Editor|RunUAT\S*|love|butler|steamcmd|bevy`), 'playing'],
  [command(String.raw`defold|bob\.jar|gamemaker|igor|pygame\S*|pygbag|renpy|minecraft`), 'playing'],
  [command(String.raw`arduino|arduino-cli|arduino-ide|(?:pio|platformio)(?!\s+pkg)|idf\.py|esptool(?:\.py)?|espflash|probe-rs`), 'wiring'],
  [command(String.raw`cargo (?:flash|embed)|openocd|west (?:build|flash|debug|update)|avrdude|dfu-util|st-flash|st-info|stm32\S*`), 'wiring'],
  [command(String.raw`JLinkExe|JLink\S*|nrfjprog|nrfutil|picotool|mpremote|ampy|rshell|circup|tinygo|minicom|picocom|screen /dev/\S+`), 'wiring'],
  [command(String.raw`kicad-cli|ngspice|yosys|nextpnr\S*|iverilog|verilator|vvp|vivado|quartus\S*|ghdl|openFPGALoader|bitbake`), 'wiring'],
  [command(String.raw`make menuconfig|ros2|roslaunch|rosrun|roscore|colcon build|catkin_make|catkin build|gazebo|gz|i2cdetect`), 'wiring'],
  [command(String.raw`gpio\S*`), 'wiring'],
  [command(String.raw`flutter (?:run|install|drive|attach|emulators|devices|logs)`), 'launching'],
  [command(String.raw`xcrun (?:simctl|devicectl|altool|notarytool|testflight)|adb|emulator|avdmanager|sdkmanager|bundletool|fastlane`), 'launching'],
  [command(String.raw`expo (?:start|run:\S+|publish)|eas (?:build|submit|update)|react-native (?:run-\w+|start|log-\w+)`), 'launching'],
  [command(String.raw`(?:cap|capacitor|ionic capacitor|ionic cordova|cordova|ionic) (?:run|open|sync|emulate)|tauri (?:android|ios)`), 'launching'],
  [command(String.raw`ios-deploy|idb|scrcpy|shorebird|codepush|appcenter|gradlew? (?:\S+ )*?(?:\S*:)?install(?:Debug|Release)`), 'launching'],
  [either(command('magick|mogrify|montage'), IMAGE_TOOL), 'designing'],
  [command(String.raw`inkscape|gimp|blender|openscad|freecad\S*|ffmpeg|ffprobe|svgo|rsvg-convert|cairosvg|cwebp|avifenc|pngquant`), 'designing'],
  [command(String.raw`optipng|oxipng|jpegoptim|sips|qlmanage|exiftool|potrace|figma\S*|style-dictionary|remotion|manim|sox|lilypond`), 'designing'],
  [command(String.raw`povray|gltf-\S*|gltfpack|iconutil|svgr|storybook|${RUN} (?:build-)?storybook|chromatic`), 'designing'],
  [command(String.raw`mkdocs|sphinx-\w+|docusaurus|vitepress|vuepress|mdbook|hugo|jekyll|eleventy|zensical|pandoc|quarto`), 'publishing'],
  [command(String.raw`jupyter-book|asciidoctor\S*|antora|typst|latexmk|pdflatex|xelatex|lualatex|tectonic|bibtex|biber|latexdiff`), 'publishing'],
  [command(String.raw`texcount`), 'publishing'],
  [command(String.raw`typedoc|jsdoc|doxygen|pdoc|rustdoc|cargo doc|go doc|godoc|dart doc|swift package generate-documentation|docc`), 'publishing'],
  [command(String.raw`redocly|marp|slidev|vale|markdownlint\S*|weasyprint|wkhtmltopdf|${RUN} docs\S*|make (?:docs|html|latexpdf|pdf)`), 'publishing'],
  [command(String.raw`hardhat(?!\s+node)|truffle(?!\s+test)|forge(?!\s+test)|cast|anvil|chisel|anchor(?!\s+test)|solana\S*|spl-token`), 'minting'],
  [command(String.raw`solc|vyper|brownie|ape|geth|near|starkli|scarb|sncast|aptos|sui|bitcoin-cli|lightning-cli|lncli|ipfs`), 'minting'],
  [command(String.raw`ganache\S*|subgraph|graph (?:codegen|build|deploy)|wagmi`), 'minting'],
  [command(String.raw`(?:hf|huggingface-cli|kaggle [\w-]+) download|ollama pull|git (?:lfs pull|clone|submodule)|gh repo clone|wget|aria2c|aws s3 (?:cp|sync)|gsutil|curl(?!.*\s(?:-X|-w|-d|--data\S*|--write-out)\s)(?=.*\s(?:-(?!-)\w*O|--remote-name|(?:-(?!-)\w*o|--output)\s+(?!/dev/null|-(?:\s|$))))`), 'installing'],
  [script('infer|generat|predict|chat|agent|prompt'), 'chatting'],
  [command(String.raw`ollama run|llama-cli|llama-server|vllm|mlx_lm\.generate|llm|claude (?:-p|--print)`), 'chatting'],
  [command(String.raw`python (?:\S*/)?manage\.py (?:\w*migrat\w*|loaddata|dumpdata|dbshell|flush|inspectdb)|(?:rails|rake|php artisan) (?:db|migrate)\S*|flask db|alembic|prisma|drizzle-kit|knex|typeorm|sequelize|flyway|liquibase|goose|dbmate|sqlx|diesel|dbt|psql|pg_\w+|createdb|dropdb|mysql\w*|sqlite3|mongosh?|mongodump|mongorestore|redis-cli|duckdb|clickhouse\S*|bq|snowsql|supabase (?:db|migration)`), 'querying'],
  [command(String.raw`${RUN} (?:\S*:)?(?:migrat\w*|db|seed)(?::\S+)?`), 'querying'],
  [command(String.raw`cqlsh|influx|cypher-shell|neo4j|etcdctl|sqlcmd|sqlplus|trino|presto|beeline|hive|athena|surreal|cockroach`), 'querying'],
  [command(String.raw`turso|planetscale|pscale|neonctl|litecli|pgcli|mycli|usql|atlas (?:schema|migrate)|sqlfluff|supabase gen`), 'querying'],
  [command(String.raw`hasura|dynamodb\S*|aws (?:dynamodb|rds|athena)|meilisearch|opensearch\S*|elasticsearch\S*`), 'querying'],
  [command(String.raw`${RUN} (?:install|add|ci|sync|i|update|upgrade|remove|uninstall)|yarn(?=\s*$)|(?:brew|pip3?|pipx|uv pip|uv|poetry|cargo|gem|bundle|pod|apt|apt-get|conda|mamba|composer|mise|asdf|nvm) (?:install|add|sync|update|upgrade|lock|remove|uninstall|require)|(?:conda|mamba)(?: env)? create|(?:uv |virtual)?venv|go (?:mod|get|install)|dotnet restore|corepack`), 'installing'],
  [command(String.raw`vcpkg|conan|nix-env|nix (?:develop|shell|profile)|port|choco|winget|scoop|dnf|yum|pacman|apk|zypper|snap`), 'installing'],
  [command(String.raw`flatpak|opam|luarocks|cpanm?|mix deps\.\S+|rebar3 get-deps|stack setup|cabal update|rustup|pyenv|rbenv|nodenv`), 'installing'],
  [command(String.raw`volta|sdk install|flutter pub|dart pub|swift package (?:resolve|update)|carthage|tuist install|xcodes|go work|expo install|(?:cap|cordova plugin|cordova platform|ionic cordova plugin) add|pio pkg install|platformio pkg install`), 'installing'],
  [command(String.raw`renv::restore`), 'installing'],
  [(text: string) => /^Rscript\b.*(?:install\.packages|renv::restore)/.test(text), 'installing'],
  [command(String.raw`git (?:merge|rebase|cherry-pick|mergetool)`), 'reviewing'],
  [command(String.raw`gh release (?:list|view)`), 'reviewing'],
  [command(String.raw`${RUN} (?:deploy|release)\S*|npm publish|vercel|netlify|fly(?:ctl)?|wrangler|firebase deploy|modal deploy|railway|render|cdk|serverless|sls|supabase functions deploy|terraform|tofu|terragrunt|pulumi|helm|helmfile|kubectl|minikube|kind|k9s|kustomize|skaffold|argocd|eksctl|gcloud|aws|az|heroku|ansible\S*|sam deploy|systemctl|service|nginx|caddy|ssh|scp|rsync(?=.*\s\S+:)|pm2|docker|docker-compose|podman|gh (?:workflow|release)`), 'deploying'],
  [command(String.raw`nomad|consul|packer|vagrant|chef\S*|knife|puppet|salt\S*|crossplane|flux|istioctl|linkerd|oc|doctl|linode-cli|zapier`), 'deploying'],
  [command(String.raw`hcloud|oci|ibmcloud|cdktf|sst|amplify|cf|kamal|cap (?:production|staging) deploy|dokku|coolify|surge`), 'deploying'],
  [command(String.raw`supervisorctl|launchctl|crontab|act|circleci|gitlab-runner|jenkins\S*`), 'deploying'],
  [command(String.raw`twine upload|cargo publish|gem push|poetry publish|uv publish|${RUN} publish|nuget push|dotnet nuget push`), 'deploying'],
  [command(String.raw`dotnet publish|mvn deploy|changeset publish|semantic-release|goreleaser|nerdctl|buildah|skopeo|crane|kaniko`), 'deploying'],
  [command(String.raw`k3d|k3s|virsh|qemu\S*|limactl|colima|multipass`), 'deploying'],
  [script('deploy|release|provision'), 'deploying'],
  [command(String.raw`git (?:diff|show|log|blame)|gh pr`), 'reviewing'],
  [command(String.raw`(?:gradlew?|mvnw?) (?:\S+:)?(?:bootRun|run)`), 'running'],
  [command(String.raw`${RUN} (?:\S*:)?(?:build|compile|typecheck|type-check|tsc)\S*|make(?! -n)|cmake|ninja|meson|bazel|tsc|xcodebuild|gradle|gradlew|mvn|mvnw|(?:cargo|go|swift|next|vite|uv|poetry|hatch|dotnet|sam|turbo|nx) (?:build|run-many)|python setup\.py|build|cargo check|go (?:vet|generate)|protoc|buf|webpack|esbuild|tsup|rollup|maturin|pyinstaller|cython|gcc|clang|g\+\+|rustc|javac`), 'building'],
  [command(String.raw`flutter build|dart (?:compile|run build_runner)|expo (?:export|prebuild)|swiftc|kotlinc|scalac|sbt|mill`), 'building'],
  [command(String.raw`zig (?:build|cc|build-exe)|nim c|crystal build|ghc|stack build|cabal build|dune build|ocamlc|ocamlopt|erlc`), 'building'],
  [command(String.raw`rebar3|mix (?:compile|release)|elm make|gleam build|odin build|fpc|gfortran|nvcc|emcc|em\+\+|wasm-pack`), 'building'],
  [command(String.raw`wasm-bindgen|trunk build`), 'building'],
  [command(String.raw`tauri build|electron-builder|electron-forge|electron-packager|msbuild|xcodegen|tuist|xcbeautify|ld|strip`), 'building'],
  [command(String.raw`arm-none-eabi-(?:gcc|g\+\+|as|ld)`), 'building'],
  [command(String.raw`lipo|autoreconf|configure|scons|buck2 build|pants|parcel build|rspack|rolldown|swc|babel|sass|postcss`), 'building'],
  [command(String.raw`tailwindcss|lessc|ng build|nuxt build|astro build|svelte-kit|remix build|gatsby build|ember build`), 'building'],
  [command(String.raw`${RUN} tauri build|xcrun swift build`), 'building'],
  [command(String.raw`openapi-generator\S*|orval|graphql-codegen|wails build|cargo (?:ndk|apk)|cargo tauri (?!dev)\S+|(?:ionic|cordova) build|nix build`), 'building'],
  [command(String.raw`nix-build|R CMD (?:build|INSTALL)|mex|mcc`), 'building'],
]

// A script or module that is run: the work, whatever a pipe does after it. Only the program's own file or module counts.
const SCRIPT_FILE = String.raw`\.(?:py|[cm]?[jt]s|rb|php|pl|jar|lua|scala|R|jl)`
const SCRIPT_RUN = new RegExp(
  String.raw`^(?:python|node|ruby|php|perl|java|lua|scala|Rscript|julia)(?:\s+-\S+)*\s+(?:[^\s"'-]\S*${SCRIPT_FILE}(?=\s|$)|"[^"\n]*${SCRIPT_FILE}"|'[^'\n]*${SCRIPT_FILE}')` +
  String.raw`|^python(?:\s+-(?!m\b)\S+)*\s+-m\s+(?!json\.tool)\S`,
)

// Commands that come along with nearly any work, so these count only when a line holds none of the above and writes no file.
const ALONG: [Sign, Work][] = [
  [command(String.raw`${RUN} (?:\S*:)?(?:dev|start|serve|preview)\S*|uvicorn|gunicorn|hypercorn|celery|rq|flask run|fastapi (?:dev|run)|streamlit run|langgraph dev|next (?:dev|start)|vite|http\.server|rails s\w*|jupyter\S*|papermill|marimo|nvidia-smi|nvtop|gpustat|rocm-smi|asitop`), 'running'],
  [text => SCRIPT_RUN.test(text), 'running'],
  [command(String.raw`git (?:mv|apply|am)|patch`), 'typing'],
  [command('git grep'), 'searching'],
  [command(String.raw`rm|rmdir|unlink|shred|trash|git (?:rm|clean)|cargo clean|${RUN} clean\S*`), 'deleting'],
  [command('git|gh|hub|glab|jj|svn|hg|p4|gitk|tig|lazygit|delta|difft'), 'reviewing'],
  [command(String.raw`${RUN} (?:lint|format|fmt)\S*|eslint|prettier|ruff|black|isort|biome|cargo (?:fmt|clippy)|gofmt|swiftlint|swiftformat|ktlint|detekt`), 'tidying'],
  [command(String.raw`rubocop|golangci-lint|staticcheck|checkstyle|clang-format|clang-tidy|cppcheck|shellcheck|shfmt|stylelint|oxlint|dart (?:format|analyze)`), 'tidying'],
  [command(String.raw`flutter analyze|hadolint|yamllint|actionlint|tflint|pre-commit`), 'tidying'],
  // Type checkers and git hooks run no fixes: they stay plain running.
  [command(String.raw`mypy|pyright|lefthook|husky|expo (?:lint|doctor)|expo-doctor`), 'running'],
  [command(String.raw`curl|https?|httpie|xh|grpcurl|wscat|websocat|ping|dig|nslookup|host|traceroute|mtr|whois|netstat|ss|ngrok`), 'browsing'],
  [command(String.raw`cloudflared|lynx|w3m|open (?:https?:\S*|\S+\.html?)|open -a (?:Safari|"Google Chrome"|Firefox)`), 'browsing'],
  [command('cp|mv'), 'typing'],
  [command('sleep|wait'), 'thinking'],
  [command('screencapture'), 'browsing'],
  [command('grep|egrep|rg|find|fd|ag|ack|which|whereis|locate|mdfind|graphify query|ast-grep|sg|ctags|fzf|zoekt'), 'searching'],
  [command('cat|bat|head|tail|less|more|sed|awk|jq|yq|nl|cut|sort|uniq|column|ls|tree|wc|du|df|stat|file|diff|cmp|journalctl'), 'reading'],
  [command(String.raw`strings|hexdump|xxd|od|readelf|otool|plutil|man|tldr|glow|exa|eza|lsd|stern|kubetail|dmesg`), 'reading'],
  [command('touch|mkdir'), 'typing'],
  // Interpreters and the like: a pipe into one says less than what stands before it.
  [command(String.raw`hardhat node|Rscript|R|julia|matlab|octave|sage|mathematica|wolframscript|stata|sas|spss|ghci|irb|pry|iex`), 'running'],
  [command(String.raw`scala|lua|perl|php|ruby|java|dart run|deno run|node|python|tauri dev|cargo tauri dev|ionic serve|wails dev|electron|htop`), 'running'],
  [command(String.raw`top|btop|tmux|watch`), 'running'],
  // The side tools of security: only when nothing else in the line says more.
  [command('gpg|age|sops|vault|certbot|mkcert|ssh-keygen|keytool|codesign|spctl'), 'securing'],
]

// Files the pet knows, by their names: when written, and when only read.
// Data a script reads, or writes: tables, arrays, genomes, maps.
const DATA = /\.(?:csv|tsv|jsonl|parquet|feather|arrow|avro|orc|xlsx?|h5|hdf5|npy|npz|ndjson|geojson|fasta|fastq|vcf|bed)$/i
const WRITES: [RegExp, Work][] = [
  [DATA, 'sorting'],
  [/\.(?:sql|prisma|cypher|cql|dbml|ddl)$|(?:^|\/)(?:migrations?|alembic)\/.*\.\w+$/i, 'querying'],
  [/\.(?:tscn|tres|unity|prefab|uasset|umap|rpy)$/i, 'playing'],
  [/\.(?:kicad_\w+|sch|brd|dts|dtsi|ino|sv|vhdl?)$|(?:^|\/)(?:rtl|hdl|verilog|fpga)\/.*\.v$/i, 'wiring'],
  [/\.(?:svg|sketch|psd|blend|scad|gltf|stl|afdesign)$/i, 'designing'],
  [/\.(?:tex|bib|typ|adoc|rst|qmd)$/i, 'publishing'],
  [/\.(?:sol|vy|cairo)$/i, 'minting'],
  [/(?:^|\/)(?:\.gitleaks\.toml|\.snyk|\.trivyignore|trivy\.yaml|SECURITY\.md)$|\.semgrep\.ya?ml$|\.rego$/i, 'securing'],
  [/(?:^|\/)(?:AndroidManifest\.xml|Info\.plist|Podfile|Fastfile|Appfile|eas\.json)$|\.(?:entitlements|storyboard|xib)$/i, 'launching'],
  [/(?:^|\/)(?:Pulumi\.[\w.-]+\.ya?ml|Vagrantfile|Chart\.yaml|kustomization\.yaml|cloudbuild\.yaml)$/i, 'deploying'],
  [/(?:^|\/)(?:azure-pipelines\.yml|bitbucket-pipelines\.yml|\.circleci\/config\.yml|playbook[\w.-]*\.ya?ml)$|\.(?:nomad|hcl)$/i, 'deploying'],
  [
    /(?:^|\/)(?:Dockerfile[\w.-]*|[\w.-]+\.dockerfile|(?:docker-)?compose[\w.-]*\.ya?ml|Procfile|Caddyfile|Jenkinsfile|nginx[\w.-]*\.conf|fly\.toml|vercel\.json|netlify\.toml|render\.yaml|railway\.\w+|wrangler\.\w+|serverless\.ya?ml|\.gitlab-ci\.yml)$|(?:^|\/)\.github\/workflows\/|(?:^|\/)(?:k8s|kubernetes|helm|charts)\/.*\.(?:ya?ml|tpl)$|\.(?:tf|tfvars)$/i,
    'deploying',
  ],
]
const READS: [RegExp, Work][] = [
  [/\.(?:pdf|epub|djvu|bib)$/i, 'studying'],
  [DATA, 'sorting'],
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
// Tool names that carry a product's name, whatever the case: `iOS_Simulator`, `figma`. A word must begin where it says.
const name = (words: string) => new RegExp(`(?<![a-zA-Z])(?:${words})`, 'i')
const TOOLS: [RegExp, Work][] = [
  [/^AskUserQuestion$/, 'asking'],
  [/^(?:Agent|Task|Workflow)$|start_session/, 'delegating'],
  [/^(?:Todo|Task(?:Create|Update|List|Get)|EnterPlan|ExitPlan)|update_plan|plan_mode/, 'planning'],
  [/^(?:Monitor|TaskOutput|ScheduleWakeup|Cron)|scheduled_task|wait_for|wrap_up/, 'thinking'],
  [name('simulator|emulator|xcode|android|ios_|mobile_'), 'launching'],
  [name('arduino|platformio|esp32|kicad|home_?assistant'), 'wiring'],
  [name('figma|canva(?!s)|penpot|sketch|blender|photoshop|illustrator'), 'designing'],
  [name('snyk|semgrep|sonarqube|sonarcloud|vulnerab\\w*|security|trivy'), 'securing'],
  [name('unity|godot|unreal|roblox'), 'playing'],
  [name('solana|etherscan|ethereum|web3|onchain|alchemy'), 'minting'],
  [name('grafana|datadog|prometheus|newrelic|posthog|amplitude|sentry'), 'evaluating'],
  [name('linear(?!_regression|_algebra)|jira|asana|trello|clickup|shortcut(?=_?story|com)'), 'planning'],
  [/screenshot|computer-use|browser|chrome|playwright|^Web/i, 'browsing'],
  [/deploy/i, 'deploying'],
  [/github|gitlab|pull_request|merge_request|ccd_pr__/i, 'reviewing'],
  // Documents are looked up whoever's they are, and read, not searched for as code.
  [/search_\w*doc/i, 'searching'],
  [/(?:read|get|fetch)_\w*documentation|(?:read|get|fetch)_docs?(?![a-z])/i, 'reading'],
  [name('vercel|netlify|cloudflare|kubernetes|terraform|docker|aws|gcp|azure'), 'deploying'],
  [/^SendMessage$|(?:send|reply|post|draft)_\w*|_send|_reply/i, 'thinking'],
  [/context7.*docs|_docs?__(?:get|read)|^Skill$/i, 'reading'],
  [/sql|database|migration|list_tables|query_logs|__db_/i, 'querying'],
  [/^(?:Grep|Glob|ToolSearch)$|resolve-library/, 'searching'],
  [word('search|find'), 'searching'],
  [/show_widget/, 'typing'],
  [word('edit|replace|insert|write|create_text'), 'typing'],
  [word('read|get|list|query'), 'reading'],
  [word('delete|trash'), 'deleting'],
  [name('snowflake|bigquery|postgres|mongo|redis|supabase|neon'), 'querying'],
  [word('run|stop|exec\\w*'), 'running'],
]

const textOf = (call: object, key: string): string => {
  const value = (call as Record<string, unknown>)[key]

  return typeof value === 'string' ? value : ''
}
const first = (table: [RegExp, Work][], text: string) => table.find(([about]) => about.test(text))?.[1]
const firstOf = (table: [Sign, Work][], commands: string[]) => table.find(([fits]) => commands.some(fits))?.[1]
// A command that only asks for a version: `ffmpeg -version`, with any redirection after it.
const VERSION = /^\S+\s+(?:-{1,2}version|-V|version)(?:\s+[^\s<>]*[<>]\S*)*$/

const LONG = 8000 // characters: more than anyone needs to tell what a command is about

/** A long text's beginning and end, which say what it does. */
const ends = (text: string) => (text.length <= LONG ? text : `${text.slice(0, LONG * 0.75)}\n${text.slice(-LONG * 0.25)}`)

/** A shell call's command, without the texts fed to it, which may name any command. */
export function commandOf(tool: string, call: object): string {
  if (!SHELLS.has(tool)) {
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

/** What the pet does while a tool runs. After a failure, going through the code is debugging. */
export function workOf(tool: string, call: object, isBroken = false): Work {
  const file = textOf(call, 'file_path') || textOf(call, 'notebook_path')

  switch (tool) {
    case 'Bash':
    case 'PowerShell': {
      const commands = commandsIn(commandOf(tool, call))
      // Asking for a version says nothing of the work, unless it is all there is.
      const telling = commands.filter(text => !VERSION.test(text))
      const work = firstOf(COMMANDS, telling)

      if (work !== undefined) {
        return work
      }

      const written = writtenBy(ends(textOf(call, 'command')), commands)

      return written === undefined
        ? (firstOf(ALONG, telling) ?? firstOf([...COMMANDS, ...ALONG], commands) ?? 'running')
        : (first(WRITES, written) ?? (isBroken ? 'debugging' : 'typing'))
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

// What a shell call's sentence says it is for, which it acts out. The command still says what the run is.
const LOOKS = /^(?:re-?read|read|see|show|view|list|inspect|display|print|look(?! for\b))\b/i
const SEEKS = /^(?:find|search|look for|locate|trace|check(?! (?:out|types?|typing|syntax)\b))\b/i
const TESTS_SAID = /(?:^|[,;]\s*|\b(?:and|then)\s+)(?:re-?)?(?:run|execute)\s+(?:(?!(?:without|on|that|which|lint|format)\b)[^\s,;]+\s+){0,6}?(?:tests?|specs?|suite)\b(?!\s+(?:data|results?|output|fixtures?|names?|inputs?|setup|server)\b)/i
// "Test the page" may be a look at a page: it counts only when the command says too little.
const TRIES = /(?:^|[,;]\s*|\b(?:and|then)\s+)test\b(?!\s+(?:if|whether|files?|suite|setup|set-up|results?|output|data|coverage|cases?|names?|fixtures?|inputs?)\b)/i
const WRITES_SAID = /^(?:write|rewrite|fix|edit|change(?! (?:in)?to\b| directory\b)|apply|re-apply|update|add(?! up\b)|insert|rename|replace|refactor|implement|append|remove)\b/i
const OF_GIT = /\b(?:git|diffs?|commits?|committed|branch(?:es)?|status|pull requests?|PRs?|merged?|rebase|stash|history|blame|changes?|changed|work ?trees?|working tree|tags?|remotes?)\b/i
// What a command says too little about: a line of several, or a tool with no name of its own.
const VAGUE: ReadonlySet<Work> = new Set<Work>(['reviewing', 'reading', 'searching', 'running', 'typing', 'debugging', 'thinking'])
// A sentence about tests does not turn a deploy, a training or an evaluation into a test run.
const KEPT_FOR_TESTS: ReadonlySet<Work> = new Set<Work>(['deploying', 'training', 'evaluating'])

/** What it acts out: the work of the command, or what the call's sentence says it is for when the command says too little. */
export function actedOut(tool: string, call: object, isBroken = false): Work {
  const work = workOf(tool, call, isBroken)
  const sentence = textOf(call, 'description').trim()

  if (!SHELLS.has(tool) || sentence === '') {
    return work
  }

  if (LOOKS.test(sentence) || SEEKS.test(sentence)) {
    if (!VAGUE.has(work)) {
      return work
    }

    if (work === 'reviewing' && OF_GIT.test(sentence)) {
      return work
    }

    if (work === 'reading' || work === 'searching') {
      return work
    }

    return LOOKS.test(sentence) ? 'reading' : 'searching'
  }

  if (TESTS_SAID.test(sentence) || (TRIES.test(sentence) && VAGUE.has(work))) {
    return KEPT_FOR_TESTS.has(work) ? work : 'testing'
  }

  if (WRITES_SAID.test(sentence) && (work === 'reading' || work === 'searching' || (work === 'reviewing' && !OF_GIT.test(sentence)))) {
    return isBroken ? 'debugging' : 'typing'
  }

  return work
}

// Whether a background task is work the pet acts out: a task of some kind, but not a subagent.
const isCounted = (task: unknown): task is { type: string } =>
  typeof task === 'object' && task !== null && 'type' in task && typeof task.type === 'string' && task.type !== 'subagent'

// The work still in the background after the reply has ended: the newest task that counts. A subagent has little ones of its own.
export function backgroundWork(tasks: unknown): Work | null {
  if (!Array.isArray(tasks)) {
    return null
  }

  const task = tasks.filter(isCounted).at(-1)

  if (task === undefined) {
    return null
  }

  if (task.type !== 'shell') {
    return 'running'
  }

  const call = task as { command?: unknown; description?: unknown }
  const work = actedOut('Bash', {
    command: typeof call.command === 'string' ? call.command : '',
    description: typeof call.description === 'string' ? call.description : '',
  })

  // A wait is still a running command.
  return work === 'thinking' ? 'running' : work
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

  if (!SHELLS.has(tool)) {
    return workOf(tool, call, isBroken)
  }

  const { command = '', description = '' } = call

  if (command === '' || (command.length < DRAFT_ENOUGH && isWhole === false)) {
    return undefined
  }

  // A text being fed to a command, with its end still to come.
  const line = commandOf('Bash', { command })
  const open = /<<-?\s*(['"]?)\w+\1[^\n]*\n/.exec(line)
  const isFeeding = open !== null && !isWhole
  const work = actedOut('Bash', { command: isFeeding ? line.slice(0, open.index + open[0].length) : command, description }, isBroken)

  if (isFeeding && ['running', 'reading', 'searching', 'thinking'].includes(work)) {
    return isBroken ? 'debugging' : 'typing'
  }

  return work === 'running' ? undefined : work
}

type Ran = { deny?: string; isError?: boolean; result?: unknown; text?: string }
const FAILED = /\b[1-9]\d* (?:fail(?:ed|ures?|ing)?|errors?)\b|\bFAIL(?:ED)?\b|\[rejected\]|^(?:error|fatal):/m
// Other words that say a run failed, even when a pipe hides its status.
// A TODO or a skipped test is not a failure; a count in a summary is, but a test's own name is not.
const FAILED_TOO = [
  /^not ok (?![^\n]*#\s*(?:TODO|SKIP))/mi,
  /^# fail(?:ed)? [1-9]\d*/mi,
  /(?:^|[,;|(\/\]:✖✗×-]|\d)[ \t]*(?:(?:tests?|specs?|total|assertions|examples|number of)[ \t]+)?fail(?:ures?|ed)?: +[1-9]\d*/mi,
  /^[ \t]*\[Failed\]/m,
  /\bERROR=[1-9]\d*/,
  /\b[1-9]\d* control failures?\b/,
  /Status: [1-9]\d* ERROR/,
  // colcon's summary names the packages that had test failures.
  /\bhad test failures?\b|\[ with test failures \]/,
]
const failed = (text: string) => FAILED.test(text) || FAILED_TOO.some(words => words.test(text))
// It went well, but nothing was done.
const NO_TESTS = /no tests? (?:ran|found|to run)|collected 0 items|\bRan 0 tests/i
const NO_TESTS_TOO = [/^1\.\.0\b/m, /^(?=[^\n]*\b0 successes\b)(?![^\n]*[1-9])/m, /No specs found|No tests were found/i]
const noTests = (text: string) => NO_TESTS.test(text) || NO_TESTS_TOO.some(words => words.test(text))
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

  // A command in the background has no result yet; after a `wait` it has.
  const commands = commandsIn(line, !/\bwait\b/.test(unquoted(line)))
  const win = commands.some(isMerge) && !NO_MERGE.test(text) ? 'merged' : commands.some(isPush) ? 'rocket' : commands.some(isTest) ? 'trophy' : undefined

  if (win !== undefined && !failed(text) && !(win === 'rocket' ? NO_PUSH.test(text) : win === 'trophy' && noTests(text))) {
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

  // A run the person stopped or refused says nothing about the code, so what was known stays.
  if (!PROOFS.has(work) || deny !== undefined || isUnfinished || isCutShort(ran)) {
    return wasBroken
  }

  const isCrash = CRASHED.test(text)

  // Any plain command may end badly for reasons of its own; a crash is what counts there.
  if (work === 'running') {
    return isCrash || wasBroken
  }

  return isError === true || isCrash || (work === 'testing' && failed(text))
}

const CUT_SHORT = /^\s*(?:\[Request interrupted by user|The user doesn't want to (?:proceed|take))/m

/** Whether the person stopped or refused the run: that says nothing about the code. */
function isCutShort(ran: object): boolean {
  const { isError, result, text } = ran as Ran
  const shown = typeof result === 'string' ? result : (text ?? '')

  return isError === true && CUT_SHORT.test(shown)
}

const JOINS: Sign = text => /^git (?:merge|rebase|cherry-pick|revert|pull|am|stash (?:pop|apply))(?![\w-])/.test(text)
const CONFLICT = /^CONFLICT \(|^Automatic merge failed|could not (?:apply|revert)/m
const GIVES_UP: Sign = text => /^git (?:\S+ --(?:abort|quit)\b|reset --(?:hard|merge)\b)/.test(text)
const UNMERGED = /^(?:UU|AA|DD|DU|UD|AU|UA) |[Uu]nmerged|fix conflicts/m
// What git says when it refuses to go on, even where a pipe hides its status.
const STILL_OPEN = /^(?:error|fatal):|needs merge|You must edit all merge conflicts/m
// Only a status that shows its lists can say that no unmerged path is left; its first lines alone say nothing.
const LISTED = /^(?:nothing to commit|Changes to be committed|Changes not staged|Untracked files|All conflicts fixed|[ MADRC?!]{2} \S)/m
const CONFLICT_LASTS = 2 // main turns: the one it came up in, and the next, in case you settle it by hand

/** For how many turns a merge conflict is still open after a command: 0 when there is none, or when it is settled. */
export function conflictAfter(line: string, ran: object, was: number): number {
  const { deny, isError } = ran as Ran
  const { text } = outputOf(ran as Ran)
  const commands = commandsIn(line)

  if (deny !== undefined) {
    return was
  }

  // In a line of several, the last word counts: given up after the merge, or a new merge after giving up.
  const givenUp = commands.findLastIndex(GIVES_UP)
  const joined = commands.findLastIndex(one => JOINS(one) && !GIVES_UP(one))

  if (joined > givenUp && CONFLICT.test(text)) {
    return CONFLICT_LASTS
  }

  if (givenUp >= 0) {
    return 0
  }

  if (was === 0) {
    return 0
  }

  if (isError === true || STILL_OPEN.test(text)) {
    return was
  }

  // Carried on or skipped, or committed: the merge is over.
  if (commands.some(one => JOINS(one) && /\s--(?:continue|skip)\b/.test(one)) || (commands.some(isCommit) && !NO_COMMIT.test(text))) {
    return 0
  }

  // A status that lists no unmerged path any more says the conflict is settled.
  if (commands.some(one => /^git status\b/.test(one)) && LISTED.test(text) && !UNMERGED.test(text)) {
    return 0
  }

  return was
}

// With a conflict open, going through the code is untangling it.
const AT_THE_KNOT: ReadonlySet<Work> = new Set<Work>(['reading', 'typing', 'debugging', 'searching', 'reviewing'])
export const amid = (work: Work, conflict: number): Work => (conflict > 0 && AT_THE_KNOT.has(work) ? 'untangling' : work)

/** A finished call of another tool that merged a pull request: GitHub's or GitLab's own. */
export const isMergeCall = (tool: string, ran: object): boolean =>
  /merge_(?:pull|merge)_request$/i.test(tool) && (ran as Ran).deny === undefined && (ran as Ran).isError !== true
