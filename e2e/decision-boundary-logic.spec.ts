import { test, expect } from '@playwright/test'
import { openFigure, readoutValue } from './util'
import {
  BAND_EDGES,
  INITIAL_POINTS,
  LR,
  ZERO_WEIGHTS,
  distanceForProbability,
  lossOf,
  misclassifiedCount,
  probabilityAt,
  probabilityBands,
  signedDistance,
  sigmoid,
  trainSteps,
  weightSize,
} from '../app/components/decisionBoundaryData'

// Pure-logic checks for the probability shading (item 52), then figure checks. The
// drag-and-refit behaviour keeps its test in interactions.spec.ts.

const fit = (steps: number, from = ZERO_WEIGHTS, points = INITIAL_POINTS) => trainSteps(from, points, LR, steps)

// polygon area by the shoelace formula
const area = (poly: number[][]) =>
  Math.abs(poly.reduce((sum, [x, y], i) => sum + x * poly[(i + 1) % poly.length][1] - poly[(i + 1) % poly.length][0] * y, 0)) / 2

test.describe('decision boundary probability logic', () => {
  test('probability is the sigmoid of weight size times distance from the line', () => {
    const w = fit(200)
    for (const p of INITIAL_POINTS) {
      const d = signedDistance(w, p.x, p.y)
      expect(probabilityAt(w, p.x, p.y)).toBeCloseTo(sigmoid(weightSize(w) * d), 12)
      // the side of the line decides which class is more likely
      expect(probabilityAt(w, p.x, p.y) > 0.5).toBe(d > 0)
    }
    // on the line the probability is exactly one half
    expect(probabilityAt({ w1: 2, w2: 0, b: -1 }, 0.5, 0.3)).toBeCloseTo(0.5, 12)
    // twice the distance, twice the score: 0.73 becomes 0.88
    expect(sigmoid(1).toFixed(2)).toBe('0.73')
    expect(sigmoid(2).toFixed(2)).toBe('0.88')
  })

  test('the bands tile the square, and each holds only its own probabilities', () => {
    for (const w of [fit(10), fit(200), { w1: 0.001, w2: 0, b: 0 }]) {
      const bands = probabilityBands(w)
      expect(bands).toHaveLength(BAND_EDGES.length + 1)
      const total = bands.reduce((sum, band) => sum + (band.polygon.length > 2 ? area(band.polygon) : 0), 0)
      expect(total).toBeCloseTo(4, 9)
      for (const band of bands) {
        for (const [x, y] of band.polygon) {
          const p = probabilityAt(w, x, y)
          expect(p).toBeGreaterThanOrEqual(band.lo - 1e-9)
          expect(p).toBeLessThanOrEqual(band.hi + 1e-9)
        }
      }
    }
  })

  test('separable points: every point is right after ten steps, yet the weights keep growing', () => {
    expect(misclassifiedCount(fit(10), INITIAL_POINTS)).toBe(0)
    expect(lossOf(fit(10), INITIAL_POINTS).toFixed(2)).toBe('0.12')
    const sizes = [200, 400, 1000].map((n) => weightSize(fit(n)).toFixed(2))
    const losses = [200, 400, 1000].map((n) => lossOf(fit(n), INITIAL_POINTS).toFixed(3))
    expect(sizes).toEqual(['9.65', '11.99', '16.05'])
    expect(losses).toEqual(['0.030', '0.020', '0.011'])
    // larger weights squeeze the 0.9 band toward the line
    expect(distanceForProbability(fit(400))).toBeLessThan(distanceForProbability(fit(200)))
    expect(distanceForProbability(fit(200)).toFixed(2)).toBe('0.23')
  })

  test('overlapping points: the weights and the loss settle', () => {
    const moved = INITIAL_POINTS.map((p) => (p.id === 6 ? { ...p, x: 0.6, y: 0.45 } : p))
    const first = fit(200, fit(200), moved)
    const later = fit(2000, first, moved)
    expect(misclassifiedCount(first, moved)).toBe(1)
    expect(weightSize(first).toFixed(2)).toBe('3.78')
    expect(lossOf(first, moved).toFixed(2)).toBe('0.28')
    expect(Math.abs(weightSize(later) - weightSize(first))).toBeLessThan(0.02)
    expect(Math.abs(lossOf(later, moved) - lossOf(first, moved))).toBeLessThan(1e-4)
  })
})

test.describe('decision boundary shading figure', () => {
  test('bands, the selected point, and Train 200 more', async ({ page }) => {
    test.setTimeout(90000)
    const { fig } = await openFigure(page, '/topics/decision-boundary/')
    const iterations = readoutValue(page, 'iterations')
    await expect(iterations).toHaveText('200/200', { timeout: 20000 })
    await expect(readoutValue(page, 'weight size')).toHaveText('9.65')
    await expect(readoutValue(page, 'distance from line to 0.9')).toHaveText('0.23')
    // all six bands are on the page once the fit is this confident
    await expect(fig.locator('polygon[data-band]')).toHaveCount(6)
    // point 7 is selected by default: class 0, close to the line
    await expect(readoutValue(page, 'class 1 probability at point 7')).toHaveText('0.18')

    await fig.getByRole('button', { name: 'Train 200 more' }).click()
    await expect(iterations).toHaveText('400/400', { timeout: 20000 })
    await expect(readoutValue(page, 'weight size')).toHaveText('11.99')
    await expect(readoutValue(page, 'misclassified')).toHaveText('0 of 14')

    // focusing another point selects it without restarting the fit
    await fig.getByRole('button', { name: /^Class 1 point 8\./ }).focus()
    await expect(readoutValue(page, 'class 1 probability at point 8')).toHaveText('1.00')
    await expect(iterations).toHaveText('400/400')
  })
})
