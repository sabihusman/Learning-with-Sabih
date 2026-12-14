import { test, expect } from '@playwright/test'
import { openFigure, clickTimes, readoutValue } from './util'
import { EXPERIMENT, SETTINGS, SIZES, buildExperiment, fit, mse, predict } from '../app/components/leakageData'

// Logic checks for the train, validation and test figure, the survey behind the
// page's averages, and the figure itself.

const f3 = (x: number) => x.toFixed(3)

test.describe('fitting', () => {
  test('a straight-line fit matches the closed-form least squares answer', () => {
    const pts = [
      { x: 0, y: 1 },
      { x: 0.5, y: 2.2 },
      { x: 1, y: 2.9 },
      { x: 0.25, y: 1.4 },
    ]
    const w = fit(pts, 1, 0)
    const n = pts.length
    const mx = pts.reduce((s, p) => s + p.x, 0) / n
    const my = pts.reduce((s, p) => s + p.y, 0) / n
    const slope = pts.reduce((s, p) => s + (p.x - mx) * (p.y - my), 0) / pts.reduce((s, p) => s + (p.x - mx) ** 2, 0)
    for (const x of [0, 0.3, 1]) expect(predict(w, x)).toBeCloseTo(my + slope * (x - mx), 6)
    expect(mse(w, pts)).toBeGreaterThan(0)
  })

  test('a larger penalty never fits the training points better', () => {
    const pts = EXPERIMENT.train.slice(0, 15)
    const errs = [0, 1e-3, 1e-1, 1].map((l) => mse(fit(pts, 8, l), pts))
    for (let i = 1; i < errs.length; i += 1) expect(errs[i]).toBeGreaterThanOrEqual(errs[i - 1] - 1e-12)
  })
})

test.describe('the run in the figure', () => {
  test('72 settings; set sizes as stated', () => {
    expect(SETTINGS).toHaveLength(72)
    expect([EXPERIMENT.train.length, EXPERIMENT.validation.length, EXPERIMENT.test.length, EXPERIMENT.fresh.length]).toEqual([SIZES.train, SIZES.validation, SIZES.test, SIZES.fresh])
  })

  test('the kept model is always the best seen so far by the chosen measure', () => {
    for (const [id, key] of [['leaky', 'test'], ['clean', 'validation']] as const) {
      const steps = EXPERIMENT.history(id)
      steps.forEach((s, i) => {
        const best = Math.min(...SETTINGS.slice(0, i + 1).map((x) => x[key]))
        expect(s.chosenBy).toBe(best)
      })
    }
  })

  test('choosing by test: degree 4 (0.054, really 0.076) gives way to degree 10 (0.052, really 0.163) at setting 23', () => {
    const h = EXPERIMENT.history('leaky')
    expect([h[21].best.degree, h[21].best.lambda, f3(h[21].reported), f3(h[21].real)]).toEqual([4, 1e-3, '0.054', '0.076'])
    expect([h[22].best.degree, h[22].best.lambda, f3(h[22].reported), f3(h[22].real)]).toEqual([10, 1e-5, '0.052', '0.163'])
    expect(h[71].best).toBe(h[22].best)
  })

  test('choosing by validation: degree 3, validation 0.093, test 0.070, new data 0.070', () => {
    const end = EXPERIMENT.history('clean').at(-1)!
    expect([end.best.degree, f3(end.chosenBy), f3(end.reported), f3(end.real)]).toEqual([3, '0.093', '0.070', '0.070'])
  })
})

test('the survey behind the page: 240 draws of validation and test data', () => {
  test.setTimeout(120000)
  const leaky: number[] = []
  const clean: number[] = []
  const leakyReal: number[] = []
  const cleanReal: number[] = []
  for (let t = 1; t <= 40; t += 1) {
    for (let v = 1; v <= 6; v += 1) {
      const ex = buildExperiment({ train: 11, validation: 200 + v, test: 300 + t, fresh: 44, order: 5 })
      const l = ex.history('leaky').at(-1)!
      const c = ex.history('clean').at(-1)!
      leaky.push(l.real - l.reported)
      clean.push(c.real - c.reported)
      leakyReal.push(l.real)
      cleanReal.push(c.real)
    }
  }
  const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length
  expect(leaky).toHaveLength(240)
  expect((leaky.filter((g) => g > 0).length / 240).toFixed(2)).toBe('0.75')
  expect(f3(mean(leaky))).toBe('0.024')
  expect(f3(mean(clean))).toBe('0.002')
  expect([f3(mean(leakyReal)), f3(mean(cleanReal))]).toEqual(['0.083', '0.073'])
})

test.describe('leakage figure', () => {
  test('the leaky search, then the reveal, then the clean one', async ({ page }) => {
    const { fig } = await openFigure(page, '/topics/train-validation-test/')
    const more = fig.getByRole('button', { name: 'Try 10 more' })
    await expect(readoutValue(page, 'error on new data')).toHaveText('hidden')
    await clickTimes(more, 2)
    await expect(readoutValue(page, 'settings tried')).toHaveText('21 of 72')
    await expect(readoutValue(page, 'kept setting')).toHaveText('degree 4, penalty 0')
    await clickTimes(fig.getByRole('button', { name: 'Try the next setting' }), 2)
    await expect(readoutValue(page, 'kept setting')).toHaveText('degree 10, penalty 0.00001')
    await expect(readoutValue(page, 'reported test error')).toHaveText('0.052')
    await fig.getByRole('button', { name: 'Show error on new data' }).click()
    await expect(readoutValue(page, 'error on new data')).toHaveText('0.163')
    await expect(fig.locator('path[data-line="real"]')).toHaveCount(1)

    await fig.getByRole('button', { name: 'Choose by validation, test once' }).click()
    await expect(readoutValue(page, 'settings tried')).toHaveText('1 of 72')
    await clickTimes(more, 8)
    await expect(readoutValue(page, 'settings tried')).toHaveText('72 of 72')
    await expect(readoutValue(page, 'kept setting')).toHaveText('degree 3, penalty 0')
    await expect(readoutValue(page, 'reported test error')).toHaveText('0.070')
    await expect(readoutValue(page, 'error on new data')).toHaveText('0.070')
    await expect(fig.locator('path[data-line="validation"]')).toHaveCount(1)
  })
})
