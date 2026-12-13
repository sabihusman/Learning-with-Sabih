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

// Score one term against one row, or null when the row does not contain it.
function termScore(row, term) {
  const inTitle = row.nTitle.includes(term)
  const inHeading = row.nHeading.includes(term)
  const inText = count(row.nText, term)
  if (!inTitle && !inHeading && inText === 0) return null
  let score = Math.min(inText, 5)
  if (startsWord(row.nText, term)) score += 1
  if (inTitle) score += startsWord(row.nTitle, term) ? 12 : 6
  if (inHeading) score += startsWord(row.nHeading, term) ? 8 : 4
  return score
}

// The row's score for all the terms, or null unless every term is in it.
function rowScore(row, terms) {
  let score = 0
  for (const term of terms) {
    const s = termScore(row, term)
    if (s === null) return null
    score += s
  }
  if (terms.length > 1 && row.nText.includes(terms.join(' '))) score += 6
  return score
}

// Higher score first; on a tie, a topic's opening section before its later ones.
function byScore(a, b) {
  if (b.score !== a.score) return b.score - a.score
  if (a.first === b.first) return 0
  return a.first ? -1 : 1
}

// Every term must appear in the section, its heading or its topic's title. Title and
// heading matches weigh most; repeated mentions in the text add a little, capped.
// At most two sections come from any one topic, so one long page does not fill the list.
export function search(rows, query, limit = 20) {
  const terms = queryTerms(query)
  if (terms.length === 0) return []
  const hits = []
  for (const row of rows) {
    const score = rowScore(row, terms)
    if (score !== null) hits.push({ ...row, score })
  }
  hits.sort(byScore)
  const perTopic = {}
  return hits
    .filter((h) => {
      perTopic[h.slug] = (perTopic[h.slug] ?? 0) + 1
      return perTopic[h.slug] <= 2
    })
    .slice(0, limit)
}

const fold = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

// Where the first of the terms occurs in the folded text, or -1.
function firstHit(lower, terms) {
  let at = -1
  for (const term of terms) {
    const i = lower.indexOf(term)
    if (i !== -1 && (at === -1 || i < at)) at = i
  }
  return at
}

// [start, end) ranges of every term in the folded text, in order.
function matchRanges(lower, terms) {
  const marks = []
  for (const term of terms) {
    for (let i = lower.indexOf(term); i !== -1; i = lower.indexOf(term, i + term.length)) marks.push([i, i + term.length])
  }
  return marks.sort((a, b) => a[0] - b[0])
}

// Cut a window of about `width` characters around `at`, on word boundaries.
function windowAround(text, at, width) {
  let start = Math.max(0, at - Math.floor(width / 3))
  if (start > 0) start = text.indexOf(' ', start) + 1 || start
  let end = Math.min(text.length, start + width)
  if (end < text.length) {
    const space = text.lastIndexOf(' ', end)
    if (space > start) end = space
  }
  return [start, end]
}

// A short excerpt around the first term found in the text, split into plain and
// matched pieces so the caller can mark the matches without injecting HTML.
export function snippet(text, query, width = 170) {
  const terms = queryTerms(query)
  const lower = fold(text)
  const [start, end] = windowAround(text, firstHit(lower, terms), width)
  const piece = text.slice(start, end)
  const parts = []
  let pos = 0
  for (const [a, b] of matchRanges(lower.slice(start, end), terms)) {
    if (a < pos) continue
    if (a > pos) parts.push({ text: piece.slice(pos, a), match: false, at: pos })
    parts.push({ text: piece.slice(a, b), match: true, at: a })
    pos = b
  }
  if (pos < piece.length) parts.push({ text: piece.slice(pos), match: false, at: pos })
  return { before: start > 0, after: end < text.length, parts }
}
