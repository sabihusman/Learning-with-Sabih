import { test, expect } from '@playwright/test'
import { clickTimes, openFigure, readoutValue } from './util'
import { OPS, depthOf, frames, groups, initial, layout, tallest } from '../app/components/unionFindData'

// Logic checks for the Union-Find figure, then the figure.

const PLAIN = { byRank: false, compress: false }
const RANK = { byRank: true, compress: false }
const COMPRESS = { byRank: false, compress: true }
const BOTH = { byRank: true, compress: true }
const end = (cfg: { byRank: boolean; compress: boolean }) => frames(cfg)[OPS.length]
const findHops = (cfg: { byRank: boolean; compress: boolean }) => frames(cfg).slice(10).map((s) => s.last!.hops)

test.describe('union-find', () => {
  test('ten items start as ten groups', () => {
    const s = initial()
    expect(groups(s)).toBe(10)
    expect(tallest(s)).toBe(0)
    expect(OPS).toHaveLength(14)
  })

  test('plain union builds a chain: A sits 6 below the root and five finds cost 24 hops', () => {
    const afterUnions = frames(PLAIN)[9]
    expect(groups(afterUnions)).toBe(1)
    expect(depthOf(afterUnions, 0)).toBe(6)
    expect(tallest(afterUnions)).toBe(6)
    expect(findHops(PLAIN)).toEqual([6, 5, 6, 3, 4])
    expect(end(PLAIN).hops).toBe(24)
  })

  test('union by rank keeps the tallest tree at 2: the finds take 5 hops, 11 in total', () => {
    expect(tallest(frames(RANK)[9])).toBe(2)
    expect(end(RANK).hops).toBe(11)
    expect(tallest(end(RANK))).toBeLessThanOrEqual(Math.floor(Math.log2(10)))
  })

  test('path compression: 6 hops the first time, 1 the second, tallest 1 at the end, 12 in all', () => {
    expect(findHops(COMPRESS)).toEqual([6, 1, 1, 3, 1])
    expect(tallest(end(COMPRESS))).toBe(1)
    expect(end(COMPRESS).hops).toBe(12)
  })

  test('both together match union by rank here', () => {
    expect(end(BOTH).hops).toBe(11)
    expect(tallest(end(BOTH))).toBe(2)
  })

  test('the layout puts every item at its depth and inside the drawing', () => {
    for (const cfg of [PLAIN, RANK, COMPRESS, BOTH]) {
      for (const s of frames(cfg)) {
        const pos = layout(s)
        pos.forEach((p, i) => expect(p.d).toBe(depthOf(s, i)))
        expect(Math.max(...pos.map((p) => p.x))).toBeLessThanOrEqual(9)
      }
    }
  })
})

test.describe('the figure', () => {
  test('runs plain, then with each improvement', async ({ page }) => {
    const { fig, step } = await openFigure(page, '/topics/union-find/')
    await expect(readoutValue(page, 'groups')).toHaveText('10')
    await expect(readoutValue(page, 'next')).toHaveText('union(A, B)')
    await clickTimes(step, 10)
    await expect(readoutValue(page, 'tallest tree')).toHaveText('6')
    await expect(readoutValue(page, 'hops, last operation')).toHaveText('6')
    await fig.getByRole('button', { name: 'Run all' }).click()
    await expect(readoutValue(page, 'hops in total')).toHaveText('24')
    await expect(step).toBeDisabled()

    await fig.getByRole('button', { name: 'union by rank' }).click()
    await expect(readoutValue(page, 'tallest tree')).toHaveText('2')
    await expect(readoutValue(page, 'hops in total')).toHaveText('11')
    await fig.getByRole('button', { name: 'union by rank' }).click()
    await fig.getByRole('button', { name: 'path compression' }).click()
    await expect(readoutValue(page, 'tallest tree')).toHaveText('1')
    await expect(readoutValue(page, 'hops in total')).toHaveText('12')

    await fig.getByRole('button', { name: 'Reset' }).click()
    await expect(readoutValue(page, 'groups')).toHaveText('10')
    await expect(fig.getByTestId('pointer')).toHaveCount(0)
  })

  test('links both ways with Graph Traversal and Dijkstra', async ({ page }) => {
    await page.goto('/topics/union-find/')
    for (const href of ['/topics/graph-traversal/', '/topics/dijkstra/']) {
      await expect(page.locator(`article a[href="${href}"]`).first()).toBeAttached()
    }
    for (const path of ['/topics/graph-traversal/', '/topics/dijkstra/']) {
      await page.goto(path)
      await expect(page.locator('article a[href="/topics/union-find/"]')).toHaveCount(1)
    }
  })
})
