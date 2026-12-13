// Matching and ranking for the site search. Pure functions over the index the build
// writes, so they can be tested without a browser.

// Lowercase, accents removed, and anything that is not a letter or digit treated as
// a space, so "super()" finds "super" and "Lopez" finds "López".
export function normalize(s) {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

export const queryTerms = (q) => [...new Set(normalize(q).split(' ').filter(Boolean))]

const count = (hay, term) => {
  let n = 0
  for (let i = hay.indexOf(term); i !== -1; i = hay.indexOf(term, i + term.length)) n += 1
  return n
}

// A word that starts with the term counts more than one that only contains it.
const startsWord = (hay, term) => hay.startsWith(term) || hay.includes(` ${term}`)

// Prepare an index once: normalized copies of every field, kept beside the originals.
export function prepare(index) {
  const rows = []
  for (const topic of index.topics) {
    const title = normalize(topic.title)
    topic.sections.forEach((section, i) => {
      rows.push({
        slug: topic.slug,
        topicTitle: topic.title,
        chapter: topic.chapter,
        heading: section.heading,
        id: section.id,
        first: i === 0,
        text: section.text,
        nTitle: title,
        nHeading: normalize(section.heading),
        nText: normalize(section.text),
      })
    })
  }
  return rows
}

// Every term must appear in the section, its heading or its topic's title. Title and
// heading matches weigh most; repeated mentions in the text add a little, capped.
export function search(rows, query, limit = 20) {
  const terms = queryTerms(query)
  if (terms.length === 0) return []
  const hits = []
  for (const row of rows) {
    let score = 0
    let ok = true
    for (const term of terms) {
      const inTitle = row.nTitle.includes(term)
      const inHeading = row.nHeading.includes(term)
      const inText = count(row.nText, term)
      if (!inTitle && !inHeading && inText === 0) {
        ok = false
        break
      }
      if (inTitle) score += startsWord(row.nTitle, term) ? 12 : 6
      if (inHeading) score += startsWord(row.nHeading, term) ? 8 : 4
      score += Math.min(inText, 5) + (startsWord(row.nText, term) ? 1 : 0)
    }
    if (!ok) continue
    if (terms.length > 1 && row.nText.includes(terms.join(' '))) score += 6
    hits.push({ ...row, score })
  }
  hits.sort((a, b) => b.score - a.score || (a.first === b.first ? 0 : a.first ? -1 : 1))
  // at most two sections from any one topic, so one long page does not fill the list
  const perTopic = {}
  return hits
    .filter((h) => {
      perTopic[h.slug] = (perTopic[h.slug] ?? 0) + 1
      return perTopic[h.slug] <= 2
    })
    .slice(0, limit)
}

// A short excerpt around the first term found in the text, split into plain and
// matched pieces so the caller can mark the matches without injecting HTML.
export function snippet(text, query, width = 170) {
  const terms = queryTerms(query)
  const lower = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  let at = -1
  for (const term of terms) {
    const i = lower.indexOf(term)
    if (i !== -1 && (at === -1 || i < at)) at = i
  }
  let start = Math.max(0, at - Math.floor(width / 3))
  if (start > 0) start = text.indexOf(' ', start) + 1 || start
  let end = Math.min(text.length, start + width)
  if (end < text.length) end = text.lastIndexOf(' ', end) > start ? text.lastIndexOf(' ', end) : end
  const piece = text.slice(start, end)
  const lowPiece = lower.slice(start, end)
  const marks = []
  for (const term of terms) {
    for (let i = lowPiece.indexOf(term); i !== -1; i = lowPiece.indexOf(term, i + term.length)) marks.push([i, i + term.length])
  }
  marks.sort((a, b) => a[0] - b[0])
  const parts = []
  let pos = 0
  for (const [a, b] of marks) {
    if (a < pos) continue
    if (a > pos) parts.push({ text: piece.slice(pos, a), match: false })
    parts.push({ text: piece.slice(a, b), match: true })
    pos = b
  }
  if (pos < piece.length) parts.push({ text: piece.slice(pos), match: false })
  return { before: start > 0, after: end < text.length, parts }
}
