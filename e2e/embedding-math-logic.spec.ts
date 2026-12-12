import { test, expect } from '@playwright/test'
import { openFigure } from './util'
import {
  ANALOGIES,
  BANK_STATIC,
  CONTEXT_WORDS,
  SENTENCES,
  WORDS2D,
  analogy,
  bankVector,
  centroid,
  contextOf,
  cosine,
  distance,
  nearestTo,
} from '../app/components/embeddingMathData'

// Pure-logic checks for the two 2D embeddings figures (item 47), then figure checks.
// The original 3D figure keeps its test in interactions.spec.ts.

const f2 = (x: number) => x.toFixed(2)
const sentence = (id: string) => SENTENCES.find((s) => s.id === id)!

test.describe('embedding arithmetic logic', () => {
  test('cosine ignores length; distance does not', () => {
    expect(cosine([1, 2], [3, 6])).toBeCloseTo(1, 12)
    expect(cosine([1, 0], [0, 5])).toBeCloseTo(0, 12)
    expect(distance([1, 2], [3, 6])).toBeCloseTo(Math.sqrt(20), 12)
  })

  test('nearest to king: prince by distance (0.78), monarch by cosine (4.24 away)', () => {
    const byDistance = nearestTo(WORDS2D.king, 'distance', ['king'])
    const byCosine = nearestTo(WORDS2D.king, 'cosine', ['king'])
    expect(byDistance[0].id).toBe('prince')
    expect(f2(byDistance[0].distance)).toBe('0.78')
    expect(byCosine[0].id).toBe('monarch')
    expect(f2(byCosine[0].distance)).toBe('4.24')
    expect(byCosine[0].cosine).toBeGreaterThan(0.999)
    expect(byCosine[0].distance / byDistance[0].distance).toBeGreaterThan(5)
  })

  test('all three sums land nearest their target, by a clear margin', () => {
    for (const spec of ANALOGIES) {
      const r = analogy(spec)
      expect(r.nearest.id).toBe(spec.id)
      expect(r.nearest.distance).toBeLessThan(0.25)
      expect(r.runnerUp.distance).toBeGreaterThan(3 * r.nearest.distance)
      // the result is a - b + c, computed independently
      expect(r.result[0]).toBeCloseTo(WORDS2D[spec.a][0] - WORDS2D[spec.b][0] + WORDS2D[spec.c][0], 12)
      expect(r.result[1]).toBeCloseTo(WORDS2D[spec.a][1] - WORDS2D[spec.b][1] + WORDS2D[spec.c][1], 12)
    }
    const queen = analogy(ANALOGIES[0])
    expect([f2(queen.result[0]), f2(queen.result[1])]).toEqual(['4.10', '3.10'])
    expect([queen.nearest.id, f2(queen.nearest.distance), queen.runnerUp.id, f2(queen.runnerUp.distance)]).toEqual(['queen', '0.10', 'princess', '0.72'])
  })
})

test.describe('contextual bank logic', () => {
  test('the static vector sits between the two groups and never moves', () => {
    for (const s of SENTENCES) {
      const b = bankVector(s, 'static')
      expect(b.vector).toEqual(BANK_STATIC)
      expect([f2(b.toFinance), f2(b.toRiver)]).toEqual(['2.69', '2.68'])
      expect(b.closer).toBe('neither')
    }
  })

  test('the contextual vector moves toward the group named in the sentence', () => {
    const river = bankVector(sentence('river'), 'contextual')
    expect([f2(river.toRiver), f2(river.toFinance), river.closer]).toEqual(['1.35', '4.02', 'river'])
    const loan = bankVector(sentence('loan'), 'contextual')
    expect([f2(loan.toFinance), loan.closer]).toEqual(['1.48', 'finance'])
    expect(bankVector(sentence('mud'), 'contextual').closer).toBe('river')
    expect(bankVector(sentence('deposit'), 'contextual').closer).toBe('finance')
  })

  test('context words are read from the sentence, and the rule is half self, half context', () => {
    expect(contextOf(sentence('river'))).toEqual(['river'])
    expect(contextOf(sentence('loan'))).toEqual(['cash', 'loan'])
    expect(contextOf(sentence('mud'))).toEqual(['mud', 'water'])
    expect(contextOf(sentence('deposit'))).toEqual(['money', 'deposit'])
    const b = bankVector(sentence('river'), 'contextual')
    expect(b.vector[0]).toBeCloseTo((BANK_STATIC[0] + CONTEXT_WORDS.river.v[0]) / 2, 12)
    expect(b.vector[1]).toBeCloseTo((BANK_STATIC[1] + CONTEXT_WORDS.river.v[1]) / 2, 12)
    // the two group centres the distances are measured to
    const [fx, fy] = centroid('finance')
    const [rx, ry] = centroid('river')
    expect([fx, fy]).toEqual([expect.closeTo(5.125, 9), expect.closeTo(1.175, 9)])
    expect([rx, ry]).toEqual([expect.closeTo(1.075, 9), expect.closeTo(4.7, 9)])
  })
})

test.describe('embeddings 2D figures', () => {
  test('arithmetic figure: the measure toggle and the first sum', async ({ page }) => {
    const { fig } = await openFigure(page, '/topics/embeddings/', 1)
    await expect(fig.locator('g[data-role="nearest"]')).toHaveAttribute('data-point', 'prince')
    await fig.getByRole('button', { name: 'Cosine (direction)' }).click()
    await expect(fig.locator('g[data-role="nearest"]')).toHaveAttribute('data-point', 'monarch')
    await fig.getByRole('button', { name: 'Vector arithmetic' }).click()
    await expect(fig).toContainText('king - man + woman = (4.10, 3.10). The nearest other word is queen, 0.10 away')
    await expect(fig.locator('g[data-arrow]')).toHaveCount(2)
  })

  test('bank figure: static stays put, contextual moves', async ({ page }) => {
    const { fig } = await openFigure(page, '/topics/embeddings/', 2)
    await expect(fig).toContainText('2.69 from the money words and 2.68 from the river words')
    await fig.getByRole('button', { name: 'He paid cash into the bank for a loan.' }).click()
    await expect(fig).toContainText('2.69 from the money words and 2.68 from the river words')
    await fig.getByRole('button', { name: 'One vector per use (contextual)' }).click()
    await expect(fig).toContainText('moves to 1.48 from the money words')
    await expect(fig.locator('g[data-role="context"]')).toHaveCount(2)
  })
})
