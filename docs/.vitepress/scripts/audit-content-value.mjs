import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const docsRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const repoRoot = path.resolve(docsRoot, '..')
const frameworkRoot = path.resolve(repoRoot, '../goforj')
const eventsRoot = path.resolve(repoRoot, '../events')
const qualityManifest = readJSON(path.join(docsRoot, '.vitepress', 'data', 'content-quality.json'))
const sourceCheckedExamplePages = [
  'operations/backups.md',
  'operations/index.md',
  'applications/http-clients.md',
  'applications/middleware.md',
  'async/retries-idempotency.md',
  'operations/runtime-processes.md',
  'testing/event-tests.md'
]

const failures = []
const pages = publicMarkdownFiles(docsRoot)

for (const page of pages) {
  const source = readDoc(page)
  if (!readFrontmatter(source).description) failures.push(`${page}: missing description`)
  if (/\b(?:curl|wget)\b[^\n]*\|\s*(?:sh|bash)\b/i.test(source)) {
    failures.push(`${page}: do not pipe curl or wget output directly into sh or bash`)
  }
  if (sourceCheckedExamplePages.includes(page)) auditTaskSnippets(page, source)
}

const quickstart = readDoc('getting-started/quickstart.md')
for (const command of ['go install goforj.dev/forj@latest', 'forj new', 'forj dev', '/-/health']) {
  if (!quickstart.includes(command)) failures.push(`getting-started/quickstart.md: missing ${command}`)
}

auditExamples()
auditBrowserExamples()
auditCanonicalPaths()
auditNavigationLinks()

for (const trackedPath of trackedFiles()) {
  if (
    fs.existsSync(path.join(repoRoot, trackedPath)) &&
    (
      trackedPath === 'backend/.env' ||
      trackedPath === 'docs/.env' ||
      trackedPath.includes('.fuse_hidden')
    )
  ) {
    failures.push(`${trackedPath}: local environment or filesystem artifact must not be tracked`)
  }
}

if (fs.existsSync(frameworkRoot)) {
  auditFrameworkContracts()
}

if (fs.existsSync(eventsRoot)) {
  auditEventDriverParity()
}

if (failures.length) {
  for (const failure of failures) console.error(`- ${failure}`)
  process.exit(1)
}

console.log(`Documentation checks passed for ${pages.length} pages.`)

// auditTaskSnippets catches mistakes that prose review can miss without pretending that partial snippets are complete rendered applications.
function auditTaskSnippets(relativePath, body) {
  for (const [index, block] of goBlocks(body).entries()) {
    const imports = goImports(block.content)
    const withoutImports = block.content.replace(/import\s*(?:\(\s*[\s\S]*?\s*\)|"[^"\n]+")/g, '')
    for (const imported of imports) {
      auditLocalGoForjImport(relativePath, imported.path)
      if (imported.alias === '_' || imported.alias === '.') continue
      if (!new RegExp(`\\b${escapeRegExp(imported.alias)}\\s*\\.`).test(withoutImports)) {
        failures.push(`${relativePath}: Go snippet ${index + 1} imports ${imported.path} but does not use ${imported.alias}`)
      }
    }
  }
}

// auditLocalGoForjImport verifies task imports against sibling module metadata when those source repositories are present.
function auditLocalGoForjImport(relativePath, importPath) {
  const match = importPath.match(/^github\.com\/goforj\/([^/]+)/)
  if (!match) return

  const moduleRoot = path.resolve(repoRoot, '..', match[1])
  const goModPath = path.join(moduleRoot, 'go.mod')
  if (!fs.existsSync(goModPath)) return

  const moduleName = fs.readFileSync(goModPath, 'utf8').match(/^module\s+(\S+)$/m)?.[1]
  if (!moduleName || (importPath !== moduleName && !importPath.startsWith(`${moduleName}/`))) {
    const generatedDependencies = fs.existsSync(path.join(frameworkRoot, 'internal/coredeps/modules.go'))
      ? readFramework('internal/coredeps/modules.go')
      : ''
    if (generatedDependencies.includes(`"${importPath}"`)) return
    failures.push(`${relativePath}: import ${importPath} does not match local module ${moduleName ?? goModPath}`)
    return
  }

  const packagePath = importPath.slice(moduleName.length).replace(/^\//, '')
  if (!fs.existsSync(path.join(moduleRoot, packagePath))) {
    failures.push(`${relativePath}: imported GoForj package ${importPath} is absent from the local module source`)
  }
}

// auditExamples tracks tested snippets by their markers so unrelated Go examples can move freely.
function auditExamples() {
  const { compilableFiles, sourceBackedExcerpts } = qualityManifest.examples
  for (const spec of [...compilableFiles, ...sourceBackedExcerpts]) {
    const marker = spec.source ? 'source-backed-excerpt' : 'compilable-file'
    const source = readDoc(spec.page)
    const examples = goBlocks(source).filter(block =>
      source.slice(0, block.index).trimEnd().endsWith(`<!-- go-example: ${marker} -->`)
    )
    if (examples.length !== 1) {
      failures.push(`${spec.page}: expected one ${marker} example, found ${examples.length}`)
      continue
    }
    if (spec.source) {
      auditSourceBackedGoExcerpt(spec.page, examples[0].content, spec)
    } else {
      auditCompilableGoExample(spec.page, examples[0].content, spec)
    }
  }
}

// auditBrowserExamples supplies the handler context omitted from the short examples.
function auditBrowserExamples() {
  const cookies = 'applications/cookies.md'
  const urls = 'applications/url-generation.md'
  const fragments = page => goBlocks(readDoc(page)).map(block => block.content)
  const [read, save, clear] = fragments(cookies)
  const [relative, query, absolute, created] = fragments(urls)
  const spec = {
    module: 'example.com/browser',
    file: 'browser_test.go',
    goVersion: '1.26.0',
    requires: [{ module: 'goforj.dev/web', version: 'v0.13.0' }]
  }

  auditCompilableGoExample(cookies, `package browser
import (
  "net/http"
  "net/http/httptest"
  "testing"
  "goforj.dev/web"
  "goforj.dev/web/webtest"
)

// TestTheme checks that each response changes what the next request sees.
func TestTheme(t *testing.T) {
  request := httptest.NewRequest("GET", "/", nil)
  for _, step := range []struct {
    handler web.Handler
    want string
  }{
    {func(ctx web.Context) error { ${save} }, "dark"},
    {func(ctx web.Context) error { ${clear} }, "light"},
  } {
    recorder := httptest.NewRecorder()
    if err := step.handler(webtest.NewContext(request, recorder, "/", nil)); err != nil {
      t.Fatal(err)
    }
    cookies := recorder.Result().Cookies()
    if len(cookies) != 1 || cookies[0].Name != "theme" || cookies[0].Path != "/" ||
      !cookies[0].HttpOnly || !cookies[0].Secure || cookies[0].SameSite != http.SameSiteLaxMode ||
      (cookies[0].MaxAge < 0) != (step.want == "light") {
      t.Fatalf("unexpected Set-Cookie: %v", cookies)
    }
    request = httptest.NewRequest("GET", "/", nil)
    if cookies[0].MaxAge >= 0 { request.AddCookie(cookies[0]) }
    ctx := webtest.NewContext(request, httptest.NewRecorder(), "/", nil)
    ${read}
    if theme != step.want { t.Fatalf("got %s, want %s", theme, step.want) }
  }
}
`, spec)

  auditCompilableGoExample(urls, `package browser
import (
  "fmt"
  "net/http"
  "net/url"
  "os"
  "strings"
  "goforj.dev/web"
)

// Example_links verifies the printed paths against the public origin.
func Example_links() {
  os.Setenv("APP_URL", "https://app.example.test")
  ${relative}
  ${query}
  ${absolute}

  // Output:
  // /api/v1/users/user%20123
  // /api/v1/users?q=Ada+%26+Grace&role=author&role=editor
  // https://app.example.test/api/v1/users/user%20123
}

// respond supplies the user shape from the lookup example.
func respond(ctx web.Context, user struct{ ID string }) error {
  ${created}
}
`, spec)
}

// auditCompilableGoExample proves that a complete, dependency-declared file type-checks outside the documentation site.
function auditCompilableGoExample(relativePath, content, specification) {
  if (!/^package\s+\w+/m.test(content)) {
    failures.push(`${relativePath}: compilable Go example must declare a package`)
    return
  }
  if (!specification.file || !specification.module || !specification.goVersion) {
    failures.push(`${relativePath}: compilable Go example needs file, module, and goVersion metadata`)
    return
  }

  const temporaryDirectory = fs.mkdtempSync(path.join('/tmp', 'goforj-doc-example-'))
  try {
    const requirements = specification.requires ?? []
    const moduleSource = [
      `module ${specification.module}`,
      '',
      `go ${specification.goVersion}`,
      '',
      ...requirements.map(({ module, version }) => `require ${module} ${version}`),
      '',
      ...requirements
        .filter(({ replace }) => replace)
        .map(({ module, replace }) => `replace ${module} => ${path.resolve(repoRoot, replace)}`),
      ''
    ].join('\n')
    fs.writeFileSync(path.join(temporaryDirectory, 'go.mod'), moduleSource)
    fs.writeFileSync(path.join(temporaryDirectory, specification.file), content)
    execFileSync('go', ['test', '-mod=mod', '.'], {
      cwd: temporaryDirectory,
      encoding: 'utf8',
      stdio: 'pipe',
      env: {
        ...process.env,
        GOCACHE: process.env.GOCACHE ?? '/tmp/gocache',
        GOMODCACHE: process.env.GOMODCACHE ?? '/tmp/gomodcache'
      }
    })
  } catch (error) {
    const output = [error.stdout, error.stderr].filter(Boolean).join('\n').trim()
    failures.push(`${relativePath}: compilable Go example failed go test${output ? `: ${output}` : ''}`)
  } finally {
    fs.rmSync(temporaryDirectory, { recursive: true, force: true })
  }
}

// auditSourceBackedGoExcerpt requires an excerpt to remain an exact contiguous slice of the guide that owns the example.
function auditSourceBackedGoExcerpt(relativePath, content, specification) {
  if (!specification.source || specification.source === relativePath) {
    failures.push(`${relativePath}: source-backed Go example must name a separate source guide`)
    return
  }
  const sourcePath = path.join(docsRoot, specification.source)
  if (!fs.existsSync(sourcePath)) {
    failures.push(`${relativePath}: source-backed Go example source ${specification.source} is missing`)
    return
  }
  if (!fs.readFileSync(sourcePath, 'utf8').includes(content.trim())) {
    failures.push(`${relativePath}: source-backed Go example no longer exactly matches ${specification.source}`)
  }
}

function auditCanonicalPaths() {
  const stalePaths = Object.entries(qualityManifest.canonicalPaths)
  for (const relativePath of pages) {
    const source = readDoc(relativePath)
    for (const [stalePath, canonicalPath] of stalePaths) {
      const expression = new RegExp(`(?<![A-Za-z0-9_/-])/?${escapeRegExp(stalePath)}(?:\\.md)?(?=[#)\\]\\s'"` + '`' + `]|$)`, 'g')
      if (expression.test(source)) {
        failures.push(`${relativePath}: replace stale canonical path ${stalePath} with ${canonicalPath}`)
      }
    }
  }
}

// auditNavigationLinks validates configured destinations before VitePress performs its rendered-link pass.
function auditNavigationLinks() {
  const config = fs.readFileSync(path.join(docsRoot, '.vitepress', 'config.mts'), 'utf8')
  const routes = new Set(['/'])
  for (const relativePath of pages) {
    if (relativePath === 'index.md') continue
    const route = `/${relativePath.replace(/(?:^|\/)index\.md$/, '').replace(/\.md$/, '')}`.replace(/\/$/, '')
    routes.add(route || '/')
  }
  for (const match of config.matchAll(/'libraries\/[^']+\.md':\s*'([^']+)\.md'/g)) {
    routes.add(`/${match[1]}`)
  }

  const checked = new Set()
  for (const match of config.matchAll(/\blink:\s*'([^']+)'/g)) {
    const target = match[1]
    if (!target.startsWith('/')) continue
    const route = target.split('#')[0].replace(/\/$/, '') || '/'
    if (checked.has(route)) continue
    checked.add(route)
    if (!routes.has(route)) {
      failures.push(`.vitepress/config.mts: navigation target ${target} does not resolve to a public page`)
    }
  }
}

// goBlocks includes Go fences with VitePress line highlights and display options.
function goBlocks(source) {
  return [...source.matchAll(/^```go\b[^\n]*\n([\s\S]*?)^```[ \t]*$/gmi)]
    .map(match => ({ content: match[1], index: match.index }))
}

// goImports extracts imports from a complete Go snippet without requiring that a pedagogical fragment compile as a standalone file.
function goImports(source) {
  const imports = []
  const declaration = /import\s*(?:\(\s*([\s\S]*?)\s*\)|("[^"\n]+"))/g
  for (const match of source.matchAll(declaration)) {
    const entries = match[1] ?? match[2]
    for (const line of entries.split('\n')) {
      const imported = line.match(/^\s*(?:(\.|_|[A-Za-z_]\w*)\s+)?"([^"\n]+)"\s*(?:\/\/.*)?$/)
      if (!imported) continue
      const importPath = imported[2]
      const pathParts = importPath.split('/').filter(Boolean)
      const packageName = pathParts.at(-1)
      imports.push({
        alias: imported[1] ?? (/^v\d+$/.test(packageName) ? pathParts.at(-2) : packageName),
        path: importPath
      })
    }
  }
  return imports
}

// escapeRegExp makes source-derived names safe when testing their use in a snippet.
function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

// auditFrameworkContracts catches documentation drift at the source surfaces that define public defaults and commands.
function auditFrameworkContracts() {
  const cliSource = readDoc('reference/cli.md')
  const makeCommandSource = readDoc('reference/make-commands.md')
  const publicCommandSources = [
    'internal/cmd/completion.go',
    'internal/build/build_cmd.go',
    'internal/build/run_cmd.go',
    'internal/apiindex/cmd.go',
    'internal/generate/cmd.go',
    'internal/forj/new_project_cmd.go',
    'internal/forj/dev_cmd.go',
    'internal/forj/down_cmd.go',
    'internal/forj/project_describe_cmd.go',
    'internal/forj/makeapp/cmd.go',
    'internal/atlas/install/install_cmd.go',
    'internal/atlas/install/update_cmd.go',
    'internal/atlas/install/doctor.go',
    'internal/atlas/skills/list_skills.go',
    'internal/atlas/skills/make_skill.go',
    'internal/backupcli/commands.go'
  ]

  for (const relativePath of publicCommandSources) {
    const source = readFramework(relativePath)
    const commands = commandNames(source)
    if (!commands.length) {
      failures.push(`${relativePath}: cannot derive the public command name from cmd.Name`)
    }
    for (const command of commands) {
      if (!cliSource.includes(`\`forj ${command}`)) {
        failures.push(`reference/cli.md: document framework command "forj ${command}"`)
      }
    }
  }

  const optionContracts = [
    ['internal/forj/new_project_cmd.go', '--allow-non-empty'],
    ['internal/build/build_cmd.go', '--api-index-strict'],
    ['internal/build/build_cmd.go', '--env-defaults'],
    ['internal/build/build_cmd.go', '--env-overrides'],
    ['internal/apiindex/cmd.go', '--strict'],
    ['internal/apiindex/cmd.go', '--tags'],
    ['internal/generate/cmd.go', '--observability'],
    ['internal/forj/makeapp/cmd.go', '--starter-kit'],
    ['internal/forj/makeapp/cmd.go', '--remove'],
    ['internal/forj/project_describe_cmd.go', '--json'],
    ['internal/atlas/install/install_cmd.go', '--all-agents'],
    ['internal/atlas/install/install_cmd.go', '--no-interaction'],
    ['internal/atlas/install/install_cmd.go', '--dry-run']
  ]

  for (const [relativePath, docsToken] of optionContracts) {
    if (!commandFlags(readFramework(relativePath)).some(flag => '--' + flag.name === docsToken)) {
      failures.push(`${relativePath}: missing CLI option ${docsToken}`)
    } else if (!cliSource.includes(`\`${docsToken}\``)) {
      failures.push(`reference/cli.md: document framework option ${docsToken}`)
    }
  }

  auditMakeCommandReference(makeCommandSource)

  const envTemplate = readFramework('templates/.env.tmpl')
  const appTimezone = envTemplate.match(/^APP_TZ=([^\r\n]*)$/m)
  const timezoneVariable = appTimezone ? 'APP_TZ' : 'TZ'
  // APP_TZ can be blank in generated projects. The launcher supplies the effective default.
  const timezone = appTimezone
    ? appTimezone[1].trim() || readFramework('templates/internal/cmd/env_defaults.go.tmpl').match(/\btimezone = "([^"]+)"/)?.[1]
    : envTemplate.match(/^TZ=([^\r\n]+)$/m)?.[1]?.trim()
  const envReference = readDoc('reference/env-vars.md')
  if (!timezone) {
    failures.push(`templates/.env.tmpl: cannot derive the effective ${timezoneVariable} default`)
  } else if (!envReference.includes(`| \`${timezoneVariable}\` | \`${timezone}\` |`)) {
    failures.push(`reference/env-vars.md: ${timezoneVariable} default must match ${timezone}`)
  }

  const componentCatalog = readFramework('project/components_catalog.go')
  const defaultDatabase = componentCatalog
    .match(/\{Key: ComponentDatabase(\w+),[^\n]+DefaultSelected: true,[^\n]+ExclusiveGroup: "database"/)?.[1]
    ?.toLowerCase()
  if (!defaultDatabase) {
    failures.push('project/components_catalog.go: cannot derive the default database component')
  } else if (!markdownSection(envReference, 'Database').includes(`\`forj new\` selects \`${defaultDatabase}\` by default`)) {
    failures.push(`reference/env-vars.md: identify ${defaultDatabase} as the current forj new default`)
  }
  auditFrameworkDriverOptions(envReference)

  const coreDependencies = readFramework('internal/coredeps/modules.go')
  const httpClientModule = coreDependencies.match(/"(goforj\.dev\/httpclient(?:\/v\d+)?)"\s*:\s*"[^"]+"/)?.[1]
  const httpClientGuide = readDoc('applications/http-clients.md')
  if (!httpClientModule) {
    failures.push('internal/coredeps/modules.go: cannot derive the generated App HTTP client module')
  } else if (!httpClientGuide.includes(`"${httpClientModule}"`)) {
    failures.push(`applications/http-clients.md: import ${httpClientModule} to match generated App dependencies`)
  }

  auditLatestFrameworkTag()
}

// auditMakeCommandReference verifies the reference against the command implementations in the framework checkout.
function auditMakeCommandReference(reference) {
  // Older releases scaffolded the same commands inside each Project.
  const shared = fs.existsSync(path.join(frameworkRoot, 'makecmd'))
  const commandPath = (name) => shared
    ? `makecmd/make_${name}_cmd.go`
    : `templates/internal/makecmd/make_${name}_cmd.go.tmpl`

  const commandSources = [
    ['internal/forj/makeapp/cmd.go', 'make:app'],
    [commandPath('controller'), 'make:controller'],
    [commandPath('command'), 'make:command'],
    [commandPath('job'), 'make:job'],
    [commandPath('queue'), 'make:queue'],
    [commandPath('schedule'), 'make:schedule'],
    [commandPath('event'), 'make:event'],
    [commandPath('subscriber'), 'make:subscriber'],
    [commandPath('model'), 'make:model'],
    [commandPath('migration'), 'make:migration']
  ]

  for (const [relativePath, expectedCommand] of commandSources) {
    const source = readFramework(relativePath)
    const [command] = commandNames(source)
    if (command !== expectedCommand) {
      failures.push(`${relativePath}: expected cmd.Name("${expectedCommand}"), found ${command ?? 'none'}`)
      continue
    }
    if (!reference.includes(`\`${command}\``)) {
      failures.push(`reference/make-commands.md: document generated command ${command}`)
    }

    for (const { name: longName, shortName } of commandFlags(source)) {
      if (
        !reference.includes(`--${longName}`) &&
        (!shortName || !new RegExp(`(?:^|[\\s,\`])-${escapeRegExp(shortName)}(?:[\\s,\`]|$)`, 'm').test(reference))
      ) {
        failures.push(`reference/make-commands.md: document ${command} option --${longName}`)
      }
    }

    for (const defaultPath of source.matchAll(/\.Default\("(\.\/[^"]+)"\)/g)) {
      if (!reference.includes(defaultPath[1])) {
        failures.push(`reference/make-commands.md: document ${command} default output path ${defaultPath[1]}`)
      }
    }
  }

  const outputContracts = [
    [commandPath('controller'), 'controller.go'],
    [commandPath('command'), 'inject_cmd_app.go'],
    [commandPath('job'), 'inject_jobs_app.go'],
    [commandPath('schedule'), 'schedules.go'],
    [commandPath('subscriber'), 'inject_subscribers_app.go'],
    fs.existsSync(path.join(frameworkRoot, 'makecmd/model_native.go'))
      ? ['makecmd/model_native.go', 'queries_gen.go']
      : [commandPath('model'), 'inject_repositories_app.go'],
    fs.existsSync(path.join(frameworkRoot, 'schema/migrationfile/files.go'))
      ? ['schema/migrationfile/files.go', 'migration_stream_gen.go']
      : [commandPath('migration'), '.up.sql']
  ]
  for (const [relativePath, outputToken] of outputContracts) {
    if (!readFramework(relativePath).includes(outputToken)) {
      failures.push(`${relativePath}: make-command output contract changed: ${outputToken}`)
    } else if (!reference.includes(outputToken)) {
      failures.push(`reference/make-commands.md: document generated output ${outputToken}`)
    }
  }
}

// commandNames excludes chained field overrides such as cmd.Flag(&c.Tags).Name("tag").
function commandNames(source) {
  return [...source.matchAll(/^\s*cmd\.Name\("([^"]+)"\)/gm)].map(match => match[1])
}

// commandFlags reads literal flag chains, including calls wrapped after a dot.
function commandFlags(source) {
  const flags = []
  const declarations = source.replace(/\.\s*\n\s*/g, '.')
  for (const [, field, chain] of declarations.matchAll(/^\s*cmd\.Flag\(&\w+\.(\w+)\)(.*)$/gm)) {
    if (chain.includes('.Hidden()')) continue
    const name = chain.match(/\.Name\("([^"]+)"\)/)?.[1] ?? inputName(field)
    const shortName = chain.match(/\.Short\('([^']+)'\)/)?.[1]
    flags.push({ name, shortName })
  }
  return flags
}

// inputName follows command.InputName for the framework's ASCII field names.
function inputName(value) {
  return value.replaceAll('_', '-')
    .replace(/([A-Z])([A-Z][a-z])/g, '$1-$2')
    .replace(/([a-z])([A-Z])/g, '$1-$2')
    .replace(/([a-zA-Z])([0-9])/g, '$1-$2')
    .replace(/([0-9])([a-zA-Z])/g, '$1-$2')
    .toLowerCase()
}

// auditLatestFrameworkTag keeps release-facing labels tied to the framework repository without changing the main-branch navbar label.
function auditLatestFrameworkTag() {
  if (!fs.existsSync(path.join(frameworkRoot, '.git'))) return

  let latestTag = ''
  try {
    latestTag = execFileSync('git', ['-C', frameworkRoot, 'tag', '--sort=-version:refname'], { encoding: 'utf8' })
      .split('\n')
      .find(Boolean) ?? ''
  } catch {
    return
  }
  if (!latestTag) return

  const versions = readDoc('versions/index.md')
  const config = fs.readFileSync(path.join(docsRoot, '.vitepress', 'config.mts'), 'utf8')
  const releasePath = path.join(docsRoot, '.vitepress', 'data', 'release.json')
  const release = JSON.parse(fs.readFileSync(releasePath, 'utf8'))
  if (release.latest !== latestTag) {
    failures.push(`.vitepress/data/release.json: latest release must match ${latestTag}`)
  }
  if (!new RegExp(`^## ${escapeRegExp(release.latest)}$`, 'm').test(readDoc('versions/changelog.md'))) {
    failures.push(`versions/changelog.md: add a heading for latest release ${release.latest}`)
  }
  if (!versions.includes('%%LATEST_RELEASE%%') || !versions.includes('#%%LATEST_RELEASE_ANCHOR%%')) {
    failures.push('versions/index.md: latest tagged framework release must use .vitepress/data/release.json')
  }
  if (
    !config.includes("import release from './data/release.json'") ||
    !config.includes('Release ${release.latest}') ||
    !config.includes('expandReleaseTokens') ||
    !config.includes('const releaseAnchor = release.latest')
  ) {
    failures.push('.vitepress/config.mts: latest tag navigation must use .vitepress/data/release.json')
  }
}

// auditEventDriverParity compares checked-in proof data and the public table with independently publishable event modules.
function auditEventDriverParity() {
  const rootDriverSource = fs.readFileSync(path.join(eventsRoot, 'eventscore', 'driver.go'), 'utf8')
  const drivers = []
  for (const [name, pattern] of [
    ['sync', /\bDriverSync\s+Driver\s*=/],
    ['null', /\bDriverNull\s+Driver\s*=/]
  ]) {
    if (pattern.test(rootDriverSource)) drivers.push(name)
  }

  const driverModules = fs.readdirSync(path.join(eventsRoot, 'driver'), { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && fs.existsSync(path.join(eventsRoot, 'driver', entry.name, 'go.mod')))
    .map((entry) => entry.name.replace(/events$/, ''))
    .map((name) => name === 'natsjetstream' ? 'jetstream' : name)
  const sourceDrivers = [...new Set([...drivers, ...driverModules])].sort()

  const proofStats = JSON.parse(
    fs.readFileSync(path.join(docsRoot, '.vitepress', 'data', 'proof-stats.json'), 'utf8')
  )
  const proofDrivers = [...proofStats.drivers.events].sort()
  if (sourceDrivers.join('\0') !== proofDrivers.join('\0')) {
    failures.push(`.vitepress/data/proof-stats.json: event drivers must match published modules (${sourceDrivers.join(', ')})`)
  }

}

// auditFrameworkDriverOptions checks env values against the framework catalog, which can differ from library driver names.
function auditFrameworkDriverOptions(reference) {
  const catalog = readFramework('project/resource_catalog.go')
  const definitions = [...catalog.matchAll(/EnvironmentPrefix:\s*"([^"]+)",[\s\S]*?\bDrivers:\s*\[\]DriverDefinition\{([\s\S]*?)\n\t\t(?:NamedResources:|applicable:)/g)]
  const rows = reference.split('\n').filter((line) => /^\| `[A-Z]+_SUPPORTED_DRIVERS` \|/.test(line))
  if (definitions.length === 0 || definitions.length !== rows.length) {
    failures.push('reference/env-vars.md: document a supported drivers row for every resource in project/resource_catalog.go')
  }
  for (const [, prefix, driverDefinitions] of definitions) {
    const variable = `${prefix}_SUPPORTED_DRIVERS`
    const row = rows.find((line) => line.startsWith(`| \`${variable}\` |`))
    const choices = row?.match(/\bChoices are ([^.]+)\./)?.[1] ?? ''
    const listed = [...choices.matchAll(/`([^`]+)`/g)].map(([, name]) => name).sort()
    const supported = [...driverDefinitions.matchAll(/\bName:\s*"([^"]+)"/g)].map(([, name]) => name).sort()
    if (supported.length === 0 || listed.join('\0') !== supported.join('\0')) {
      failures.push(`reference/env-vars.md: ${variable} choices must match project/resource_catalog.go (${supported.join(', ')})`)
    }
  }
}

// markdownSection returns the body of one level-two Markdown section.
function markdownSection(source, heading) {
  const marker = `## ${heading}`
  const start = source.indexOf(marker)
  if (start === -1) return ''
  const bodyStart = start + marker.length
  const next = source.indexOf('\n## ', bodyStart)
  return source.slice(bodyStart, next === -1 ? undefined : next)
}

// readDoc loads one path relative to the public documentation root.
function readDoc(relativePath) {
  return fs.readFileSync(path.join(docsRoot, relativePath), 'utf8')
}

// readFramework loads one authoritative framework source file.
function readFramework(relativePath) {
  return fs.readFileSync(path.join(frameworkRoot, relativePath), 'utf8')
}

// readJSON loads small checked-in manifests whose data is part of the documentation contract.
function readJSON(absolutePath) {
  return JSON.parse(fs.readFileSync(absolutePath, 'utf8'))
}

// publicMarkdownFiles returns site pages while excluding dependencies and build output.
function publicMarkdownFiles(root) {
  const files = []
  const visit = (directory) => {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      if (entry.name === 'node_modules' || entry.name === '.vitepress') {
        continue
      }
      const absolutePath = path.join(directory, entry.name)
      if (entry.isDirectory()) {
        visit(absolutePath)
      } else if (entry.isFile() && entry.name.endsWith('.md')) {
        files.push(path.relative(root, absolutePath).split(path.sep).join('/'))
      }
    }
  }
  visit(root)
  return files.sort()
}

// readFrontmatter returns the small scalar metadata surface used by this audit.
function readFrontmatter(source) {
  const match = source.match(/^---\n([\s\S]*?)\n---(?:\n|$)/)
  if (!match) return {}

  const values = {}
  for (const line of match[1].split('\n')) {
    const separator = line.indexOf(':')
    if (separator === -1) continue
    const key = line.slice(0, separator).trim()
    const value = line.slice(separator + 1).trim().replace(/^(['"])(.*)\1$/, '$2')
    values[key] = value
  }
  return values
}

// trackedFiles allows source archives without Git metadata while protecting repository builds.
function trackedFiles() {
  if (!fs.existsSync(path.join(repoRoot, '.git'))) return []
  return execFileSync('git', ['-C', repoRoot, 'ls-files', '-z'], { encoding: 'utf8' })
    .split('\0')
    .filter(Boolean)
}
