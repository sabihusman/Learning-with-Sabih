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
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/(^|[^*\w])\*([^*\n]+)\*(?=[^*\w]|$)/g, '$1$2')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z]+;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

// One .mdx page into [{ heading, id, text }]. The first section is the h1 and the
// introduction under it. Imports, exports and JSX component lines are dropped; code
// blocks are kept, because people search for terms like SELECT or super().
export function mdxToSections(src) {
  const lines = src.replace(/\r\n/g, '\n').split('\n')
  const slugger = new GithubSlugger()
  const sections = []
  let current = null
  let inExport = false
  let inFence = false
  let inJsx = false

  for (const line of lines) {
    if (line.startsWith('```')) {
      inFence = !inFence
      continue
    }
    if (!inFence) {
      if (inExport) {
        if (/^\}\s*$/.test(line)) inExport = false
        continue
      }
      if (/^import\s/.test(line)) continue
      if (/^export\s/.test(line)) {
        if (!/[}\]];?\s*$/.test(line)) inExport = true
        continue
      }
      if (inJsx) {
        if (/\/>\s*$|^\s*<\/[A-Z]/.test(line)) inJsx = false
        continue
      }
      if (/^\s*<[A-Z]/.test(line)) {
        if (!/\/>\s*$/.test(line) && !/<\/[A-Z][^>]*>\s*$/.test(line)) inJsx = true
        continue
      }
      const h = /^(#{1,6})\s+(.*)$/.exec(line)
      if (h) {
        const heading = plainText(h[2])
        current = { heading, id: slugger.slug(heading), text: [] }
        sections.push(current)
        continue
      }
    }
    if (!current) continue
    const t = inFence ? line : line.replace(/^\s*(?:[-*+]|\d+\.)\s+/, '').replace(/^\s*\|/, '').replace(/\|/g, ' ')
    if (t.trim()) current.text.push(t)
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
