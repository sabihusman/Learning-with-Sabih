import { test, expect } from '@playwright/test'
import { openFigure, readoutValue } from './util'
import { LOSSES, gradient, logit, loss, sigmoid, stepsToRight } from '../app/components/lossData'

// Logic checks for the loss functions figure, then the figure.

const f3 = (x: number) => x.toFixed(3)

test.describe('the three losses', () => {
  test('values from their formulas, and the caps', () => {
    expect([0.2, 0.01].map((p) => f3(loss('squared', p, 1)))).toEqual(['0.640', '0.980'])
    expect([0.2, 0.01].map((p) => f3(loss('cross', p, 1)))).toEqual(['1.609', '4.605'])
    expect(f3(loss('hinge', 0.01, 1))).toBe('5.595')
    for (let p = 0.01; p < 1; p += 0.01) expect(loss('squared', p, 1)).toBeLessThan(1)
    // hinge charges nothing once the score is 1 or more: p of about 0.731
    expect(loss('hinge', sigmoid(1) + 1e-9, 1)).toBe(0)
    expect(loss('hinge', sigmoid(1) - 1e-3, 1)).toBeGreaterThan(0)
    // a "no" answer mirrors a "yes" answer
    for (const l of LOSSES) expect(loss(l.id, 0.3, 0)).toBeCloseTo(loss(l.id, 0.7, 1), 12)
  })

  test('every gradient matches the slope of its loss along the score', () => {
    const eps = 1e-6
    for (const l of LOSSES) {
      for (const p of [0.05, 0.3, 0.6, 0.9]) {
        if (l.id === 'hinge' && Math.abs(logit(p) - 1) < 0.01) continue
        const z = logit(p)
        const slope = (loss(l.id, sigmoid(z + eps), 1) - loss(l.id, sigmoid(z - eps), 1)) / (2 * eps)
        expect(gradient(l.id, p, 1)).toBeCloseTo(slope, 5)
      }
    }
  })

  test('the push: cross-entropy is p - 1; squared error peaks near p = 0.33 and fades', () => {
    for (const p of [0.01, 0.4, 0.9]) expect(gradient('cross', p, 1)).toBeCloseTo(p - 1, 12)
    let best = [0, 0]
    for (let i = 1; i < 1000; i += 1) {
      const p = i / 1000
      const g = Math.abs(gradient('squared', p, 1))
      if (g > best[1]) best = [p, g]
    }
    expect([best[0].toFixed(2), f3(best[1])]).toEqual(['0.33', '0.296'])
    expect([f3(Math.abs(gradient('squared', 0.01, 1))), f3(Math.abs(gradient('cross', 0.01, 1)))]).toEqual(['0.020', '0.990'])
  })

  test('steps to correct a confident wrong answer: 59, 6 and 5', () => {
    expect(LOSSES.map((l) => stepsToRight(l.id, 0.01))).toEqual([59, 6, 5])
    expect(LOSSES.map((l) => stepsToRight(l.id, 0.95))).toEqual([0, 0, 0])
  })
})

test('loss functions figure: presets, slider and table', async ({ page }) => {
  const { fig } = await openFigure(page, '/topics/loss-functions/')
  await fig.getByRole('button', { name: 'confident and wrong' }).click()
  await expect(readoutValue(page, 'predicted probability of yes')).toHaveText('0.01')
  await expect(readoutValue(page, 'squared error loss')).toHaveText('0.980')
  await expect(readoutValue(page, 'cross-entropy loss')).toHaveText('4.605')
  await expect(fig.locator('tr[data-loss="squared"] td').nth(3)).toHaveText('59')
  await expect(fig.locator('tr[data-loss="cross"] td').nth(3)).toHaveText('6')
  await fig.getByRole('button', { name: 'confident and right' }).click()
  await expect(fig.locator('tr[data-loss="hinge"] td').nth(3)).toHaveText('already right')
  await expect(fig.locator('g[data-curve]')).toHaveCount(6)
})
