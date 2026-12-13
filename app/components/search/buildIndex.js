// Builds the site search index from the topic pages' own prose, at build time only
// (it reads the .mdx files from disk). Each topic is split at its headings, and each
// section keeps the id rehype-slug gives that heading, so a result can link straight
// to the section. Figures are not indexed: their text is generated in the browser.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import GithubSlugger from 'github-slugger'
import { TOPICS } from '../../topicList'

// Markdown inline syntax down to plain words.
export function plainText(md) {
  return md
    .replace(/\[([^\]]+)\]\([^)\s]*\)/g, '$1')
    .replaceAll('`', '')
    .replaceAll('**', '')
    .replace(/\*([^*\n]+)\*/g, '$1')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&[a-z]+;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const isImport = (line) => line.startsWith('import ')
const isExport = (line) => line.startsWith('export ')
const closesBlock = (line) => /[}\]];?\s*$/.test(line)
const isComponent = (line) => /^\s*<[A-Z]/.test(line)
const closesComponent = (line) => line.trimEnd().endsWith('/>') || /^\s*<\/[A-Z]/.test(line) || /<\/[A-Z][\w.]*>\s*$/.test(line)
const HEADING = /^(#{1,6}) (.*)$/

// A prose line with list bullets and table pipes removed.
function proseLine(line) {
  return line
    .replace(/^\s*(?:[-*+]|\d+\.) /, '')
    .replaceAll('|', ' ')
}

// Decide what one line of a page is, given what is open. Returns the new state and,
// when the line carries indexable text or starts a section, what to do with it.
function readLine(line, state) {
  if (line.startsWith('```')) return { state: { ...state, fence: !state.fence } }
  if (state.fence) return { state, text: line }
  if (state.exportBlock) return { state: { ...state, exportBlock: !/^\}\s*$/.test(line) } }
  if (state.component) return { state: { ...state, component: !closesComponent(line) } }
  if (isImport(line)) return { state }
  if (isExport(line)) return { state: { ...state, exportBlock: !closesBlock(line) } }
  if (isComponent(line)) return { state: { ...state, component: !closesComponent(line) } }
  const h = HEADING.exec(line)
  if (h) return { state, heading: plainText(h[2]) }
  return { state, text: proseLine(line) }
}

// One .mdx page into [{ heading, id, text }]. The first section is the h1 and the
// introduction under it. Imports, exports and JSX component lines are dropped; code
// blocks are kept, because people search for terms like SELECT or super().
export function mdxToSections(src) {
  const slugger = new GithubSlugger()
  const sections = []
  let state = { fence: false, exportBlock: false, component: false }
  for (const line of src.replaceAll('\r\n', '\n').split('\n')) {
    const read = readLine(line, state)
    state = read.state
    if (read.heading !== undefined) sections.push({ heading: read.heading, id: slugger.slug(read.heading), text: [] })
    else if (read.text?.trim() && sections.length > 0) sections[sections.length - 1].text.push(read.text)
  }
  return sections.map((s) => ({ heading: s.heading, id: s.id, text: plainText(s.text.join(' ')) }))
}

export function buildSearchIndex(root = process.cwd()) {
  return {
    version: 1,
    topics: TOPICS.map((t) => {
      const src = readFileSync(join(root, 'app', 'topics', t.slug, 'page.mdx'), 'utf8')
      return { slug: t.slug, title: t.title, chapter: t.section, sections: mdxToSections(src) }
    }),
  }
}
