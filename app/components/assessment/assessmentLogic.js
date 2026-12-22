// Pure logic for the per-topic assessment: option shuffling, the attempt state
// machine, scoring, browser-local progress, inline code, section anchors and the
// report link. No React and no DOM, so every rule here is unit-tested directly
// (e2e/assessment-logic.spec.ts).
//
// The feature, as approved (planning/assessment-scope.md): 5 fixed questions per
// topic, one at a time; check, see right or wrong plus an explanation, move on; a
// results screen with a per-question review; Retake asks the same 5 questions in
// the same order with each question's options reshuffled (D3). Progress lives in
// localStorage only (D6). Answers ship in the JSON by design: this is a self-check.

import { slug as githubSlug } from 'github-slugger'

export const QUESTIONS_PER_TOPIC = 5
export const OPTIONS_PER_QUESTION = 4
export const STORAGE_PREFIX = 'lws.assessment.v1.'
export const DRAFT_PREFIX = 'lws.assessment.draft.v1.'

// The address "Report a problem" writes to (D11). Kept in one place.
export const REPORT_EMAIL = 'hello@learnwithsabih.com'

// ── shuffling ────────────────────────────────────────────────────────────────────

// Fisher-Yates over [0..n-1]. `rand` returns a number in [0, 1).
export function permutation(n, rand = Math.random) {
  const p = Array.from({ length: n }, (_, i) => i)
  for (let i = n - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1))
    ;[p[i], p[j]] = [p[j], p[i]]
  }
  return p
}

const sameOrder = (a, b) => Boolean(a && b && a.length === b.length && a.every((x, i) => x === b[i]))

// A display order for one question's options. If it repeats the order this reader
// saw last time, roll again (so a Retake visibly reshuffles); if the second roll
// repeats too, rotate it by one place, which always differs, so no loop is needed.
export function optionOrder(previous, rand = Math.random) {
  const first = permutation(OPTIONS_PER_QUESTION, rand)
  if (!sameOrder(first, previous)) return first
  const second = permutation(OPTIONS_PER_QUESTION, rand)
  return sameOrder(second, previous) ? [...second.slice(1), second[0]] : second
}

// ── the attempt ──────────────────────────────────────────────────────────────────
//
// orders[q][d] is the authored option index shown at display position d of question q.
// picks[q] is the authored option index the reader chose (null until checked).

export function startAttempt(questions, previousOrders = [], rand = Math.random) {
  return {
    phase: 'question', // 'question' | 'results'
    index: 0,
    selected: null, // authored option index currently selected, before Check
    checked: false,
    orders: questions.map((_, q) => optionOrder(previousOrders[q], rand)),
    picks: questions.map(() => null),
  }
}

export function attemptReducer(state, action) {
  switch (action.type) {
    case 'select':
      if (state.phase !== 'question' || state.checked) return state
      return { ...state, selected: action.option }
    case 'check': {
      if (state.phase !== 'question' || state.checked || state.selected === null) return state
      const picks = state.picks.map((p, i) => (i === state.index ? state.selected : p))
      return { ...state, checked: true, picks }
    }
    case 'next':
      if (state.phase !== 'question' || !state.checked) return state
      if (state.index >= state.picks.length - 1) return { ...state, phase: 'results' }
      return { ...state, index: state.index + 1, selected: null, checked: false }
    case 'restart':
      return action.attempt
    default:
      return state
  }
}

export const isCorrect = (question, pick) => pick === question.answer

export const scoreOf = (questions, picks) => questions.reduce((s, q, i) => s + (isCorrect(q, picks[i]) ? 1 : 0), 0)

// ── progress in localStorage (D6) ────────────────────────────────────────────────
//
// { attempts, completed, best, lastScore, lastAt, perQuestion: { id: { seen, correct } } }
// Every read and write is guarded: with storage unavailable (private mode, blocked,
// quota) the assessment still works and progress is simply not kept.

export const emptyRecord = () => ({ attempts: 0, completed: 0, best: null, lastScore: null, lastAt: null, perQuestion: {} })

export function loadRecord(slug, storage) {
  try {
    const raw = storage?.getItem(STORAGE_PREFIX + slug)
    if (!raw) return emptyRecord()
    const r = JSON.parse(raw)
    return { ...emptyRecord(), ...r, perQuestion: { ...(r.perQuestion || {}) } }
  } catch {
    return emptyRecord()
  }
}

export function saveRecord(slug, record, storage) {
  try {
    storage?.setItem(STORAGE_PREFIX + slug, JSON.stringify(record))
    return true
  } catch {
    return false
  }
}

// An attempt was opened (counts toward `attempts` whether or not it is finished).
export const noteStarted = (record) => ({ ...record, attempts: record.attempts + 1 })

// A finished attempt: score, best, and per-question history.
export function noteCompleted(record, questions, picks, now = new Date()) {
  const score = scoreOf(questions, picks)
  const perQuestion = { ...record.perQuestion }
  questions.forEach((q, i) => {
    const prev = perQuestion[q.id] || { seen: 0, correct: 0 }
    perQuestion[q.id] = { seen: prev.seen + 1, correct: prev.correct + (isCorrect(q, picks[i]) ? 1 : 0) }
  })
  const best = record.best === null ? score : Math.max(record.best, score)
  return {
    record: { ...record, completed: record.completed + 1, best, lastScore: score, lastAt: now.toISOString(), perQuestion },
    score,
    newBest: record.best === null || score > record.best,
  }
}

// ── an unfinished attempt, kept so a reader can leave and come back ──────────────
//
// { print, state } under DRAFT_PREFIX + slug. `print` identifies the exact questions,
// so an attempt saved before a question was edited is dropped, never misread.

// Nothing chosen yet: there is nothing worth keeping.
export const isUntouched = (state) => state.selected === null && state.picks.every((p) => p === null)

export function questionsPrint(questions) {
  let h = 5381
  for (const ch of JSON.stringify(questions)) h = (h * 33 + ch.codePointAt(0)) % 4294967296
  return h
}

const isOption = (x) => Number.isInteger(x) && x >= 0 && x < OPTIONS_PER_QUESTION
const isOrder = (o) =>
  Array.isArray(o) && o.length === OPTIONS_PER_QUESTION && o.every(isOption) && new Set(o).size === OPTIONS_PER_QUESTION

// Could the reducer have produced this state for `total` questions?
function isOpenAttempt(s, total) {
  if (s?.phase !== 'question' || !Number.isInteger(s.index) || s.index < 0 || s.index >= total) return false
  if (typeof s.checked !== 'boolean' || !(s.selected === null || isOption(s.selected))) return false
  if (!Array.isArray(s.orders) || s.orders.length !== total || !s.orders.every((o) => isOrder(o))) return false
  if (!Array.isArray(s.picks) || s.picks.length !== total) return false
  if (s.checked && s.picks[s.index] !== s.selected) return false
  const answered = s.index + (s.checked ? 1 : 0)
  return s.picks.every((p, i) => (i < answered ? isOption(p) : p === null))
}

export function loadDraft(slug, questions, storage) {
  try {
    const d = JSON.parse(storage?.getItem(DRAFT_PREFIX + slug) ?? 'null')
    if (d?.print !== questionsPrint(questions) || !isOpenAttempt(d.state, questions.length)) return null
    return d.state
  } catch {
    return null
  }
}

// Keep an attempt that is under way; forget one that is untouched or finished.
export function saveDraft(slug, questions, state, storage) {
  try {
    if (state.phase !== 'question' || isUntouched(state)) storage?.removeItem(DRAFT_PREFIX + slug)
    else storage?.setItem(DRAFT_PREFIX + slug, JSON.stringify({ print: questionsPrint(questions), state }))
    return true
  } catch {
    return false
  }
}

// The question number an unfinished attempt is on, for the button's label, or null.
export function draftQuestion(slug, storage) {
  try {
    const index = JSON.parse(storage?.getItem(DRAFT_PREFIX + slug) ?? 'null')?.state?.index
    return Number.isInteger(index) ? index + 1 : null
  } catch {
    return null
  }
}

// ── text ─────────────────────────────────────────────────────────────────────────

// Split text on backticks into plain and code runs. Nothing else is interpreted:
// no HTML and no Markdown, so question text can never inject markup.
export function inlineRuns(text) {
  return String(text)
    .split('`')
    .map((t, i) => ({ code: i % 2 === 1, text: t }))
    .filter((r) => r.text !== '')
}

// The id rehype-slug gives a heading with this text (both use github-slugger).
export const anchorFor = (sectionTitle) => githubSlug(sectionTitle)

// "Report a problem" (D11): a mailto with the topic and question id prefilled.
export function reportHref({ topicTitle, slug, questionId }) {
  const subject = `Assessment problem: ${topicTitle}, question ${questionId}`
  const body = `Topic: ${topicTitle} (${slug})\nQuestion: ${questionId}\n\nWhat looks wrong:\n`
  return `mailto:${REPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}
