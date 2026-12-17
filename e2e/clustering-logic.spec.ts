import { test, expect } from '@playwright/test'
import { clickTimes, openFigure, readoutValue } from './util'
import {
  BAD_POINTS, BAD_START, BEST_BAD, POINTS, RINGS, RING_GROUPING, RING_START, START,
  assign, groupingInertia, run, stateInertia, update,
} from '../app/components/clusteringData'

// Logic checks for the clustering figure, then the figure.

test.describe('clustering', () => {
  test('the two groups settle at the means', () => {
    const states = run(POINTS, START)
    expect(states.map((s) => s.phase)).toEqual(['start', 'assign', 'update', 'settled'])
    expect(stateInertia(POINTS, states[0])).toBe(32)
    expect(states[2].centroids).toEqual([[1, 1], [9, 9]])
    expect(stateInertia(POINTS, states[3])).toBe(16)
    expect(states[3].assignments).toEqual([0, 0, 0, 0, 1, 1, 1, 1])
  })

  test('inertia never rises across a run', () => {
    for (const [points, start] of [[POINTS, START], [BAD_POINTS, BAD_START], [RINGS, RING_START]] as const) {
      const values = run(points, start).map((s) => stateInertia(points, s))
      for (let i = 1; i < values.length; i += 1) expect(values[i]).toBeLessThanOrEqual(values[i - 1] + 1e-9)
    }
  })

  test('the bad start settles short of the best grouping', () => {
    const states = run(BAD_POINTS, BAD_START)
    const settled = states[states.length - 1]
    expect(settled.phase).toBe('settled')
    expect(settled.assignments).toEqual([0, 0, 1, 1, 1, 1])
    expect(stateInertia(BAD_POINTS, settled)).toBe(26.5)
    expect(BEST_BAD).toBe(10.5)
    expect(groupingInertia(BAD_POINTS, [0, 0, 0, 0, 1, 1])).toBe(10.5)
  })

  test('the rings settle on a split that cuts both rings', () => {
    const states = run(RINGS, RING_START)
    const settled = states[states.length - 1]
    expect(settled.phase).toBe('settled')
    expect(stateInertia(RINGS, settled)).toBeCloseTo(55.13, 2)
    expect(RING_GROUPING).toBeCloseTo(80, 9)
    // the settled split is left against right, not inner against outer
    expect(settled.assignments).not.toEqual(RINGS.map((_, i) => (i < 8 ? 0 : 1)))
  })

  test('ties go to the first centroid and an empty cluster keeps its centroid', () => {
    expect(assign([[1, 0]], [[0, 0], [2, 0]])).toEqual([0])
    expect(update([[0, 0], [0, 2]], [0, 0], [[0, 0], [9, 9]])).toEqual([[0, 1], [9, 9]])
  })
})

test.describe('the figure', () => {
  test('steps assign and update, then the bad start and the rings', async ({ page }) => {
    const { fig, step } = await openFigure(page, '/topics/clustering/')
    await expect(readoutValue(page, 'inertia')).toHaveText('32.0')
    await expect(readoutValue(page, 'cluster sizes')).toHaveText('not assigned')
    await clickTimes(step, 3)
    await expect(readoutValue(page, 'inertia')).toHaveText('16.0')
    await expect(readoutValue(page, 'cluster sizes')).toHaveText('4 and 4')
    await expect(step).toBeDisabled()

    await fig.getByRole('button', { name: 'bad start' }).click()
    await clickTimes(step, 3)
    await expect(readoutValue(page, 'inertia')).toHaveText('26.5')
    await expect(readoutValue(page, 'cluster sizes')).toHaveText('2 and 4')
    await expect(step).toBeDisabled()

    await fig.getByRole('button', { name: 'rings' }).click()
    await clickTimes(step, 3)
    await expect(readoutValue(page, 'inertia')).toHaveText('55.1')
    await expect(step).toBeDisabled()
  })

  test('links both ways with its neighbours', async ({ page }) => {
    await page.goto('/topics/clustering/')
    for (const href of ['/topics/trees-and-ensembles/', '/topics/finding-similar-rows/']) {
      await expect(page.locator(`article a[href="${href}"]`).first()).toBeAttached()
    }
    for (const path of ['/topics/trees-and-ensembles/', '/topics/finding-similar-rows/']) {
      await page.goto(path)
      await expect(page.locator('article a[href="/topics/clustering/"]')).toHaveCount(1)
    }
  })
})
