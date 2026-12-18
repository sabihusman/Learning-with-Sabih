#!/usr/bin/env node
// Local gate: the checks to run before every push (docs/AREAS.md, docs/CODEMAP.md step 7).
// Runs validate:content, build, eslint, then the targeted Playwright specs.
// Prints one PASS line, or FAIL plus the last 60 log lines. The full log is
// kept in .gate/ (ignored by git).
//
//   npm run gate                 changes since origin/main, targeted specs
//   npm run gate -- --base REF   compare against another ref
//   npm run gate -- --spec NAME  add a spec (file name, with or without .spec.ts)
//   npm run gate -- --all        full Playwright suite instead of targeted specs
//   npm run gate -- --list       print changed files and targeted specs, run nothing
//   npm run gate -- --areas      print each chapter's specs, for the docs/AREAS.md table
//   node scripts/gate.mjs --ci --base SHA
//                                for the PR workflow: print the changed files and the
//                                specs, and write specs=<paths or "all"> to $GITHUB_OUTPUT
//
// Targeted specs = the shared specs (always) + changed spec files + specs that
// import a changed file + the logic specs of every topic the change touches +
// the specs named by matching rows in docs/AREAS.md. A topic is touched when
// its page folder, its assessment or sources JSON, or any app/ file its page
// reaches through imports changes.
//
// Full suite instead: a hot file changed (HOT_FILES), an AREAS row says "All
// specs", or a changed file outside docs is covered by no area, topic or spec.

import { spawn, execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync, rmSync, createWriteStream } from 'node:fs'
import { dirname, isAbsolute, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'node:net'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const SHARED_SPECS = new Set(['smoke', 'sources', 'heading-anchors', 'nav', 'topic-order', 'search'])
const TAIL_LINES = 60
// A change to one of these runs the full suite (docs/AREAS.md, Hot files).
const HOT_FILES = [
  /^app\/topicList\.js$/,
  /^app\/components\/(assessment|sources)\/registry\.js$/,
  /^e2e\/(smoke|sources|heading-anchors|nav|topic-order|search)\.spec\.ts$/,
  /^e2e\/util\.ts$/,
  /^package(-lock)?\.json$/,
  /^playwright\.config\.ts$/,
  /^\.github\/workflows\//,
  /^scripts\/gate\.mjs$/,
]
const SPEC_TOPIC_RE = /\/topics\/([a-z0-9-]+)/g
// Static imports and re-exports (`... from 'x'`) and dynamic imports (`import('x')`).
const FROM_RE = /\bfrom\s*['"]([^'"]+)['"]/g
const DYNAMIC_IMPORT_RE = /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g
const byName = (a, b) => a.localeCompare(b)

const read = (p) => readFileSync(join(ROOT, p), 'utf8')
const toPosix = (p) => p.replaceAll('\\', '/')

// ── Topics and their files ────────────────────────────────────────────────────

// Split text into lines, LF or CRLF (a Windows checkout has CRLF).
const lines = (text) => text.split(/\r?\n/)

// Parse the topic table inside app/topicList.js's template string.
export function parseTopicList(src) {
  const block = src.slice(src.indexOf('`') + 1, src.indexOf('`', src.indexOf('`') + 1))
  return lines(block.trim()).map((row) => {
    const [section, , , , slug] = row.split('|').map((c) => c.trim())
    return { section, slug }
  })
}

export function loadTopics() {
  return parseTopicList(read('app/topicList.js'))
}

// Resolve an import to a repo-relative file inside app/, or null.
function resolveImport(fromFile, spec) {
  let base
  if (spec.startsWith('@/')) base = spec.slice(2)
  else if (spec.startsWith('.')) base = toPosix(relative(ROOT, resolve(ROOT, dirname(fromFile), spec)))
  else return null
  if (!base.startsWith('app/')) return null
  const tries = [base, ...['.jsx', '.js', '.mjs', '.ts', '.tsx', '.json'].map((e) => base + e), base + '/index.jsx', base + '/index.js']
  return tries.find((t) => existsSync(join(ROOT, t)) && !t.endsWith('/')) ?? null
}

function importsOf(file) {
  if (!/\.(jsx?|mjs|tsx?|mdx)$/.test(file) || !existsSync(join(ROOT, file))) return []
  const out = []
  const text = read(file)
  for (const m of [...text.matchAll(FROM_RE), ...text.matchAll(DYNAMIC_IMPORT_RE)]) {
    const hit = resolveImport(file, m[1])
    if (hit) out.push(hit)
  }
  return out
}

// Every app/ file a topic page reaches through imports (its figure, data, styles, helpers).
function closure(start) {
  const seen = new Set()
  const stack = [start]
  while (stack.length) {
    const f = stack.pop()
    if (seen.has(f)) continue
    seen.add(f)
    stack.push(...importsOf(f))
  }
  return seen
}

export function topicFiles(slug) {
  const page = `app/topics/${slug}/page.mdx`
  const files = existsSync(join(ROOT, page)) ? closure(page) : new Set()
  files.add(`content/assessments/${slug}.json`)
  files.add(`content/sources/${slug}.json`)
  return files
}

// ── Specs ─────────────────────────────────────────────────────────────────────

function specFiles() {
  return readdirSync(join(ROOT, 'e2e')).filter((f) => f.endsWith('.spec.ts')).sort(byName)
}

const specName = (f) => f.replace(/\.spec\.ts$/, '')

// For each spec: the topic slugs it visits, the app/ files it imports directly,
// and every app/ file it reaches through those imports.
function specIndex() {
  return specFiles().map((file) => {
    const path = `e2e/${file}`
    const text = read(path)
    const topics = new Set([...text.matchAll(SPEC_TOPIC_RE)].map((m) => m[1]))
    const direct = new Set(importsOf(path))
    const reach = new Set([...direct].flatMap((f) => [...closure(f)]))
    return { name: specName(file), topics, direct, reach }
  })
}

// Files that more than three topic pages use (palette, rounding, the Figure
// frame) say nothing about which topic a spec covers.
let sharedCache = null
function sharedFiles() {
  if (sharedCache) return sharedCache
  const count = new Map()
  for (const { slug } of loadTopics()) for (const f of topicFiles(slug)) count.set(f, (count.get(f) ?? 0) + 1)
  sharedCache = new Set([...count].filter(([, n]) => n > 3).map(([f]) => f))
  return sharedCache
}

// Logic specs that cover one topic: they visit its page, or import a file that
// belongs to that topic. Shared specs are left out; they run on every change.
export function specsForTopic(slug, index = specIndex(), files = topicFiles(slug)) {
  const shared = sharedFiles()
  return index
    .filter((s) => !SHARED_SPECS.has(s.name))
    .filter((s) => s.topics.has(slug) || [...s.direct].some((f) => files.has(f) && !shared.has(f)))
    .map((s) => s.name)
}

// ── docs/AREAS.md rows ────────────────────────────────────────────────────────

function globToRegex(glob) {
  let re = ''
  for (let i = 0; i < glob.length; i += 1) {
    const c = glob[i]
    if (c === '*' && glob[i + 1] === '*') {
      re += '.*'
      i += 1
      if (glob[i + 1] === '/') i += 1
    } else if (c === '*') re += '[^/]*'
    else if ('.+?^${}()|[]\\'.includes(c)) re += '\\' + c
    else re += c
  }
  return new RegExp('^' + re + '$')
}

// Chapter rows (named after a section in app/topicList.js) are worked out from
// the topic list and the imports, so only the other rows are read here.
export function loadAreaRows() {
  const path = 'docs/AREAS.md'
  if (!existsSync(join(ROOT, path))) return []
  const chapters = new Set(loadTopics().map((t) => t.section))
  return lines(read(path))
    .filter((l) => l.startsWith('|') && !/^\|\s*-/.test(l))
    .slice(1)
    .map((l) => l.split('|').slice(1, -1).map((c) => c.trim()))
    .filter((cells) => cells.length >= 3 && !chapters.has(cells[0]) && !cells[1].includes('<slug>'))
    .map(([area, globs, tests]) => ({
      area,
      globs: [...globs.matchAll(/`([^`]+)`/g)].map((m) => globToRegex(m[1])),
      all: /\ball specs\b/i.test(tests),
      specs: [...tests.matchAll(/`([^`]+)`/g)].map((m) => specName(m[1].replace(/^e2e\//, ''))),
    }))
}

// ── Changed files and targeted specs ──────────────────────────────────────────

// Run git by absolute path, not a PATH lookup. GATE_GIT overrides the usual install places.
const GIT_CANDIDATES = [
  process.env.GATE_GIT,
  '/usr/bin/git',
  '/usr/local/bin/git',
  '/opt/homebrew/bin/git',
  String.raw`C:\Program Files\Git\cmd\git.exe`,
]
let gitPath

function git(args) {
  gitPath ??= GIT_CANDIDATES.find((p) => p && isAbsolute(p) && existsSync(p))
  if (!gitPath) throw new Error('gate: git not found; set GATE_GIT to the absolute path of git')
  return execFileSync(gitPath, args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
}

function untrackedFiles() {
  try {
    return lines(git(['ls-files', '--others', '--exclude-standard'])).filter(Boolean)
  } catch {
    return []
  }
}

export function changedFiles(baseRef) {
  let base
  try {
    base = git(['merge-base', 'HEAD', baseRef])
  } catch {
    base = 'HEAD'
  }
  const tracked = lines(git(['diff', '--name-only', base]))
  const untracked = lines(git(['ls-files', '--others', '--exclude-standard']))
  return [...new Set([...tracked, ...untracked].filter(Boolean))].sort(byName)
}

function changedSpecFiles(changed) {
  return changed
    .map((f) => /^e2e\/(.+)\.spec\.ts$/.exec(f))
    .filter((m) => m && existsSync(join(ROOT, m[0])))
    .map((m) => m[1])
}

function specsForChangedTopics(changed, index) {
  const out = []
  const covered = new Set()
  for (const { slug } of loadTopics()) {
    const files = topicFiles(slug)
    const hits = changed.filter((f) => files.has(f) || f.startsWith(`app/topics/${slug}/`))
    hits.forEach((f) => covered.add(f))
    if (hits.length) out.push(...specsForTopic(slug, index, files))
  }
  return { specs: out, covered }
}

function specsForAreaRows(changed) {
  const rows = loadAreaRows()
  const hit = rows.filter((row) => changed.some((f) => row.globs.some((g) => g.test(f))))
  const covered = new Set(changed.filter((f) => rows.some((row) => row.globs.some((g) => g.test(f)))))
  return { specs: hit.flatMap((row) => row.specs), runAll: hit.some((row) => row.all), covered }
}

export function targetedSpecs(changed, extra = []) {
  const all = new Set(specFiles().map(specName))
  const index = specIndex()
  const areas = specsForAreaRows(changed)
  const topics = specsForChangedTopics(changed, index)
  const changedSpecs = changedSpecFiles(changed)
  const picked = new Set([
    ...SHARED_SPECS,
    ...changedSpecs,
    ...index.filter((s) => changed.some((f) => s.reach.has(f))).map((s) => s.name),
    ...topics.specs,
    ...areas.specs,
    ...extra.map((s) => specName(s.replace(/^e2e\//, ''))),
  ])
  const missing = [...picked].filter((s) => !all.has(s))
  const specs = [...picked].filter((s) => all.has(s)).sort(byName)
  const hot = changed.filter((f) => HOT_FILES.some((re) => re.test(f)))
  // A changed file nothing maps to could break anything, so it runs everything.
  // Untracked local files (scratch pages, notes) are left out of this rule.
  // Deleted files stay in: removing a file nothing maps to also runs everything.
  const reached = new Set(index.flatMap((s) => [...s.reach]))
  const untracked = new Set(untrackedFiles())
  const unmapped = changed.filter(
    (f) =>
      !untracked.has(f) &&
      !areas.covered.has(f) &&
      !topics.covered.has(f) &&
      !reached.has(f) &&
      !changedSpecs.some((n) => f === `e2e/${n}.spec.ts`),
  )
  return { specs, missing, runAll: areas.runAll || hot.length > 0 || unmapped.length > 0, hot, unmapped }
}

// ── Running ───────────────────────────────────────────────────────────────────

function freePort() {
  return new Promise((ok, fail) => {
    const srv = createServer()
    srv.unref()
    srv.on('error', fail)
    srv.listen(0, () => {
      const { port } = srv.address()
      srv.close(() => ok(port))
    })
  })
}

// Every step runs a JavaScript file with this same Node binary, so no command
// is looked up through PATH. The files are the ones the package.json scripts run.
const TOOLS = {
  validate: ['scripts/validate-content.mjs'],
  build: ['node_modules/next/dist/bin/next', 'build'],
  eslint: ['node_modules/eslint/bin/eslint.js', '.'],
  playwright: ['node_modules/@playwright/test/cli.js', 'test'],
}

function run(name, extraArgs, log) {
  const args = [...TOOLS[name], ...extraArgs]
  return new Promise((ok) => {
    log.write(`\n$ node ${args.join(' ')}\n`)
    const child = spawn(process.execPath, args, { cwd: ROOT, env: process.env })
    child.stdout.pipe(log, { end: false })
    child.stderr.pipe(log, { end: false })
    child.on('close', (code) => ok(code ?? 1))
    child.on('error', (err) => {
      log.write(String(err) + '\n')
      ok(1)
    })
  })
}

function tail(file, n) {
  return lines(readFileSync(file, 'utf8').replace(/\x1b\[[0-9;]*m/g, '').trimEnd())
    .slice(-n)
    .join('\n')
}

function parseArgs(argv) {
  const opts = { base: 'origin/main', extra: [], all: false, list: false, areas: false, ci: false, bad: null }
  const flags = { '--all': 'all', '--list': 'list', '--areas': 'areas', '--ci': 'ci' }
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i]
    if (a === '--base') opts.base = argv[++i]
    else if (a === '--spec') opts.extra.push(argv[++i])
    else if (flags[a]) opts[flags[a]] = true
    else opts.bad = a
  }
  return opts
}

function printAreas() {
  const index = specIndex()
  const bySection = new Map()
  for (const { section, slug } of loadTopics()) {
    const set = bySection.get(section) ?? new Set()
    for (const s of specsForTopic(slug, index)) set.add(s)
    bySection.set(section, set)
  }
  for (const [section, set] of bySection) console.log(`${section}: ${[...set].sort(byName).join(', ')}`)
}

function fullSuiteReason({ hot, unmapped }, opts) {
  if (opts.all) return '--all'
  if (hot.length) return `hot file: ${hot.join(', ')}`
  if (unmapped.length) return `no area covers: ${unmapped.join(', ')}`
  return 'an AREAS row says All specs'
}

function printList(changed, picked, fullSuite, opts) {
  const { specs, missing } = picked
  console.log(`Changed (${changed.length}): ${changed.join(', ') || 'none'}`)
  const chosen = fullSuite ? 'all (full suite; ' + fullSuiteReason(picked, opts) + ')' : specs.join(', ')
  console.log(`Specs: ${chosen}`)
  if (missing.length) console.log(`Not found: ${missing.join(', ')}`)
}

// For the PR workflow: the same choice as the local gate, written as a step output.
function writeCiOutput(specs, fullSuite) {
  const value = fullSuite ? 'all' : specs.map((s) => `e2e/${s}.spec.ts`).join(' ')
  if (process.env.GITHUB_OUTPUT) writeFileSync(process.env.GITHUB_OUTPUT, `specs=${value}\n`, { flag: 'a' })
  else console.log(`specs=${value}`)
}

// The fast checks, cheapest first. Returns the name of the first that fails, or null.
async function runChecks(log) {
  for (const name of ['validate', 'build', 'eslint']) {
    if ((await run(name, [], log)) !== 0) return name
  }
  return null
}

// Playwright on its own free port with its own temporary config, so two gate
// runs never share a server. Returns true when the specs pass.
async function runPlaywright(dir, specs, fullSuite, log) {
  const port = await freePort()
  const configPath = join(dir, `playwright-${process.pid}.config.ts`)
  const resultsDir = join(dir, `results-${process.pid}`)
  writeFileSync(
    configPath,
    [
      "import base from '../playwright.config'",
      'export default {',
      '  ...base,',
      "  testDir: '../e2e',",
      `  outputDir: './results-${process.pid}',`,
      "  reporter: 'list',",
      `  use: { ...base.use, baseURL: 'http://localhost:${port}' },`,
      `  webServer: { ...base.webServer, cwd: '..', url: 'http://localhost:${port}/', reuseExistingServer: false, env: { PORT: '${port}' } },`,
      '}',
      '',
    ].join('\n'),
  )
  const files = fullSuite ? [] : specs.map((s) => `e2e/${s}.spec.ts`)
  const passed = (await run('playwright', ['--config', relative(ROOT, configPath), ...files], log)) === 0
  rmSync(configPath, { force: true })
  // Keep test results after a failure, since the log points into them.
  if (passed) rmSync(resultsDir, { recursive: true, force: true })
  return passed
}

function passLine(specs, fullSuite) {
  if (fullSuite) return 'PASS (validate, build, eslint, full suite)'
  const noun = specs.length === 1 ? 'spec' : 'specs'
  return `PASS (validate, build, eslint, ${specs.length} ${noun})`
}

async function main(argv) {
  const opts = parseArgs(argv)
  if (opts.bad) {
    console.log(`FAIL\nUnknown option ${opts.bad}. See the header of scripts/gate.mjs.`)
    return 2
  }
  if (opts.areas) {
    printAreas()
    return 0
  }

  const changed = changedFiles(opts.base)
  const picked = targetedSpecs(changed, opts.extra)
  const { specs, missing } = picked
  const fullSuite = opts.all || picked.runAll
  if (opts.list || opts.ci) {
    printList(changed, picked, fullSuite, opts)
    if (opts.ci) writeCiOutput(specs, fullSuite)
    return 0
  }

  const dir = join(ROOT, '.gate')
  mkdirSync(dir, { recursive: true })
  const stamp = new Date().toISOString().replaceAll(/[:.]/g, '-')
  const logPath = join(dir, `gate-${stamp}.log`)
  const log = createWriteStream(logPath)
  log.write(`Changed files: ${changed.join(', ') || 'none'}\nSpecs: ${fullSuite ? 'all' : specs.join(', ')}\n`)
  if (missing.length) log.write(`Specs named but not found: ${missing.join(', ')}\n`)

  let failed = await runChecks(log)
  if (!failed && !(await runPlaywright(dir, specs, fullSuite, log))) failed = 'playwright'
  await new Promise((ok) => log.end(ok))

  if (failed) {
    console.log(`FAIL (${failed}); full log ${toPosix(relative(ROOT, logPath))}`)
    console.log(tail(logPath, TAIL_LINES))
    return 1
  }
  console.log(passLine(specs, fullSuite))
  return 0
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = await main(process.argv.slice(2))
}
