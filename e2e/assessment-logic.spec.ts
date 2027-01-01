import { test, expect } from '@playwright/test'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import {
  anchorFor,
  attemptReducer,
  emptyRecord,
  inlineRuns,
  draftQuestion,
  loadDraft,
  loadRecord,
  noteCompleted,
  noteStarted,
  optionOrder,
  permutation,
  reportHref,
  saveDraft,
  saveRecord,
  scoreOf,
  startAttempt,
} from '../app/components/assessment/assessmentLogic'

// Pure-logic checks for the assessment: shuffling, the attempt state machine,
// scoring, browser-local progress (including storage failures), text and links.

type Q = { id: string; answer: number; options: string[]; section: string; explanation: string; prompt: string }
const CONTENT = join(process.cwd(), 'content', 'assessments')
const load = (slug: string): Q[] => JSON.parse(readFileSync(join(CONTENT, `${slug}.json`), 'utf8')).questions

// a deterministic stand-in for Math.random
const seq = (...xs: number[]) => {
  let i = 0
  return () => xs[i++ % xs.length]
}

// Topics whose option lengths still give the answer away (#406). Each batch of fixes
// takes its topics off this list; never add one.
const LENGTHS_TO_FIX = new Set([
  'a-star-search', 'abstract-classes-and-interfaces', 'beam-search', 'big-o', 'caching', 'cap-theorem',
  'circuit-breaker', 'clustering', 'composition-vs-inheritance', 'consensus', 'consistent-hashing',
  'constructors-and-the-heap', 'decision-boundary', 'embeddings', 'encoders-and-decoders',
  'equals-and-hashcode', 'generics', 'git-commits-and-branches', 'heaps-and-priority-queues',
  'how-computers-run-code', 'http-and-apis', 'idempotency', 'indexes', 'inheritance', 'isolation-levels',
  'linear-regression', 'linked-list-vs-array', 'matrix-multiplication', 'message-queues',
  'minimum-spanning-trees', 'neural-networks', 'normalization', 'polymorphism', 'positional-encoding',
  'probability', 'query-planning', 'rag', 'rate-limiting', 'replication', 'streaming-and-buffering',
  'temperature', 'tls-in-action', 'topological-sort', 'train-validation-test', 'transformers',
  'trees-and-ensembles', 'union-find', 'vectors-and-dot-products', 'why-models-struggle-with-math',
])

// What a reader could learn from option lengths alone, over one topic's questions.
function lengthClues(qs: Q[]) {
  const pairs = qs.map((q) => {
    const wrong = q.options.filter((_, i) => i !== q.answer).map((o) => o.length)
    return { id: q.id, right: q.options[q.answer].length, longest: Math.max(...wrong), shortest: Math.min(...wrong) }
  })
  const clues = pairs.filter((p) => p.right > 1.15 * p.longest).map((p) => `${p.id} stands out: ${p.right} characters against ${p.longest}`)
  const longest = pairs.filter((p) => p.right > p.longest).length
  const shortest = pairs.filter((p) => p.right < p.shortest).length
  if (longest > 2) clues.push(`the right answer is the longest in ${longest} of ${qs.length}`)
  if (shortest > 2) clues.push(`the right answer is the shortest in ${shortest} of ${qs.length}`)
  return clues
}

test.describe('assessment logic', () => {
  test('permutation is a shuffle of 0..n-1', () => {
    for (let k = 0; k < 50; k += 1) {
      const p = permutation(4)
      expect([...p].sort()).toEqual([0, 1, 2, 3])
    }
  })

  test('a retake re-rolls an option order that repeats the previous one', () => {
    const rand = seq(0.99, 0.99, 0.99, 0.0, 0.0, 0.0) // first roll [0,1,2,3], second [1,2,3,0]
    expect(optionOrder([0, 1, 2, 3], rand)).not.toEqual([0, 1, 2, 3])
    expect(optionOrder([3, 2, 1, 0], seq(0.99, 0.99, 0.99))).toEqual([0, 1, 2, 3])
    // both rolls repeat the previous order: rotated by one, never the same again
    expect(optionOrder([0, 1, 2, 3], () => 0.99)).toEqual([1, 2, 3, 0])
  })

  test('an attempt runs select, check, next through 5 questions to results', () => {
    const qs = load('hash-tables')
    let s = startAttempt(qs)
    expect(s.orders).toHaveLength(5)
    expect(attemptReducer(s, { type: 'check' })).toBe(s) // nothing selected yet
    expect(attemptReducer(s, { type: 'next' })).toBe(s) // not checked yet
    for (let i = 0; i < 5; i += 1) {
      s = attemptReducer(s, { type: 'select', option: qs[i].answer })
      s = attemptReducer(s, { type: 'check' })
      expect(attemptReducer(s, { type: 'select', option: 3 }).selected).toBe(qs[i].answer) // locked after check
      s = attemptReducer(s, { type: 'next' })
    }
    expect(s.phase).toBe('results')
    expect(scoreOf(qs, s.picks)).toBe(5)
  })

  test('progress records attempts, best, and per-question history', () => {
    const qs = load('joins')
    let r = noteStarted(emptyRecord())
    const wrong = qs.map((q) => (q.answer + 1) % 4)
    let out = noteCompleted(r, qs, wrong)
    expect(out.score).toBe(0)
    expect(out.newBest).toBe(true) // the first finished attempt is the first best
    r = noteStarted(out.record)
    out = noteCompleted(r, qs, qs.map((q) => q.answer))
    expect(out.record).toMatchObject({ attempts: 2, completed: 2, best: 5, lastScore: 5 })
    expect(out.newBest).toBe(true)
    expect(out.record.perQuestion[qs[0].id]).toEqual({ seen: 2, correct: 1 })
    out = noteCompleted(out.record, qs, wrong)
    expect(out.record.best).toBe(5)
    expect(out.newBest).toBe(false)
  })

  test('storage failures never break the assessment', () => {
    const broken = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('quota')
      },
    }
    expect(loadRecord('joins', broken)).toEqual(emptyRecord())
    expect(saveRecord('joins', emptyRecord(), broken)).toBe(false)
    expect(loadRecord('joins', null)).toEqual(emptyRecord())
    const corrupt = { getItem: () => '{not json', setItem: () => {} }
    expect(loadRecord('joins', corrupt)).toEqual(emptyRecord())
  })

  test('an unfinished attempt is kept as it was; anything else is dropped', () => {
    const qs = load('hash-tables')
    const map = new Map<string, string>()
    const storage = {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => void map.set(k, v),
      removeItem: (k: string) => void map.delete(k),
    }
    const run = (state: ReturnType<typeof startAttempt>, ...types: string[]) =>
      types.reduce((s, type) => attemptReducer(s, { type, option: 1 }), state)
    const fresh = startAttempt(qs)

    // every state on the way to the results comes back exactly
    let state = fresh
    for (const type of ['select', 'check', 'next', 'select', 'check', 'next', 'select']) {
      state = run(state, type)
      saveDraft('t', qs, state, storage)
      expect(loadDraft('t', qs, storage)).toEqual(state)
      expect(draftQuestion('t', storage)).toBe(state.index + 1)
    }

    // questions edited since: dropped, not misread
    const edited = qs.map((q, i) => (i === 0 ? { ...q, options: [...q.options].reverse() } : q))
    expect(loadDraft('t', edited, storage)).toBeNull()

    // a damaged save is dropped
    const saved = [...map.values()][0]
    const key = [...map.keys()][0]
    for (const bad of [{ index: 9 }, { selected: 7 }, { orders: [] }, { picks: [1, null, 1, null, null] }, { phase: 'results' }]) {
      const d = JSON.parse(saved)
      map.set(key, JSON.stringify({ ...d, state: { ...d.state, ...bad } }))
      expect(loadDraft('t', qs, storage), JSON.stringify(bad)).toBeNull()
    }
    map.set(key, '{not json')
    expect(loadDraft('t', qs, storage)).toBeNull()
    expect(draftQuestion('t', storage)).toBeNull()

    // untouched or finished: nothing is kept
    const finished = run(fresh, ...Array(5).fill(['select', 'check', 'next']).flat())
    expect(finished.phase).toBe('results')
    for (const s of [fresh, finished]) {
      map.set(key, saved)
      saveDraft('t', qs, s, storage)
      expect(map.size).toBe(0)
    }

    // blocked storage never throws
    const blocked = { getItem: () => { throw new Error('no') }, setItem: () => { throw new Error('no') }, removeItem: () => { throw new Error('no') } }
    expect(loadDraft('t', qs, blocked)).toBeNull()
    expect(saveDraft('t', qs, state, blocked)).toBe(false)
  })

  test('inline code is the only formatting; nothing else is interpreted', () => {
    expect(inlineRuns('a `b` c')).toEqual([
      { code: false, text: 'a ' },
      { code: true, text: 'b' },
      { code: false, text: ' c' },
    ])
    expect(inlineRuns('<b>x</b>')).toEqual([{ code: false, text: '<b>x</b>' }])
  })

  test('the report link carries the topic and question id', () => {
    const href = reportHref({ topicTitle: 'Joins', slug: 'joins', questionId: 'jn-3' })
    expect(href.startsWith('mailto:')).toBe(true)
    expect(decodeURIComponent(href)).toContain('Joins, question jn-3')
    expect(decodeURIComponent(href)).toContain('Topic: Joins (joins)')
  })

  test('option lengths do not give the answer away', () => {
    const topics = readdirSync(CONTENT).map((f) => f.replace(/\.json$/, ''))
    for (const slug of topics) {
      const clues = lengthClues(load(slug))
      if (LENGTHS_TO_FIX.has(slug)) expect(clues, `${slug} is fixed: take it off LENGTHS_TO_FIX`).not.toEqual([])
      else expect(clues, slug).toEqual([])
    }
    expect([...LENGTHS_TO_FIX].filter((slug) => !topics.includes(slug))).toEqual([])
  })

  test('every question section resolves to a real heading id on its built page', () => {
    for (const file of readdirSync(CONTENT).filter((f) => f.endsWith('.json'))) {
      const slug = file.replace('.json', '')
      const html = readFileSync(join(process.cwd(), 'out', 'topics', slug, 'index.html'), 'utf8')
      for (const q of load(slug)) expect(html, `${slug} ${q.id}: #${anchorFor(q.section)}`).toContain(`id="${anchorFor(q.section)}"`)
    }
  })
})
