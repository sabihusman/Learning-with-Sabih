import { test, expect } from '@playwright/test'
import { clickTimes, openFigure, readoutValue } from './util'
import {
  COURSE_IDS,
  EDGES,
  countOrders,
  dfsOrder,
  edgesFor,
  inDegrees,
  isTopologicalOrder,
  kahnOrder,
  kahnTrace,
  label,
  leftOver,
} from '../app/components/topoSortData'

// Logic checks for every number the Topological Sort page states, then the figure and
// the links in both directions.

const names = (ids: string[]) => ids.map(label)

function permutations(items: string[]): string[][] {
  if (items.length <= 1) return [items]
  return items.flatMap((x, i) => permutations([...items.slice(0, i), ...items.slice(i + 1)]).map((p) => [x, ...p]))
}

test.describe('topological sort logic', () => {
  test('the course graph has 42 valid orders, counted two ways', () => {
    expect(COURSE_IDS).toHaveLength(8)
    expect(EDGES).toHaveLength(11)
    expect(countOrders(EDGES)).toBe(42)
    // brute force over all 8! = 40320 orderings agrees with the dynamic program
    const valid = permutations(COURSE_IDS).filter((p) => isTopologicalOrder(p, EDGES))
    expect(valid).toHaveLength(42)
  })

  test("Kahn's algorithm frees courses as the page says", () => {
    const frames = kahnTrace(EDGES)
    expect(names(frames[0].ready)).toEqual(['Programming', 'Discrete Math'])
    expect(inDegrees(EDGES)).toEqual({ prog: 0, math: 0, arch: 1, ds: 2, sys: 2, db: 1, algo: 2, cap: 3 })
    expect(names(frames[1].freed)).toEqual(['Architecture'])
    expect(names(frames[2].freed)).toEqual(['Data Structures'])
    const dsFrame = frames.find((f) => f.taken === 'ds')!
    expect(names(dsFrame.freed)).toEqual(['Systems', 'Databases', 'Algorithms'])
    const capFreedBy = frames.find((f) => f.freed.includes('cap'))!
    expect(capFreedBy.taken).toBe('algo')
    const order = kahnOrder(EDGES)
    expect(names(order)).toEqual(['Programming', 'Discrete Math', 'Architecture', 'Data Structures', 'Systems', 'Databases', 'Algorithms', 'Capstone'])
    expect(isTopologicalOrder(order, EDGES)).toBe(true)
    expect(frames).toHaveLength(9)
  })

  test('the mistaken prerequisite makes a cycle and leaves five courses', () => {
    const edges = edgesFor(true)
    expect(countOrders(edges)).toBe(0)
    expect(names(kahnOrder(edges))).toEqual(['Programming', 'Discrete Math', 'Architecture'])
    expect(names(leftOver(edges))).toEqual(['Data Structures', 'Systems', 'Databases', 'Algorithms', 'Capstone'])
    // the cycle itself: Data Structures -> Databases -> Capstone -> Data Structures
    for (const [a, b] of [['ds', 'db'], ['db', 'cap'], ['cap', 'ds']]) {
      expect(edges.some(([x, y]) => x === a && y === b)).toBe(true)
    }
    expect(leftOver(EDGES)).toEqual([])
  })

  test('depth-first finishing order gives a different valid order and finds the cycle', () => {
    const plain = dfsOrder(EDGES)
    expect(names(plain.order)).toEqual(['Discrete Math', 'Programming', 'Data Structures', 'Algorithms', 'Databases', 'Architecture', 'Systems', 'Capstone'])
    expect(isTopologicalOrder(plain.order, EDGES)).toBe(true)
    expect(plain.order).not.toEqual(kahnOrder(EDGES))
    expect(plain.cycle).toBe(false)
    expect(dfsOrder(edgesFor(true)).cycle).toBe(true)
  })
})

test.describe('the figure', () => {
  test('steps through the whole order, then stops early with the cycle', async ({ page }) => {
    const { fig, step } = await openFigure(page, '/topics/topological-sort/')
    await expect(readoutValue(page, 'ready')).toHaveText('Programming, Discrete Math')
    await expect(readoutValue(page, 'order so far')).toHaveText('none')
    await expect(readoutValue(page, 'left')).toHaveText('8')
    await expect(fig.getByTestId('course')).toHaveCount(8)
    await expect(fig.getByTestId('edge')).toHaveCount(11)
    await expect(fig.getByTestId('cycle-edge')).toHaveCount(0)

    await step.click()
    await expect(readoutValue(page, 'ready')).toHaveText('Discrete Math, Architecture')
    await expect(readoutValue(page, 'order so far')).toHaveText('Programming')
    await expect(fig.locator('[data-crossed="true"]')).toHaveCount(2)

    await clickTimes(step, 7)
    await expect(readoutValue(page, 'order so far')).toHaveText('Programming, Discrete Math, Architecture, Data Structures, Systems, Databases, Algorithms, Capstone')
    await expect(readoutValue(page, 'left')).toHaveText('0')
    await expect(readoutValue(page, 'ready')).toHaveText('none')
    await expect(step).toBeDisabled()

    const mistake = fig.getByRole('button', { name: 'Capstone before Data Structures' })
    await mistake.click()
    await expect(mistake).toHaveAttribute('aria-pressed', 'true')
    await expect(fig.getByTestId('cycle-edge')).toHaveCount(1)
    await expect(readoutValue(page, 'left')).toHaveText('8')
    await clickTimes(step, 3)
    await expect(step).toBeDisabled()
    await expect(readoutValue(page, 'order so far')).toHaveText('Programming, Discrete Math, Architecture')
    await expect(readoutValue(page, 'left')).toHaveText('5')
    await expect(fig.locator('[data-state="stuck"]')).toHaveCount(5)
    await expect(fig).toContainText('the ready queue is empty, but 5 courses are left')

    await fig.getByRole('button', { name: 'Reset' }).click()
    await expect(readoutValue(page, 'order so far')).toHaveText('none')
  })

  test('links both ways with Graph Traversal', async ({ page }) => {
    await page.goto('/topics/topological-sort/')
    await expect(page.locator('article a[href="/topics/graph-traversal/"]').first()).toBeAttached()
    await page.goto('/topics/graph-traversal/')
    await expect(page.locator('article a[href="/topics/topological-sort/"]')).toHaveCount(1)
  })
})
