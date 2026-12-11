import { test, expect } from '@playwright/test'
import {
  BALANCED,
  SHUFFLED,
  DEGENERATE,
  buildTree,
  contains,
  countOf,
  heightOf,
  inorder,
  insert,
  isBst,
  minHeight,
  remove,
  search,
} from '../app/components/bstData'

// Pure-logic correctness for the Binary Search Trees figure (item 35), then a few
// figure checks. The reference model is a plain sorted array of distinct values:
// every insert and delete on the tree must agree with the same operation on it.

// small seeded PRNG so failures reproduce
function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 2 ** 32
  }
}

test.describe('bst logic', () => {
  test('presets: same seven values, heights 3, 4 and 7; shortest possible is 3', () => {
    for (const p of [BALANCED, SHUFFLED, DEGENERATE]) expect([...p].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7])
    expect(heightOf(buildTree(BALANCED))).toBe(3)
    expect(heightOf(buildTree(SHUFFLED))).toBe(4)
    expect(heightOf(buildTree(DEGENERATE))).toBe(7)
    expect(minHeight(7)).toBe(3)
    expect([0, 1, 2, 3, 4, 7, 8, 15, 16].map(minHeight)).toEqual([0, 1, 2, 2, 3, 3, 4, 4, 5])
  })

  test('random inserts and deletes agree with a sorted-array model, and the tree stays a BST', () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const r = rng(seed)
      let tree = null
      let model: number[] = []
      for (let op = 0; op < 120; op += 1) {
        const v = Math.floor(r() * 40)
        if (r() < 0.6) {
          const res = insert(tree, v)
          expect(res.duplicate).toBe(model.includes(v))
          tree = res.root
          if (!model.includes(v)) model = [...model, v].sort((a, b) => a - b)
        } else {
          const res = remove(tree, v)
          expect(res.found).toBe(model.includes(v))
          tree = res.root
          model = model.filter((x) => x !== v)
        }
        expect(isBst(tree)).toBe(true)
        expect(inorder(tree)).toEqual(model)
        expect(countOf(tree)).toBe(model.length)
        expect(heightOf(tree)).toBeGreaterThanOrEqual(minHeight(model.length))
      }
    }
  })

  test('remove never mutates the old tree', () => {
    const before = buildTree(BALANCED)
    const snapshot = JSON.stringify(before)
    remove(before, 4)
    remove(before, 1)
    expect(JSON.stringify(before)).toBe(snapshot)
  })

  test('the three delete cases on the balanced preset', () => {
    const t = buildTree(BALANCED)
    // leaf
    const leaf = remove(t, 1)
    expect(leaf.kind).toBe('leaf')
    expect(leaf.path).toEqual([4, 2, 1])
    expect(inorder(leaf.root)).toEqual([2, 3, 4, 5, 6, 7])
    // after that, 2 has one child (3): it moves up
    const one = remove(leaf.root, 2)
    expect(one.kind).toBe('one-child')
    expect(one.root.left.value).toBe(3)
    // the root has two children: its successor 5 takes its place
    const two = remove(t, 4)
    expect(two.kind).toBe('two-children')
    expect(two.successor).toBe(5)
    expect(two.successorPath).toEqual([6, 5])
    expect(two.root.value).toBe(5)
    expect(inorder(two.root)).toEqual([1, 2, 3, 5, 6, 7])
    expect(heightOf(two.root)).toBe(3)
  })

  test('the successor walk can be longer than one step', () => {
    // 10's right subtree is 20 -> 15 -> 12: right once, then left twice
    const t = buildTree([10, 5, 20, 15, 25, 12])
    const r = remove(t, 10)
    expect(r.successor).toBe(12)
    expect(r.successorPath).toEqual([20, 15, 12])
    expect(isBst(r.root)).toBe(true)
  })

  test('search comparison counts for 7: 3 balanced, 3 shuffled, 7 degenerate', () => {
    expect(search(buildTree(BALANCED), 7).path).toEqual([4, 6, 7])
    expect(search(buildTree(SHUFFLED), 7).path).toEqual([3, 6, 7])
    expect(search(buildTree(DEGENERATE), 7).path).toEqual([1, 2, 3, 4, 5, 6, 7])
    expect(contains(buildTree(BALANCED), 8)).toBe(false)
  })
})

test.describe('bst figure', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/topics/binary-search-trees/')
  })
  const figure = (page) => page.locator('figure').first()

  test('deleting the root of the balanced preset moves its successor up', async ({ page }) => {
    await page.getByRole('button', { name: 'Balanced preset' }).click()
    await page.getByLabel('Value to insert, search, or delete').fill('4')
    await page.getByRole('button', { name: 'Delete', exact: true }).click()
    await expect(figure(page)).toContainText('its successor 5', { timeout: 10000 })
    await expect(figure(page).locator('g[data-state="found"]')).toHaveCount(1)
    await expect(figure(page).locator('g[data-state="found"] text')).toHaveText('5')
  })

  test('the in-order walk reads the degenerate preset in sorted order', async ({ page }) => {
    await page.getByRole('button', { name: 'Degenerate preset' }).click()
    await page.getByRole('button', { name: 'In-order walk' }).click()
    await expect(figure(page)).toContainText('In-order walk read 1, 2, 3, 4, 5, 6, 7: the values in sorted order.', { timeout: 15000 })
  })

  test('a duplicate insert is refused and the tree is unchanged', async ({ page }) => {
    await page.getByRole('button', { name: 'Shuffled preset' }).click()
    await page.getByLabel('Value to insert, search, or delete').fill('5')
    await page.getByRole('button', { name: 'Insert', exact: true }).click()
    await expect(figure(page)).toContainText('5 is already in the tree')
    await expect(figure(page).locator('g[data-state]')).toHaveCount(7)
  })

  test('the shortest-possible readout sits beside the real height', async ({ page }) => {
    await page.getByRole('button', { name: 'Degenerate preset' }).click()
    await expect(figure(page)).toContainText('Tree has 7 nodes, height 7.')
    await expect(figure(page)).toContainText('shortest possible')
  })
})
