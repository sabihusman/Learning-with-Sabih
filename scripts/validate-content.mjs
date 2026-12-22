// Content checks for the per-topic assessments (and, later, the Sources data).
// Run in CI before the build (`npm run validate:content`); any error fails the job.
//
// For every content/assessments/<slug>.json it enforces the approved rules
// (planning/assessment-scope.md, decisions D2 and D4):
//   - the file names a real topic, and the registry lists exactly these files
//   - exactly 5 questions, each with exactly 4 options and exactly one correct
//     answer (an in-range `answer` index) and a non-empty explanation
//   - ids unique and prefixed, prompts unique, known kind and difficulty
//   - each question's `section` is the text of a heading on that topic's page
//   - no em or en dashes anywhere (site style)
//   - all or nothing: a topic with questions no longer carries the static
//     "Check:" block, so a page never shows both mechanisms
// Warnings (printed, not fatal): the kind/difficulty mix drifting from the target,
// and options long enough to wrap badly on a phone.

import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const DIR = join(ROOT, 'content', 'assessments')
const KINDS = ['core', 'predict', 'misconception', 'transfer']
const DIFFICULTIES = ['easy', 'medium', 'hard']
const DASH = /[–—]/
const LONG_OPTION = 140

const errors = []
const warnings = []
const err = (file, msg) => errors.push(`${file}: ${msg}`)
const warn = (file, msg) => warnings.push(`${file}: ${msg}`)

// topic slugs, from the one ordered list the site uses
const topicListSrc = readFileSync(join(ROOT, 'app', 'topicList.js'), 'utf8')
const SLUGS = new Set([...topicListSrc.matchAll(/^[^|\n]*\|[^|\n]*\|[^|\n]*\|[^|\n]*\|([a-z0-9-]+)\s*$/gm)].map((m) => m[1]))

// the registry the button reads
const registrySrc = readFileSync(join(ROOT, 'app', 'components', 'assessment', 'registry.js'), 'utf8')
const REGISTERED = new Set([...registrySrc.matchAll(/^\s*'?([a-z0-9-]+)'?\s*:\s*\(\)\s*=>\s*import\(/gm)].map((m) => m[1]))

const headingsOf = (slug) => {
  const page = readFileSync(join(ROOT, 'app', 'topics', slug, 'page.mdx'), 'utf8').replace(/\r/g, '')
  return { page, headings: new Set([...page.matchAll(/^#{2,3} (.+?)\s*$/gm)].map((m) => m[1])) }
}

const files = existsSync(DIR) ? readdirSync(DIR).filter((f) => f.endsWith('.json')) : []

for (const file of files) {
  const slug = file.replace(/\.json$/, '')
  let data
  try {
    data = JSON.parse(readFileSync(join(DIR, file), 'utf8'))
  } catch (e) {
    err(file, `not valid JSON (${e.message})`)
    continue
  }
  if (!SLUGS.has(slug)) err(file, `"${slug}" is not a topic slug in app/topicList.js`)
  if (data.topic !== slug) err(file, `"topic" is "${data.topic}", expected "${slug}"`)
  if (!REGISTERED.has(slug)) err(file, 'not listed in app/components/assessment/registry.js')
  if (DASH.test(JSON.stringify(data))) err(file, 'contains an em or en dash')

  const qs = Array.isArray(data.questions) ? data.questions : []
  if (qs.length !== 5) err(file, `has ${qs.length} questions, expected exactly 5`)

  const { page, headings } = SLUGS.has(slug) ? headingsOf(slug) : { page: '', headings: new Set() }
  const ids = new Set()
  const prompts = new Set()
  const kinds = {}
  const diffs = {}
  qs.forEach((q, i) => {
    const at = `${file} question ${i + 1}${q?.id ? ` (${q.id})` : ''}`
    for (const field of ['id', 'kind', 'difficulty', 'prompt', 'explanation', 'section']) {
      if (typeof q?.[field] !== 'string' || !q[field].trim()) errors.push(`${at}: missing or empty "${field}"`)
    }
    if (typeof q?.id === 'string') {
      if (ids.has(q.id)) errors.push(`${at}: duplicate id`)
      ids.add(q.id)
    }
    if (typeof q?.prompt === 'string') {
      if (prompts.has(q.prompt)) errors.push(`${at}: duplicate prompt`)
      prompts.add(q.prompt)
    }
    if (!KINDS.includes(q?.kind)) errors.push(`${at}: kind "${q?.kind}" is not one of ${KINDS.join(', ')}`)
    if (!DIFFICULTIES.includes(q?.difficulty)) errors.push(`${at}: difficulty "${q?.difficulty}" is not one of ${DIFFICULTIES.join(', ')}`)
    kinds[q?.kind] = (kinds[q?.kind] || 0) + 1
    diffs[q?.difficulty] = (diffs[q?.difficulty] || 0) + 1
    const opts = q?.options
    if (!Array.isArray(opts) || opts.length !== 4) errors.push(`${at}: needs exactly 4 options`)
    else {
      if (opts.some((o) => typeof o !== 'string' || !o.trim())) errors.push(`${at}: an option is empty`)
      if (new Set(opts).size !== 4) errors.push(`${at}: two options are identical`)
      opts.forEach((o, k) => {
        if (typeof o === 'string' && o.length > LONG_OPTION) warnings.push(`${at}: option ${k + 1} is ${o.length} characters (may wrap badly on a phone)`)
      })
    }
    if (!Number.isInteger(q?.answer) || q.answer < 0 || q.answer > 3) errors.push(`${at}: "answer" must be an integer 0 to 3`)
    if (typeof q?.section === 'string' && SLUGS.has(slug) && !headings.has(q.section)) {
      errors.push(`${at}: section "${q.section}" is not a heading on /topics/${slug}/`)
    }
  })

  // all or nothing (D4): the static check block goes when the assessment arrives
  if (/^Check:/m.test(page) || /<summary>Answer<\/summary>/.test(page)) {
    err(file, `/topics/${slug}/ still has its static "Check:" block; remove it in the same PR`)
  }

  // target mix: 2 core, 1-2 predict, 1 misconception, 1 transfer; 2 easy, 2 medium, 1 hard
  if ((kinds.core || 0) < 1 || (kinds.misconception || 0) !== 1 || (kinds.transfer || 0) !== 1 || (kinds.predict || 0) < 1) {
    warn(file, `kind mix ${JSON.stringify(kinds)} is off the target (2 core, 1 to 2 predict, 1 misconception, 1 transfer)`)
  }
  if (diffs.easy !== 2 || diffs.medium !== 2 || diffs.hard !== 1) {
    warn(file, `difficulty mix ${JSON.stringify(diffs)} is off the target (2 easy, 2 medium, 1 hard)`)
  }
}

for (const slug of REGISTERED) {
  if (!files.includes(`${slug}.json`)) errors.push(`registry.js lists "${slug}" but content/assessments/${slug}.json does not exist`)
}


// ── Sources lines (content/sources/<slug>.json) ──────────────────────────────────
// One file per topic, every topic covered, the registry listing exactly these files,
// 1 to 8 entries each, no dashes, and identifiers in a form that links correctly.
const SRC_DIR = join(ROOT, 'content', 'sources')
const LABELS = ['Sources', 'Further reading']
const ID_FORMAT = { doi: /^10\.\d{4,9}\/\S+$/, arxiv: /^\d{4}\.\d{4,5}$/, rfc: /^\d{1,5}$/, web: /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(\/\S*)?$/ }
const MAX_SOURCES = 8 // Sabih, 2026-12-22
const srcFiles = existsSync(SRC_DIR) ? readdirSync(SRC_DIR).filter((f) => f.endsWith('.json')) : []
const srcRegistry = readFileSync(join(ROOT, 'app', 'components', 'sources', 'registry.js'), 'utf8')
const SRC_REGISTERED = new Set([...srcRegistry.matchAll(/content\/sources\/([a-z0-9-]+)\.json/g)].map((m) => m[1]))
for (const file of srcFiles) {
  const slug = file.replace(/\.json$/, '')
  const where = `sources/${file}`
  let data
  try {
    data = JSON.parse(readFileSync(join(SRC_DIR, file), 'utf8'))
  } catch (e) {
    err(where, `is not valid JSON (${e.message})`)
    continue
  }
  if (data.topic !== slug) err(where, `"topic" is "${data.topic}", expected "${slug}"`)
  if (!SLUGS.has(slug)) err(where, 'does not match any topic in app/topicList.js')
  if (!SRC_REGISTERED.has(slug)) err(where, 'not listed in app/components/sources/registry.js')
  if (!LABELS.includes(data.label)) err(where, `label must be one of ${LABELS.join(', ')}`)
  if (DASH.test(JSON.stringify(data))) err(where, 'contains an em or en dash')
  const list = Array.isArray(data.sources) ? data.sources : []
  if (list.length < 1 || list.length > MAX_SOURCES) err(where, `has ${list.length} sources, expected 1 to ${MAX_SOURCES}`)
  list.forEach((s, i) => {
    const at = `${where} source ${i + 1}`
    if (!s.authors || typeof s.authors !== 'string') err(at, 'needs authors')
    if (!s.title || typeof s.title !== 'string') err(at, 'needs a title')
    if (s.year !== undefined && !(Number.isInteger(s.year) && s.year > 1800 && s.year <= new Date().getFullYear())) err(at, `year ${s.year} is not a plausible year`)
    if (s.id !== undefined) {
      const fmt = ID_FORMAT[s.id?.kind]
      if (!fmt) err(at, `identifier kind must be one of ${Object.keys(ID_FORMAT).join(', ')}`)
      else if (!fmt.test(String(s.id.value))) err(at, `${s.id.kind} "${s.id.value}" is not in the expected form`)
    }
  })
}
for (const slug of SLUGS) {
  if (!srcFiles.includes(`${slug}.json`)) errors.push(`content/sources/${slug}.json is missing: every topic has a Sources line`)
}
for (const slug of SRC_REGISTERED) {
  if (!srcFiles.includes(`${slug}.json`)) errors.push(`sources/registry.js lists "${slug}" but content/sources/${slug}.json does not exist`)
}

for (const w of warnings) console.warn(`warning  ${w}`)
if (errors.length) {
  for (const e of errors) console.error(`error    ${e}`)
  console.error(`\nvalidate-content: ${errors.length} error(s) in ${files.length} assessment file(s)`)
  process.exit(1)
}
console.log(`validate-content: ${files.length} assessment file(s) and ${srcFiles.length} source file(s) OK${warnings.length ? `, ${warnings.length} warning(s)` : ''}`)
