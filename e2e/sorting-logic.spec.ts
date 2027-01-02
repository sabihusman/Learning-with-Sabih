import { test, expect } from '@playwright/test'
import { ALGOS, INPUTS, SHUFFLED, runSort, stabilityBreaks } from '../app/components/sortingData'

// Invariants for the Sorting figure: every sort ends sorted, the original three
// keep their counts on the shuffled array, quicksort's naive pivot degenerates on
// sorted input, merge sort needs an n-cell buffer, and only quicksort reorders
// equal keys.

const ascending = (arr: { v: number }[]) => arr.every((x, i) => i === 0 || arr[i - 1].v <= x.v)
const final = (algo: string, input: string, pivot = 'last') => runSort(algo, input, pivot).frames.at(-1)!

test.describe('sorting logic', () => {
  test('every sort, on every input and pivot rule, ends sorted with the same items', () => {
    for (const input of INPUTS) {
      for (const algo of ALGOS) {
        for (const pivot of algo.id === 'quick' ? ['last', 'middle'] : ['last']) {
          const f = final(algo.id, input.id, pivot)
          expect(ascending(f.arr)).toBe(true)
          expect(f.arr.map((x) => x.v).sort((a, b) => a - b)).toEqual([...input.values].sort((a, b) => a - b))
        }
      }
    }
  })

  test('the original three sorts keep their counts on the shuffled array', () => {
    expect(SHUFFLED).toEqual([8, 3, 11, 6, 14, 1, 9, 4, 13, 7, 2, 12, 5, 10])
    expect([final('bubble', 'shuffled').comparisons, final('bubble', 'shuffled').secondary]).toEqual([85, 44])
    expect([final('insertion', 'shuffled').comparisons, final('insertion', 'shuffled').secondary]).toEqual([55, 44])
    expect([final('merge', 'shuffled').comparisons, final('merge', 'shuffled').secondary]).toEqual([41, 54])
  })

  test('quicksort with the last-element pivot degenerates on sorted input; the middle pivot does not', () => {
    const n = 14
    const worst = final('quick', 'sorted', 'last')
    expect(worst.comparisons).toBe((n * (n - 1)) / 2) // 91
    expect(worst.peakDepth).toBe(n)
    const mid = final('quick', 'sorted', 'middle')
    expect(mid.comparisons).toBe(31)
    expect(mid.peakDepth).toBe(4)
    // insertion and bubble are at their best on sorted input: n - 1 comparisons, nothing moved
    expect([final('insertion', 'sorted').comparisons, final('insertion', 'sorted').secondary]).toEqual([13, 0])
    expect([final('bubble', 'sorted').comparisons, final('bubble', 'sorted').secondary]).toEqual([13, 0])
  })

  test('merge sort uses an n-cell buffer on every input; the in-place sorts use none', () => {
    for (const input of INPUTS) {
      expect(final('merge', input.id).peakBuffer).toBe(14)
      expect(final('quick', input.id).peakBuffer).toBe(0)
      expect(final('insertion', input.id).peakBuffer).toBe(0)
    }
    // merge sort copies every item at every level even when the input is already sorted
    expect(final('merge', 'sorted').secondary).toBe(54)
  })

  test('only quicksort reorders equal keys', () => {
    for (const algo of ['bubble', 'insertion', 'merge']) expect(stabilityBreaks(final(algo, 'duplicates').arr)).toEqual([])
    expect(stabilityBreaks(final('quick', 'duplicates', 'last').arr)).toEqual(['1b before 1a', '2b before 2a', '3b before 3a', '5b before 5a', '6b before 6a'])
    expect(stabilityBreaks(final('quick', 'duplicates', 'middle').arr)).toHaveLength(3)
  })

  test('the call tree records one node per call, with depth matching the peak stack', () => {
    const r = runSort('merge', 'shuffled')
    expect(r.nodes).toHaveLength(27) // 14 leaves + 13 merges
    expect(Math.max(...r.nodes.map((x) => x.depth))).toBe(r.frames.at(-1)!.peakDepth)
    const q = runSort('quick', 'sorted', 'last')
    expect(q.nodes.every((x) => x.pivot === x.hi)).toBe(true) // the pivot never moves on sorted input
  })
})

test.describe('sorting figure', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/topics/sorting/')
    await expect(page.getByTestId('sort-bars')).toBeVisible()
  })

  const runToEnd = async (page: import('@playwright/test').Page) => {
    const stepBtn = page.getByRole('button', { name: 'Step', exact: true })
    while (await stepBtn.isEnabled()) await stepBtn.click()
  }

  test('quicksort on sorted input with the last pivot shows the 14-deep call tree', async ({ page }) => {
    // one full sort, 106 clicks: up to 30 s of the usual 30 on a busy computer
    test.setTimeout(90_000)
    await page.getByTestId('sort-algo-quick').click()
    await page.getByTestId('sort-input-sorted').click()
    await expect(page.getByTestId('sort-tree')).toHaveAttribute('data-rows', '14')
    await runToEnd(page)
    await expect(page.locator('figure')).toContainText('Sorted: 91 comparisons, 0 swaps.')
    await page.getByTestId('sort-pivot-middle').click()
    await expect(page.getByTestId('sort-tree')).toHaveAttribute('data-rows', '4')
  })

  test('the duplicates input reports stability when the run ends', async ({ page }) => {
    // two full sorts, about 180 clicks: up to 28 s of the usual 30 on a busy computer
    test.setTimeout(90_000)
    await page.getByTestId('sort-input-duplicates').click()
    await page.getByTestId('sort-algo-merge').click()
    await runToEnd(page)
    await expect(page.getByTestId('sort-stability')).toContainText('every a is still before its b')
    await page.getByTestId('sort-algo-quick').click()
    await runToEnd(page)
    await expect(page.getByTestId('sort-stability')).toContainText('1b before 1a')
  })
})
