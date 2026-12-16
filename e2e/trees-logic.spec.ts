import { test, expect } from '@playwright/test'
import { clickTimes, openFigure, readoutValue } from './util'
import { FULL_DEPTH, TEST, TRAIN, accuracy, bestSplit, depthOf, forest, gini, grow, leaves, leftOut, predict, vote } from '../app/components/treesData'

// Logic checks for the trees and ensembles figure, then the figure.

const treeAcc = (d: number, P: number[][]) => {
  const t = grow(TRAIN, d)
  return accuracy((p: number[]) => predict(t, p), P)
}
const forestAcc = (k: number, P: number[][]) => {
  const F = forest(TRAIN, k)
  return accuracy((p: number[]) => vote(F, p), P)
}

test.describe('trees and ensembles', () => {
  test('the data and the first split', () => {
    expect(TRAIN).toHaveLength(60)
    expect(TEST).toHaveLength(400)
    expect(TRAIN.filter((p) => p[2] === 1)).toHaveLength(33)
    expect(gini(TRAIN)).toBeCloseTo(0.495, 10)
    const s = bestSplit(TRAIN)
    expect(s).toMatchObject({ f: 1, t: 4.35 })
    expect(s.g).toBeCloseTo(0.335, 10)
    const yes = TRAIN.filter((p) => p[1] <= 4.35)
    const no = TRAIN.filter((p) => p[1] > 4.35)
    expect([yes.length, yes.filter((p) => p[2] === 1).length]).toEqual([20, 3])
    expect([no.length, no.filter((p) => p[2] === 1).length]).toEqual([40, 30])
    expect(gini(yes)).toBeCloseTo(0.255, 10)
    expect(gini(no)).toBeCloseTo(0.375, 10)
  })

  test('deeper is not better', () => {
    expect(treeAcc(1, TRAIN)).toBeCloseTo(47 / 60, 10)
    expect(treeAcc(1, TEST)).toBe(0.775)
    expect(treeAcc(3, TRAIN)).toBeCloseTo(52 / 60, 10)
    expect(treeAcc(3, TEST)).toBe(0.81)
    const full = grow(TRAIN, FULL_DEPTH)
    expect(depthOf(full)).toBe(9)
    expect(leaves(full)).toBe(19)
    expect(treeAcc(FULL_DEPTH, TRAIN)).toBe(1)
    expect(treeAcc(FULL_DEPTH, TEST)).toBe(0.71)
    for (let d = 0; d <= 9; d += 1) expect(treeAcc(d, TEST)).toBeLessThanOrEqual(0.81)
  })

  test('the forest votes its way past the best single tree', () => {
    expect(leftOut(TRAIN)).toBe(25)
    expect(forestAcc(1, TEST)).toBe(0.7125)
    expect(forestAcc(5, TEST)).toBe(0.7825)
    expect(forestAcc(25, TEST)).toBe(0.8275)
    expect(forestAcc(50, TEST)).toBe(0.845)
    expect(forestAcc(50, TRAIN)).toBe(1)
    // a smaller forest is the first k trees of the larger one
    const big = forest(TRAIN, 50)
    const small = forest(TRAIN, 10)
    for (const p of TEST.slice(0, 50)) expect(small.map((t) => predict(t, p))).toEqual(big.slice(0, 10).map((t) => predict(t, p)))
  })
})

test.describe('the figure', () => {
  test('grows a tree, then steps a forest', async ({ page }) => {
    const { fig, step } = await openFigure(page, '/topics/trees-and-ensembles/')
    await expect(readoutValue(page, 'depth')).toHaveText('0')
    await expect(readoutValue(page, 'new points right')).toHaveText('45.3%')
    await clickTimes(step, 3)
    await expect(readoutValue(page, 'depth')).toHaveText('3')
    await expect(readoutValue(page, 'leaves')).toHaveText('7')
    await expect(readoutValue(page, 'new points right')).toHaveText('81.0%')
    await fig.getByRole('button', { name: 'Grow fully' }).click()
    await expect(readoutValue(page, 'depth')).toHaveText('9')
    await expect(readoutValue(page, 'training points right')).toHaveText('100.0%')
    await expect(readoutValue(page, 'new points right')).toHaveText('71.0%')
    await expect(fig.locator('[data-wrong="true"]')).toHaveCount(0)
    await expect(step).toBeDisabled()

    await fig.getByRole('button', { name: 'random forest' }).click()
    await expect(readoutValue(page, 'trees')).toHaveText('1')
    await expect(readoutValue(page, 'new points right')).toHaveText('71.3%')
    await clickTimes(step, 4)
    await expect(readoutValue(page, 'trees')).toHaveText('50')
    await expect(readoutValue(page, 'new points right')).toHaveText('84.5%')
    await expect(step).toBeDisabled()
  })

  test('links both ways with its neighbours', async ({ page }) => {
    await page.goto('/topics/trees-and-ensembles/')
    for (const href of ['/topics/decision-boundary/', '/topics/overfitting/', '/topics/train-validation-test/', '/topics/linear-regression/']) {
      await expect(page.locator(`article a[href="${href}"]`).first()).toBeAttached()
    }
    for (const path of ['/topics/decision-boundary/', '/topics/overfitting/', '/topics/train-validation-test/', '/topics/linear-regression/']) {
      await page.goto(path)
      await expect(page.locator('article a[href="/topics/trees-and-ensembles/"]')).toHaveCount(1)
    }
  })
})
