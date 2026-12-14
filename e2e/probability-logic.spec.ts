import { test, expect } from '@playwright/test'
import { openFigure, readoutValue } from './util'
import { GRID, POPULATION, PRESETS, atLeastOne, counts, exact, runs } from '../app/components/probabilityData'

// Logic checks for the base-rate figure, then the figure.

const pct = (x: number, d = 1) => (100 * x).toFixed(d)

test.describe('base rates and Bayes', () => {
  test('the worked example: 1% base rate, 99% test', () => {
    expect(counts(0.01, 0.99, 0.99)).toEqual({ n: 10000, sick: 100, well: 9900, tp: 99, fn: 1, fp: 99, tn: 9801 })
    const e = exact(0.01, 0.99, 0.99)
    expect(pct(e.ppv)).toBe('50.0')
    expect(pct(e.npv, 2)).toBe('99.99')
    expect(pct(e.accuracy)).toBe('99.0')
    expect(pct(e.positive, 2)).toBe('1.98')
  })

  test('the page list: same test, three base rates', () => {
    expect([0.001, 0.01, 0.2].map((p) => pct(exact(p, 0.99, 0.99).ppv))).toEqual(['9.0', '50.0', '96.1'])
  })

  test('Bayes agrees with counting whole people', () => {
    for (const p of PRESETS) {
      const c = counts(p.prevalence, p.sensitivity, p.specificity)
      expect(c.tp + c.fn + c.fp + c.tn).toBe(POPULATION)
      expect(c.tp / (c.tp + c.fp)).toBeCloseTo(exact(p.prevalence, p.sensitivity, p.specificity).ppv, 1)
    }
  })

  test('the grid draws every person exactly once', () => {
    for (const p of PRESETS) {
      const c = counts(p.prevalence, p.sensitivity, p.specificity)
      const r = runs(c)
      expect(r.reduce((s, x) => s + x.width, 0)).toBe(POPULATION)
      for (const x of r) expect(x.col + x.width).toBeLessThanOrEqual(GRID)
      for (const g of ['tp', 'fn', 'fp', 'tn'] as const) {
        expect(r.filter((x) => x.group === g).reduce((s, x) => s + x.width, 0)).toBe(c[g])
      }
    }
  })

  test('at least one: 1% over 100 independent tries is about 63%', () => {
    expect(pct(atLeastOne(0.01, 100))).toBe('63.4')
    expect(atLeastOne(0.01, 1)).toBeCloseTo(0.01, 12)
  })
})

test.describe('the figure', () => {
  test('opens on the worked example and responds to presets and sliders', async ({ page }) => {
    const { fig } = await openFigure(page, '/topics/probability/')
    await expect(readoutValue(page, 'positive results')).toHaveText('198')
    await expect(readoutValue(page, 'positives who have it')).toHaveText('99')
    await expect(readoutValue(page, 'chance a positive is right')).toHaveText('50.0%')
    await expect(fig.getByTestId('bayes-line')).toContainText('= 50.0%')
    await expect(fig.locator('[data-count="fp"]')).toHaveText('99')

    await fig.getByRole('button', { name: 'very rare, same test' }).click()
    await expect(readoutValue(page, 'chance a positive is right')).toHaveText('9.0%')
    await expect(readoutValue(page, 'people with the condition')).toHaveText('10 of 10,000')

    await fig.getByRole('button', { name: 'common condition, same test' }).click()
    await expect(readoutValue(page, 'chance a positive is right')).toHaveText('96.1%')

    await fig.getByRole('button', { name: 'rare, weaker test' }).click()
    await expect(readoutValue(page, 'chance a positive is right')).toHaveText('8.3%')
    await expect(readoutValue(page, 'test right overall')).toHaveText('90.0%')

    // back to 1% with the slider, keyboard only
    await fig.getByRole('button', { name: 'rare condition, 99% test' }).click()
    const spec = fig.getByLabel('Specificity')
    await spec.focus()
    await page.keyboard.press('ArrowRight')
    await expect(readoutValue(page, 'chance a positive is right')).toHaveText('100.0%')
    await expect(fig.locator('[data-count="fp"]')).toHaveText('0')
    const prev = fig.getByLabel('How common the condition is')
    await prev.focus()
    await page.keyboard.press('ArrowRight')
    await expect(readoutValue(page, 'people with the condition')).toHaveText('200 of 10,000')
  })

  test('links both ways with Confusion Matrix and Percentiles', async ({ page }) => {
    await page.goto('/topics/probability/')
    const article = page.locator('article')
    await expect(article.locator('a[href="/topics/confusion-matrix/"]').first()).toBeVisible()
    await expect(article.locator('a[href="/topics/percentiles-and-tail-latency/"]').first()).toBeVisible()
    for (const path of ['/topics/confusion-matrix/', '/topics/percentiles-and-tail-latency/']) {
      await page.goto(path)
      await expect(page.locator('article a[href="/topics/probability/"]')).toHaveCount(1)
    }
  })
})
