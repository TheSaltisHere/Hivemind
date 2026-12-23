import { commandOf, winOf, workOf } from '../parts/pet/hooks/work'
import { expect, test } from 'claude-code/testing'

// Backend, data and AI work: the scene, and the commands that should bring it.
const CASES: Record<string, string[]> = {
  testing: [
    'pytest -q', 'python -m pytest tests/api -x', '.venv/bin/pytest tests/', '.venv/bin/python -m pytest -q',
    'uv run pytest', 'poetry run pytest --cov', 'cd backend && pytest tests/test_auth.py::test_login',
    'docker compose exec api pytest', 'docker-compose run --rm web pytest -q', 'python manage.py test',
    'go test ./...', 'cargo test', 'cargo nextest run', 'npm test', 'npm run test:unit', 'pnpm test',
    './gradlew test', 'mvn test', 'mvn -q verify', 'make test', 'tox', 'nox -s tests', 'bundle exec rspec',
    'rails test', 'php artisan test', 'dotnet test', 'hurl --test api.hurl', 'newman run collection.json',
    'k6 run load.js', 'locust -f locustfile.py', 'python -m unittest discover', 'coverage run -m pytest',
    'source .venv/bin/activate && pytest', 'PYTHONPATH=. pytest', 'deno test', 'bun test', 'node --test',
    'schemathesis run openapi.json', 'timeout 60 pytest -q',
  ],
  querying: [
    'psql $DATABASE_URL -c "select 1"', 'mysql -u root app', 'sqlite3 app.db .tables', 'redis-cli ping',
    'mongosh app', 'alembic upgrade head', 'alembic revision --autogenerate -m x', 'cd api && alembic history',
    'uv run alembic upgrade head', '.venv/bin/alembic current', 'python manage.py migrate',
    'python manage.py makemigrations', 'prisma migrate dev', 'npx prisma db push', 'npx prisma generate',
    'npx drizzle-kit push', 'npx knex migrate:latest', 'npx typeorm migration:run', 'rails db:migrate',
    'bundle exec rake db:seed', 'flask db upgrade', 'supabase db push', 'supabase migration new x',
    'pg_dump app > a.sql', 'pg_restore -d app a.dump', 'docker compose exec db psql -U postgres',
    'docker exec -it pg psql -U app', 'flyway migrate', 'liquibase update', 'dbt run',
    'clickhouse-client -q "select 1"', 'bq query "select 1"', 'goose up', 'sqlx migrate run', 'psql -f schema.sql',
    'createdb app', 'dropdb app', 'python scripts/migrate_db.py', 'python seed.py',
  ],
  running: [
    'uvicorn app.main:app --reload', '.venv/bin/uvicorn app.main:app', 'gunicorn app:app',
    'python manage.py runserver', 'python app.py', 'python -m app.main', 'python main.py', 'node server.js',
    'npx tsx src/index.ts', 'npm run dev', 'go run ./cmd/api', 'cargo run', 'flask run',
    'celery -A app worker -l info', 'npx nodemon index.js', 'rails server', 'java -jar app.jar', 'langgraph dev',
    'fastapi dev main.py', 'redis-server', 'rq worker', 'air', 'php artisan serve', './gradlew bootRun',
    'mvn spring-boot:run', 'dotnet run', 'mypy src', 'kill 123', 'lsof -ti :8000',
    'chmod +x a.sh', 'export A=1', 'pkill -f uvicorn', 'python -c "print(1)"',
  ],
  tidying: ['ruff check .', 'ruff format .'],
  browsing: [
    'curl -s localhost:8000/health', 'curl -X POST http://localhost:8000/api/login -d "{}"',
    'curl -s https://api.example.com/v1/users | jq .', 'http GET localhost:8000/users',
    'grpcurl -plaintext localhost:50051 list', 'curl -o /dev/null -w "%{http_code}" http://localhost:3000',
    'wscat -c ws://localhost:8000/ws', 'xh :8000/health',
  ],
  deploying: [
    'docker compose up -d', 'docker build -t api .', 'docker push repo/api:1', 'docker logs api', 'kubectl get pods',
    'kubectl logs api-1', 'kubectl apply -f k8s/', 'helm upgrade api ./chart', 'terraform plan',
    'terraform apply -auto-approve', 'terraform init', 'fly deploy', 'vercel --prod', 'npx vercel deploy',
    'railway up', 'gcloud run deploy api', 'aws ecs update-service --cluster c', 'aws lambda update-function-code',
    'az webapp up', 'heroku logs --tail', 'ansible-playbook site.yml', 'sam deploy', 'npx cdk deploy', 'pulumi up',
    'eksctl create cluster', 'skaffold dev', 'systemctl restart api', 'sudo systemctl status nginx', 'nginx -t',
    'ssh prod uptime', 'rsync -az ./ prod:/srv', 'scp a prod:/srv', 'gh workflow run deploy.yml',
    'supabase functions deploy x', 'render deploys create', 'k9s', 'argocd app sync api', 'flyctl status',
    'pm2 restart api',
  ],
  installing: [
    'pip install -r requirements.txt', '.venv/bin/pip install fastapi', 'uv sync', 'uv add httpx',
    'uv pip install torch', 'poetry install', 'poetry add x', 'npm ci', 'npm install express', 'pnpm add zod', 'yarn',
    'yarn install', 'go mod tidy', 'go get x', 'cargo add serde', 'bundle install', 'python -m venv .venv',
    'python3 -m pip install x', 'uv venv', 'brew install redis', 'apt-get install -y curl', 'conda create -n x',
    'conda env create -f e.yml', 'git clone https://x/y', 'pipx install x', 'composer install', 'corepack enable',
    'npm i -D tsx', 'git submodule update --init', 'mamba install x', 'npm update', 'pip3 install -e .',
    'dotnet restore', 'go install x@latest',
  ],
  building: [
    'npm run build', 'make', 'make build', 'cargo build --release', 'go build ./...', './gradlew build',
    'mvn package', 'mvn clean install', 'tsc --noEmit', 'npx tsc -p .', 'next build', 'cmake --build .',
    'python -m build', 'uv build', 'poetry build', 'protoc --python_out=. a.proto', 'buf generate', 'npx turbo build',
    'npx nx build api', 'dotnet build', 'npx webpack', 'npx esbuild a.ts', 'npx tsup', 'cargo check', 'go vet ./...',
    'bazel build //...', 'maturin develop', 'python setup.py build', 'sam build',
  ],
  reviewing: [
    'git diff', 'git log --oneline -5', 'git show HEAD', 'git blame a.py', 'gh pr view 12', 'gh pr diff',
    'git merge main', 'git rebase main', 'git stash', 'git status', 'git add -A', 'git checkout -b x',
    'git switch main', 'git pull', 'git fetch origin', 'git branch -a', 'gh run view 1', 'gh run list',
    'gh issue list', 'git -C api status', 'git commit -m "x"', 'git push', 'git reset --hard HEAD~1',
    'git restore a.py', 'git worktree add ../x', 'git cherry-pick abc', 'git rev-parse HEAD', 'gh api repos/x/y',
    'git --no-pager diff', 'git -c core.pager=cat log',
  ],
  searching: [
    'grep -rn foo app', 'rg "def main"', 'find . -name "*.py"', 'cd api && rg TODO', 'fd main', 'git grep foo',
    'ag foo', 'which python', 'grep -c x a.log | head', 'locate x', 'cd /a/b && grep -rn "docker" .',
    'grep -rn "pytest" .', 'rg "npm run build" docs',
  ],
  reading: [
    'cat app/main.py', 'head -50 a.py', 'tail -f app.log', 'ls -la', 'sed -n 1,50p a.py', 'tree -L 2', 'wc -l a.py',
    'jq . package.json', 'cat Dockerfile', 'less a.log', 'bat a.py', 'cat docker-compose.yml', 'du -sh .', 'stat a',
    'file a', 'pwd && ls', 'cat requirements.txt | sort', 'awk "{print $1}" a.log', 'cat pytest.ini',
    'journalctl -u api -n 50', 'ls /usr/bin | sort', 'cat a.sql', 'nl a.py',
  ],
  typing: [
    "cat > app/main.py <<'EOF'\nimport os\nEOF", "sed -i '' 's/a/b/' app/a.py", "tee app/a.py <<EOF\nx\nEOF",
    "python3 - <<'EOF'\nfrom pathlib import Path\nPath('a.py').write_text('x')\nEOF", 'touch app/new.py',
    'mkdir -p app/api', "echo 'x' >> .env.example", "printf 'a' > a.py", 'cp a.py b.py', 'mv a.py b.py', 'git mv a b',
    'git apply a.patch', 'patch -p1 < a.patch', 'mkdir app && touch app/__init__.py',
  ],
  training: [
    'python train.py', 'accelerate launch train.py', 'torchrun --nproc 2 t.py', 'python -m app.train',
    'uv run python scripts/train_model.py', '.venv/bin/python train.py', 'python finetune.py',
    'CUDA_VISIBLE_DEVICES=0 python train.py', 'bash scripts/train.sh', 'nohup python train.py > log.txt 2>&1 &',
    './train.sh', 'python src/training/run.py', 'sbatch train.slurm', 'cd ml && python3 -u train.py --lr 1e-4',
    'python -m torch.distributed.run train.py',
  ],
  evaluating: [
    'python eval.py', 'lm_eval --model hf', 'python scripts/run_benchmark.py', 'tensorboard --logdir runs',
    'promptfoo eval', 'python -m evals.rag', 'ragas evaluate', 'python -m app.evaluation.run',
    'deepeval test run x.py', '.venv/bin/python scripts/eval_search.py', 'wandb sync', 'python benchmarks/latency.py',
    'wrk -t4 http://localhost', 'ab -n 100 http://localhost/', 'hyperfine "python a.py"', 'py-spy top --pid 1',
    'python -m cProfile a.py',
  ],
  sorting: [
    'python preprocess.py', 'python scripts/ingest_docs.py', 'python -m app.ingest', 'python embed.py', 'dvc repro',
    'python build_dataset.py', 'python chunk.py', 'python etl/load.py', 'airflow dags trigger x', 'dagster dev',
    'prefect deployment run x', 'spark-submit job.py', 'python scripts/index_documents.py', 'kafka-topics --list',
    '.venv/bin/python -m app.jobs.ingest',
  ],
  chatting: [
    'ollama run llama3', 'python infer.py', 'vllm serve x', 'llm "hi"', 'claude -p "hi"', 'python chat.py',
    'python -m app.agent', 'python generate.py', '.venv/bin/python scripts/chat.py', 'llama-server -m x',
  ],
}
const f = (file_path: string) => ({ file_path })
const TOOLS: [string, object, string][] = [
  ['Edit', f('app/main.py'), 'typing'], ['Write', f('migrations/001.sql'), 'querying'],
  ['Edit', f('alembic/versions/ab12_add_users.py'), 'querying'], ['Write', f('Dockerfile'), 'deploying'],
  ['Write', f('Dockerfile.dev'), 'deploying'],
  ['Edit', f('docker-compose.prod.yml'), 'deploying'], ['Write', f('k8s/api.yaml'), 'deploying'],
  ['Edit', f('infra/main.tf'), 'deploying'], ['Edit', f('.github/workflows/ci.yml'), 'deploying'],
  ['Edit', f('nginx.conf'), 'deploying'],
  ['Write', f('tests/test_auth.py'), 'typing'], ['Edit', f('schema.prisma'), 'querying'],
  ['Write', f('data/x.csv'), 'sorting'], ['Edit', f('requirements.txt'), 'typing'],
  ['Read', f('app/main.py'), 'reading'], ['Read', f('paper.pdf'), 'studying'],
  ['Read', f('Dockerfile'), 'reading'], ['Grep', { pattern: 'x' }, 'searching'],
  ['Glob', { pattern: 'x' }, 'searching'], ['WebFetch', { url: 'https://fastapi.tiangolo.com' }, 'browsing'],
  ['WebSearch', { query: 'arxiv rag' }, 'studying'],
  ['Agent', {}, 'delegating'], ['TodoWrite', {}, 'planning'], ['TaskCreate', {}, 'planning'],
  ['AskUserQuestion', {}, 'asking'], ['NotebookEdit', { notebook_path: 'a.ipynb' }, 'typing'],
  ['mcp__supabase__execute_sql', {}, 'querying'], ['mcp__supabase__apply_migration', {}, 'querying'],
  ['mcp__supabase__list_tables', {}, 'querying'], ['mcp__supabase__deploy_edge_function', {}, 'deploying'],
  ['mcp__supabase__query_logs', {}, 'querying'], ['mcp__supabase__get_advisors', {}, 'reading'],
  ['mcp__plugin_context7_context7__query-docs', {}, 'reading'],
  ['mcp__plugin_context7_context7__resolve-library-id', {}, 'searching'],
  ['mcp__plugin_playwright_playwright__browser_click', {}, 'browsing'],
  ['mcp__ccd_turn__update_plan', {}, 'planning'], ['mcp__ccd_turn__wrap_up', {}, 'thinking'],
  ['mcp__plugin_serena_serena__find_symbol', {}, 'searching'],
  ['mcp__plugin_serena_serena__replace_symbol_body', {}, 'typing'],
  ['mcp__github__create_pull_request', {}, 'reviewing'], ['mcp__pinecone__search-records', {}, 'searching'],
  ['Skill', {}, 'reading'], ['EnterPlanMode', {}, 'planning'], ['TaskStop', {}, 'running'],
]
const ok = (stdout = 'ok', stderr = '') => ({ result: { stdout, stderr } })
const WINS: [string, object, string | undefined][] = [
  ['.venv/bin/pytest -q', ok('42 passed in 3s'), 'trophy'],
  ['docker compose exec api pytest', ok('5 passed'), 'trophy'], ['python manage.py test', ok('OK'), 'trophy'],
  ['pytest -q', ok('1 failed, 3 passed'), undefined], ['pytest -q', ok('3 passed, 1 error'), undefined],
  ['pytest -q', ok('no tests ran in 0.01s'), undefined],
  ['pytest --collect-only', ok('5 tests collected'), undefined], ['pytest --version', ok('pytest 8'), undefined],
  ['go test ./...', ok('ok  app 0.1s'), 'trophy'], ['go test ./...', ok('--- FAIL: TestX'), undefined],
  ['cargo test', ok('test result: ok. 5 passed; 0 failed'), 'trophy'], ['git push', ok('', 'main -> main'), 'rocket'],
  ['git push origin x 2>&1 | tail', ok('! [rejected]'), undefined],
  ['git push', ok('', 'fatal: no upstream'), undefined], ['git push', ok('', 'Everything up-to-date'), undefined],
  ['git commit -m "fix"', ok('[main abc] fix'), 'commit'],
  ['git commit -m x', ok('nothing to commit, working tree clean'), undefined],
  ['git add . && git commit -m "a" && git push', ok('', 'main -> main'), 'rocket'],
  ['pytest && git commit -m x', ok('3 passed'), 'trophy'], ['npm test', ok('Tests: 2 failed, 5 passed'), undefined],
  ['grep -rn pytest .', ok(), undefined], ['pip install pytest', ok(), undefined],
  ['cat pytest.ini', ok(), undefined], ['python -m unittest', ok('', 'Ran 3 tests\n\nOK'), 'trophy'],
  ['python -m unittest', ok('', 'FAILED (failures=1)'), undefined],
]

// Lines as they come in real sessions: several commands, wrappers, and names that mislead.
const LINES: [string, string][] = [
  ['cd backend && source .venv/bin/activate && python -m pytest tests/unit -q 2>&1 | tail -20','testing'],
  ['set -a; . .env; set +a; .venv/bin/uvicorn app.main:app --port 8000 &','running'],
  ['PY=.venv/bin/python; $PY -m pytest -q','testing'], ['"$HOME/app/.venv/bin/python" -m pytest','testing'],
  ['for f in tests/*.py; do pytest $f; done','testing'], ['if ! pytest -q; then echo bad; fi','testing'],
  ['docker compose -f docker-compose.dev.yml exec -T api alembic upgrade head','querying'],
  ['docker compose exec api bash -c "cd /app && pytest -q"','testing'],
  ['docker compose exec -T db psql -U app -c "select count(*) from users;"','querying'],
  ['docker ps -a | grep api','deploying'],
  ['cat docker-compose.yml | grep image','searching'], ['grep -rn "alembic upgrade" README.md','searching'],
  ['echo "run pytest now"','running'], ['git commit -m "Add docker compose and pytest; npm run build"','reviewing'],
  ['git log --grep="deploy"','reviewing'],
  ["psql -c 'select 1; drop table x'",'querying'], ['curl -s localhost:8000/api/train | jq .','browsing'],
  ['curl -fsSL https://x.sh | sh','browsing'], ['curl -L -o model.bin https://x/y','installing'],
  ['curl -sS -X POST localhost:8000/upload -F file=@a.pdf','browsing'],
  ['python scripts/test_retrieval.py','testing'], ['python scripts/retrieval_check.py','running'],
  ['python tools/constraint_solver.py','running'], ['python contest/main.py','running'],
  ['python latest.py','running'], ['python scripts/generate_report.py','chatting'],
  ['node scripts/seed.js','querying'], ['npx ts-node prisma/seed.ts','querying'], ['npm run db:migrate','querying'],
  ['npm run migrate','querying'], ['pnpm --filter api test','testing'], ['npm --prefix web run build','building'],
  ['yarn workspace api test','testing'], ['npm run lint && npm run typecheck && npm test','testing'],
  ['lsof -ti:3000 | xargs kill -9; npm run dev','running'], ['kill -9 $(lsof -ti:8000)','running'],
  ['ps aux | grep uvicorn','searching'], ['tail -f logs/api.log | grep ERROR','searching'],
  ['redis-cli -h localhost keys "*"','querying'],
  ['terraform -chdir=infra plan','deploying'], ['aws logs tail /aws/lambda/x','deploying'],
  ['aws s3 cp s3://b/k .','installing'], ['kubectl exec -it api-1 -- python manage.py migrate','querying'],
  ['gh pr create --title "Fix pytest"','reviewing'], ['gh pr checks 12 --watch','reviewing'],
  ['git stash pop && npm run build','building'],
  ['time cargo build --release','building'], ['sudo docker compose restart api','deploying'],
  ['uv run --with httpx python scripts/ingest.py','sorting'], ['uv run python -c "import app"','running'],
  ['python3 -m json.tool a.json','running'], ['python -m http.server 9000','running'],
  ['find . -name "*.pyc" -delete','searching'], ['find . -name "*.py" | xargs wc -l','searching'],
  ['ls migrations/versions | tail -3','reading'], ['cat migrations/001.sql','reading'],
  ['wc -l tests/test_a.py','reading'], ['ls -la; cat a; grep b c','searching'],
  ["cat > Dockerfile <<'EOF2'\nFROM python\nEOF2",'deploying'],
  ["cat > migrations/002_users.sql <<'EOF2'\ncreate table x();\nEOF2",'querying'],
  ["cat > tests/test_a.py <<'EOF2'\nimport pytest\nEOF2\npytest -q tests/test_a.py",'testing'],
  ['npm audit','securing'], ['npm view react version','running'], ['openssl rand -hex 32','running'],
  ['mkdir -p logs && pytest -q | tee logs/t.txt','testing'], ['rm -rf build && make build','building'],
  ['make migrate','querying'], ['make lint','building'], ['make deploy','deploying'],
  ['cd api && go run cmd/server/main.go','running'], ['ruff check --fix . && mypy . && pytest','testing'],
  ['pytest \\\n  -q \\\n  tests','testing'], ['# run tests\npytest','testing'],
  ['git add . && git commit -m "wip"','reviewing'], ['sqlite3 db.sqlite ".schema"','querying'],
  ['python -m app.workers.embedding_worker','sorting'],
  ['ollama list','running'], ['ollama pull nomic-embed-text','installing'],
  ['nohup .venv/bin/celery -A app worker > c.log 2>&1 &','running'], ['env | grep DATABASE','searching'],
  ['printenv','running'], ['date','running'], ['vercel logs x --since 1h','deploying'],
  ['npx supabase start','running'],
  ['docker compose run --rm -e CI=1 web npm test','testing'],
  ['timeout 30s .venv/bin/python -m app.agents.supervisor','chatting'],
  ['python -u scripts/eval_rag.py --k 5 | tee out.txt','evaluating'], ['echo "$X" > /tmp/a.txt','typing'],
  ['pytest -q > /dev/null 2>&1; echo $?','testing'],
  ['curl -s -m 60 -o /tmp/l.txt -w "%{http_code}" -X POST https://x.app/api','browsing'],['npm run -s build','building'],
]

test('each backend command brings its scene', () => {
  for (const [work, commands] of Object.entries(CASES)) {
    for (const command of commands) expect([command, workOf('Bash', { command })]).toEqual([command, work])
  }
})

test('so do whole lines, and a word in passing does not', () => {
  for (const [command, work] of LINES) expect([command, workOf('Bash', { command })]).toEqual([command, work])
})

test('and the other tools', () => {
  for (const [tool, call, work] of TOOLS) expect([tool, call, workOf(tool, call)]).toEqual([tool, call, work])
})

test('a win is shown only for something done', () => {
  for (const [command, ran, win] of WINS) expect([command, winOf(commandOf('Bash', { command }), ran)]).toEqual([command, win])
})
