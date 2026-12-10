import { test, expect } from '@playwright/test'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import {
  anchorFor,
  attemptReducer,
  emptyRecord,
  inlineRuns,
  loadRecord,
  noteCompleted,
  noteStarted,
  optionOrder,
  permutation,
  reportHref,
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

  test('every question section resolves to a real heading id on its built page', () => {
    for (const file of readdirSync(CONTENT).filter((f) => f.endsWith('.json'))) {
      const slug = file.replace('.json', '')
      const html = readFileSync(join(process.cwd(), 'out', 'topics', slug, 'index.html'), 'utf8')
      for (const q of load(slug)) expect(html, `${slug} ${q.id}: #${anchorFor(q.section)}`).toContain(`id="${anchorFor(q.section)}"`)
    }
  })
})
