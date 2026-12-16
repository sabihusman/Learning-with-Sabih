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
//
// Targeted specs = the shared specs (always) + changed spec files + specs that
// import a changed file + the logic specs of every topic the change touches +
// the specs named by matching rows in docs/AREAS.md. A topic is touched when
// its page folder, its assessment or sources JSON, or any app/ file its page
// reaches through imports changes.

import { spawn, execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync, rmSync, createWriteStream } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'node:net'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const SHARED_SPECS = ['smoke', 'sources', 'heading-anchors', 'nav', 'topic-order', 'search']
const TAIL_LINES = 60
const SPEC_TOPIC_RE = /\/topics\/([a-z0-9-]+)/g
const IMPORT_RE = /(?:import|export)[^'"]*?from\s*['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\)/g

const read = (p) => readFileSync(join(ROOT, p), 'utf8')
const toPosix = (p) => p.split('\\').join('/')

// ── Topics and their files ────────────────────────────────────────────────────

export function loadTopics() {
  const src = read('app/topicList.js')
  const block = src.slice(src.indexOf('`') + 1, src.indexOf('`', src.indexOf('`') + 1))
  return block
    .trim()
    .split('\n')
    .map((row) => {
      const [section, , , , slug] = row.split('|')
      return { section, slug }
    })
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
  for (const m of read(file).matchAll(IMPORT_RE)) {
    const hit = resolveImport(file, m[1] ?? m[2])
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
  return readdirSync(join(ROOT, 'e2e')).filter((f) => f.endsWith('.spec.ts')).sort()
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
    .filter((s) => !SHARED_SPECS.includes(s.name))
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
  return read(path)
    .split('\n')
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

function git(args) {
  return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
}

export function changedFiles(baseRef) {
  let base
  try {
    base = git(['merge-base', 'HEAD', baseRef])
  } catch {
    base = 'HEAD'
  }
  const tracked = git(['diff', '--name-only', base]).split('\n')
  const untracked = git(['ls-files', '--others', '--exclude-standard']).split('\n')
  return [...new Set([...tracked, ...untracked].filter(Boolean))].sort()
}

export function targetedSpecs(changed, extra = []) {
  const all = new Set(specFiles().map(specName))
  const picked = new Set(SHARED_SPECS)
  let runAll = false
  for (const f of changed) {
    const m = f.match(/^e2e\/(.+)\.spec\.ts$/)
    if (m && existsSync(join(ROOT, f))) picked.add(m[1])
  }
  const index = specIndex()
  for (const s of index) if (changed.some((f) => s.reach.has(f))) picked.add(s.name)
  for (const { slug } of loadTopics()) {
    const files = topicFiles(slug)
    if (changed.some((f) => files.has(f) || f.startsWith(`app/topics/${slug}/`))) {
      for (const s of specsForTopic(slug, index, files)) picked.add(s)
    }
  }
  for (const row of loadAreaRows()) {
    if (!changed.some((f) => row.globs.some((g) => g.test(f)))) continue
    if (row.all) runAll = true
    for (const s of row.specs) picked.add(s)
  }
  for (const s of extra) picked.add(specName(s.replace(/^e2e\//, '')))
  const missing = [...picked].filter((s) => !all.has(s))
  return { specs: [...picked].filter((s) => all.has(s)).sort(), missing, runAll }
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

function run(cmd, args, log, env = {}) {
  return new Promise((ok) => {
    log.write(`\n$ ${cmd} ${args.join(' ')}\n`)
    const child = spawn(cmd, args, { cwd: ROOT, env: { ...process.env, ...env }, shell: process.platform === 'win32' })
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
  const lines = readFileSync(file, 'utf8').replace(/\x1b\[[0-9;]*m/g, '').trimEnd().split('\n')
  return lines.slice(-n).join('\n')
}

async function main(argv) {
  const opts = { base: 'origin/main', extra: [], all: false, list: false, areas: false }
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i]
    if (a === '--base') opts.base = argv[++i]
    else if (a === '--spec') opts.extra.push(argv[++i])
    else if (a === '--all') opts.all = true
    else if (a === '--list') opts.list = true
    else if (a === '--areas') opts.areas = true
    else {
      console.log(`FAIL\nUnknown option ${a}. See the header of scripts/gate.mjs.`)
      return 2
    }
  }

  if (opts.areas) {
    const index = specIndex()
    const bySection = new Map()
    for (const { section, slug } of loadTopics()) {
      const set = bySection.get(section) ?? new Set()
      for (const s of specsForTopic(slug, index)) set.add(s)
      bySection.set(section, set)
    }
    for (const [section, set] of bySection) console.log(`${section}: ${[...set].sort().join(', ')}`)
    return 0
  }

  const changed = changedFiles(opts.base)
  const { specs, missing, runAll } = targetedSpecs(changed, opts.extra)
  const fullSuite = opts.all || runAll
  if (opts.list) {
    console.log(`Changed (${changed.length}): ${changed.join(', ') || 'none'}`)
    console.log(`Specs: ${fullSuite ? 'all (full suite)' : specs.join(', ')}`)
    if (missing.length) console.log(`Not found: ${missing.join(', ')}`)
    return 0
  }

  const dir = join(ROOT, '.gate')
  mkdirSync(dir, { recursive: true })
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  const logPath = join(dir, `gate-${stamp}.log`)
  const log = createWriteStream(logPath)
  log.write(`Changed files: ${changed.join(', ') || 'none'}\nSpecs: ${fullSuite ? 'all' : specs.join(', ')}\n`)
  if (missing.length) log.write(`Specs named but not found: ${missing.join(', ')}\n`)

  const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm'
  const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx'
  const steps = [
    ['validate', npm, ['run', 'validate:content']],
    ['build', npm, ['run', 'build']],
    ['eslint', npm, ['run', 'lint']],
  ]
  let failed = null
  for (const [name, cmd, args] of steps) {
    if ((await run(cmd, args, log)) !== 0) {
      failed = name
      break
    }
  }

  let configPath = null
  if (!failed) {
    // Own port and own config file, so two gate runs never share a server.
    const port = await freePort()
    configPath = join(dir, `playwright-${process.pid}.config.ts`)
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
    const code = await run(npx, ['playwright', 'test', '--config', relative(ROOT, configPath), ...files], log)
    if (code !== 0) failed = 'playwright'
  }

  await new Promise((ok) => log.end(ok))
  if (configPath) {
    rmSync(configPath, { force: true })
    // Keep test results after a failure, since the log points into them.
    if (!failed) rmSync(join(dir, `results-${process.pid}`), { recursive: true, force: true })
  }

  if (failed) {
    console.log(`FAIL (${failed}); full log ${toPosix(relative(ROOT, logPath))}`)
    console.log(tail(logPath, TAIL_LINES))
    return 1
  }
  console.log(`PASS (validate, build, eslint, ${fullSuite ? 'full suite' : `${specs.length} spec${specs.length === 1 ? '' : 's'}`})`)
  return 0
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).then((code) => process.exit(code))
}
