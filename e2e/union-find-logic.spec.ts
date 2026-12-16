import { test, expect } from '@playwright/test'
import { clickTimes, openFigure, readoutValue } from './util'
import { N, UNIONS, components, initial, tallest, trace, union, walk } from '../app/components/unionFindData'

// Logic checks for every number the Union-Find page states, then the figure and
// the links in both directions.

const PLAIN = { bySize: false, compress: false }
const SIZE = { bySize: true, compress: false }
const COMPRESS = { bySize: false, compress: true }
const BOTH = { bySize: true, compress: true }

test.describe('union-find logic', () => {
  test('twelve items and ten unions end in two components in every mode', () => {
    expect(N).toBe(12)
    expect(UNIONS).toHaveLength(10)
    for (const opts of [PLAIN, SIZE, COMPRESS, BOTH]) {
      const frames = trace(opts)
      expect(frames).toHaveLength(11)
      expect(components(frames[0].parent)).toBe(12)
      expect(components(frames[10].parent)).toBe(2)
    }
  })

  test('plain union builds a four-hop chain, then a five-hop tree', () => {
    const frames = trace(PLAIN)
    expect(walk(frames[4].parent, 0).hops).toBe(4)
    expect(tallest(frames[4].parent)).toBe(4)
    expect(tallest(frames[10].parent)).toBe(5)
    expect(frames[10].last.hops).toBe(7)
    expect([frames[10].last.hopsA, frames[10].last.hopsB]).toEqual([2, 5])
  })

  test('union by size keeps the same unions flat', () => {
    const s = initial()
    union(s, 0, 1, SIZE)
    const second = union(s, 1, 2, SIZE)
    expect(second.linked).toEqual([2, 1])
    const frames = trace(SIZE)
    expect(walk(frames[4].parent, 0).hops).toBe(1)
    expect(tallest(frames[4].parent)).toBe(1)
    expect(tallest(frames[10].parent)).toBe(3)
    expect(frames[10].last.hops).toBe(3)
    // With union by size no tree of 12 items can be taller than log2(12), about 3.58.
    expect(Math.log2(12)).toBeCloseTo(3.585, 3)
    expect(tallest(frames[10].parent)).toBeLessThanOrEqual(Math.floor(Math.log2(12)))
  })

  test('path compression flattens the chain the ninth union walks', () => {
    const frames = trace(COMPRESS)
    const ninth = frames[9].last
    expect([ninth.a, ninth.b]).toEqual([0, 9])
    expect(ninth.hopsA).toBe(4)
    expect(ninth.repointed).toEqual([0, 1, 2])
    expect(tallest(frames[8].parent)).toBe(4)
    expect(tallest(frames[9].parent)).toBe(2)
    expect(frames[10].last.hops).toBe(4)
    expect(frames[10].last.repointed).toEqual([5, 0])
  })

  test('both fixes together end with a two-hop tree', () => {
    const frames = trace(BOTH)
    expect(tallest(frames[10].parent)).toBe(2)
    expect(frames[10].last.hops).toBe(3)
  })

  test('a million items with union by size need at most 19 hops', () => {
    expect(Math.log2(1_000_000)).toBeCloseTo(19.93, 2)
    expect(Math.floor(Math.log2(1_000_000))).toBe(19)
  })

  test('compression never moves an item to another set', () => {
    const plain = trace(PLAIN)
    const comp = trace(COMPRESS)
    for (let k = 0; k <= 10; k += 1) {
      for (let x = 0; x < N; x += 1) {
        for (let y = 0; y < N; y += 1) {
          const samePlain = walk(plain[k].parent, x).root === walk(plain[k].parent, y).root
          const sameComp = walk(comp[k].parent, x).root === walk(comp[k].parent, y).root
          expect(sameComp).toBe(samePlain)
        }
      }
    }
  })
})

test.describe('union-find figure', () => {
  test('steps the plain chain, then the flat forest with union by size', async ({ page }) => {
    const { fig, step } = await openFigure(page, '/topics/union-find/')
    await expect(readoutValue(page, 'unions applied')).toHaveText('0 / 10')
    await expect(readoutValue(page, 'components')).toHaveText('12')
    await expect(fig.getByTestId('item')).toHaveCount(12)
    await expect(fig.getByTestId('pointer')).toHaveCount(0)

    await clickTimes(step, 4)
    await expect(readoutValue(page, 'tallest tree')).toHaveText('4 hops')
    await expect(fig.getByTestId('pointer')).toHaveCount(4)
    await clickTimes(step, 6)
    await expect(step).toBeDisabled()
    await expect(readoutValue(page, 'unions applied')).toHaveText('10 / 10')
    await expect(readoutValue(page, 'tallest tree')).toHaveText('5 hops')
    await expect(readoutValue(page, 'components')).toHaveText('2')
    await expect(readoutValue(page, 'hops in last union')).toHaveText('7')

    const bySize = fig.getByRole('button', { name: 'union by size' })
    await bySize.click()
    await expect(bySize).toHaveAttribute('aria-pressed', 'true')
    await expect(readoutValue(page, 'unions applied')).toHaveText('0 / 10')
    await clickTimes(step, 4)
    await expect(readoutValue(page, 'tallest tree')).toHaveText('1 hop')
    await clickTimes(step, 6)
    await expect(readoutValue(page, 'tallest tree')).toHaveText('3 hops')
    await expect(readoutValue(page, 'hops in last union')).toHaveText('3')

    await fig.getByRole('button', { name: 'Reset' }).click()
    await expect(readoutValue(page, 'unions applied')).toHaveText('0 / 10')
  })

  test('path compression re-points three items on the ninth union', async ({ page }) => {
    const { fig, step } = await openFigure(page, '/topics/union-find/')
    await fig.getByRole('button', { name: 'path compression' }).click()
    await clickTimes(step, 8)
    await expect(readoutValue(page, 'tallest tree')).toHaveText('4 hops')
    await step.click()
    await expect(readoutValue(page, 'tallest tree')).toHaveText('2 hops')
    await expect(fig).toContainText('Path compression re-pointed 0, 1, 2 straight at the root')
  })

  test('links both ways with Graph Traversal', async ({ page }) => {
    await page.goto('/topics/union-find/')
    await expect(page.locator('article a[href="/topics/graph-traversal/"]').first()).toBeAttached()
    await page.goto('/topics/graph-traversal/')
    await expect(page.locator('article a[href="/topics/union-find/"]')).toHaveCount(1)
  })
})
