import { test, expect } from '@playwright/test'
import { clickTimes, openFigure, readoutValue } from './util'
import { PRESETS, START, bestFit, centred, maxStableStep, mse, run, stepsToConverge } from '../app/components/regressionData'

// Logic checks for the linear regression figure, then the figure.

const [clean, outlier] = PRESETS

test.describe('linear regression', () => {
  test('the worked example', () => {
    const f = bestFit(clean.points)
    expect(f.mx).toBe(4.5)
    expect(f.my).toBe(6.25)
    expect(f.sxy).toBe(42)
    expect(f.sxx).toBe(42)
    expect(f.w).toBe(1)
    expect(f.b).toBe(1.75)
    expect(mse(clean.points, f.w, f.b)).toBeCloseTo(0.1875, 10)
    expect(mse(clean.points, 0, f.my)).toBeCloseTo(5.4375, 10)
    expect(1 - 0.1875 / 5.4375).toBeGreaterThan(0.96)
  })

  test('gradient descent reaches the same line, slowly unless centred', () => {
    expect(mse(clean.points, START.w, START.b)).toBe(44.5)
    const one = run(clean.points, 1)
    expect(one.w).toBeCloseTo(1.335, 10)
    expect(one.b).toBeCloseTo(0.25, 10)
    expect(mse(clean.points, one.w, one.b)).toBeCloseTo(0.777, 3)
    const hundred = run(clean.points, 100)
    expect(hundred.w.toFixed(2)).toBe('1.12')
    expect(hundred.b.toFixed(2)).toBe('1.07')
    expect(stepsToConverge(clean.points)).toBe(529)
    const far = run(clean.points, 5000)
    expect(far.w).toBeCloseTo(1, 6)
    expect(far.b).toBeCloseTo(1.75, 6)
    expect(maxStableStep(clean.points)).toBeCloseTo(0.038, 3)
    const blown = run(clean.points, 200, START, 0.04)
    expect(mse(clean.points, blown.w, blown.b)).toBeGreaterThan(1e6)
    expect(maxStableStep(centred(clean.points))).toBeGreaterThan(0.15)
    expect(stepsToConverge(centred(clean.points), 0.15)).toBe(19)
  })

  test('one outlier drags the line', () => {
    const f = bestFit(outlier.points)
    expect(f.w).toBeCloseTo(1 / 3, 10)
    expect(f.b).toBeCloseTo(3.75, 10)
  })
})

test.describe('the figure', () => {
  test('steps, jumps to the best line, and switches to the outlier', async ({ page }) => {
    const { fig, step } = await openFigure(page, '/topics/linear-regression/')
    await expect(readoutValue(page, 'line')).toHaveText('y = 0.00x + 0.00')
    await expect(readoutValue(page, 'mean squared error')).toHaveText('44.500')
    await expect(readoutValue(page, 'best possible')).toHaveText('0.188')
    await expect(fig.getByTestId('residual')).toHaveCount(8)
    await step.click()
    await expect(readoutValue(page, 'mean squared error')).toHaveText('0.777')
    await expect(readoutValue(page, 'steps')).toHaveText('1')
    await clickTimes(fig.getByRole('button', { name: '100 steps' }), 1)
    await expect(readoutValue(page, 'steps')).toHaveText('101')
    await fig.getByRole('button', { name: 'Best line' }).click()
    await expect(readoutValue(page, 'line')).toHaveText('y = 1.00x + 1.75')
    await expect(fig.getByRole('button', { name: 'Best line' })).toBeDisabled()

    await fig.getByRole('button', { name: 'one outlier' }).click()
    await expect(readoutValue(page, 'steps')).toHaveText('0')
    await fig.getByRole('button', { name: 'Best line' }).click()
    await expect(readoutValue(page, 'line')).toHaveText('y = 0.33x + 3.75')
    await expect(readoutValue(page, 'best possible')).toHaveText('4.354')

    await fig.getByRole('button', { name: 'Reset' }).click()
    const slope = fig.getByRole('slider', { name: 'Slope w' })
    await slope.focus()
    await page.keyboard.press('ArrowRight')
    await expect(readoutValue(page, 'line')).toHaveText('y = 0.01x + 0.00')
  })

  test('links both ways with its neighbours', async ({ page }) => {
    await page.goto('/topics/linear-regression/')
    for (const href of ['/topics/gradient-descent/', '/topics/loss-functions/', '/topics/overfitting/', '/topics/decision-boundary/']) {
      await expect(page.locator(`article a[href="${href}"]`).first()).toBeAttached()
    }
    for (const path of ['/topics/gradient-descent/', '/topics/loss-functions/', '/topics/decision-boundary/', '/topics/overfitting/', '/topics/neural-networks/']) {
      await page.goto(path)
      await expect(page.locator('article a[href="/topics/linear-regression/"]')).toHaveCount(1)
    }
  })
})
