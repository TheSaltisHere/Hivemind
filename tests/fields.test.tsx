import { winOf, workOf } from '../parts/pet/hooks/work'
import { expect, test } from 'claude-code/testing'

const bash = (command: string) => workOf('Bash', { command })

// One table per field: what Claude runs, and what the pet does while it runs.
const WEB: [string, string][] = [
  ['npm run dev', 'running'], ['next dev', 'running'], ['npx vite', 'running'], ['npx vite build', 'building'],
  ['npm run build', 'building'], ['npx astro build', 'building'], ['npx nuxt build', 'building'],
  ['npx ng build', 'building'], ['npx gatsby build', 'building'], ['npx remix build', 'building'],
  ['npx tailwindcss -i in.css -o out.css', 'building'], ['npx postcss a.css -o b.css', 'building'],
  ['npx sass a.scss a.css', 'building'], ['npx lessc a.less a.css', 'building'], ['npx tsc --noEmit', 'building'],
  ['npx playwright test', 'testing'], ['npx cypress run', 'testing'], ['npm test', 'testing'],
  ['npx prettier --check .', 'tidying'], ['npx eslint .', 'tidying'], ['npx biome check .', 'tidying'],
]

const BACKEND: [string, string][] = [
  ['pytest -q', 'testing'], ['cargo test', 'testing'], ['go test ./...', 'testing'], ['npx hardhat test', 'testing'],
  ['uvicorn app:app --reload', 'running'], ['go run ./cmd/api', 'running'], ['docker compose up -d', 'deploying'],
  ['psql -c "select 1"', 'querying'], ['alembic upgrade head', 'querying'], ['redis-cli ping', 'querying'],
  ['gunicorn app:app', 'running'], ['celery -A app worker', 'running'],
]

const MOBILE: [string, string][] = [
  ['flutter run -d chrome', 'launching'], ['flutter install', 'launching'], ['flutter devices', 'launching'],
  ['flutter emulators --launch pixel', 'launching'], ['flutter drive --target test_driver/app.dart', 'launching'],
  ['flutter logs', 'launching'], ['flutter build apk', 'building'], ['flutter build ios', 'building'],
  ['flutter test', 'testing'], ['flutter analyze', 'tidying'], ['flutter pub get', 'installing'],
  ['xcrun simctl boot "iPhone 15"', 'launching'], ['xcrun simctl launch booted com.x.app', 'launching'],
  ['xcrun altool --upload-app -f a.ipa', 'launching'], ['xcrun notarytool submit a.zip', 'launching'],
  ['xcrun xctrace record --template Time', 'evaluating'], ['xcodebuild -scheme App build', 'building'],
  ['xcodebuild -scheme App -destination "platform=iOS Simulator,name=iPhone 15" test', 'testing'],
  ['xcodebuild -scheme App test-without-building', 'testing'], ['adb devices', 'launching'],
  ['adb install app.apk', 'launching'], ['adb logcat', 'launching'], ['emulator -avd Pixel_7', 'launching'],
  ['avdmanager list avd', 'launching'], ['sdkmanager --licenses', 'launching'],
  ['bundletool build-apks --bundle=a.aab', 'launching'], ['fastlane ios beta', 'launching'],
  ['eas build --platform ios', 'launching'], ['eas submit -p android', 'launching'], ['expo start', 'launching'],
  ['npx expo run:ios', 'launching'], ['npx expo export', 'building'], ['npx react-native run-android', 'launching'],
  ['npx react-native start', 'launching'], ['npx cap sync', 'launching'], ['npx cap open ios', 'launching'],
  ['ionic capacitor run android', 'launching'], ['tauri android dev', 'launching'], ['ios-deploy --bundle a.app', 'launching'],
  ['idb list-targets', 'launching'], ['scrcpy', 'launching'], ['shorebird release android', 'launching'],
  ['./gradlew installDebug', 'launching'], ['gradle :app:installRelease', 'launching'],
  ['./gradlew assembleDebug', 'building'], ['cd ios && pod install', 'installing'], ['cd ios && ls', 'reading'],
]

const DATA: [string, string][] = [
  ['dvc repro', 'sorting'], ['snakemake -j4', 'sorting'], ['nextflow run main.nf', 'sorting'],
  ['spark-submit job.py', 'sorting'], ['pyspark', 'sorting'], ['spark-shell', 'sorting'],
  ['samtools view a.bam', 'sorting'], ['bcftools view a.vcf', 'sorting'], ['bedtools intersect -a a.bed', 'sorting'],
  ['bwa mem ref.fa r.fq', 'sorting'], ['gatk HaplotypeCaller -R ref.fa', 'sorting'], ['fastqc r1.fastq', 'sorting'],
  ['multiqc .', 'sorting'], ['csvcut -c 1 a.csv', 'sorting'], ['xsv count a.csv', 'sorting'], ['qsv stats a.csv', 'sorting'],
  ['mlr --csv cat a.csv', 'sorting'], ['ogr2ogr out.gpkg in.shp', 'sorting'], ['tippecanoe -o a.mbtiles a.geojson', 'sorting'],
  ['kedro run', 'sorting'], ['metaflow run flow.py', 'sorting'], ['meltano run tap target', 'sorting'],
  ['great_expectations checkpoint run x', 'sorting'], ['soda scan -d db -c c.yml', 'sorting'], ['blastn -query q.fa', 'sorting'],
  ['cqlsh -e "select 1"', 'querying'], ['influx query "from(bucket:x)"', 'querying'], ['cypher-shell -a bolt://x', 'querying'],
  ['etcdctl get /k', 'querying'], ['sqlcmd -S s -Q "select 1"', 'querying'], ['sqlplus user/pw', 'querying'],
  ['trino --execute "show tables"', 'querying'], ['beeline -u jdbc:x', 'querying'], ['hive -e "show"', 'querying'],
  ['surreal sql', 'querying'], ['cockroach sql', 'querying'], ['turso db shell x', 'querying'],
  ['pscale shell db main', 'querying'], ['neonctl projects list', 'querying'], ['pgcli -h localhost', 'querying'],
  ['mycli', 'querying'], ['usql postgres://x', 'querying'], ['atlas schema apply -u x', 'querying'],
  ['sqlfluff lint a.sql', 'querying'], ['supabase gen types typescript', 'querying'], ['hasura metadata apply', 'querying'],
  ['aws dynamodb list-tables', 'querying'], ['aws rds describe-db-instances', 'querying'],
  ['aws athena start-query-execution', 'querying'], ['dbt run', 'querying'], ['dbt test', 'testing'],
]

const ML: [string, string][] = [
  ['python train.py', 'training'], ['accelerate launch t.py', 'training'], ['torchrun t.py', 'training'],
  ['sbatch train.slurm', 'training'], ['srun -n 4 python t.py', 'training'], ['yolo train data=a.yaml', 'training'],
  ['kohya_ss --config a.toml', 'training'], ['autotrain llm --train', 'training'], ['ludwig train --dataset a.csv', 'training'],
  ['axolotl train config.yml', 'training'], ['python -m app.train', 'training'], ['python eval.py', 'evaluating'],
  ['lm_eval --model hf', 'evaluating'], ['promptfoo eval', 'evaluating'], ['wandb sync run', 'evaluating'],
  ['tensorboard --logdir runs', 'evaluating'], ['ollama run llama3', 'chatting'], ['vllm serve m', 'chatting'],
  ['llama-cli -m x', 'chatting'], ['huggingface-cli download a/b', 'installing'], ['ollama pull llama3', 'installing'],
  ['nvidia-smi', 'running'], ['python infer.py', 'chatting'],
]

const DEVOPS: [string, string][] = [
  ['docker compose up -d', 'deploying'], ['docker build -t x .', 'deploying'], ['kubectl apply -f k8s', 'deploying'],
  ['helm upgrade x ./chart', 'deploying'], ['helm test rel', 'testing'], ['terraform plan', 'deploying'],
  ['terraform test', 'testing'], ['packer build a.pkr.hcl', 'deploying'], ['vagrant up', 'deploying'],
  ['nomad job run a.nomad', 'deploying'], ['consul members', 'deploying'], ['argocd app sync x', 'deploying'],
  ['flux reconcile kustomization x', 'deploying'], ['istioctl install', 'deploying'], ['ansible-playbook site.yml', 'deploying'],
  ['nerdctl build .', 'deploying'], ['buildah bud -t x .', 'deploying'], ['skopeo copy a b', 'deploying'],
  ['act -j build', 'deploying'], ['circleci config validate', 'deploying'], ['gitlab-runner run', 'deploying'],
  ['doctl apps list', 'deploying'], ['hcloud server list', 'deploying'], ['kamal deploy', 'deploying'],
  ['dokku ps:report', 'deploying'], ['launchctl list', 'deploying'], ['crontab -l', 'deploying'],
  ['supervisorctl status', 'deploying'], ['cargo publish', 'deploying'], ['twine upload dist/*', 'deploying'],
  ['npm run publish', 'deploying'], ['dotnet publish -c Release', 'deploying'], ['cap production deploy', 'deploying'],
]

const SECURITY: [string, string][] = [
  ['semgrep --config auto .', 'securing'], ['trivy image x', 'securing'], ['grype dir:.', 'securing'],
  ['syft .', 'securing'], ['snyk test', 'securing'], ['gitleaks detect', 'securing'], ['trufflehog git file://.', 'securing'],
  ['detect-secrets scan', 'securing'], ['git-secrets --scan', 'securing'], ['bandit -r src', 'securing'],
  ['safety check', 'securing'], ['pip-audit', 'securing'], ['npm run audit', 'securing'], ['cargo audit', 'securing'],
  ['cargo deny check', 'securing'], ['bundle audit', 'securing'], ['brakeman', 'securing'], ['gosec ./...', 'securing'],
  ['govulncheck ./...', 'securing'], ['checkov -d .', 'securing'], ['tfsec .', 'securing'], ['kics scan -p .', 'securing'],
  ['nmap -sV host', 'securing'], ['nikto -h x', 'securing'], ['nuclei -u x', 'securing'], ['sqlmap -u x', 'securing'],
  ['hashcat -m 0 h.txt', 'securing'], ['gpg --decrypt a.gpg', 'securing'], ['sops -d a.yaml', 'securing'],
  ['vault kv get x', 'securing'], ['mkcert localhost', 'securing'], ['ssh-keygen -t ed25519', 'securing'],
  ['keytool -list', 'securing'], ['codesign -s - app', 'securing'], ['tcpdump -i en0', 'securing'],
  ['tshark -r a.pcap', 'securing'], ['yara rules.yar f', 'securing'], ['r2 -A a', 'securing'], ['binwalk fw.bin', 'securing'],
  ['objdump -d a', 'securing'], ['slither .', 'securing'], ['myth analyze x', 'securing'], ['claude-security scan', 'securing'],
]

const GAMES: [string, string][] = [
  ['godot --headless --export-release "x" a', 'building'], ['godot project.godot', 'playing'],
  ['godot --test', 'testing'], ['godot --headless -s addons/gut/gut_cmdln.gd', 'testing'],
  ['Unity -batchmode -projectPath .', 'playing'], ['Unity -quit -batchmode -runTests', 'testing'],
  ['unity-editor -projectPath .', 'playing'], ['unityhub', 'playing'], ['butler push build user/game:win', 'playing'],
  ['steamcmd +login anonymous', 'playing'], ['love .', 'playing'], ['bevy run', 'playing'], ['defold', 'playing'],
  ['renpy game', 'playing'], ['python -m pygame.examples.aliens', 'playing'], ['pygbag .', 'playing'],
  ['gamemaker', 'playing'], ['minecraft', 'playing'], ['RunUAT BuildCookRun', 'playing'],
  ['UnrealEditor-Cmd Game', 'playing'], ['UnrealEditor-Cmd Game -ExecCmds="Automation RunTests"', 'testing'],
]

const HARDWARE: [string, string][] = [
  ['arduino-cli compile --fqbn arduino:avr:uno', 'wiring'], ['pio run', 'wiring'], ['pio test -e native', 'testing'],
  ['platformio run -e uno', 'wiring'], ['idf.py build', 'wiring'], ['esptool.py write_flash 0x0 fw.bin', 'wiring'],
  ['espflash flash', 'wiring'], ['probe-rs run', 'wiring'], ['cargo flash --chip nRF52840_xxAA', 'wiring'],
  ['cargo embed', 'wiring'], ['openocd -f interface/stlink.cfg', 'wiring'], ['west build -b nrf52840dk', 'wiring'],
  ['west flash', 'wiring'], ['west twister -T tests', 'testing'], ['avrdude -c arduino -p m328p', 'wiring'],
  ['dfu-util -l', 'wiring'], ['st-flash write fw.bin 0x8000000', 'wiring'], ['JLinkExe -device nRF52840_xxAA', 'wiring'],
  ['picotool info', 'wiring'], ['mpremote run main.py', 'wiring'], ['ampy put main.py', 'wiring'],
  ['minicom -D /dev/tty.usbserial', 'wiring'], ['screen /dev/ttyUSB0 115200', 'wiring'], ['screen -ls', 'running'],
  ['kicad-cli sch export pdf a.kicad_sch', 'wiring'], ['ngspice -b a.cir', 'wiring'], ['yosys -p synth', 'wiring'],
  ['iverilog -o a a.v', 'wiring'], ['verilator --lint-only a.sv', 'wiring'], ['vivado -mode batch', 'wiring'],
  ['ghdl -a a.vhd', 'wiring'], ['bitbake core-image-minimal', 'wiring'], ['make menuconfig', 'wiring'],
  ['ros2 launch x y.launch.py', 'wiring'], ['roslaunch x y.launch', 'wiring'], ['colcon build', 'wiring'],
  ['colcon test-result --all', 'testing'], ['catkin_make', 'wiring'], ['gz sim world.sdf', 'wiring'],
  ['i2cdetect -y 1', 'wiring'], ['gpio readall', 'wiring'],
]

const BLOCKCHAIN: [string, string][] = [
  ['npx hardhat compile', 'minting'], ['npx hardhat node', 'running'], ['npx hardhat test', 'testing'],
  ['npx hardhat deploy --network sepolia', 'minting'], ['truffle compile', 'minting'], ['truffle migrate --network dev', 'minting'],
  ['truffle test', 'testing'], ['forge build', 'minting'], ['forge test -vv', 'testing'], ['forge script Deploy --broadcast', 'minting'],
  ['cast call 0x1 "f()"', 'minting'], ['anvil', 'minting'], ['chisel', 'minting'], ['anchor build', 'minting'],
  ['anchor test', 'testing'], ['solana balance', 'minting'], ['spl-token supply x', 'minting'], ['solc --bin a.sol', 'minting'],
  ['vyper a.vy', 'minting'], ['brownie run x', 'minting'], ['brownie test', 'testing'], ['ape compile', 'minting'],
  ['geth attach', 'minting'], ['near call x', 'minting'], ['starkli deploy', 'minting'], ['scarb build', 'minting'],
  ['sncast declare', 'minting'], ['aptos move compile', 'minting'], ['aptos move test', 'testing'],
  ['sui move build', 'minting'], ['sui move test', 'testing'], ['bitcoin-cli getblockcount', 'minting'],
  ['lncli getinfo', 'minting'], ['ipfs add a.txt', 'minting'], ['ganache --port 8545', 'minting'],
  ['subgraph deploy', 'minting'], ['graph codegen', 'minting'], ['wagmi generate', 'minting'],
]

const DESIGN: [string, string][] = [
  ['magick a.png -resize 50% b.png', 'designing'], ['convert a.png b.jpg', 'designing'], ['identify photo.jpeg', 'designing'],
  ['mogrify -resize 50% a.jpg', 'designing'], ['montage *.png sheet.png', 'designing'], ['inkscape a.svg --export-png b.png', 'designing'],
  ['gimp -i', 'designing'], ['blender -b scene.blend -a', 'designing'], ['openscad -o a.stl a.scad', 'designing'],
  ['freecad-cli', 'designing'], ['ffmpeg -i in.mov out.mp4', 'designing'], ['ffprobe a.mp4', 'designing'],
  ['svgo a.svg', 'designing'], ['rsvg-convert a.svg', 'designing'], ['cairosvg a.svg -o a.png', 'designing'],
  ['cwebp a.png -o a.webp', 'designing'], ['pngquant a.png', 'designing'], ['oxipng a.png', 'designing'],
  ['jpegoptim a.jpg', 'designing'], ['sips -Z 100 a.png', 'designing'], ['exiftool a.jpg', 'designing'],
  ['npx style-dictionary build', 'designing'], ['npx remotion render', 'designing'], ['manim scene.py Scene', 'designing'],
  ['sox a.wav b.mp3', 'designing'], ['gltfpack -i a.gltf', 'designing'], ['iconutil -c icns a.iconset', 'designing'],
  ['npx svgr a.svg', 'designing'], ['npm run storybook', 'designing'], ['npx chromatic', 'designing'],
  ['convert.sh', 'running'], ['cp logo.svg /tmp', 'typing'],
]

const DOCUMENTS: [string, string][] = [
  ['mkdocs build', 'publishing'], ['mkdocs serve', 'publishing'], ['sphinx-build -b html docs out', 'publishing'],
  ['docusaurus build', 'publishing'], ['vitepress build docs', 'publishing'], ['mdbook build', 'publishing'],
  ['hugo --minify', 'publishing'], ['jekyll build', 'publishing'], ['eleventy', 'publishing'], ['pandoc a.md -o a.pdf', 'publishing'],
  ['quarto render', 'publishing'], ['jupyter-book build .', 'publishing'], ['asciidoctor a.adoc', 'publishing'],
  ['typst compile a.typ', 'publishing'], ['latexmk -pdf paper.tex', 'publishing'], ['pdflatex a.tex', 'publishing'],
  ['xelatex a.tex', 'publishing'], ['tectonic a.tex', 'publishing'], ['bibtex a', 'publishing'], ['biber a', 'publishing'],
  ['typedoc', 'publishing'], ['jsdoc src', 'publishing'], ['doxygen Doxyfile', 'publishing'], ['pdoc mod', 'publishing'],
  ['cargo doc', 'publishing'], ['go doc fmt', 'publishing'], ['dart doc', 'publishing'],
  ['swift package generate-documentation', 'publishing'], ['redocly build-docs', 'publishing'], ['marp deck.md', 'publishing'],
  ['slidev build', 'publishing'], ['vale docs', 'publishing'], ['markdownlint docs', 'publishing'],
  ['weasyprint a.html a.pdf', 'publishing'], ['wkhtmltopdf a.html a.pdf', 'publishing'], ['npm run docs:build', 'publishing'],
  ['make html', 'publishing'], ['make latexpdf', 'publishing'], ['make deploy', 'deploying'],
]

const SCIENCE: [string, string][] = [
  ['Rscript -e "testthat::test_dir(\'t\')"', 'testing'], ['Rscript -e "devtools::test()"', 'testing'],
  ['Rscript analysis.R', 'running'], ['Rscript -e "install.packages(\'dplyr\')"', 'installing'],
  ['Rscript -e "renv::restore()"', 'installing'], ['R CMD check pkg.tar.gz', 'testing'], ['R CMD build pkg', 'building'],
  ['R CMD INSTALL pkg', 'building'], ['julia -e \'using Pkg; Pkg.test()\'', 'testing'], ['julia script.jl', 'running'],
  ['matlab -batch run', 'running'], ['octave a.m', 'running'], ['sage -c "1"', 'running'], ['wolframscript -file a.wl', 'running'],
  ['stata -b do a.do', 'running'], ['sas a.sas', 'running'], ['ghci', 'running'], ['stack test', 'testing'],
  ['stack build', 'building'], ['stack setup', 'installing'], ['cabal test', 'testing'], ['cabal build', 'building'],
  ['cabal update', 'installing'], ['ghc Main.hs', 'building'], ['dune test', 'testing'], ['dune build', 'building'],
  ['ocamlopt a.ml', 'building'], ['iex -S mix', 'running'], ['mix test', 'testing'], ['mix compile', 'building'],
  ['mix deps.get', 'installing'], ['erlc a.erl', 'building'], ['rebar3 compile', 'building'], ['rebar3 get-deps', 'installing'],
  ['zig build', 'building'], ['cargo tauri build', 'building'], ['fvm flutter build apk', 'building'],
  ['ionic build', 'building'], ['ionic serve', 'running'], ['pnpm audit', 'securing'], ['zig build test', 'testing'],
  ['zig test a.zig', 'testing'], ['zig cc a.c', 'building'], ['nim c a.nim', 'building'],
  ['crystal build a.cr', 'building'], ['lein test', 'testing'], ['sbt test', 'testing'], ['sbt compile', 'building'],
  ['mill test', 'testing'], ['scala a.scala', 'running'], ['gleam build', 'building'], ['elm make Main.elm', 'building'],
  ['odin build .', 'building'], ['ruby a.rb', 'running'], ['lua a.lua', 'running'], ['perl a.pl', 'running'],
  ['php a.php', 'running'], ['java -jar x.jar', 'running'], ['deno test', 'testing'], ['bun test', 'testing'],
  ['node --test', 'testing'], ['gfortran a.f90', 'building'], ['fpc a.pas', 'building'], ['nvcc a.cu', 'building'],
  ['mex a.c', 'building'], ['elixir test', 'testing'], ['dart test', 'testing'], ['dart run build_runner build', 'building'],
  ['dart pub get', 'installing'], ['swift package resolve', 'installing'], ['swift build', 'building'],
  ['kotlinc a.kt', 'building'], ['swiftc a.swift', 'building'],
]

const NETWORKS: [string, string][] = [
  ['ping -c 3 example.com', 'browsing'], ['dig example.com', 'browsing'], ['nslookup x', 'browsing'],
  ['host example.com', 'browsing'], ['traceroute x', 'browsing'], ['mtr x', 'browsing'], ['whois x', 'browsing'],
  ['netstat -an', 'browsing'], ['ss -tlnp', 'browsing'], ['ngrok http 3000', 'browsing'], ['cloudflared tunnel run', 'browsing'],
  ['httpie GET x', 'browsing'], ['lynx x', 'browsing'], ['w3m x', 'browsing'], ['open -a Safari https://x', 'browsing'],
  ['open -a "Google Chrome" x', 'browsing'], ['curl -s x', 'browsing'],
]

const DESKTOP: [string, string][] = [
  ['electron .', 'running'], ['npx electron .', 'running'], ['electron-builder', 'building'], ['electron-forge make', 'building'],
  ['electron-packager . app', 'building'], ['npx tauri build', 'building'], ['tauri dev', 'running'], ['cargo tauri dev', 'running'],
  ['wails dev', 'running'], ['wails build', 'building'], ['msbuild a.sln', 'building'], ['xcodegen', 'building'],
  ['tuist generate', 'building'], ['tuist install', 'installing'],
]

const FIELDS: Record<string, [string, string][]> = {
  web: WEB,
  backend: BACKEND,
  mobile: MOBILE,
  data: DATA,
  ml: ML,
  devops: DEVOPS,
  security: SECURITY,
  games: GAMES,
  hardware: HARDWARE,
  blockchain: BLOCKCHAIN,
  design: DESIGN,
  documents: DOCUMENTS,
  science: SCIENCE,
  networks: NETWORKS,
  desktop: DESKTOP,
}

test('each field brings its own work', () => {
  for (const [field, rows] of Object.entries(FIELDS)) {
    for (const [command, work] of rows) {
      expect([field, command, bash(command)]).toEqual([field, command, work])
    }
  }
})

const FILES: [string, string, string][] = [
  ['Write', '/a/game.tscn', 'playing'], ['Write', '/a/level.tres', 'playing'], ['Edit', 'Assets/x.unity', 'playing'],
  ['Edit', 'Assets/hero.prefab', 'playing'], ['Write', 'a.uasset', 'playing'], ['Write', 'a.umap', 'playing'],
  ['Write', 'story/a.rpy', 'playing'], ['Edit', 'board.kicad_pcb', 'wiring'], ['Edit', 'a.sch', 'wiring'],
  ['Write', 'a.brd', 'wiring'], ['Edit', 'overlay.dts', 'wiring'], ['Write', 'overlay.dtsi', 'wiring'],
  ['Edit', 'main.ino', 'wiring'], ['Write', 'rtl/top.v', 'wiring'], ['Write', 'fpga/top.v', 'wiring'],
  ['Write', 'src/top.v', 'typing'], ['Edit', 'hdl/x.sv', 'wiring'], ['Write', 'a.vhd', 'wiring'],
  ['Write', 'logo.svg', 'designing'], ['Edit', 'a.sketch', 'designing'], ['Write', 'a.fig', 'typing'],
  ['Write', 'a.psd', 'designing'], ['Write', 'a.blend', 'designing'], ['Write', 'a.scad', 'designing'],
  ['Write', 'mesh.obj', 'typing'], ['Write', 'a.gltf', 'designing'], ['Write', 'a.stl', 'designing'],
  ['Write', 'a.afdesign', 'designing'], ['Write', 'paper.tex', 'publishing'], ['Edit', 'refs.bib', 'publishing'],
  ['Write', 'a.typ', 'publishing'], ['Write', 'a.adoc', 'publishing'], ['Write', 'a.rst', 'publishing'],
  ['Write', 'a.qmd', 'publishing'], ['Write', 'Token.sol', 'minting'], ['Edit', 'a.vy', 'minting'],
  ['Write', 'a.cairo', 'minting'], ['Write', '.gitleaks.toml', 'securing'], ['Write', '.semgrep.yml', 'securing'],
  ['Write', '.semgrep.yaml', 'securing'], ['Write', '.snyk', 'securing'], ['Write', 'trivy.yaml', 'securing'],
  ['Write', 'SECURITY.md', 'securing'], ['Write', 'policy.rego', 'securing'], ['Edit', 'app/AndroidManifest.xml', 'launching'],
  ['Edit', 'ios/Runner/Info.plist', 'launching'], ['Edit', 'ios/Podfile', 'launching'], ['Edit', 'Runner.entitlements', 'launching'],
  ['Edit', 'Main.storyboard', 'launching'], ['Edit', 'View.xib', 'launching'], ['Write', 'ios/Fastfile', 'launching'],
  ['Write', 'eas.json', 'launching'], ['Write', 'Pulumi.dev.yaml', 'deploying'], ['Write', 'x.nomad', 'deploying'],
  ['Write', 'infra/x.hcl', 'deploying'], ['Write', 'playbook.yml', 'deploying'], ['Write', 'Vagrantfile', 'deploying'],
  ['Write', '.circleci/config.yml', 'deploying'], ['Write', 'azure-pipelines.yml', 'deploying'], ['Write', 'Chart.yaml', 'deploying'],
  ['Write', 'kustomization.yaml', 'deploying'], ['Write', 'cloudbuild.yaml', 'deploying'], ['Write', 'queries.cypher', 'querying'],
  ['Write', 'a.cql', 'querying'], ['Write', 'schema.dbml', 'querying'], ['Write', 'a.ddl', 'querying'],
  ['Write', 'data.feather', 'sorting'], ['Write', 'a.arrow', 'sorting'], ['Write', 'a.avro', 'sorting'], ['Write', 'a.orc', 'sorting'],
  ['Write', 'a.xlsx', 'sorting'], ['Write', 'a.h5', 'sorting'], ['Write', 'a.npy', 'sorting'], ['Write', 'a.ndjson', 'sorting'],
  ['Write', 'a.geojson', 'sorting'], ['Write', 'a.fasta', 'sorting'], ['Write', 'a.vcf', 'sorting'], ['Write', 'a.bed', 'sorting'],
  ['Read', 'a.epub', 'studying'], ['Read', 'a.djvu', 'studying'], ['Read', 'refs.bib', 'studying'], ['Read', 'data.xlsx', 'sorting'],
  ['Read', 'data.geojson', 'sorting'],
]

test('files say what they are for, whether written or read', () => {
  for (const [tool, file, work] of FILES) {
    expect([tool, file, workOf(tool, { file_path: file })]).toEqual([tool, file, work])
  }
})

const TOOLS: [string, string][] = [
  ['mcp__figma__get_design', 'designing'], ['mcp__canva__create_design', 'designing'],
  ['mcp__Claude_Code_iOS_Simulator__control', 'launching'], ['mcp__Claude_Code_iOS_Simulator__screenshot', 'launching'],
  ['mcp__snyk__snyk_code_scan', 'securing'], ['mcp__semgrep__scan', 'securing'], ['mcp__sonarqube__get_issues', 'securing'],
  ['mcp__unity__run_scene', 'playing'], ['mcp__godot__run_project', 'playing'], ['mcp__arduino__upload_sketch', 'wiring'],
  ['mcp__solana__get_balance', 'minting'], ['mcp__etherscan__get_tx', 'minting'], ['mcp__grafana__query_prometheus', 'evaluating'],
  ['mcp__datadog__search_logs', 'evaluating'], ['mcp__linear__list_issues', 'planning'], ['mcp__jira__get_issue', 'planning'],
  ['mcp__vercel__list_deployments', 'deploying'], ['mcp__docker__list_containers', 'deploying'],
  ['mcp__aws__describe_instances', 'deploying'], ['mcp__kubernetes__get_pods', 'deploying'],
  ['mcp__supabase__execute_sql', 'querying'], ['mcp__postgres__execute_sql', 'querying'],
  ['mcp__community__list_posts', 'reading'], ['mcp__Claude_Browser__navigate', 'browsing'],
  ['mcp__supabase__get_advisors', 'reading'],
]

test('the other tools by name, and community is not unity', () => {
  for (const [tool, work] of TOOLS) {
    expect([tool, workOf(tool, {})]).toEqual([tool, work])
  }
})

test('a finished test run is a trophy, a failed one and a plan are not', () => {
  expect(winOf('flutter test', { result: { stdout: '+3: All tests passed!', stderr: '' } })).toBe('trophy')
  expect(winOf('npx hardhat test', { result: { stdout: '5 passing (2s)', stderr: '' } })).toBe('trophy')
  expect(winOf('flutter test', { result: { stdout: '1 failed, 2 passed', stderr: '' } })).toBe(undefined)
  expect(winOf('flutter test', { isError: true, result: { stdout: '+2: All tests passed!', stderr: '' } })).toBe(undefined)
  expect(winOf('terraform plan', { result: { stdout: 'Plan: 1 to add, 0 to change', stderr: '' } })).toBe(undefined)
})

const FALSE_FRIENDS: [string, string][] = [
  ['cat unity.md', 'reading'], ['echo "nmap host"', 'running'], ['git commit -m "add semgrep"', 'reviewing'],
  ['rg solana src', 'searching'], ['host example.com', 'browsing'], ['python love.py', 'running'], ['ls android', 'reading'],
  ['npm run build', 'building'], ['make', 'building'], ['cargo build', 'building'], ['west.sh', 'running'],
  ['anchor.py', 'running'], ['age.py', 'running'], ['node server.js', 'running'], ['python app.py', 'running'],
  ['age=3; echo $age', 'running'], ['act.sh', 'running'], ['convert.sh', 'running'],
]

test('a word in passing, or a name that is an everyday word, does not steal the work', () => {
  for (const [command, work] of FALSE_FRIENDS) {
    expect([command, bash(command)]).toEqual([command, work])
  }
})

// Review: side tools, verbs, no-trophy setups, failure words, option reading, names, kinds.
const REVIEW: [string, string][] = [
  ['curl -fsSL https://x.io/key | sudo gpg --dearmor -o /k', 'browsing'], ['brew install gnupg && gpg --full-generate-key', 'installing'],
  ['npm run build && codesign -s - app', 'building'], ['xcodebuild archive && codesign --verify a', 'building'],
  ['git commit -S -m x && gpg --list-keys', 'reviewing'], ['vault login && terraform apply', 'deploying'],
  ['sops -d x | kubectl apply -f -', 'deploying'], ['gpg --verify a', 'securing'], ['codesign -s - app', 'securing'],
  ['ssh-keygen -t ed25519', 'securing'], ['cd x && vault read y', 'securing'], ['mkcert localhost', 'securing'],
  ['npx expo start', 'launching'], ['npx expo run:ios', 'launching'], ['npx cap open ios', 'launching'],
  ['ionic capacitor run android', 'launching'], ['npx expo install x', 'installing'], ['cordova plugin add x', 'installing'],
  ['cordova platform add ios', 'installing'], ['ionic cordova plugin add x', 'installing'], ['npx cap add ios', 'installing'],
  ['npx expo prebuild', 'building'], ['npx expo lint', 'running'], ['npx expo-doctor', 'running'], ['exportfs -a', 'running'],
  ['expose 3000', 'running'], ['ionic start x', 'running'], ['cap production deploy', 'deploying'],
  ['pio pkg install', 'installing'], ['godot --headless --export-release mac', 'building'], ['zapier push', 'deploying'],
  ['nm -gU x', 'running'], ['ar -t x', 'running'], ['./gradlew connectedAndroidTest', 'testing'],
  ['./gradlew testDebugUnitTest', 'testing'], ['npm run tauri build', 'building'], ['xcrun swift build', 'building'],
  ['arm-none-eabi-gcc a.c', 'building'],
]

test('the side tools of security come after the real work of a line', () => {
  for (const [command, work] of REVIEW) {
    expect([command, bash(command)]).toEqual([command, work])
  }
})

const SETUP = [
  'tap init', 'tap report', 'tap --dump-config', 'karma init', 'jasmine init', 'jasmine help', 'codecept init',
  'stryker init', 'wdio config', 'wdio install', 'mutmut results', 'mutmut show 1', 'colcon test-result', 'robot',
  'robot --dryrun a', 'terraform test -help', 'turbo test --dry', 'turbo test --dry-run=json',
  'xcodebuild -showTestPlans test', 'xcodebuild test -dry-run', 'twister --build-only', 'twister --cmake-only',
  'pio test --without-testing',
]
const REAL_RUNS = ['tap', 'karma start', 'npx wdio run x', 'robot tests/', 'terraform test', 'turbo test', 'mutmut run']

// A test's own name or option may say init, config or report.
const NAMED_RUNS = [
  'pytest -k init', 'pytest report', 'jest -t show', 'jest config', 'vitest run config', 'npm test -- config', 'npm test -- --grep init',
  'cargo test config', 'cargo test -p config', 'mvn test install', 'go test ./internal/config', 'dbt test --select config',
]

test('a setup or a dry run is no trophy, a real run is', () => {
  for (const command of NAMED_RUNS) {
    expect([command, winOf(command, { result: { stdout: 'ok', stderr: '' } })]).toEqual([command, 'trophy'])
  }
  for (const command of SETUP) {
    expect([command, winOf(command, { result: { stdout: '', stderr: '' } })]).toEqual([command, undefined])
  }
  for (const command of REAL_RUNS) {
    expect([command, winOf(command, { result: { stdout: 'ok', stderr: '' } })]).toEqual([command, 'trophy'])
  }
})

const FAILED_RUNS = ['not ok 2 - x', '# fail 1', 'Failures: 1', 'failed: 3', '[Failed]', 'ERROR=1', '2 control failures', 'Status: 1 ERROR']
const KEPT_TROPHY = ['ok 1 - not ok is handled', 'Failures: 0', '# fail 0', 'ERROR=0', '0 failed']
const NO_TESTS_RUNS = ['1..0', '0 successes', 'No specs found', 'No tests were found']

test('a failure that a pipe hides is still a failure, and a clean line keeps the trophy', () => {
  for (const out of FAILED_RUNS) {
    expect([out, winOf('npm test | tail -3', { result: { stdout: out, stderr: '' } })]).toEqual([out, undefined])
  }
  for (const out of KEPT_TROPHY) {
    expect([out, winOf('npm test', { result: { stdout: out, stderr: '' } })]).toEqual([out, 'trophy'])
  }
  for (const out of NO_TESTS_RUNS) {
    expect([out, winOf('npm test', { result: { stdout: out, stderr: '' } })]).toEqual([out, undefined])
  }
  expect(winOf('npm test', { result: { stdout: '10 checks, 0 successes', stderr: '' } })).toBe('trophy')
})

test('options that can be read two ways do not make reading slow', () => {
  // The best of three: a busy computer may stall any one try.
  let took = Infinity
  for (let i = 0; i < 3 && took >= 100; i += 1) {
    const started = performance.now()
    bash(`pnpm${' -w'.repeat(2000)} x`)
    bash(`docker compose ${'-f a -e x '.repeat(300)}exec`)
    bash(`uv run ${'--with a --with b '.repeat(300)}python x.py`)
    took = Math.min(took, performance.now() - started)
  }
  expect(took < 100).toBe(true)
  for (const command of ['pnpm -w web test', 'pnpm -C apps/web run test', 'npm --prefix=web test']) {
    expect([command, bash(command)]).toEqual([command, 'testing'])
  }
})

const NAMES: [string, string][] = [
  ['mcp__canvas__get_design', 'reading'], ['mcp__canva__create_design', 'designing'],
  ['mcp__sonarqube__get_issues', 'securing'], ['mcp__sonarcloud__list_issues', 'securing'], ['mcp__sonar__list_x', 'reading'],
  ['mcp__shortcut_story__get', 'planning'], ['mcp__shortcut__list_stories', 'reading'],
  ['mcp__linear__list_issues', 'planning'], ['mcp__linear_regression__run', 'running'],
]

test('a tool name counts only when the word is the product', () => {
  for (const [tool, work] of NAMES) {
    expect([tool, workOf(tool, {})]).toEqual([tool, work])
  }
})
